const express = require("express");
const router = express.Router();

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
router.post("/", createColor);
router.put("/:id", updateColor);
router.delete("/:id", deleteColor);
router.delete("/", deleteAllColors);

module.exports = router;
