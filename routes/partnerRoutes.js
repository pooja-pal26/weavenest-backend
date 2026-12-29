const express = require("express");
const router = express.Router();
const { protect, isAdmin } = require("../middleware/authMiddleware");
const {
  getPublishedPartners,
  getAdminPartners,
  createPartner,
  updatePartner,
  togglePartnerPublish,
  reorderPartners,
  deletePartner,
} = require("../controllers/partnerController");

// Admin Clients & Partners Management
router.get("/admin/all", protect, isAdmin, getAdminPartners);
router.post("/admin", protect, isAdmin, createPartner);
router.patch("/admin/reorder", protect, isAdmin, reorderPartners);
router.put("/admin/:id", protect, isAdmin, updatePartner);
router.patch("/admin/:id/publish", protect, isAdmin, togglePartnerPublish);
router.delete("/admin/:id", protect, isAdmin, deletePartner);

// Public Published Clients & Partners
router.get("/", getPublishedPartners);

module.exports = router;
