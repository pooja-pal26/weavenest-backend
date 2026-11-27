const { Review, User, Product } = require("../model");

// GET all reviews (supports ?product_id=, ?user_id=, ?is_approved=)
const getAllReviews = async (req, res) => {
    try {
        const { product_id, user_id, is_approved } = req.query;
        const whereClause = {};

        if (product_id) whereClause.product_id = product_id;
        if (user_id) whereClause.user_id = user_id;
        if (is_approved !== undefined) whereClause.is_approved = is_approved === "true";

        const reviews = await Review.findAll({
            where: whereClause,
            include: [
                { model: User, as: "user", attributes: ["user_id", "full_name"] },
                { model: Product, as: "product", attributes: ["product_id", "product_name"] },
            ],
            order: [["created_at", "DESC"]],
        });

        return res.status(200).json({ success: true, count: reviews.length, data: reviews });
    } catch (error) {
        return res.status(500).json({ success: false, message: "Internal Server Error", error: error.message });
    }
};

// GET review by ID
const getReviewById = async (req, res) => {
    try {
        const { id } = req.params;
        const review = await Review.findByPk(id, {
            include: [
                { model: User, as: "user", attributes: ["user_id", "full_name"] },
                { model: Product, as: "product", attributes: ["product_id", "product_name"] },
            ],
        });
        if (!review) return res.status(404).json({ success: false, message: "Review not found" });
        return res.status(200).json({ success: true, data: review });
    } catch (error) {
        return res.status(500).json({ success: false, message: "Internal Server Error", error: error.message });
    }
};

// POST create review
const createReview = async (req, res) => {
    try {
        const { user_id, product_id, rating, review_title, review_comment } = req.body;

        if (!user_id || !product_id || rating === undefined) {
            return res.status(400).json({ success: false, message: "user_id, product_id, and rating are required" });
        }

        const numRating = parseInt(rating, 10);
        if (isNaN(numRating) || numRating < 1 || numRating > 5) {
            return res.status(400).json({ success: false, message: "rating must be an integer between 1 and 5" });
        }

        const newReview = await Review.create({
            user_id,
            product_id,
            rating: numRating,
            review_title: review_title ? review_title.trim() : null,
            review_comment: review_comment ? review_comment.trim() : null,
            is_approved: true,
        });

        const populated = await Review.findByPk(newReview.review_id, {
            include: [
                { model: User, as: "user", attributes: ["user_id", "full_name"] },
                { model: Product, as: "product", attributes: ["product_id", "product_name"] },
            ],
        });

        return res.status(201).json({ success: true, message: "Review posted successfully", data: populated });
    } catch (error) {
        return res.status(500).json({ success: false, message: "Internal Server Error", error: error.message });
    }
};

// PATCH approve/disapprove review
const toggleReviewApproval = async (req, res) => {
    try {
        const { id } = req.params;
        const review = await Review.findByPk(id);
        if (!review) return res.status(404).json({ success: false, message: "Review not found" });

        await review.update({ is_approved: !review.is_approved });
        return res.status(200).json({ success: true, message: `Review is now ${review.is_approved ? "approved" : "unapproved"}`, data: review });
    } catch (error) {
        return res.status(500).json({ success: false, message: "Internal Server Error", error: error.message });
    }
};

// DELETE review
const deleteReview = async (req, res) => {
    try {
        const { id } = req.params;
        const review = await Review.findByPk(id);
        if (!review) return res.status(404).json({ success: false, message: "Review not found" });

        await review.destroy();
        return res.status(200).json({ success: true, message: "Review deleted successfully", data: { review_id: id } });
    } catch (error) {
        return res.status(500).json({ success: false, message: "Internal Server Error", error: error.message });
    }
};

// PUT - Update review
const updateReview = async (req, res) => {
    try {
        const { id } = req.params;
        const review = await Review.findByPk(id);
        if (!review) return res.status(404).json({ success: false, message: "Review not found" });

        const { rating, review_title, review_comment, is_approved } = req.body;
        await review.update({
            rating: rating !== undefined ? parseInt(rating, 10) : review.rating,
            review_title: review_title !== undefined ? review_title.trim() : review.review_title,
            review_comment: review_comment !== undefined ? review_comment.trim() : review.review_comment,
            is_approved: is_approved !== undefined ? is_approved : review.is_approved,
        });

        return res.status(200).json({ success: true, message: "Review updated successfully", data: review });
    } catch (error) {
        return res.status(500).json({ success: false, message: "Internal Server Error", error: error.message });
    }
};

// DELETE - Delete all reviews
const deleteAllReviews = async (req, res) => {
    try {
        const count = await Review.destroy({ where: {} });
        return res.status(200).json({ success: true, message: "All reviews deleted successfully", deleted_count: count });
    } catch (error) {
        return res.status(500).json({ success: false, message: "Internal Server Error", error: error.message });
    }
};

module.exports = {
    getAllReviews,
    getReviewById,
    createReview,
    updateReview,
    toggleReviewApproval,
    deleteReview,
    deleteAllReviews,
};
