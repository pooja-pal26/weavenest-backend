const express = require("express");
const router = express.Router();
const { protect } = require("../middleware/authMiddleware");
const { isAdmin } = require("../middleware/roleMiddleware");

const {
  getAllHomeSliders,
  getHomeSliderById,
  createHomeSlider,
  updateHomeSlider,
  deleteHomeSlider,
} = require("../controllers/homeSliderController");

router.get("/", getAllHomeSliders);
router.get("/:id", getHomeSliderById);
router.post("/", protect, isAdmin, createHomeSlider);
router.put("/:id", protect, isAdmin, updateHomeSlider);
router.delete("/:id", protect, isAdmin, deleteHomeSlider);

module.exports = router;
