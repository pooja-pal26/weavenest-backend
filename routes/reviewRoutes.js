const express = require("express");
const router = express.Router();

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
router.post("/", createReview);
router.put("/:id", updateReview);
router.patch("/:id/approve", toggleReviewApproval);
router.delete("/:id", deleteReview);
router.delete("/", deleteAllReviews);

module.exports = router;
