const { CartItem, Product, ProductImage } = require("../model");

const productInclude = {
    model: Product,
    as: "product",
    attributes: ["product_id", "product_name", "sku", "price", "discount_price", "stock_quantity", "is_active"],
    include: [
        {
            model: ProductImage,
            as: "images",
            where: { is_primary: true },
            required: false,
            attributes: ["image_url", "alt_text"],
        },
    ],
};

// GET user cart with calculation
const getUserCart = async (req, res) => {
    try {
        const { userId } = req.params;

        if (!/^[1-9]\d*$/.test(userId)) {
            return res.status(400).json({ success: false, message: "Invalid user ID" });
        }

        const cartItems = await CartItem.findAll({
            where: { user_id: userId },
            include: [productInclude],
            order: [["added_at", "DESC"]],
        });

        let totalItems = 0;
        let subtotal = 0;

        const formattedItems = cartItems.map((item) => {
            const raw = item.toJSON();
            const unitPrice = raw.product ? Number(raw.product.discount_price ?? raw.product.price) : 0;
            const itemTotal = unitPrice * raw.quantity;

            totalItems += raw.quantity;
            subtotal += itemTotal;

            return {
                ...raw,
                unit_price: unitPrice,
                item_total: Number(itemTotal.toFixed(2)),
            };
        });

        return res.status(200).json({
            success: true,
            message: "Cart fetched successfully",
            summary: {
                total_unique_items: cartItems.length,
                total_quantity: totalItems,
                subtotal: Number(subtotal.toFixed(2)),
            },
            data: formattedItems,
        });
    } catch (error) {
        console.error("Error fetching cart:", error);
        return res.status(500).json({ success: false, message: "Internal Server Error", error: error.message });
    }
};

// POST add item to cart
const addToCart = async (req, res) => {
    try {
        const { user_id, product_id, quantity = 1 } = req.body;

        if (!user_id || !product_id) {
            return res.status(400).json({ success: false, message: "user_id and product_id are required" });
        }

        const qty = parseInt(quantity, 10);
        if (isNaN(qty) || qty <= 0) {
            return res.status(400).json({ success: false, message: "quantity must be at least 1" });
        }

        const product = await Product.findByPk(product_id);
        if (!product || !product.is_active) {
            return res.status(404).json({ success: false, message: "Product not found or inactive" });
        }

        if (product.stock_quantity < qty) {
            return res.status(400).json({
                success: false,
                message: `Only ${product.stock_quantity} units available in stock`,
            });
        }

        let cartItem = await CartItem.findOne({
            where: { user_id, product_id },
        });

        if (cartItem) {
            const newQty = cartItem.quantity + qty;
            if (product.stock_quantity < newQty) {
                return res.status(400).json({
                    success: false,
                    message: `Cannot add more. You have ${cartItem.quantity} in cart and only ${product.stock_quantity} available in stock.`,
                });
            }
            await cartItem.update({ quantity: newQty });
        } else {
            cartItem = await CartItem.create({
                user_id,
                product_id,
                quantity: qty,
            });
        }

        const populatedItem = await CartItem.findByPk(cartItem.cart_item_id, {
            include: [productInclude],
        });

        return res.status(201).json({
            success: true,
            message: "Item added to cart successfully",
            data: populatedItem,
        });
    } catch (error) {
        console.error("Error adding to cart:", error);
        return res.status(500).json({ success: false, message: "Internal Server Error", error: error.message });
    }
};

// PUT update quantity
const updateCartItemQuantity = async (req, res) => {
    try {
        const { id } = req.params;
        const { quantity } = req.body;

        const qty = parseInt(quantity, 10);
        if (isNaN(qty) || qty < 0) {
            return res.status(400).json({ success: false, message: "quantity must be a valid number >= 0" });
        }

        const cartItem = await CartItem.findByPk(id, { include: [productInclude] });
        if (!cartItem) {
            return res.status(404).json({ success: false, message: "Cart item not found" });
        }

        if (qty === 0) {
            await cartItem.destroy();
            return res.status(200).json({ success: true, message: "Item removed from cart" });
        }

        if (cartItem.product && cartItem.product.stock_quantity < qty) {
            return res.status(400).json({
                success: false,
                message: `Only ${cartItem.product.stock_quantity} units available in stock`,
            });
        }

        await cartItem.update({ quantity: qty });

        const raw = cartItem.toJSON();
        const unitPrice = raw.product ? Number(raw.product.discount_price ?? raw.product.price) : 0;
        const itemTotal = unitPrice * qty;

        return res.status(200).json({
            success: true,
            message: "Cart updated successfully",
            data: {
                ...raw,
                unit_price: unitPrice,
                item_total: Number(itemTotal.toFixed(2)),
            },
        });
    } catch (error) {
        return res.status(500).json({ success: false, message: "Internal Server Error", error: error.message });
    }
};

// DELETE remove single item
const removeCartItem = async (req, res) => {
    try {
        const { id } = req.params;
        const cartItem = await CartItem.findByPk(id);
        if (!cartItem) {
            return res.status(404).json({ success: false, message: "Cart item not found" });
        }

        await cartItem.destroy();
        return res.status(200).json({ success: true, message: "Item removed from cart" });
    } catch (error) {
        return res.status(500).json({ success: false, message: "Internal Server Error", error: error.message });
    }
};

// DELETE clear all items for user
const clearUserCart = async (req, res) => {
    try {
        const { userId } = req.params;
        await CartItem.destroy({ where: { user_id: userId } });
        return res.status(200).json({ success: true, message: "User cart cleared successfully" });
    } catch (error) {
        return res.status(500).json({ success: false, message: "Internal Server Error", error: error.message });
    }
};

// GET all cart items across all users (Admin)
const getAllCartItems = async (req, res) => {
    try {
        const cartItems = await CartItem.findAll({ include: [productInclude], order: [["added_at", "DESC"]] });
        return res.status(200).json({ success: true, count: cartItems.length, data: cartItems });
    } catch (error) {
        return res.status(500).json({ success: false, message: "Internal Server Error", error: error.message });
    }
};

// GET cart item by ID
const getCartItemById = async (req, res) => {
    try {
        const { id } = req.params;
        const cartItem = await CartItem.findByPk(id, { include: [productInclude] });
        if (!cartItem) return res.status(404).json({ success: false, message: "Cart item not found" });
        return res.status(200).json({ success: true, data: cartItem });
    } catch (error) {
        return res.status(500).json({ success: false, message: "Internal Server Error", error: error.message });
    }
};

// DELETE all cart items globally
const deleteAllCartItems = async (req, res) => {
    try {
        const count = await CartItem.destroy({ where: {} });
        return res.status(200).json({ success: true, message: "All cart items deleted successfully", deleted_count: count });
    } catch (error) {
        return res.status(500).json({ success: false, message: "Internal Server Error", error: error.message });
    }
};

module.exports = {
    getAllCartItems,
    getCartItemById,
    getUserCart,
    addToCart,
    updateCartItemQuantity,
    removeCartItem,
    clearUserCart,
    deleteAllCartItems,
};
