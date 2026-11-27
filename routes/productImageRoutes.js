const express = require("express");
const router = express.Router();
const upload = require("../middleware/uploadMiddleware");

const {
    getAllImages,
    getProductImages,
    getImageById,
    addProductImage,
    setPrimaryImage,
    updateProductImage,
    deleteProductImage,
    deleteAllImages,
    deleteProductImagesByProduct,
} = require("../controllers/productImageController");

// Product-specific gallery
router.get("/products/:productId/images", getProductImages);
router.post("/products/:productId/images", upload.single("image"), addProductImage);
router.delete("/products/:productId/images", deleteProductImagesByProduct);

// Global & ID-specific image routes
router.get("/images", getAllImages);
router.get("/images/:id", getImageById);
router.put("/images/:id", updateProductImage);
router.patch("/images/:id/primary", setPrimaryImage);
router.delete("/images/:id", deleteProductImage);
router.delete("/images", deleteAllImages);

module.exports = router;
