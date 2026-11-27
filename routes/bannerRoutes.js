const express = require("express");
const router = express.Router();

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
router.post("/", createBanner);
router.put("/:id", updateBanner);
router.delete("/:id", deleteBanner);
router.delete("/", deleteAllBanners);

module.exports = router;
