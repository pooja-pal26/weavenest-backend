const { Op } = require("sequelize");
const { getRazorpayCredentials } = require("../config/env");
const {
    sendOrderConfirmationEmail,
    sendOrderStatusUpdateEmail,
    sendAdminOrderPaymentEmail,
    sendAdminLowStockAlertEmail,
} = require("../services/emailService");
const {
    sequelize,
    Order,
    OrderItem,
    Payment,
    Product,
    User,
    Address,
    CartItem,
    ProductImage,
    CheckoutConfig,
} = require("../model");

const STATUS_TRACKING_META = {
    pending: {
        title: "Order Placed",
        location: "WeaveNest Studio",
        note: "Your handcrafted weave order has been received and confirmed.",
    },
    processing: {
        title: "Packed & Quality Checked",
        location: "WeaveNest Loom Hub",
        note: "Your weave passed quality inspection and is packed in protective muslin.",
    },
    shipped: {
        title: "Shipped / In Transit",
        location: "Regional Dispatch Hub",
        note: "Your package has been handed over to our courier partner.",
    },
    delivered: {
        title: "Delivered",
        location: "Recipient Address",
        note: "Your order has been delivered.",
    },
    cancelled: {
        title: "Order Cancelled",
        location: "WeaveNest Support",
        note: "This order was cancelled.",
    },
};

function buildTrackingCheckpoint(status, { location, note, title } = {}) {
    const key = String(status || "pending").trim().toLowerCase();
    const defaults = STATUS_TRACKING_META[key] || STATUS_TRACKING_META.pending;
    return {
        status: key,
        title: title ? String(title).trim() : defaults.title,
        location: location ? String(location).trim() : defaults.location,
        note: note ? String(note).trim() : defaults.note,
        timestamp: new Date().toISOString(),
    };
}

function defaultEstimatedDeliveryDate(fromDate = new Date()) {
    const dt = new Date(fromDate);
    dt.setDate(dt.getDate() + 5);
    return dt.toISOString().slice(0, 10);
}

// Common order include
const orderIncludes = [
    {
        model: User,
        as: "user",
        attributes: ["user_id", "full_name", "email", "phone"],
    },
    {
        model: Address,
        as: "addressRecord",
        required: false,
        attributes: [
            "address_id",
            "full_name",
            "phone",
            "address_line1",
            "address_line2",
            "city_name",
            "state_name",
            "country_name",
            "postal_code",
            "address_label",
            "latitude",
            "longitude",
            "formatted_location",
        ],
    },
    {
        model: OrderItem,
        as: "items",
        include: [
            {
                model: Product,
                as: "product",
                attributes: ["product_id", "product_name", "sku", "price"],
                include: [
                    {
                        model: ProductImage,
                        as: "images",
                        where: { is_primary: true },
                        required: false,
                        attributes: ["image_url"],
                    },
                ],
            },
        ],
    },
    {
        model: Payment,
        as: "payments",
        required: false,
        attributes: [
            "payment_id",
            "gateway",
            "razorpay_order_id",
            "razorpay_payment_id",
            "payment_method",
            "gateway_method",
            "amount",
            "currency",
            "status",
            "vpa",
            "bank",
            "wallet",
            "card_network",
            "card_last4",
            "acquirer_rrn",
            "payer_email",
            "payer_contact",
            "gateway_fee",
            "gateway_tax",
            "error_code",
            "error_description",
            "paid_at",
            "created_at",
        ],
    },
];

// Helper to generate unique order number (e.g. WN-20261119-8472)
const generateOrderNumber = () => {
    const dateStr = new Date().toISOString().slice(0, 10).replace(/-/g, "");
    const randomStr = Math.floor(1000 + Math.random() * 9000);
    return `WN-${dateStr}-${randomStr}`;
};

// GET all orders (supports ?user_id=, ?order_status=, ?payment_status=)
const getAllOrders = async (req, res) => {
    try {
        const { user_id, order_status, payment_status, page = 1, limit = 20 } = req.query;
        const whereClause = {};

        if (user_id) whereClause.user_id = user_id;
        if (order_status) whereClause.order_status = order_status;
        if (payment_status) whereClause.payment_status = payment_status;

        const parsedPage = Math.max(1, parseInt(page, 10) || 1);
        const parsedLimit = Math.max(1, Math.min(100, parseInt(limit, 10) || 20));
        const offset = (parsedPage - 1) * parsedLimit;

        const { count, rows: orders } = await Order.findAndCountAll({
            where: whereClause,
            include: orderIncludes,
            order: [["created_at", "DESC"]],
            limit: parsedLimit,
            offset,
            distinct: true,
        });

        return res.status(200).json({
            success: true,
            pagination: {
                total_orders: count,
                total_pages: Math.ceil(count / parsedLimit),
                current_page: parsedPage,
            },
            data: orders,
        });
    } catch (error) {
        console.error("Error fetching orders:", error);
        return res.status(500).json({ success: false, message: "Internal Server Error", error: error.message });
    }
};

// GET user orders
const getUserOrders = async (req, res) => {
    try {
        const { userId } = req.params;
        const orders = await Order.findAll({
            where: { user_id: userId },
            include: orderIncludes,
            order: [["created_at", "DESC"]],
        });

        return res.status(200).json({ success: true, count: orders.length, data: orders });
    } catch (error) {
        return res.status(500).json({ success: false, message: "Internal Server Error", error: error.message });
    }
};

// GET order by ID (Protected: owner or admin)
const getOrderById = async (req, res) => {
    try {
        const { id } = req.params;
        const order = await Order.findByPk(id, { include: orderIncludes });

        if (!order) return res.status(404).json({ success: false, message: "Order not found" });

        const isAdmin = String(req.user?.role || "").trim().toLowerCase() === "admin";
        if (!isAdmin && Number(order.user_id) !== Number(req.user?.user_id)) {
            return res.status(403).json({
                success: false,
                message: "Access denied. You can only view your own orders.",
            });
        }

        return res.status(200).json({ success: true, data: order });
    } catch (error) {
        return res.status(500).json({ success: false, message: "Internal Server Error", error: error.message });
    }
};

const placeOrderRecord = async ({
    user_id,
    shipping_address,
    shipping_address_id,
    shipping_latitude,
    shipping_longitude,
    billing_address,
    payment_method,
    payment_status = "pending",
    razorpay_order_id = null,
    razorpay_payment_id = null,
    razorpay_signature = null,
    paid_at = null,
    payment_details = null,
    payment_record = null,
    tracking_note = null,
    shipping_charge = 0,
    discount_amount = 0,
    coupon_code = null,
    items,
    clear_cart = true,
}) => {
    const transaction = await sequelize.transaction();
    try {
        if (!user_id || !shipping_address || !items || !Array.isArray(items) || items.length === 0) {
            await transaction.rollback();
            const err = new Error("user_id, shipping_address, and a non-empty items array are required");
            err.status = 400;
            throw err;
        }

        if (razorpay_payment_id) {
            const existingPaid = await Order.findOne({
                where: { razorpay_payment_id },
                include: orderIncludes,
                transaction,
            });
            if (existingPaid) {
                await transaction.commit();
                return existingPaid;
            }
        }

        let subtotal = 0;
        const orderItemsToCreate = [];
        const lowStockProducts = [];
        const lowStockThreshold = Number(process.env.LOW_STOCK_THRESHOLD || 3);

        for (const item of items) {
            const product = await Product.findByPk(item.product_id, { transaction });
            if (!product || !product.is_active) {
                await transaction.rollback();
                const err = new Error(`Product with ID ${item.product_id} is not available`);
                err.status = 400;
                throw err;
            }

            const itemQty = 1;
            if (product.stock_quantity < itemQty) {
                await transaction.rollback();
                const err = new Error(
                    `Insufficient stock for product '${product.product_name}'. Requested: ${itemQty}, Available: ${product.stock_quantity}`
                );
                err.status = 400;
                throw err;
            }

            const unitPrice = Number(product.discount_price ?? product.price);
            const itemTotal = unitPrice * itemQty;
            subtotal += itemTotal;

            orderItemsToCreate.push({
                product_id: product.product_id,
                quantity: itemQty,
                unit_price: unitPrice,
                discount_amount: 0,
                total_price: itemTotal,
            });

            const remainingStock = product.stock_quantity - itemQty;
            await product.update(
                { stock_quantity: remainingStock },
                { transaction }
            );
            if (remainingStock <= lowStockThreshold) {
                lowStockProducts.push({
                    product_id: product.product_id,
                    product_name: product.product_name,
                    sku: product.sku,
                    stock_quantity: remainingStock,
                });
            }
        }

        const checkoutCfg = await CheckoutConfig.findOne({
            where: { is_active: true },
            order: [["updated_at", "DESC"], ["config_id", "ASC"]],
            transaction,
        });

        const computedShipping = 0;

        const activePaymentLabels = Array.isArray(checkoutCfg?.payment_methods)
            ? checkoutCfg.payment_methods
                  .filter((m) => m && m.is_active !== false)
                  .map((m) => m.label || m.code || m.id)
                  .filter(Boolean)
            : [];
        const resolvedPaymentMethod =
            (payment_method && String(payment_method).trim()) ||
            activePaymentLabels[0] ||
            null;

        let resolvedDiscountAmount = Number(discount_amount || 0);
        if (coupon_code) {
            const { validateAndComputeCoupon } = require("../utils/couponHelper");
            const couponRes = validateAndComputeCoupon(coupon_code, subtotal);
            if (!couponRes.valid) {
                await transaction.rollback();
                const err = new Error(couponRes.message);
                err.status = 400;
                throw err;
            }
            resolvedDiscountAmount = couponRes.discountAmount;
        }

        const totalAmount = Math.max(0, subtotal + computedShipping - resolvedDiscountAmount);
        const orderNumber = generateOrderNumber();

        let linkedAddressId =
            shipping_address_id && /^[1-9]\d*$/.test(String(shipping_address_id))
                ? Number(shipping_address_id)
                : null;
        let resolvedLat =
            shipping_latitude !== undefined &&
            shipping_latitude !== null &&
            shipping_latitude !== "" &&
            Number.isFinite(Number(shipping_latitude))
                ? Number(shipping_latitude)
                : null;
        let resolvedLng =
            shipping_longitude !== undefined &&
            shipping_longitude !== null &&
            shipping_longitude !== "" &&
            Number.isFinite(Number(shipping_longitude))
                ? Number(shipping_longitude)
                : null;

        if (!linkedAddressId && user_id) {
            const userAddresses = await Address.findAll({
                where: { user_id },
                order: [["is_default", "DESC"], ["address_id", "DESC"]],
                transaction,
            });
            const normalizedShip = String(shipping_address || "").toLowerCase();
            const matchedAddr =
                userAddresses.find(
                    (a) =>
                        a.postal_code &&
                        normalizedShip.includes(String(a.postal_code).trim().toLowerCase()) &&
                        a.address_line1 &&
                        normalizedShip.includes(String(a.address_line1).trim().toLowerCase())
                ) ||
                userAddresses.find(
                    (a) =>
                        a.postal_code &&
                        normalizedShip.includes(String(a.postal_code).trim().toLowerCase())
                ) ||
                null;
            if (matchedAddr) {
                linkedAddressId = matchedAddr.address_id;
            }
        }

        if (linkedAddressId) {
            const addrRow = await Address.findByPk(linkedAddressId, { transaction });
            if (!addrRow) {
                linkedAddressId = null;
            } else {
                if (resolvedLat === null && addrRow.latitude !== null) {
                    resolvedLat = Number(addrRow.latitude);
                }
                if (resolvedLng === null && addrRow.longitude !== null) {
                    resolvedLng = Number(addrRow.longitude);
                }
            }
        }

        const initialCheckpoint = buildTrackingCheckpoint("pending", {
            note: tracking_note || undefined,
        });
        const resolvedPaidAt =
            paid_at ? new Date(paid_at) : payment_status === "paid" ? new Date() : null;

        const orderUser = user_id
            ? await User.findByPk(user_id, {
                  attributes: ["full_name", "email", "phone"],
                  transaction,
              })
            : null;

        if (/\bcod\b|cash\s*on\s*delivery/i.test(String(resolvedPaymentMethod || ""))) {
            await transaction.rollback();
            const err = new Error("Cash on Delivery is not available. Please complete payment online.");
            err.status = 400;
            throw err;
        }

        const resolvedGateway =
            payment_record?.gateway ||
            (razorpay_payment_id ? "razorpay" : "online");
        const resolvedGatewayMethod =
            payment_record?.gateway_method ||
            (razorpay_payment_id ? null : String(resolvedPaymentMethod || "online").toLowerCase().slice(0, 50));

        const newOrder = await Order.create(
            {
                user_id,
                order_number: orderNumber,
                order_status: "pending",
                payment_status,
                subtotal: Number(subtotal.toFixed(2)),
                shipping_charge: Number(computedShipping.toFixed(2)),
                discount_amount: Number(Number(resolvedDiscountAmount).toFixed(2)),
                total_amount: Number(totalAmount.toFixed(2)),
                shipping_address,
                shipping_address_id: linkedAddressId,
                shipping_latitude: resolvedLat,
                shipping_longitude: resolvedLng,
                billing_address: billing_address ? String(billing_address).trim() : shipping_address,
                payment_method: resolvedPaymentMethod,
                razorpay_order_id,
                razorpay_payment_id,
                razorpay_signature,
                paid_at: resolvedPaidAt,
                payment_details: payment_details || null,
                courier_partner: "WeaveNest Express",
                current_location: initialCheckpoint.location,
                estimated_delivery: defaultEstimatedDeliveryDate(),
                tracking_history: [initialCheckpoint],
            },
            { transaction }
        );

        const itemsWithOrderId = orderItemsToCreate.map((oi) => ({
            ...oi,
            order_id: newOrder.order_id,
        }));
        await OrderItem.bulkCreate(itemsWithOrderId, { transaction });

        const pr = payment_record || {};
        await Payment.create(
            {
                order_id: newOrder.order_id,
                user_id,
                gateway: resolvedGateway,
                razorpay_order_id: razorpay_order_id || pr.razorpay_order_id || null,
                razorpay_payment_id: razorpay_payment_id || pr.razorpay_payment_id || null,
                razorpay_signature: razorpay_signature || pr.razorpay_signature || null,
                payment_method: resolvedPaymentMethod || "Online",
                gateway_method: resolvedGatewayMethod,
                amount: Number((pr.amount ?? totalAmount).toFixed(2)),
                amount_paise: pr.amount_paise ?? Math.round(totalAmount * 100),
                currency: pr.currency || "INR",
                status:
                    pr.status ||
                    (payment_status === "paid"
                        ? resolvedGateway === "razorpay"
                            ? "captured"
                            : "paid"
                        : payment_status || "pending"),
                vpa: pr.vpa || null,
                bank: pr.bank || null,
                wallet: pr.wallet || null,
                card_network: pr.card_network || null,
                card_last4: pr.card_last4 || null,
                acquirer_rrn: pr.acquirer_rrn || null,
                payer_email: pr.payer_email || orderUser?.email || null,
                payer_contact: pr.payer_contact || orderUser?.phone || null,
                gateway_fee: pr.gateway_fee ?? null,
                gateway_tax: pr.gateway_tax ?? null,
                gateway_response: pr.gateway_response || null,
                paid_at: pr.paid_at || resolvedPaidAt,
            },
            { transaction }
        );

        if (clear_cart) {
            await CartItem.destroy({ where: { user_id }, transaction });
        }

        await transaction.commit();
        const fullOrder = await Order.findByPk(newOrder.order_id, { include: orderIncludes });

        if (orderUser?.email) {
            sendOrderConfirmationEmail({
                to: orderUser.email,
                name: orderUser.full_name,
                order: fullOrder,
            }).catch(() => {});
        }
        sendAdminOrderPaymentEmail({
            eventType: "new_order",
            order: fullOrder,
            user: orderUser,
            payment: {
                amount: fullOrder?.total_amount,
                razorpay_payment_id,
                razorpay_order_id,
            },
        }).catch(() => {});
        if (lowStockProducts.length > 0) {
            sendAdminLowStockAlertEmail({ products: lowStockProducts }).catch(() => {});
        }

        return fullOrder;
    } catch (error) {
        if (!transaction.finished) {
            await transaction.rollback();
        }
        throw error;
    }
};

// POST create order (Checkout)
const createOrder = async (req, res) => {
    try {
        const completedOrder = await placeOrderRecord(req.body || {});
        return res.status(201).json({
            success: true,
            message: "Order placed successfully",
            data: completedOrder,
        });
    } catch (error) {
        console.error("Error creating order:", error);
        const status = error.status || 500;
        return res.status(status).json({
            success: false,
            message: status === 400 ? error.message : "Order creation failed",
            error: error.message,
        });
    }
};

// PATCH - Update order status
const updateOrderStatus = async (req, res) => {
    try {
        const { id } = req.params;
        const { order_status, location, note } = req.body;

        const validStatuses = ["pending", "processing", "shipped", "delivered", "cancelled"];
        if (!order_status || !validStatuses.includes(order_status)) {
            return res.status(400).json({
                success: false,
                message: `Invalid order_status. Must be one of: ${validStatuses.join(", ")}`,
            });
        }

        const order = await Order.findByPk(id);
        if (!order) return res.status(404).json({ success: false, message: "Order not found" });

        const existingHistory = Array.isArray(order.tracking_history) ? order.tracking_history : [];
        const checkpoint = buildTrackingCheckpoint(order_status, { location, note });
        await order.update({
            order_status,
            current_location: checkpoint.location,
            tracking_history: [...existingHistory, checkpoint],
        });

        if (["processing", "shipped", "delivered", "cancelled"].includes(order_status)) {
            User.findByPk(order.user_id, { attributes: ["email", "full_name"] })
                .then((u) => {
                    if (u?.email) {
                        return sendOrderStatusUpdateEmail({
                            to: u.email,
                            name: u.full_name,
                            orderNumber: order.order_number,
                            status: order_status,
                            location: checkpoint.location,
                            note: checkpoint.note,
                        });
                    }
                    return null;
                })
                .catch(() => {});
        }

        return res.status(200).json({ success: true, message: "Order status updated successfully", data: order });
    } catch (error) {
        return res.status(500).json({ success: false, message: "Internal Server Error", error: error.message });
    }
};

// GET /api/orders/track/:orderNumber
const trackOrderByNumber = async (req, res) => {
    try {
        const rawParam = String(req.params.orderNumber || "").trim();
        if (!rawParam) {
            return res.status(400).json({ success: false, message: "Order number is required" });
        }

        const whereClause = /^[1-9]\d*$/.test(rawParam)
            ? { [Op.or]: [{ order_id: rawParam }, { order_number: { [Op.iLike]: rawParam } }] }
            : { order_number: { [Op.iLike]: rawParam } };

        const order = await Order.findOne({
            where: whereClause,
            include: [
                {
                    model: OrderItem,
                    as: "items",
                    include: [
                        {
                            model: Product,
                            as: "product",
                            attributes: ["product_id", "product_name", "sku", "color", "fabric"],
                            include: [
                                {
                                    model: ProductImage,
                                    as: "images",
                                    where: { is_primary: true },
                                    required: false,
                                    attributes: ["image_url"],
                                },
                            ],
                        },
                    ],
                },
            ],
        });

        if (!order) {
            return res.status(404).json({ success: false, message: `Order '${rawParam}' not found` });
        }

        const isOwnerOrAdmin =
            req.user &&
            (String(req.user.role || "").trim().toLowerCase() === "admin" ||
                String(req.user.user_id) === String(order.user_id));

        const history =
            Array.isArray(order.tracking_history) && order.tracking_history.length > 0
                ? order.tracking_history
                : [
                      {
                          ...buildTrackingCheckpoint(order.order_status),
                          timestamp: order.updated_at || order.created_at,
                      },
                  ];

        const payload = {
            order_id: order.order_id,
            order_number: order.order_number,
            order_status: order.order_status,
            payment_status: order.payment_status,
            payment_method: order.payment_method,
            total_amount: order.total_amount,
            courier_partner: order.courier_partner || "WeaveNest Express",
            tracking_number: order.tracking_number || null,
            current_location: order.current_location || "WeaveNest Studio",
            estimated_delivery:
                order.estimated_delivery || defaultEstimatedDeliveryDate(order.created_at),
            tracking_history: history,
            shipping_address: isOwnerOrAdmin ? order.shipping_address : null,
            items: order.items || [],
            created_at: order.created_at,
            updated_at: order.updated_at,
        };

        return res.status(200).json({ success: true, data: payload });
    } catch (error) {
        return res.status(500).json({ success: false, message: "Internal Server Error", error: error.message });
    }
};

// PATCH /api/orders/:id/tracking (Admin)
const updateOrderTracking = async (req, res) => {
    try {
        const { id } = req.params;
        const {
            order_status,
            courier_partner,
            tracking_number,
            current_location,
            estimated_delivery,
            note,
        } = req.body;

        const order = await Order.findByPk(id);
        if (!order) return res.status(404).json({ success: false, message: "Order not found" });

        const validStatuses = ["pending", "processing", "shipped", "delivered", "cancelled"];
        const nextStatus = order_status || order.order_status;
        if (!validStatuses.includes(nextStatus)) {
            return res.status(400).json({
                success: false,
                message: `Invalid order_status. Must be one of: ${validStatuses.join(", ")}`,
            });
        }

        const nextLocation =
            current_location !== undefined
                ? String(current_location || "").trim() || null
                : order.current_location;

        const existingHistory = Array.isArray(order.tracking_history) ? order.tracking_history : [];
        const shouldAppendCheckpoint =
            nextStatus !== order.order_status ||
            (note && String(note).trim()) ||
            (current_location !== undefined && nextLocation !== order.current_location);

        const nextHistory = shouldAppendCheckpoint
            ? [
                  ...existingHistory,
                  buildTrackingCheckpoint(nextStatus, {
                      location: nextLocation,
                      note,
                  }),
              ]
            : existingHistory;

        await order.update({
            order_status: nextStatus,
            courier_partner:
                courier_partner !== undefined
                    ? String(courier_partner || "").trim() || "WeaveNest Express"
                    : order.courier_partner,
            tracking_number:
                tracking_number !== undefined
                    ? String(tracking_number || "").trim() || null
                    : order.tracking_number,
            current_location: nextLocation,
            estimated_delivery:
                estimated_delivery !== undefined
                    ? String(estimated_delivery || "").trim() || null
                    : order.estimated_delivery,
            tracking_history: nextHistory,
        });

        return res.status(200).json({
            success: true,
            message: "Shipment tracking updated successfully",
            data: order,
        });
    } catch (error) {
        return res.status(500).json({ success: false, message: "Internal Server Error", error: error.message });
    }
};

// PATCH - Update payment status
const updatePaymentStatus = async (req, res) => {
    try {
        const { id } = req.params;
        const { payment_status } = req.body;

        const validStatuses = ["pending", "paid", "failed", "refunded"];
        if (!payment_status || !validStatuses.includes(payment_status)) {
            return res.status(400).json({
                success: false,
                message: `Invalid payment_status. Must be one of: ${validStatuses.join(", ")}`,
            });
        }

        const order = await Order.findByPk(id, {
            include: [{ model: User, as: "user", attributes: ["email", "phone"] }],
        });
        if (!order) return res.status(404).json({ success: false, message: "Order not found" });

        const nextPaidAt =
            payment_status === "paid" ? (order.paid_at || new Date()) : order.paid_at;
        await order.update({ payment_status, paid_at: nextPaidAt });

        const existingPayment = await Payment.findOne({
            where: { order_id: order.order_id },
            order: [["created_at", "DESC"]],
        });
        const isCodOrder = /cod|cash\s*on\s*delivery/i.test(String(order.payment_method || ""));
        const resolvedGateway = order.razorpay_payment_id
            ? "razorpay"
            : isCodOrder
            ? "cod"
            : "online";
        const mappedPaymentStatus =
            payment_status === "paid"
                ? resolvedGateway === "razorpay"
                    ? "captured"
                    : "paid"
                : payment_status;

        if (existingPayment) {
            await existingPayment.update({
                status: mappedPaymentStatus,
                paid_at: payment_status === "paid" ? (existingPayment.paid_at || nextPaidAt) : existingPayment.paid_at,
            });
        } else {
            await Payment.create({
                order_id: order.order_id,
                user_id: order.user_id,
                gateway: resolvedGateway,
                razorpay_order_id: order.razorpay_order_id || null,
                razorpay_payment_id: order.razorpay_payment_id || null,
                razorpay_signature: order.razorpay_signature || null,
                payment_method: order.payment_method || "Cash on Delivery",
                gateway_method: isCodOrder ? "cash" : resolvedGateway,
                amount: Number(order.total_amount || 0),
                amount_paise: Math.round(Number(order.total_amount || 0) * 100),
                currency: "INR",
                status: mappedPaymentStatus,
                payer_email: order.user?.email || null,
                payer_contact: order.user?.phone || null,
                paid_at: payment_status === "paid" ? nextPaidAt : null,
            });
        }

        return res.status(200).json({ success: true, message: "Payment status updated successfully", data: order });
    } catch (error) {
        return res.status(500).json({ success: false, message: "Internal Server Error", error: error.message });
    }
};

// PUT - Update order details (e.g. shipping address, notes)
const updateOrder = async (req, res) => {
    try {
        const { id } = req.params;
        const order = await Order.findByPk(id);
        if (!order) return res.status(404).json({ success: false, message: "Order not found" });

        const { shipping_address, payment_method, order_status, payment_status } = req.body;
        await order.update({
            shipping_address: shipping_address !== undefined ? shipping_address : order.shipping_address,
            payment_method: payment_method !== undefined ? payment_method : order.payment_method,
            order_status: order_status !== undefined ? order_status : order.order_status,
            payment_status: payment_status !== undefined ? payment_status : order.payment_status,
        });

        const updated = await Order.findByPk(id, { include: orderIncludes });
        return res.status(200).json({ success: true, message: "Order updated successfully", data: updated });
    } catch (error) {
        return res.status(500).json({ success: false, message: "Internal Server Error", error: error.message });
    }
};

// DELETE - Cancel and delete order by ID
const deleteOrder = async (req, res) => {
    try {
        const { id } = req.params;
        const order = await Order.findByPk(id);
        if (!order) return res.status(404).json({ success: false, message: "Order not found" });

        await order.destroy();
        return res.status(200).json({ success: true, message: "Order deleted successfully", data: { order_id: id } });
    } catch (error) {
        return res.status(500).json({ success: false, message: "Internal Server Error", error: error.message });
    }
};

// DELETE - Delete all orders
const deleteAllOrders = async (req, res) => {
    try {
        const count = await Order.destroy({ where: {} });
        return res.status(200).json({ success: true, message: "All orders deleted successfully", deleted_count: count });
    } catch (error) {
        return res.status(500).json({ success: false, message: "Internal Server Error", error: error.message });
    }
};

const escapeHtml = (val) =>
    String(val ?? "")
        .replace(/&/g, "&amp;")
        .replace(/</g, "&lt;")
        .replace(/>/g, "&gt;")
        .replace(/"/g, "&quot;")
        .replace(/'/g, "&#39;");

const buildInvoicePayload = (order) => {
    const items = Array.isArray(order.items) ? order.items : [];
    const mappedItems = items.map((item, idx) => {
        const qty = Number(item.quantity || 1);
        const unitPrice = Number(item.unit_price || 0);
        const mrp = Number(item.product?.price || unitPrice);
        return {
            sr_no: idx + 1,
            product_id: item.product_id,
            sku: item.product?.sku || `WN-${item.product_id}`,
            product_name: item.product?.product_name || `Product #${item.product_id}`,
            image_url: item.product?.images?.[0]?.image_url || "",
            quantity: qty,
            unit_price: unitPrice,
            mrp_price: mrp > unitPrice ? mrp : unitPrice,
            line_total: Number(item.total_price || unitPrice * qty),
        };
    });

    const subtotal = Number(order.subtotal || order.total_amount || 0);
    const shipping = Number(order.shipping_charge || 0);
    const discount = Number(order.discount_amount || 0);
    const totalAmount = Number(order.total_amount || Math.max(0, subtotal + shipping - discount));

    return {
        invoice_number: `INV-${order.order_number}`,
        invoice_date: order.updated_at || order.created_at,
        order_number: order.order_number,
        order_date: order.created_at,
        order_status: order.order_status,
        payment_method: order.payment_method || "cod",
        payment_status: order.payment_status || "paid",
        razorpay_order_id: order.razorpay_order_id || null,
        razorpay_payment_id: order.razorpay_payment_id || null,
        paid_at: order.paid_at || null,
        payment_details: order.payment_details || null,
        seller: {
            name: "The WeaveNest Atelier",
            address: "Varanasi Handloom Cluster, Uttar Pradesh, India",
            support_email: "care@theweavenest.in",
        },
        customer: {
            name: order.user?.full_name || order.addressRecord?.full_name || "Valued Customer",
            email: order.user?.email || "",
            phone: order.user?.phone || order.addressRecord?.phone || "",
            shipping_address: order.shipping_address || "",
            billing_address: order.billing_address || order.shipping_address || "",
        },
        items: mappedItems,
        totals: {
            subtotal,
            shipping_charge: shipping,
            discount_amount: discount,
            total_amount: totalAmount,
        },
    };
};

const renderInvoiceHtml = (inv) => {
    const fmtDate = (d) => {
        const dt = d ? new Date(d) : new Date();
        return Number.isNaN(dt.getTime())
            ? ""
            : dt.toLocaleDateString("en-IN", { day: "2-digit", month: "short", year: "numeric" });
    };
    const fmtInr = (n) => `&#8377;${Number(n || 0).toLocaleString("en-IN", { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`;
    const itemRows = inv.items
        .map(
            (it) => `<tr>
                <td>${it.sr_no}</td>
                <td>
                  <div style="display:flex;align-items:center;gap:10px;">
                    ${it.image_url ? `<img src="${escapeHtml(it.image_url)}" alt="${escapeHtml(it.product_name)}" style="width:44px;height:50px;object-fit:cover;border-radius:4px;border:1px solid #e2d6c4;flex-shrink:0;" onerror="this.style.display='none'" />` : ""}
                    <div>
                      <strong>${escapeHtml(it.product_name)}</strong><br/>
                      <small>SKU: ${escapeHtml(it.sku)}</small>
                    </div>
                  </div>
                </td>
                <td style="text-align:center;">${it.quantity}</td>
                <td style="text-align:right;">${fmtInr(it.unit_price)}</td>
                <td style="text-align:right;">${fmtInr(it.line_total)}</td>
            </tr>`
        )
        .join("");

    return `<!doctype html>
<html lang="en">
<head>
<meta charset="utf-8"/>
<title>Invoice ${escapeHtml(inv.invoice_number)}</title>
<style>
  body { font-family: Georgia, 'Times New Roman', serif; color: #2b1810; background: #faf6ef; margin: 0; padding: 28px; }
  .inv-box { max-width: 780px; margin: auto; background: #fff; border: 1px solid #e2d6c4; padding: 32px; }
  .inv-head { display: flex; justify-content: space-between; align-items: flex-start; border-bottom: 2px solid #3a1c10; padding-bottom: 16px; margin-bottom: 20px; }
  .inv-brand h1 { margin: 0; font-size: 24px; letter-spacing: 1px; color: #3a1c10; }
  .inv-brand p { margin: 4px 0 0; font-size: 12px; color: #6e5344; font-family: sans-serif; }
  .inv-meta { text-align: right; font-family: sans-serif; font-size: 13px; line-height: 1.6; }
  .inv-parties { display: flex; justify-content: space-between; gap: 24px; margin-bottom: 22px; font-family: sans-serif; font-size: 13px; }
  .inv-parties h3 { margin: 0 0 6px; font-size: 11px; text-transform: uppercase; letter-spacing: 0.08em; color: #7a5c4b; }
  table { width: 100%; border-collapse: collapse; font-family: sans-serif; font-size: 13px; margin-bottom: 20px; }
  th { background: #f4ece0; color: #3a1c10; text-align: left; padding: 10px 12px; border: 1px solid #e2d6c4; }
  td { padding: 10px 12px; border: 1px solid #e2d6c4; vertical-align: top; }
  .inv-totals { width: 300px; margin-left: auto; font-family: sans-serif; font-size: 13px; }
  .inv-totals-row { display: flex; justify-content: space-between; padding: 5px 0; }
  .inv-totals-grand { border-top: 2px solid #3a1c10; margin-top: 6px; padding-top: 8px; font-weight: 700; font-size: 15px; }
  .inv-foot { margin-top: 28px; padding-top: 12px; border-top: 1px solid #e2d6c4; font-family: sans-serif; font-size: 11px; color: #6e5344; text-align: center; }
</style>
</head>
<body>
  <div class="inv-box">
    <div class="inv-head">
      <div class="inv-brand">
        <h1>THE WEAVENEST</h1>
        <p>Tax Invoice / Retail Invoice &bull; ${escapeHtml(inv.seller.address)}</p>
      </div>
      <div class="inv-meta">
        <div><strong>Invoice No:</strong> ${escapeHtml(inv.invoice_number)}</div>
        <div><strong>Invoice Date:</strong> ${fmtDate(inv.invoice_date)}</div>
        <div><strong>Order No:</strong> ${escapeHtml(inv.order_number)}</div>
        <div><strong>Order Date:</strong> ${fmtDate(inv.order_date)}</div>
      </div>
    </div>
    <div class="inv-parties">
      <div>
        <h3>Sold By</h3>
        <strong>${escapeHtml(inv.seller.name)}</strong><br/>
        ${escapeHtml(inv.seller.address)}<br/>
        ${escapeHtml(inv.seller.support_email)}
      </div>
      <div style="max-width: 340px;">
        <h3>Billed &amp; Shipped To</h3>
        <strong>${escapeHtml(inv.customer.name)}</strong><br/>
        ${escapeHtml(inv.customer.shipping_address)}<br/>
        ${inv.customer.phone ? `Phone: ${escapeHtml(inv.customer.phone)}<br/>` : ""}
        ${inv.customer.email ? `Email: ${escapeHtml(inv.customer.email)}` : ""}
      </div>
    </div>
    <table>
      <thead>
        <tr>
          <th style="width:40px;">#</th>
          <th>Product Description</th>
          <th style="width:60px;text-align:center;">Qty</th>
          <th style="width:110px;text-align:right;">Unit Price</th>
          <th style="width:120px;text-align:right;">Total</th>
        </tr>
      </thead>
      <tbody>${itemRows}</tbody>
    </table>
    <div class="inv-totals">
      <div class="inv-totals-row"><span>Subtotal</span><span>${fmtInr(inv.totals.subtotal)}</span></div>
      <div class="inv-totals-row"><span>Shipping &amp; Handling</span><span>${inv.totals.shipping_charge === 0 ? "FREE" : fmtInr(inv.totals.shipping_charge)}</span></div>
      ${inv.totals.discount_amount > 0 ? `<div class="inv-totals-row" style="color:#1f7a3e;"><span>Discount</span><span>-${fmtInr(inv.totals.discount_amount)}</span></div>` : ""}
      <div class="inv-totals-row inv-totals-grand"><span>Grand Total</span><span>${fmtInr(inv.totals.total_amount)}</span></div>
      <div class="inv-totals-row" style="color:#6e5344;font-size:12px;"><span>Payment</span><span>${escapeHtml(String(inv.payment_method).toUpperCase())} (${escapeHtml(inv.payment_status)})</span></div>
      ${inv.razorpay_payment_id ? `<div class="inv-totals-row" style="color:#6e5344;font-size:11px;"><span>Transaction ID</span><span>${escapeHtml(inv.razorpay_payment_id)}</span></div>` : ""}
    </div>
    <div class="inv-foot">This is a computer-generated invoice for your delivered WeaveNest order.</div>
  </div>
</body>
</html>`;
};

// GET /api/orders/:orderNumber/invoice
const getOrderInvoice = async (req, res) => {
    try {
        const rawParam = String(req.params.orderNumber || "").trim();
        if (!rawParam) {
            return res.status(400).json({ success: false, message: "Order number or ID is required" });
        }

        const whereClause = /^[1-9]\d*$/.test(rawParam)
            ? { [Op.or]: [{ order_id: rawParam }, { order_number: { [Op.iLike]: rawParam } }] }
            : { order_number: { [Op.iLike]: rawParam } };

        const order = await Order.findOne({ where: whereClause, include: orderIncludes });
        if (!order) {
            return res.status(404).json({ success: false, message: "Order not found" });
        }

        const isAdmin = String(req.user?.role || "").trim().toLowerCase() === "admin";
        if (!isAdmin && String(req.user?.user_id) !== String(order.user_id)) {
            return res.status(403).json({ success: false, message: "Not authorized to access this invoice" });
        }

        if (String(order.order_status || "").trim().toLowerCase() !== "delivered") {
            return res.status(400).json({
                success: false,
                message: "Invoice is generated only after the order is delivered.",
            });
        }

        const invoice = buildInvoicePayload(order);
        if (String(req.query.format || "").toLowerCase() === "json") {
            return res.status(200).json({ success: true, data: invoice });
        }

        const html = renderInvoiceHtml(invoice);
        if (String(req.query.download || "") === "1") {
            res.setHeader(
                "Content-Disposition",
                `attachment; filename="WeaveNest-Invoice-${order.order_number}.html"`
            );
        }
        res.setHeader("Content-Type", "text/html; charset=utf-8");
        return res.status(200).send(html);
    } catch (error) {
        return res.status(500).json({ success: false, message: "Internal Server Error", error: error.message });
    }
};

module.exports = {
    getAllOrders,
    getUserOrders,
    getOrderById,
    trackOrderByNumber,
    getOrderInvoice,
    placeOrderRecord,
    createOrder,
    updateOrder,
    updateOrderStatus,
    updateOrderTracking,
    updatePaymentStatus,
    deleteOrder,
    deleteAllOrders,
};
