const express = require("express");
const router = express.Router();
const { protect } = require("../middleware/authMiddleware");
const { isAdmin } = require("../middleware/roleMiddleware");

const {
  getAllFooterConfigs,
  getActiveFooterConfig,
  getFooterConfigById,
  createFooterConfig,
  updateFooterConfig,
  deleteFooterConfig,
} = require("../controllers/footerController");

router.get("/", getAllFooterConfigs);
router.get("/active", getActiveFooterConfig);
router.get("/:id", getFooterConfigById);
router.post("/", protect, isAdmin, createFooterConfig);
router.put("/:id", protect, isAdmin, updateFooterConfig);
router.delete("/:id", protect, isAdmin, deleteFooterConfig);

module.exports = router;
