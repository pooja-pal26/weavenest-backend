const express = require("express");
const router = express.Router();

const {
    getAllCategories,
    getCategoryById,
    createCategory,
    updateCategory,
    toggleCategoryStatus,
    deleteCategory,
    deleteAllCategories,
} = require("../controllers/categoryController");

// GET all categories (supports ?is_active=true/false)
router.get("/", getAllCategories);

// GET single category by ID (includes its products)
router.get("/:id", getCategoryById);

// POST create a new category
router.post("/", createCategory);

// PUT update category by ID
router.put("/:id", updateCategory);

// PATCH toggle category active/inactive status
router.patch("/:id/status", toggleCategoryStatus);

// DELETE category by ID
router.delete("/:id", deleteCategory);

// DELETE all categories
router.delete("/", deleteAllCategories);

module.exports = router;
