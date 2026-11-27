const express = require("express");
const router = express.Router();

const {
    getAllWishlists,
    getWishlistItemById,
    getUserWishlist,
    toggleWishlist,
    removeWishlistItem,
    deleteAllWishlistItems,
} = require("../controllers/wishlistController");

// GET all wishlist items (admin)
router.get("/", getAllWishlists);

// GET specific wishlist item by ID
router.get("/item/:id", getWishlistItemById);

// GET user wishlist by user ID
router.get("/:userId", getUserWishlist);

// POST toggle item in wishlist
router.post("/", toggleWishlist);

// DELETE remove single item by ID
router.delete("/:id", removeWishlistItem);

// DELETE all wishlist items (admin)
router.delete("/", deleteAllWishlistItems);

module.exports = router;
