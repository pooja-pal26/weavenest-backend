const express = require("express");
const router = express.Router();
const { protect } = require("../middleware/authMiddleware");
const { isAdmin } = require("../middleware/roleMiddleware");

const {
    getAllCountries,
    getCountryById,
    createCountry,
    updateCountry,
    deleteCountry,
    deleteAllCountries,
} = require("../controllers/countryController");

router.get("/", getAllCountries);
router.get("/:id", getCountryById);
router.post("/", protect, isAdmin, createCountry);
router.put("/:id", protect, isAdmin, updateCountry);
router.delete("/:id", protect, isAdmin, deleteCountry);
router.delete("/", protect, isAdmin, deleteAllCountries);

module.exports = router;
