const express = require("express");
const router = express.Router();
const { protect } = require("../middleware/authMiddleware");
const { isAdmin } = require("../middleware/roleMiddleware");

const {
  getAllSiteConfigs,
  getActiveSiteConfig,
  getSiteConfigById,
  createSiteConfig,
  updateSiteConfig,
  deleteSiteConfig,
} = require("../controllers/siteConfigController");

router.get("/", getAllSiteConfigs);
router.get("/active", getActiveSiteConfig);
router.get("/:id", getSiteConfigById);
router.post("/", protect, isAdmin, createSiteConfig);
router.put("/:id", protect, isAdmin, updateSiteConfig);
router.delete("/:id", protect, isAdmin, deleteSiteConfig);

module.exports = router;
