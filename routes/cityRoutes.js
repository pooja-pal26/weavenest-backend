const express = require("express");
const router = express.Router();

const {
    getAllCities,
    getCityById,
    createCity,
    updateCity,
    deleteCity,
    deleteAllCities,
} = require("../controllers/cityController");

router.get("/", getAllCities);
router.get("/:id", getCityById);
router.post("/", createCity);
router.put("/:id", updateCity);
router.delete("/:id", deleteCity);
router.delete("/", deleteAllCities);

module.exports = router;
