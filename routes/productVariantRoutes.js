const express = require("express");
const router = express.Router();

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
router.post("/products/:productId/variants", createProductVariant);
router.delete("/products/:productId/variants", deleteProductVariantsByProduct);

// Global & ID-specific variant routes
router.get("/variants", getAllVariants);
router.get("/variants/:id", getVariantById);
router.put("/variants/:id", updateProductVariant);
router.delete("/variants/:id", deleteProductVariant);
router.delete("/variants", deleteAllVariants);

module.exports = router;
