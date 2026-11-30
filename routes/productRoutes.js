const express = require("express");
const router = express.Router();
const { protect } = require("../middleware/authMiddleware");
const { isAdmin } = require("../middleware/roleMiddleware");

const {
    getAllProducts,
    getProductById,
    createProduct,
    updateProduct,
    toggleProductStatus,
    deleteProduct,
    deleteAllProducts,
} = require("../controllers/productController");

router.get("/", getAllProducts);
router.get("/:id", getProductById);
router.post("/", protect, isAdmin, createProduct);
router.put("/:id", protect, isAdmin, updateProduct);
router.patch("/:id/status", protect, isAdmin, toggleProductStatus);
router.delete("/:id", protect, isAdmin, deleteProduct);
router.delete("/", protect, isAdmin, deleteAllProducts);

module.exports = router;
