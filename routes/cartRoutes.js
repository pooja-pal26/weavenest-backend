const express = require("express");
const router = express.Router();
const { attachOptionalUser } = require("../middleware/authMiddleware");

const {
  getAllCartItems,
  getCartItemById,
  getCurrentCart,
  getUserCart,
  addToCart,
  updateCartItemQuantity,
  removeCartItem,
  clearCurrentCart,
  clearUserCart,
  deleteAllCartItems,
} = require("../controllers/cartController");

// Current session or authenticated user's cart
router.get("/current", attachOptionalUser, getCurrentCart);
router.delete("/current", attachOptionalUser, clearCurrentCart);

// GET all cart items (admin)
router.get("/", getAllCartItems);

// GET specific item by ID
router.get("/item/:id", getCartItemById);

// GET user cart by user ID
router.get("/:userId", attachOptionalUser, getUserCart);

// POST add or set item in cart
router.post("/", attachOptionalUser, addToCart);

// PUT update quantity by item ID
router.put("/:id", attachOptionalUser, updateCartItemQuantity);

// DELETE clear all items for a user (must be before /:id)
router.delete("/user/:userId", attachOptionalUser, clearUserCart);

// DELETE remove single item by ID
router.delete("/:id", attachOptionalUser, removeCartItem);

// DELETE all cart items (admin)
router.delete("/", deleteAllCartItems);

module.exports = router;
