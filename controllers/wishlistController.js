const { Wishlist, Product, ProductImage } = require("../model");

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

// GET user wishlist
const getUserWishlist = async (req, res) => {
    try {
        const { userId } = req.params;

        if (!/^[1-9]\d*$/.test(userId)) {
            return res.status(400).json({ success: false, message: "Invalid user ID" });
        }

        const wishlistItems = await Wishlist.findAll({
            where: { user_id: userId },
            include: [productInclude],
            order: [["created_at", "DESC"]],
        });

        return res.status(200).json({
            success: true,
            count: wishlistItems.length,
            data: wishlistItems,
        });
    } catch (error) {
        return res.status(500).json({ success: false, message: "Internal Server Error", error: error.message });
    }
};

// POST toggle wishlist item
const toggleWishlist = async (req, res) => {
    try {
        const { user_id, product_id } = req.body;
        const isAdmin = String(req.user?.role || "").trim().toLowerCase() === "admin";
        const effectiveUserId = isAdmin ? (user_id || req.user?.user_id) : req.user?.user_id;

        if (!effectiveUserId || !product_id) {
            return res.status(400).json({ success: false, message: "user_id and product_id are required" });
        }

        const product = await Product.findByPk(product_id);
        if (!product) {
            return res.status(404).json({ success: false, message: "Product not found" });
        }

        const existing = await Wishlist.findOne({ where: { user_id: effectiveUserId, product_id } });

        if (existing) {
            await existing.destroy();
            return res.status(200).json({
                success: true,
                is_in_wishlist: false,
                message: "Product removed from wishlist",
            });
        }

        const newItem = await Wishlist.create({ user_id: effectiveUserId, product_id });
        const populatedItem = await Wishlist.findByPk(newItem.wishlist_id, {
            include: [productInclude],
        });

        return res.status(201).json({
            success: true,
            is_in_wishlist: true,
            message: "Product added to wishlist",
            data: populatedItem,
        });
    } catch (error) {
        return res.status(500).json({ success: false, message: "Internal Server Error", error: error.message });
    }
};

// DELETE remove item by ID
const removeWishlistItem = async (req, res) => {
    try {
        const { id } = req.params;
        const item = await Wishlist.findByPk(id);
        if (!item) {
            return res.status(404).json({ success: false, message: "Wishlist item not found" });
        }

        const isAdmin = String(req.user?.role || "").trim().toLowerCase() === "admin";
        if (!isAdmin && Number(item.user_id) !== Number(req.user?.user_id)) {
            return res.status(403).json({ success: false, message: "Access denied" });
        }

        await item.destroy();
        return res.status(200).json({ success: true, message: "Item removed from wishlist", data: { wishlist_id: id } });
    } catch (error) {
        return res.status(500).json({ success: false, message: "Internal Server Error", error: error.message });
    }
};

// GET all wishlist items across all users (Admin)
const getAllWishlists = async (req, res) => {
    try {
        const items = await Wishlist.findAll({ include: [productInclude], order: [["created_at", "DESC"]] });
        return res.status(200).json({ success: true, count: items.length, data: items });
    } catch (error) {
        return res.status(500).json({ success: false, message: "Internal Server Error", error: error.message });
    }
};

// GET wishlist item by ID
const getWishlistItemById = async (req, res) => {
    try {
        const { id } = req.params;
        const item = await Wishlist.findByPk(id, { include: [productInclude] });
        if (!item) return res.status(404).json({ success: false, message: "Wishlist item not found" });
        return res.status(200).json({ success: true, data: item });
    } catch (error) {
        return res.status(500).json({ success: false, message: "Internal Server Error", error: error.message });
    }
};

// DELETE all wishlist items globally
const deleteAllWishlistItems = async (req, res) => {
    try {
        const count = await Wishlist.destroy({ where: {} });
        return res.status(200).json({ success: true, message: "All wishlist items deleted successfully", deleted_count: count });
    } catch (error) {
        return res.status(500).json({ success: false, message: "Internal Server Error", error: error.message });
    }
};

module.exports = {
    getAllWishlists,
    getWishlistItemById,
    getUserWishlist,
    toggleWishlist,
    removeWishlistItem,
    deleteAllWishlistItems,
};
