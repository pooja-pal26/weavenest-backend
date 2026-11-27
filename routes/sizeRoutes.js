const express = require("express");
const router = express.Router();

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
router.post("/", createSize);
router.put("/:id", updateSize);
router.delete("/:id", deleteSize);
router.delete("/", deleteAllSizes);

module.exports = router;
