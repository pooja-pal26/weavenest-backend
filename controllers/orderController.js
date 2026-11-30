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
        const { order_status } = req.body;

        const validStatuses = ["pending", "processing", "shipped", "delivered", "cancelled"];
        if (!order_status || !validStatuses.includes(order_status)) {
            return res.status(400).json({
                success: false,
                message: `Invalid order_status. Must be one of: ${validStatuses.join(", ")}`,
            });
        }

        const order = await Order.findByPk(id);
        if (!order) return res.status(404).json({ success: false, message: "Order not found" });

        await order.update({ order_status });

        return res.status(200).json({ success: true, message: "Order status updated successfully", data: order });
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
    createOrder,
    updateOrder,
    updateOrderStatus,
    updatePaymentStatus,
    deleteOrder,
    deleteAllOrders,
};
