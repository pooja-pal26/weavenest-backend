const express = require("express");
const router = express.Router();
const { protect } = require("../middleware/authMiddleware");
const { isAdmin } = require("../middleware/roleMiddleware");

const {
    getAllBanners,
    getBannerById,
    createBanner,
    updateBanner,
    deleteBanner,
    deleteAllBanners,
} = require("../controllers/bannerController");

router.get("/", getAllBanners);
router.get("/:id", getBannerById);
router.post("/", protect, isAdmin, createBanner);
router.put("/:id", protect, isAdmin, updateBanner);
router.delete("/:id", protect, isAdmin, deleteBanner);
router.delete("/", protect, isAdmin, deleteAllBanners);

module.exports = router;
