const express = require("express");
const router = express.Router();
const { protect } = require("../middleware/authMiddleware");
const { isAdmin } = require("../middleware/roleMiddleware");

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
router.post("/", protect, isAdmin, createCity);
router.put("/:id", protect, isAdmin, updateCity);
router.delete("/:id", protect, isAdmin, deleteCity);
router.delete("/", protect, isAdmin, deleteAllCities);

module.exports = router;
