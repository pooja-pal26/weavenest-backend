const express = require("express");
const router = express.Router();
const { protect } = require("../middleware/authMiddleware");
const { isAdmin } = require("../middleware/roleMiddleware");

const {
  getAllOccasions,
  getOccasionById,
  createOccasion,
  updateOccasion,
  deleteOccasion,
} = require("../controllers/occasionController");

router.get("/", getAllOccasions);
router.get("/:id", getOccasionById);
router.post("/", protect, isAdmin, createOccasion);
router.put("/:id", protect, isAdmin, updateOccasion);
router.delete("/:id", protect, isAdmin, deleteOccasion);

module.exports = router;
