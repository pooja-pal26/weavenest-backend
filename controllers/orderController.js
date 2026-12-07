const { Op } = require("sequelize");
const {
    sequelize,
    Order,
    OrderItem,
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
                attributes: ["product_id", "product_name", "sku"],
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

// GET order by ID
const getOrderById = async (req, res) => {
    try {
        const { id } = req.params;
        const order = await Order.findByPk(id, { include: orderIncludes });

        if (!order) return res.status(404).json({ success: false, message: "Order not found" });

        return res.status(200).json({ success: true, data: order });
    } catch (error) {
        return res.status(500).json({ success: false, message: "Internal Server Error", error: error.message });
    }
};

// POST create order (Checkout)
const createOrder = async (req, res) => {
    const transaction = await sequelize.transaction();
    try {
        const {
            user_id,
            shipping_address,
            shipping_address_id,
            shipping_latitude,
            shipping_longitude,
            billing_address,
            payment_method,
            shipping_charge = 0,
            discount_amount = 0,
            items, // Array of { product_id, quantity }
            clear_cart = true,
        } = req.body;

        if (!user_id || !shipping_address || !items || !Array.isArray(items) || items.length === 0) {
            await transaction.rollback();
            return res.status(400).json({
                success: false,
                message: "user_id, shipping_address, and a non-empty items array are required",
            });
        }

        // Validate stock and compute item totals
        let subtotal = 0;
        const orderItemsToCreate = [];

        for (const item of items) {
            const product = await Product.findByPk(item.product_id, { transaction });
            if (!product || !product.is_active) {
                await transaction.rollback();
                return res.status(400).json({
                    success: false,
                    message: `Product with ID ${item.product_id} is not available`,
                });
            }

            const itemQty = 1;
            if (product.stock_quantity < itemQty) {
                await transaction.rollback();
                return res.status(400).json({
                    success: false,
                    message: `Insufficient stock for product '${product.product_name}'. Requested: ${itemQty}, Available: ${product.stock_quantity}`,
                });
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

            // Decrement common product stock
            await product.update(
                { stock_quantity: product.stock_quantity - itemQty },
                { transaction }
            );
        }

        const checkoutCfg = await CheckoutConfig.findOne({
            where: { is_active: true },
            order: [["updated_at", "DESC"], ["config_id", "ASC"]],
            transaction,
        });

        const freeShippingThreshold = checkoutCfg ? Number(checkoutCfg.free_shipping_threshold || 0) : 0;
        const standardShippingFee = checkoutCfg ? Number(checkoutCfg.standard_shipping_fee || 0) : 0;
        const computedShipping =
            checkoutCfg
                ? (subtotal >= freeShippingThreshold ? 0 : standardShippingFee)
                : Number(shipping_charge || 0);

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

        const totalAmount = Math.max(0, subtotal + computedShipping - Number(discount_amount));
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

        // Create Order
        const initialCheckpoint = buildTrackingCheckpoint("pending");
        const newOrder = await Order.create(
            {
                user_id,
                order_number: orderNumber,
                order_status: "pending",
                payment_status: "pending",
                subtotal: Number(subtotal.toFixed(2)),
                shipping_charge: Number(computedShipping.toFixed(2)),
                discount_amount: Number(Number(discount_amount).toFixed(2)),
                total_amount: Number(totalAmount.toFixed(2)),
                shipping_address,
                shipping_address_id: linkedAddressId,
                shipping_latitude: resolvedLat,
                shipping_longitude: resolvedLng,
                billing_address: billing_address ? String(billing_address).trim() : shipping_address,
                payment_method: resolvedPaymentMethod,
                courier_partner: "WeaveNest Express",
                current_location: initialCheckpoint.location,
                estimated_delivery: defaultEstimatedDeliveryDate(),
                tracking_history: [initialCheckpoint],
            },
            { transaction }
        );

        // Create Order Items
        const itemsWithOrderId = orderItemsToCreate.map((oi) => ({
            ...oi,
            order_id: newOrder.order_id,
        }));
        await OrderItem.bulkCreate(itemsWithOrderId, { transaction });

        // Optionally clear user's cart items
        if (clear_cart) {
            await CartItem.destroy({ where: { user_id }, transaction });
        }

        await transaction.commit();

        // Fetch completed order with full details
        const completedOrder = await Order.findByPk(newOrder.order_id, { include: orderIncludes });

        return res.status(201).json({
            success: true,
            message: "Order placed successfully",
            data: completedOrder,
        });
    } catch (error) {
        await transaction.rollback();
        console.error("Error creating order:", error);
        return res.status(500).json({ success: false, message: "Order creation failed", error: error.message });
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

        const order = await Order.findByPk(id);
        if (!order) return res.status(404).json({ success: false, message: "Order not found" });

        await order.update({ payment_status });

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

module.exports = {
    getAllOrders,
    getUserOrders,
    getOrderById,
    trackOrderByNumber,
    createOrder,
    updateOrder,
    updateOrderStatus,
    updateOrderTracking,
    updatePaymentStatus,
    deleteOrder,
    deleteAllOrders,
};
