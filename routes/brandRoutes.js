const express = require("express");
const router = express.Router();
const { protect } = require("../middleware/authMiddleware");
const { isAdmin } = require("../middleware/roleMiddleware");

const {
    getAllBrands,
    getBrandById,
    createBrand,
    updateBrand,
    toggleBrandStatus,
    deleteBrand,
    deleteAllBrands,
} = require("../controllers/brandController");

router.get("/", getAllBrands);
router.get("/:id", getBrandById);
router.post("/", protect, isAdmin, createBrand);
router.put("/:id", protect, isAdmin, updateBrand);
router.patch("/:id/status", protect, isAdmin, toggleBrandStatus);
router.delete("/:id", protect, isAdmin, deleteBrand);
router.delete("/", protect, isAdmin, deleteAllBrands);

module.exports = router;
