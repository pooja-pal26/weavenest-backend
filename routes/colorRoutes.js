const express = require("express");
const router = express.Router();
const { protect } = require("../middleware/authMiddleware");
const { isAdmin } = require("../middleware/roleMiddleware");

const {
    getAllColors,
    getColorById,
    createColor,
    updateColor,
    deleteColor,
    deleteAllColors,
} = require("../controllers/colorController");

router.get("/", getAllColors);
router.get("/:id", getColorById);
router.post("/", protect, isAdmin, createColor);
router.put("/:id", protect, isAdmin, updateColor);
router.delete("/:id", protect, isAdmin, deleteColor);
router.delete("/", protect, isAdmin, deleteAllColors);

module.exports = router;
