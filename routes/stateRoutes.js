const express = require("express");
const router = express.Router();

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
router.post("/", createState);
router.put("/:id", updateState);
router.delete("/:id", deleteState);
router.delete("/", deleteAllStates);

module.exports = router;
