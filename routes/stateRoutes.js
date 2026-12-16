const express = require("express");
const router = express.Router();
const { protect } = require("../middleware/authMiddleware");
const { isAdmin } = require("../middleware/roleMiddleware");

const {
    getAllStates,
    getStateById,
    createState,
    updateState,
    deleteState,
    deleteAllStates,
} = require("../controllers/stateController");

router.get("/", getAllStates);
router.get("/:id", getStateById);
router.post("/", protect, isAdmin, createState);
router.put("/:id", protect, isAdmin, updateState);
router.delete("/:id", protect, isAdmin, deleteState);
router.delete("/", protect, isAdmin, deleteAllStates);

module.exports = router;
