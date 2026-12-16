const express = require("express");
const router = express.Router();
const { protect } = require("../middleware/authMiddleware");
const { isAdmin, requireSelfOrAdmin } = require("../middleware/roleMiddleware");

const {
    getAllAddresses,
    getUserAddresses,
    createAddress,
    getAddressById,
    updateAddress,
    setDefaultAddress,
    deleteAddress,
    deleteAllAddresses
} = require("../controllers/addressController");

// GET all addresses (Admin)
router.get("/", protect, isAdmin, getAllAddresses);

// GET all addresses for a specific user (Owner or Admin)
router.get("/user/:userId", protect, requireSelfOrAdmin("userId"), getUserAddresses);

// POST create new address (Authenticated user)
router.post("/", protect, createAddress);

// GET address by ID (Owner or Admin checked in controller)
router.get("/:id", protect, getAddressById);

// PUT update address by ID (Owner or Admin checked in controller)
router.put("/:id", protect, updateAddress);

// PATCH mark address as default (Owner or Admin checked in controller)
router.patch("/:id/default", protect, setDefaultAddress);

// DELETE address by ID (Owner or Admin checked in controller)
router.delete("/:id", protect, deleteAddress);

// DELETE all addresses (Admin)
router.delete("/", protect, isAdmin, deleteAllAddresses);

module.exports = router;
