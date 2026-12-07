const { Op } = require("sequelize");
const { ProductImage, Product } = require("../model");

// GET all images for a product
const getProductImages = async (req, res) => {
    try {
        const { productId } = req.params;
        const images = await ProductImage.findAll({
            where: { product_id: productId },
            order: [["display_order", "ASC"]],
        });
        return res.status(200).json({ success: true, count: images.length, data: images });
    } catch (error) {
        return res.status(500).json({ success: false, message: "Internal Server Error", error: error.message });
    }
};

// GET image by ID
const getImageById = async (req, res) => {
    try {
        const { id } = req.params;
        const image = await ProductImage.findByPk(id);
        if (!image) return res.status(404).json({ success: false, message: "Image not found" });
        return res.status(200).json({ success: true, data: image });
    } catch (error) {
        return res.status(500).json({ success: false, message: "Internal Server Error", error: error.message });
    }
};

// POST add image to a product (supports both direct file upload & image_url)
const addProductImage = async (req, res) => {
    try {
        const { productId } = req.params;
        let { image_url, alt_text, display_order, is_primary } = req.body;

        // If file was uploaded via multipart/form-data, use its generated public URL
        if (req.file) {
            image_url = `${req.protocol}://${req.get("host")}/uploads/${req.file.filename}`;
        }

        if (!image_url || !image_url.trim()) {
            return res.status(400).json({ success: false, message: "image_url or uploaded image file is required" });
        }

        const product = await Product.findByPk(productId);
        if (!product) return res.status(404).json({ success: false, message: "Product not found" });

        const normalizedUrl = image_url.trim();
        const duplicateImage = await ProductImage.findOne({
            where: { product_id: productId, image_url: normalizedUrl },
        });
        if (duplicateImage) {
            return res.status(409).json({
                success: false,
                message: "This image URL is already attached to the product",
            });
        }

        const existingCount = await ProductImage.count({ where: { product_id: productId } });
        const wantsPrimary = is_primary === true || is_primary === "true" || existingCount === 0;

        // If is_primary is true, unset previous primary image
        if (wantsPrimary) {
            await ProductImage.update({ is_primary: false }, { where: { product_id: productId } });
        }

        const newImage = await ProductImage.create({
            product_id: productId,
            image_url: normalizedUrl,
            alt_text: alt_text ? alt_text.trim() : null,
            display_order: display_order || (existingCount + 1),
            is_primary: wantsPrimary,
        });

        return res.status(201).json({ success: true, message: "Image added successfully", data: newImage });
    } catch (error) {
        return res.status(500).json({ success: false, message: "Internal Server Error", error: error.message });
    }
};

// PATCH set image as primary thumbnail
const setPrimaryImage = async (req, res) => {
    try {
        const { id } = req.params;
        const image = await ProductImage.findByPk(id);
        if (!image) return res.status(404).json({ success: false, message: "Image not found" });

        await ProductImage.update({ is_primary: false }, { where: { product_id: image.product_id } });
        await image.update({ is_primary: true });

        return res.status(200).json({ success: true, message: "Image set as primary successfully", data: image });
    } catch (error) {
        return res.status(500).json({ success: false, message: "Internal Server Error", error: error.message });
    }
};

// PUT update image details
const updateProductImage = async (req, res) => {
    try {
        const { id } = req.params;
        const image = await ProductImage.findByPk(id);
        if (!image) return res.status(404).json({ success: false, message: "Image not found" });

        const { image_url, alt_text, display_order, is_primary } = req.body;

        const wantsPrimary = is_primary === true || is_primary === "true";
        if (wantsPrimary) {
            await ProductImage.update({ is_primary: false }, { where: { product_id: image.product_id } });
        }

        const nextUrl = image_url !== undefined ? image_url.trim() : image.image_url;
        if (!nextUrl) {
            return res.status(400).json({ success: false, message: "image_url cannot be empty" });
        }

        if (image_url !== undefined && nextUrl !== image.image_url) {
            const duplicateImage = await ProductImage.findOne({
                where: {
                    product_id: image.product_id,
                    image_url: nextUrl,
                    image_id: { [Op.ne]: image.image_id },
                },
            });
            if (duplicateImage) {
                return res.status(409).json({
                    success: false,
                    message: "This image URL is already attached to the product",
                });
            }
        }

        await image.update({
            image_url: nextUrl,
            alt_text: alt_text !== undefined ? (alt_text ? alt_text.trim() : null) : image.alt_text,
            display_order: display_order !== undefined ? display_order : image.display_order,
            is_primary: is_primary !== undefined ? wantsPrimary : image.is_primary,
        });

        return res.status(200).json({ success: true, message: "Image updated successfully", data: image });
    } catch (error) {
        return res.status(500).json({ success: false, message: "Internal Server Error", error: error.message });
    }
};

// DELETE image
const deleteProductImage = async (req, res) => {
    try {
        const { id } = req.params;
        const image = await ProductImage.findByPk(id);
        if (!image) return res.status(404).json({ success: false, message: "Image not found" });

        const [product, remainingImages] = await Promise.all([
            Product.findByPk(image.product_id),
            ProductImage.findAll({
                where: {
                    product_id: image.product_id,
                    image_id: { [Op.ne]: image.image_id },
                },
                order: [
                    ["display_order", "ASC"],
                    ["image_id", "ASC"],
                ],
            }),
        ]);

        if (product && product.is_active && remainingImages.length === 0) {
            return res.status(400).json({
                success: false,
                message: "Cannot delete the only image of an active product",
            });
        }

        await image.destroy();

        if (image.is_primary && remainingImages.length > 0 && !remainingImages.some((img) => img.is_primary)) {
            await remainingImages[0].update({ is_primary: true });
        }

        return res.status(200).json({ success: true, message: "Image deleted successfully", data: { image_id: id } });
    } catch (error) {
        return res.status(500).json({ success: false, message: "Internal Server Error", error: error.message });
    }
};

// GET all images across all products
const getAllImages = async (req, res) => {
    try {
        const images = await ProductImage.findAll({ order: [["created_at", "DESC"]] });
        return res.status(200).json({ success: true, count: images.length, data: images });
    } catch (error) {
        return res.status(500).json({ success: false, message: "Internal Server Error", error: error.message });
    }
};

// DELETE all images
const deleteAllImages = async (req, res) => {
    try {
        const count = await ProductImage.destroy({ where: {} });
        return res.status(200).json({ success: true, message: "All product images deleted successfully", deleted_count: count });
    } catch (error) {
        return res.status(500).json({ success: false, message: "Internal Server Error", error: error.message });
    }
};

// DELETE all images for a specific product
const deleteProductImagesByProduct = async (req, res) => {
    try {
        const { productId } = req.params;
        const count = await ProductImage.destroy({ where: { product_id: productId } });
        return res.status(200).json({ success: true, message: `All images for product ${productId} deleted`, deleted_count: count });
    } catch (error) {
        return res.status(500).json({ success: false, message: "Internal Server Error", error: error.message });
    }
};

module.exports = {
    getAllImages,
    getProductImages,
    getImageById,
    addProductImage,
    setPrimaryImage,
    updateProductImage,
    deleteProductImage,
    deleteAllImages,
    deleteProductImagesByProduct,
};
