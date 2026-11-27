const { ProductVariant, Product, Color, Size } = require("../model");

const variantIncludes = [
    { model: Color, as: "color", attributes: ["color_id", "color_name", "color_code"] },
    { model: Size, as: "size", attributes: ["size_id", "size_name", "size_code"] },
];

// GET all variants for a product
const getProductVariants = async (req, res) => {
    try {
        const { productId } = req.params;
        const variants = await ProductVariant.findAll({
            where: { product_id: productId },
            include: variantIncludes,
            order: [["variant_id", "ASC"]],
        });
        return res.status(200).json({ success: true, count: variants.length, data: variants });
    } catch (error) {
        return res.status(500).json({ success: false, message: "Internal Server Error", error: error.message });
    }
};

// GET single variant by ID
const getVariantById = async (req, res) => {
    try {
        const { id } = req.params;
        const variant = await ProductVariant.findByPk(id, { include: variantIncludes });
        if (!variant) return res.status(404).json({ success: false, message: "Variant not found" });
        return res.status(200).json({ success: true, data: variant });
    } catch (error) {
        return res.status(500).json({ success: false, message: "Internal Server Error", error: error.message });
    }
};

// POST create variant for a product
const createProductVariant = async (req, res) => {
    try {
        const { productId } = req.params;
        const { color_id, size_id, sku, stock_quantity, is_active } = req.body;

        const product = await Product.findByPk(productId);
        if (!product) return res.status(404).json({ success: false, message: "Product not found" });

        const newVariant = await ProductVariant.create({
            product_id: productId,
            color_id: color_id || null,
            size_id: size_id || null,
            sku: sku ? sku.trim().toUpperCase() : null,
            stock_quantity: stock_quantity !== undefined ? parseInt(stock_quantity, 10) : 0,
            is_active: is_active ?? true,
        });

        const populated = await ProductVariant.findByPk(newVariant.variant_id, { include: variantIncludes });
        return res.status(201).json({ success: true, message: "Variant created successfully", data: populated });
    } catch (error) {
        if (error.name === "SequelizeUniqueConstraintError") {
            return res.status(409).json({ success: false, message: "Variant SKU already exists" });
        }
        return res.status(500).json({ success: false, message: "Internal Server Error", error: error.message });
    }
};

// PUT update variant by ID
const updateProductVariant = async (req, res) => {
    try {
        const { id } = req.params;
        const variant = await ProductVariant.findByPk(id);
        if (!variant) return res.status(404).json({ success: false, message: "Variant not found" });

        const { color_id, size_id, sku, stock_quantity, is_active } = req.body;
        await variant.update({
            color_id: color_id !== undefined ? color_id : variant.color_id,
            size_id: size_id !== undefined ? size_id : variant.size_id,
            sku: sku !== undefined ? sku.trim().toUpperCase() : variant.sku,
            stock_quantity: stock_quantity !== undefined ? parseInt(stock_quantity, 10) : variant.stock_quantity,
            is_active: is_active !== undefined ? is_active : variant.is_active,
        });

        const updated = await ProductVariant.findByPk(id, { include: variantIncludes });
        return res.status(200).json({ success: true, message: "Variant updated successfully", data: updated });
    } catch (error) {
        return res.status(500).json({ success: false, message: "Internal Server Error", error: error.message });
    }
};

// DELETE variant by ID
const deleteProductVariant = async (req, res) => {
    try {
        const { id } = req.params;
        const variant = await ProductVariant.findByPk(id);
        if (!variant) return res.status(404).json({ success: false, message: "Variant not found" });

        await variant.destroy();
        return res.status(200).json({ success: true, message: "Variant deleted successfully", data: { variant_id: id } });
    } catch (error) {
        return res.status(500).json({ success: false, message: "Internal Server Error", error: error.message });
    }
};

// GET all variants across all products
const getAllVariants = async (req, res) => {
    try {
        const variants = await ProductVariant.findAll({ include: variantIncludes, order: [["created_at", "DESC"]] });
        return res.status(200).json({ success: true, count: variants.length, data: variants });
    } catch (error) {
        return res.status(500).json({ success: false, message: "Internal Server Error", error: error.message });
    }
};

// DELETE all variants
const deleteAllVariants = async (req, res) => {
    try {
        const count = await ProductVariant.destroy({ where: {} });
        return res.status(200).json({ success: true, message: "All variants deleted successfully", deleted_count: count });
    } catch (error) {
        return res.status(500).json({ success: false, message: "Internal Server Error", error: error.message });
    }
};

// DELETE all variants for a specific product
const deleteProductVariantsByProduct = async (req, res) => {
    try {
        const { productId } = req.params;
        const count = await ProductVariant.destroy({ where: { product_id: productId } });
        return res.status(200).json({ success: true, message: `All variants for product ${productId} deleted`, deleted_count: count });
    } catch (error) {
        return res.status(500).json({ success: false, message: "Internal Server Error", error: error.message });
    }
};

module.exports = {
    getAllVariants,
    getProductVariants,
    getVariantById,
    createProductVariant,
    updateProductVariant,
    deleteProductVariant,
    deleteAllVariants,
    deleteProductVariantsByProduct,
};
