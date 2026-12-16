const express = require("express");
const router = express.Router();
const { protect } = require("../middleware/authMiddleware");
const { isAdmin } = require("../middleware/roleMiddleware");

const {
    getAllSizes,
    getSizeById,
    createSize,
    updateSize,
    deleteSize,
    deleteAllSizes,
} = require("../controllers/sizeController");

router.get("/", getAllSizes);
router.get("/:id", getSizeById);
router.post("/", protect, isAdmin, createSize);
router.put("/:id", protect, isAdmin, updateSize);
router.delete("/:id", protect, isAdmin, deleteSize);
router.delete("/", protect, isAdmin, deleteAllSizes);

module.exports = router;
