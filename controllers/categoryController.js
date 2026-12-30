const { Category, Product } = require("../model");

let banarasiStolesEnsured = false;
async function ensureBanarasiStolesCategory() {
    if (banarasiStolesEnsured) return;
    try {
        await Category.findOrCreate({
            where: { category_name: "Banarasi Stoles" },
            defaults: {
                category_name: "Banarasi Stoles",
                description: "Handwoven Banarasi silk and zari stoles",
                is_active: true,
            },
        });
        banarasiStolesEnsured = true;
    } catch (err) {
        console.warn("ensureBanarasiStolesCategory warning:", err.message);
    }
}

// GET - Fetch all categories (supports ?is_active=true/false)
const getAllCategories = async (req, res) => {
    try {
        await ensureBanarasiStolesCategory();
        const { is_active } = req.query;
        const whereClause = {};

        if (is_active !== undefined) {
            whereClause.is_active = is_active === "true";
        }

        const categories = await Category.findAll({
            where: whereClause,
            order: [["category_name", "ASC"]],
        });

        return res.status(200).json({
            success: true,
            message: "Categories fetched successfully",
            count: categories.length,
            data: categories,
        });
    } catch (error) {
        console.error("Error fetching categories:", error.message);
        return res.status(500).json({
            success: false,
            message: "Internal Server Error",
            error: error.message,
        });
    }
};

// GET - Fetch single category by ID (includes its products)
const getCategoryById = async (req, res) => {
    try {
        const { id } = req.params;

        if (!/^[1-9]\d*$/.test(id)) {
            return res.status(400).json({
                success: false,
                message: "Invalid category ID",
            });
        }

        const category = await Category.findByPk(id, {
            include: [
                {
                    model: Product,
                    as: "products",
                    attributes: ["product_id", "product_name", "price", "discount_price", "is_active", "stock_quantity"],
                },
            ],
        });

        if (!category) {
            return res.status(404).json({
                success: false,
                message: "Category not found",
            });
        }

        return res.status(200).json({
            success: true,
            message: "Category fetched successfully",
            data: category,
        });
    } catch (error) {
        console.error("Error fetching category:", error.message);
        return res.status(500).json({
            success: false,
            message: "Internal Server Error",
            error: error.message,
        });
    }
};

// POST - Create a new category
const createCategory = async (req, res) => {
    try {
        const { category_name, description, image_url, is_active } = req.body;

        if (!category_name || typeof category_name !== "string" || !category_name.trim()) {
            return res.status(400).json({
                success: false,
                message: "category_name is required and must be a non-empty string",
            });
        }

        // Check if category name already exists (case-insensitive check)
        const existingCategory = await Category.findOne({
            where: { category_name: category_name.trim() },
        });

        if (existingCategory) {
            return res.status(409).json({
                success: false,
                message: `Category '${category_name.trim()}' already exists`,
            });
        }

        const newCategory = await Category.create({
            category_name: category_name.trim(),
            description: description ? description.trim() : null,
            image_url: image_url ? String(image_url).trim() : null,
            is_active: is_active ?? true,
        });

        return res.status(201).json({
            success: true,
            message: "Category created successfully",
            data: newCategory,
        });
    } catch (error) {
        console.error("Error creating category:", error);

        if (error.name === "SequelizeUniqueConstraintError") {
            return res.status(409).json({
                success: false,
                message: "Category name already exists",
            });
        }

        return res.status(500).json({
            success: false,
            message: "Internal Server Error",
            error: error.message,
        });
    }
};

// PUT - Update a category
const updateCategory = async (req, res) => {
    try {
        const { id } = req.params;

        if (!/^[1-9]\d*$/.test(id)) {
            return res.status(400).json({
                success: false,
                message: "Invalid category ID",
            });
        }

        const category = await Category.findByPk(id);
        if (!category) {
            return res.status(404).json({
                success: false,
                message: "Category not found",
            });
        }

        const { category_name, description, image_url, is_active } = req.body;

        // If category_name is being changed, check for duplicates
        if (category_name && category_name.trim() !== category.category_name) {
            const duplicate = await Category.findOne({
                where: { category_name: category_name.trim() },
            });
            if (duplicate) {
                return res.status(409).json({
                    success: false,
                    message: `Category '${category_name.trim()}' already exists`,
                });
            }
        }

        await category.update({
            category_name: category_name !== undefined ? category_name.trim() : category.category_name,
            description: description !== undefined ? (description ? description.trim() : null) : category.description,
            image_url: image_url !== undefined ? (image_url ? String(image_url).trim() : null) : category.image_url,
            is_active: is_active !== undefined ? is_active : category.is_active,
        });

        return res.status(200).json({
            success: true,
            message: "Category updated successfully",
            data: category,
        });
    } catch (error) {
        console.error("Error updating category:", error);

        if (error.name === "SequelizeUniqueConstraintError") {
            return res.status(409).json({
                success: false,
                message: "Category name already exists",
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
const toggleCategoryStatus = async (req, res) => {
    try {
        const { id } = req.params;

        if (!/^[1-9]\d*$/.test(id)) {
            return res.status(400).json({
                success: false,
                message: "Invalid category ID",
            });
        }

        const category = await Category.findByPk(id);
        if (!category) {
            return res.status(404).json({
                success: false,
                message: "Category not found",
            });
        }

        await category.update({ is_active: !category.is_active });

        return res.status(200).json({
            success: true,
            message: `Category marked as ${category.is_active ? "active" : "inactive"} successfully`,
            data: category,
        });
    } catch (error) {
        console.error("Error toggling category status:", error.message);
        return res.status(500).json({
            success: false,
            message: "Internal Server Error",
            error: error.message,
        });
    }
};

// DELETE - Delete a category
const deleteCategory = async (req, res) => {
    try {
        const { id } = req.params;

        if (!/^[1-9]\d*$/.test(id)) {
            return res.status(400).json({
                success: false,
                message: "Invalid category ID",
            });
        }

        const category = await Category.findByPk(id);
        if (!category) {
            return res.status(404).json({
                success: false,
                message: "Category not found",
            });
        }

        // Prevent deletion if products exist under this category
        const productCount = await Product.count({ where: { category_id: id } });
        if (productCount > 0) {
            return res.status(409).json({
                success: false,
                message: `Cannot delete category because ${productCount} products are assigned to it. Deactivate the category instead or reassign the products.`,
            });
        }

        await category.destroy();

        return res.status(200).json({
            success: true,
            message: "Category deleted successfully",
            data: { category_id: id },
        });
    } catch (error) {
        console.error("Error deleting category:", error);
        return res.status(500).json({
            success: false,
            message: "Internal Server Error",
            error: error.message,
        });
    }
};

// DELETE - Delete all categories
const deleteAllCategories = async (req, res) => {
    try {
        const count = await Category.destroy({ where: {} });
        return res.status(200).json({
            success: true,
            message: "All categories deleted successfully",
            deleted_count: count,
        });
    } catch (error) {
        console.error("Error deleting all categories:", error);
        if (error.name === "SequelizeForeignKeyConstraintError") {
            return res.status(409).json({
                success: false,
                message: "Cannot delete all categories because products are linked to them",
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
    getAllCategories,
    getCategoryById,
    createCategory,
    updateCategory,
    toggleCategoryStatus,
    deleteCategory,
    deleteAllCategories,
};
