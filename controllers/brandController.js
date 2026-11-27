const { Brand, Product } = require("../model");

// GET - Fetch all brands (supports ?is_active=true/false)
const getAllBrands = async (req, res) => {
    try {
        const { is_active } = req.query;
        const whereClause = {};

        if (is_active !== undefined) {
            whereClause.is_active = is_active === "true";
        }

        const brands = await Brand.findAll({
            where: whereClause,
            order: [["brand_name", "ASC"]],
        });

        return res.status(200).json({
            success: true,
            message: "Brands fetched successfully",
            count: brands.length,
            data: brands,
        });
    } catch (error) {
        console.error("Error fetching brands:", error.message);
        return res.status(500).json({
            success: false,
            message: "Internal Server Error",
            error: error.message,
        });
    }
};

// GET - Fetch single brand by ID (includes its products)
const getBrandById = async (req, res) => {
    try {
        const { id } = req.params;

        if (!/^[1-9]\d*$/.test(id)) {
            return res.status(400).json({
                success: false,
                message: "Invalid brand ID",
            });
        }

        const brand = await Brand.findByPk(id, {
            include: [
                {
                    model: Product,
                    as: "products",
                    attributes: ["product_id", "product_name", "price", "discount_price", "is_active", "stock_quantity"],
                },
            ],
        });

        if (!brand) {
            return res.status(404).json({
                success: false,
                message: "Brand not found",
            });
        }

        return res.status(200).json({
            success: true,
            message: "Brand fetched successfully",
            data: brand,
        });
    } catch (error) {
        console.error("Error fetching brand:", error.message);
        return res.status(500).json({
            success: false,
            message: "Internal Server Error",
            error: error.message,
        });
    }
};

// POST - Create a new brand
const createBrand = async (req, res) => {
    try {
        const { brand_name, description, logo_url, is_active } = req.body;

        if (!brand_name || typeof brand_name !== "string" || !brand_name.trim()) {
            return res.status(400).json({
                success: false,
                message: "brand_name is required and must be a non-empty string",
            });
        }

        const existingBrand = await Brand.findOne({
            where: { brand_name: brand_name.trim() },
        });

        if (existingBrand) {
            return res.status(409).json({
                success: false,
                message: `Brand '${brand_name.trim()}' already exists`,
            });
        }

        const newBrand = await Brand.create({
            brand_name: brand_name.trim(),
            description: description ? description.trim() : null,
            logo_url: logo_url ? logo_url.trim() : null,
            is_active: is_active ?? true,
        });

        return res.status(201).json({
            success: true,
            message: "Brand created successfully",
            data: newBrand,
        });
    } catch (error) {
        console.error("Error creating brand:", error);

        if (error.name === "SequelizeUniqueConstraintError") {
            return res.status(409).json({
                success: false,
                message: "Brand name already exists",
            });
        }

        return res.status(500).json({
            success: false,
            message: "Internal Server Error",
            error: error.message,
        });
    }
};

// PUT - Update a brand
const updateBrand = async (req, res) => {
    try {
        const { id } = req.params;

        if (!/^[1-9]\d*$/.test(id)) {
            return res.status(400).json({
                success: false,
                message: "Invalid brand ID",
            });
        }

        const brand = await Brand.findByPk(id);
        if (!brand) {
            return res.status(404).json({
                success: false,
                message: "Brand not found",
            });
        }

        const { brand_name, description, logo_url, is_active } = req.body;

        if (brand_name && brand_name.trim() !== brand.brand_name) {
            const duplicate = await Brand.findOne({
                where: { brand_name: brand_name.trim() },
            });
            if (duplicate) {
                return res.status(409).json({
                    success: false,
                    message: `Brand '${brand_name.trim()}' already exists`,
                });
            }
        }

        await brand.update({
            brand_name: brand_name !== undefined ? brand_name.trim() : brand.brand_name,
            description: description !== undefined ? (description ? description.trim() : null) : brand.description,
            logo_url: logo_url !== undefined ? (logo_url ? logo_url.trim() : null) : brand.logo_url,
            is_active: is_active !== undefined ? is_active : brand.is_active,
        });

        return res.status(200).json({
            success: true,
            message: "Brand updated successfully",
            data: brand,
        });
    } catch (error) {
        console.error("Error updating brand:", error);

        if (error.name === "SequelizeUniqueConstraintError") {
            return res.status(409).json({
                success: false,
                message: "Brand name already exists",
            });
        }

        return res.status(500).json({
            success: false,
            message: "Internal Server Error",
            error: error.message,
        });
    }
};

// PATCH - Toggle active status
const toggleBrandStatus = async (req, res) => {
    try {
        const { id } = req.params;

        if (!/^[1-9]\d*$/.test(id)) {
            return res.status(400).json({
                success: false,
                message: "Invalid brand ID",
            });
        }

        const brand = await Brand.findByPk(id);
        if (!brand) {
            return res.status(404).json({
                success: false,
                message: "Brand not found",
            });
        }

        await brand.update({ is_active: !brand.is_active });

        return res.status(200).json({
            success: true,
            message: `Brand marked as ${brand.is_active ? "active" : "inactive"} successfully`,
            data: brand,
        });
    } catch (error) {
        console.error("Error toggling brand status:", error.message);
        return res.status(500).json({
            success: false,
            message: "Internal Server Error",
            error: error.message,
        });
    }
};

// DELETE - Delete a brand
const deleteBrand = async (req, res) => {
    try {
        const { id } = req.params;

        if (!/^[1-9]\d*$/.test(id)) {
            return res.status(400).json({
                success: false,
                message: "Invalid brand ID",
            });
        }

        const brand = await Brand.findByPk(id);
        if (!brand) {
            return res.status(404).json({
                success: false,
                message: "Brand not found",
            });
        }

        // Prevent deletion if products exist under this brand
        const productCount = await Product.count({ where: { brand_id: id } });
        if (productCount > 0) {
            return res.status(409).json({
                success: false,
                message: `Cannot delete brand because ${productCount} products are assigned to it. Deactivate the brand instead or reassign the products.`,
            });
        }

        await brand.destroy();

        return res.status(200).json({
            success: true,
            message: "Brand deleted successfully",
            data: { brand_id: id },
        });
    } catch (error) {
        console.error("Error deleting brand:", error);
        return res.status(500).json({
            success: false,
            message: "Internal Server Error",
            error: error.message,
        });
    }
};

// DELETE - Delete all brands
const deleteAllBrands = async (req, res) => {
    try {
        const count = await Brand.destroy({ where: {} });
        return res.status(200).json({
            success: true,
            message: "All brands deleted successfully",
            deleted_count: count,
        });
    } catch (error) {
        console.error("Error deleting all brands:", error);
        if (error.name === "SequelizeForeignKeyConstraintError") {
            return res.status(409).json({
                success: false,
                message: "Cannot delete all brands because products are linked to them",
            });
        }
        return res.status(500).json({
            success: false,
            message: "Internal Server Error",
            error: error.message,
        });
    }
};

module.exports = {
    getAllBrands,
    getBrandById,
    createBrand,
    updateBrand,
    toggleBrandStatus,
    deleteBrand,
    deleteAllBrands,
};
