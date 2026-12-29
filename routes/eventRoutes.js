const express = require("express");
const router = express.Router();
const { protect, isAdmin } = require("../middleware/authMiddleware");
const {
  getPublishedEvents,
  getPublishedGallery,
  getPublishedEventDetail,
  getAdminVenues,
  createVenue,
  updateVenue,
  deleteVenue,
  getAdminEvents,
  createEvent,
  updateEvent,
  toggleEventPublish,
  deleteEvent,
  addEventMedia,
  reorderEventMedia,
  deleteEventMedia,
} = require("../controllers/eventController");

// Admin Venue & Event Management
router.get("/admin/venues", protect, isAdmin, getAdminVenues);
router.post("/admin/venues", protect, isAdmin, createVenue);
router.put("/admin/venues/:id", protect, isAdmin, updateVenue);
router.delete("/admin/venues/:id", protect, isAdmin, deleteVenue);

router.get("/admin/all", protect, isAdmin, getAdminEvents);
router.post("/admin/events", protect, isAdmin, createEvent);
router.put("/admin/events/:id", protect, isAdmin, updateEvent);
router.patch("/admin/events/:id/publish", protect, isAdmin, toggleEventPublish);
router.delete("/admin/events/:id", protect, isAdmin, deleteEvent);

router.post("/admin/events/:id/media", protect, isAdmin, addEventMedia);
router.patch("/admin/events/:id/media/reorder", protect, isAdmin, reorderEventMedia);
router.delete("/admin/media/:mediaId", protect, isAdmin, deleteEventMedia);

// Public Published Events & Gallery
router.get("/", getPublishedEvents);
router.get("/gallery", getPublishedGallery);
router.get("/:idOrSlug", getPublishedEventDetail);

module.exports = router;
