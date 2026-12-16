const express = require("express");
const router = express.Router();
const { protect } = require("../middleware/authMiddleware");
const { isAdmin } = require("../middleware/roleMiddleware");

const {
    getAllReviews,
    getReviewById,
    createReview,
    updateReview,
    toggleReviewApproval,
    deleteReview,
    deleteAllReviews,
} = require("../controllers/reviewController");

router.get("/", getAllReviews);
router.get("/:id", getReviewById);
router.post("/", protect, createReview);
router.put("/:id", protect, isAdmin, updateReview);
router.patch("/:id/approve", protect, isAdmin, toggleReviewApproval);
router.delete("/:id", protect, isAdmin, deleteReview);
router.delete("/", protect, isAdmin, deleteAllReviews);

module.exports = router;
