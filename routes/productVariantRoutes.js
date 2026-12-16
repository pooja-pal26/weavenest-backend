const express = require("express");
const router = express.Router();
const { protect } = require("../middleware/authMiddleware");
const { isAdmin } = require("../middleware/roleMiddleware");

const {
    getAllVariants,
    getProductVariants,
    getVariantById,
    createProductVariant,
    updateProductVariant,
    deleteProductVariant,
    deleteAllVariants,
    deleteProductVariantsByProduct,
} = require("../controllers/productVariantController");

// Product-specific variants
router.get("/products/:productId/variants", getProductVariants);
router.post("/products/:productId/variants", protect, isAdmin, createProductVariant);
router.delete("/products/:productId/variants", protect, isAdmin, deleteProductVariantsByProduct);

// Global & ID-specific variant routes
router.get("/variants", getAllVariants);
router.get("/variants/:id", getVariantById);
router.put("/variants/:id", protect, isAdmin, updateProductVariant);
router.delete("/variants/:id", protect, isAdmin, deleteProductVariant);
router.delete("/variants", protect, isAdmin, deleteAllVariants);

module.exports = router;
