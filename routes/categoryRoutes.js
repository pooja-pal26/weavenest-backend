const express = require("express");
const router = express.Router();
const { protect } = require("../middleware/authMiddleware");
const { isAdmin } = require("../middleware/roleMiddleware");

const {
    getAllCategories,
    getCategoryById,
    createCategory,
    updateCategory,
    toggleCategoryStatus,
    deleteCategory,
    deleteAllCategories,
} = require("../controllers/categoryController");

// Public storefront category reads
router.get("/", getAllCategories);
router.get("/:id", getCategoryById);

// Admin-protected category mutations
router.post("/", protect, isAdmin, createCategory);
router.put("/:id", protect, isAdmin, updateCategory);
router.patch("/:id/status", protect, isAdmin, toggleCategoryStatus);
router.delete("/:id", protect, isAdmin, deleteCategory);
router.delete("/", protect, isAdmin, deleteAllCategories);

module.exports = router;
