const express = require("express");
const router = express.Router();
const { protect, isAdmin } = require("../middleware/authMiddleware");
const {
  getPublishedSlides,
  getAdminSlides,
  createSlide,
  updateSlide,
  toggleSlidePublish,
  reorderSlides,
  deleteSlide,
} = require("../controllers/sandookController");

// Admin Sandook Slider Management
router.get("/admin/all", protect, isAdmin, getAdminSlides);
router.post("/admin", protect, isAdmin, createSlide);
router.patch("/admin/reorder", protect, isAdmin, reorderSlides);
router.put("/admin/:id", protect, isAdmin, updateSlide);
router.patch("/admin/:id/publish", protect, isAdmin, toggleSlidePublish);
router.delete("/admin/:id", protect, isAdmin, deleteSlide);

// Public Published Sandook Slides
router.get("/", getPublishedSlides);

module.exports = router;
