const express = require("express");
const router = express.Router();

const {
    getAllBrands,
    getBrandById,
    createBrand,
    updateBrand,
    toggleBrandStatus,
    deleteBrand,
    deleteAllBrands,
} = require("../controllers/brandController");

// GET all brands (supports ?is_active=true/false)
router.get("/", getAllBrands);

// GET single brand by ID (includes its products)
router.get("/:id", getBrandById);

// POST create a new brand
router.post("/", createBrand);

// PUT update brand by ID
router.put("/:id", updateBrand);

// PATCH toggle brand active/inactive status
router.patch("/:id/status", toggleBrandStatus);

// DELETE brand by ID
router.delete("/:id", deleteBrand);

// DELETE all brands
router.delete("/", deleteAllBrands);

module.exports = router;
