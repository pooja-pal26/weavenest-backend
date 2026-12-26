const express = require("express");
const router = express.Router();
const { protect, isAdmin } = require("../middleware/authMiddleware");

const {
  getAllReviews,
  getProductReviews,
  getMyReviews,
  getAdminReviews,
  getReviewById,
  createReview,
  updateReview,
  toggleReviewApproval,
  deleteReview,
  deleteAllReviews,
} = require("../controllers/reviewController");

router.get("/my", protect, getMyReviews);
router.get("/admin", protect, isAdmin, getAdminReviews);
router.get("/product/:productId", getProductReviews);
router.get("/", getAllReviews);
router.get("/:id", getReviewById);

router.post("/", protect, createReview);
router.put("/:id", protect, updateReview);
router.patch("/:id/status", protect, isAdmin, toggleReviewApproval);
router.patch("/:id/approve", protect, isAdmin, toggleReviewApproval);
router.delete("/:id", protect, isAdmin, deleteReview);
router.delete("/", protect, isAdmin, deleteAllReviews);

module.exports = router;
