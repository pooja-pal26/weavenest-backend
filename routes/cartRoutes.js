const express = require("express");
const router = express.Router();
const { protect, attachOptionalUser } = require("../middleware/authMiddleware");
const { isAdmin, requireSelfOrAdmin } = require("../middleware/roleMiddleware");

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
router.get("/", protect, isAdmin, getAllCartItems);

// GET specific item by ID (admin)
router.get("/item/:id", protect, isAdmin, getCartItemById);

// GET user cart by user ID (owner or admin)
router.get("/:userId", protect, requireSelfOrAdmin("userId"), getUserCart);

// POST add or set item in cart
router.post("/", attachOptionalUser, addToCart);

// PUT update quantity by item ID
router.put("/:id", attachOptionalUser, updateCartItemQuantity);

// DELETE clear all items for a user (owner or admin, must be before /:id)
router.delete("/user/:userId", protect, requireSelfOrAdmin("userId"), clearUserCart);

// DELETE remove single item by ID
router.delete("/:id", attachOptionalUser, removeCartItem);

// DELETE all cart items (admin)
router.delete("/", protect, isAdmin, deleteAllCartItems);

module.exports = router;
