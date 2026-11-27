const express = require("express");
const router = express.Router();

const {
    getAllCartItems,
    getCartItemById,
    getUserCart,
    addToCart,
    updateCartItemQuantity,
    removeCartItem,
    clearUserCart,
    deleteAllCartItems,
} = require("../controllers/cartController");

// GET all cart items (admin)
router.get("/", getAllCartItems);

// GET specific item by ID
router.get("/item/:id", getCartItemById);

// GET user cart by user ID
router.get("/:userId", getUserCart);

// POST add item to cart
router.post("/", addToCart);

// PUT update quantity by item ID
router.put("/:id", updateCartItemQuantity);

// DELETE remove single item by ID
router.delete("/:id", removeCartItem);

// DELETE clear all items for a user
router.delete("/user/:userId", clearUserCart);

// DELETE all cart items (admin)
router.delete("/", deleteAllCartItems);

module.exports = router;
