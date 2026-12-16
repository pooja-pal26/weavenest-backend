const express = require("express");
const router = express.Router();
const { protect } = require("../middleware/authMiddleware");
const { isAdmin, requireSelfOrAdmin } = require("../middleware/roleMiddleware");

const {
    getAllWishlists,
    getWishlistItemById,
    getUserWishlist,
    toggleWishlist,
    removeWishlistItem,
    deleteAllWishlistItems,
} = require("../controllers/wishlistController");

// GET all wishlist items (admin)
router.get("/", protect, isAdmin, getAllWishlists);

// GET specific wishlist item by ID (admin)
router.get("/item/:id", protect, isAdmin, getWishlistItemById);

// GET user wishlist by user ID (owner or admin)
router.get("/:userId", protect, requireSelfOrAdmin("userId"), getUserWishlist);

// POST toggle item in wishlist (authenticated)
router.post("/", protect, toggleWishlist);

// DELETE remove single item by ID (authenticated)
router.delete("/:id", protect, removeWishlistItem);

// DELETE all wishlist items (admin)
router.delete("/", protect, isAdmin, deleteAllWishlistItems);

module.exports = router;
