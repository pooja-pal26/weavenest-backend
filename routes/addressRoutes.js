const express = require("express");
const router = express.Router();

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

// GET all addresses (supports optional ?user_id= query)
router.get("/", getAllAddresses);

// GET all addresses for a specific user
router.get("/user/:userId", getUserAddresses);

// POST create new address
router.post("/", createAddress);

// GET address by ID
router.get("/:id", getAddressById);

// PUT update address by ID
router.put("/:id", updateAddress);

// PATCH mark address as default
router.patch("/:id/default", setDefaultAddress);

// DELETE address by ID
router.delete("/:id", deleteAddress);

// DELETE all addresses
router.delete("/", deleteAllAddresses);

module.exports = router;
