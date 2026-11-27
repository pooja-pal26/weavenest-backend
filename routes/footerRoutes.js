const express = require("express");
const router = express.Router();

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
router.post("/", createFooterConfig);
router.put("/:id", updateFooterConfig);
router.delete("/:id", deleteFooterConfig);

module.exports = router;
