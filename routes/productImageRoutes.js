const express = require("express");
const router = express.Router();
const upload = require("../middleware/uploadMiddleware");
const { protect } = require("../middleware/authMiddleware");
const { isAdmin } = require("../middleware/roleMiddleware");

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

// Public product gallery reads
router.get("/products/:productId/images", getProductImages);
router.get("/images", getAllImages);
router.get("/images/:id", getImageById);

// Admin-protected product image mutations
router.post("/products/:productId/images", protect, isAdmin, upload.single("image"), addProductImage);
router.delete("/products/:productId/images", protect, isAdmin, deleteProductImagesByProduct);
router.put("/images/:id", protect, isAdmin, updateProductImage);
router.patch("/images/:id/primary", protect, isAdmin, setPrimaryImage);
router.delete("/images/:id", protect, isAdmin, deleteProductImage);
router.delete("/images", protect, isAdmin, deleteAllImages);

module.exports = router;
