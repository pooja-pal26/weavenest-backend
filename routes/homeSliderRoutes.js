const express = require("express");
const router = express.Router();

const {
  getAllHomeSliders,
  getHomeSliderById,
  createHomeSlider,
  updateHomeSlider,
  deleteHomeSlider,
} = require("../controllers/homeSliderController");

router.get("/", getAllHomeSliders);
router.get("/:id", getHomeSliderById);
router.post("/", createHomeSlider);
router.put("/:id", updateHomeSlider);
router.delete("/:id", deleteHomeSlider);

module.exports = router;
