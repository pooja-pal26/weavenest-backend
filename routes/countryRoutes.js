const express = require("express");
const router = express.Router();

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
router.post("/", createCountry);
router.put("/:id", updateCountry);
router.delete("/:id", deleteCountry);
router.delete("/", deleteAllCountries);

module.exports = router;
