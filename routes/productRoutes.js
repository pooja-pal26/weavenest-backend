const express = require("express");
const router = express.Router();

const {
    getAllProducts,
    getProductById,
    createProduct,
    updateProduct,
    toggleProductStatus,
    deleteProduct,
    deleteAllProducts,
} = require("../controllers/productController");

// GET all products (supports search, category, brand, price filters, sorting, and pagination)
router.get("/", getAllProducts);

// GET single product by ID (includes variants, colors, sizes, reviews, images)
router.get("/:id", getProductById);

// POST create a new product
router.post("/", createProduct);

// PUT update product by ID
router.put("/:id", updateProduct);

// PATCH toggle product active/inactive status
router.patch("/:id/status", toggleProductStatus);

// DELETE product by ID
router.delete("/:id", deleteProduct);

// DELETE all products
router.delete("/", deleteAllProducts);

module.exports = router;
