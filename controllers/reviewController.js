const { sequelize, Review, User, Product } = require("../model");

const VALID_REVIEW_STATUSES = new Set(["pending", "approved", "rejected"]);

let reviewColumnsEnsured = false;
async function ensureReviewColumns() {
  if (reviewColumnsEnsured) return;
  try {
    await sequelize.query(`
      ALTER TABLE reviews
      ADD COLUMN IF NOT EXISTS status VARCHAR(20) NOT NULL DEFAULT 'approved',
      ADD COLUMN IF NOT EXISTS updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW();
    `);
    reviewColumnsEnsured = true;
  } catch (err) {
    console.warn("ensureReviewColumns warning:", err.message);
  }
}

const reviewIncludes = [
  { model: User, as: "user", attributes: ["user_id", "full_name", "email"] },
  { model: Product, as: "product", attributes: ["product_id", "product_name", "sku"] },
];

function serializeReview(r) {
  const raw = r.toJSON ? r.toJSON() : { ...r };
  const resolvedStatus =
    raw.status && VALID_REVIEW_STATUSES.has(String(raw.status).toLowerCase())
      ? String(raw.status).toLowerCase()
      : raw.is_approved
      ? "approved"
      : "pending";
  return {
    ...raw,
    comment: raw.review_comment || "",
    status: resolvedStatus,
  };
}

function computeRatingStats(reviews) {
  const breakdown = { 5: 0, 4: 0, 3: 0, 2: 0, 1: 0 };
  if (!Array.isArray(reviews) || reviews.length === 0) {
    return { average_rating: 0, total_reviews: 0, rating_breakdown: breakdown };
  }
  let sum = 0;
  for (const r of reviews) {
    const val = Math.min(5, Math.max(1, Math.round(Number(r.rating || 5))));
    sum += val;
    breakdown[val] = (breakdown[val] || 0) + 1;
  }
  return {
    average_rating: Number((sum / reviews.length).toFixed(1)),
    total_reviews: reviews.length,
    rating_breakdown: breakdown,
  };
}

async function syncProductRatingStats(productId) {
  try {
    const approved = await Review.findAll({
      where: { product_id: productId, is_approved: true },
      attributes: ["rating"],
    });
    const stats = computeRatingStats(approved);
    if (stats.total_reviews > 0) {
      await Product.update(
        { rating: stats.average_rating, review_count: stats.total_reviews },
        { where: { product_id: productId } }
      );
    }
  } catch (err) {
    console.warn("syncProductRatingStats warning:", err.message);
  }
}

// GET /api/reviews (supports ?product_id=, ?user_id=, ?is_approved=, ?status=)
const getAllReviews = async (req, res) => {
  try {
    await ensureReviewColumns();
    const { product_id, user_id, is_approved, status } = req.query;
    const whereClause = {};

    if (product_id) whereClause.product_id = product_id;
    if (user_id) whereClause.user_id = user_id;
    if (status && VALID_REVIEW_STATUSES.has(String(status).toLowerCase())) {
      whereClause.status = String(status).toLowerCase();
    } else if (is_approved !== undefined) {
      whereClause.is_approved = is_approved === "true";
    }

    const reviews = await Review.findAll({
      where: whereClause,
      include: reviewIncludes,
      order: [["created_at", "DESC"]],
    });

    const data = reviews.map(serializeReview);
    const stats = computeRatingStats(data);

    return res.status(200).json({
      success: true,
      count: data.length,
      ...stats,
      data,
    });
  } catch (error) {
    return res.status(500).json({ success: false, message: "Internal Server Error", error: error.message });
  }
};

// GET /api/reviews/product/:productId
const getProductReviews = async (req, res) => {
  try {
    await ensureReviewColumns();
    const { productId } = req.params;
    const reviews = await Review.findAll({
      where: { product_id: productId, status: "approved" },
      include: [{ model: User, as: "user", attributes: ["user_id", "full_name"] }],
      order: [["created_at", "DESC"]],
    });

    const data = reviews.map(serializeReview);
    const stats = computeRatingStats(data);

    return res.status(200).json({
      success: true,
      count: data.length,
      ...stats,
      data,
    });
  } catch (error) {
    return res.status(500).json({ success: false, message: "Internal Server Error", error: error.message });
  }
};

// GET /api/reviews/my
const getMyReviews = async (req, res) => {
  try {
    await ensureReviewColumns();
    const userId = req.user.user_id;
    const reviews = await Review.findAll({
      where: { user_id: userId },
      include: [{ model: Product, as: "product", attributes: ["product_id", "product_name", "sku"] }],
      order: [["created_at", "DESC"]],
    });
    const data = reviews.map(serializeReview);
    return res.status(200).json({ success: true, count: data.length, data });
  } catch (error) {
    return res.status(500).json({ success: false, message: "Internal Server Error", error: error.message });
  }
};

// GET /api/reviews/admin
const getAdminReviews = async (req, res) => {
  try {
    await ensureReviewColumns();
    const { status, product_id } = req.query;
    const whereClause = {};
    if (status && VALID_REVIEW_STATUSES.has(String(status).toLowerCase())) {
      whereClause.status = String(status).toLowerCase();
    }
    if (product_id) whereClause.product_id = product_id;

    const reviews = await Review.findAll({
      where: whereClause,
      include: reviewIncludes,
      order: [["created_at", "DESC"]],
    });
    const data = reviews.map(serializeReview);
    return res.status(200).json({ success: true, count: data.length, data });
  } catch (error) {
    return res.status(500).json({ success: false, message: "Internal Server Error", error: error.message });
  }
};

// GET /api/reviews/:id
const getReviewById = async (req, res) => {
  try {
    await ensureReviewColumns();
    const { id } = req.params;
    const review = await Review.findByPk(id, { include: reviewIncludes });
    if (!review) return res.status(404).json({ success: false, message: "Review not found" });
    return res.status(200).json({ success: true, data: serializeReview(review) });
  } catch (error) {
    return res.status(500).json({ success: false, message: "Internal Server Error", error: error.message });
  }
};

// POST /api/reviews (Add or update logged-in user's review for a product)
const createReview = async (req, res) => {
  try {
    await ensureReviewColumns();
    const userId = req.user.user_id;
    const { product_id, rating, review_title, review_comment, comment } = req.body || {};

    if (!product_id || rating === undefined) {
      return res.status(400).json({ success: false, message: "product_id and rating are required" });
    }

    const numRating = parseInt(rating, 10);
    if (Number.isNaN(numRating) || numRating < 1 || numRating > 5) {
      return res.status(400).json({ success: false, message: "rating must be an integer between 1 and 5" });
    }

    const product = await Product.findByPk(product_id);
    if (!product) {
      return res.status(404).json({ success: false, message: "Product not found" });
    }

    const resolvedComment =
      comment !== undefined
        ? String(comment || "").trim() || null
        : review_comment !== undefined
        ? String(review_comment || "").trim() || null
        : null;
    const resolvedTitle = review_title !== undefined ? String(review_title || "").trim() || null : null;

    const existing = await Review.findOne({
      where: { user_id: userId, product_id },
    });

    let saved;
    let isUpdate = false;
    if (existing) {
      isUpdate = true;
      await existing.update({
        rating: numRating,
        review_title: resolvedTitle !== null ? resolvedTitle : existing.review_title,
        review_comment: resolvedComment,
        status: "approved",
        is_approved: true,
        updated_at: new Date(),
      });
      saved = existing;
    } else {
      saved = await Review.create({
        user_id: userId,
        product_id,
        rating: numRating,
        review_title: resolvedTitle,
        review_comment: resolvedComment,
        status: "approved",
        is_approved: true,
      });
    }

    await syncProductRatingStats(product_id);

    const populated = await Review.findByPk(saved.review_id, { include: reviewIncludes });
    return res.status(isUpdate ? 200 : 201).json({
      success: true,
      message: isUpdate ? "Review updated successfully" : "Review posted successfully",
      data: serializeReview(populated),
    });
  } catch (error) {
    return res.status(500).json({ success: false, message: "Internal Server Error", error: error.message });
  }
};

// PUT /api/reviews/:id (Owner or Admin can update)
const updateReview = async (req, res) => {
  try {
    await ensureReviewColumns();
    const { id } = req.params;
    const review = await Review.findByPk(id);
    if (!review) return res.status(404).json({ success: false, message: "Review not found" });

    const isAdminUser = String(req.user?.role || "").trim().toLowerCase() === "admin";
    if (!isAdminUser && String(review.user_id) !== String(req.user.user_id)) {
      return res.status(403).json({ success: false, message: "You can only edit your own review." });
    }

    const { rating, review_title, review_comment, comment, status, is_approved } = req.body || {};

    let nextRating = review.rating;
    if (rating !== undefined) {
      const parsed = parseInt(rating, 10);
      if (Number.isNaN(parsed) || parsed < 1 || parsed > 5) {
        return res.status(400).json({ success: false, message: "rating must be between 1 and 5" });
      }
      nextRating = parsed;
    }

    const nextComment =
      comment !== undefined
        ? String(comment || "").trim() || null
        : review_comment !== undefined
        ? String(review_comment || "").trim() || null
        : review.review_comment;

    let nextStatus = review.status;
    let nextApproved = review.is_approved;
    if (isAdminUser && status && VALID_REVIEW_STATUSES.has(String(status).toLowerCase())) {
      nextStatus = String(status).toLowerCase();
      nextApproved = nextStatus === "approved";
    } else if (isAdminUser && is_approved !== undefined) {
      nextApproved = Boolean(is_approved);
      nextStatus = nextApproved ? "approved" : "rejected";
    }

    await review.update({
      rating: nextRating,
      review_title: review_title !== undefined ? String(review_title || "").trim() || null : review.review_title,
      review_comment: nextComment,
      status: nextStatus,
      is_approved: nextApproved,
      updated_at: new Date(),
    });

    await syncProductRatingStats(review.product_id);
    const populated = await Review.findByPk(review.review_id, { include: reviewIncludes });
    return res.status(200).json({
      success: true,
      message: "Review updated successfully",
      data: serializeReview(populated),
    });
  } catch (error) {
    return res.status(500).json({ success: false, message: "Internal Server Error", error: error.message });
  }
};

// PATCH /api/reviews/:id/status & /api/reviews/:id/approve (Admin approve/reject)
const toggleReviewApproval = async (req, res) => {
  try {
    await ensureReviewColumns();
    const { id } = req.params;
    const review = await Review.findByPk(id);
    if (!review) return res.status(404).json({ success: false, message: "Review not found" });

    const requested = String(req.body?.status || "").trim().toLowerCase();
    const nextStatus = VALID_REVIEW_STATUSES.has(requested)
      ? requested
      : review.status === "approved"
      ? "rejected"
      : "approved";
    const nextApproved = nextStatus === "approved";

    await review.update({
      status: nextStatus,
      is_approved: nextApproved,
      updated_at: new Date(),
    });

    await syncProductRatingStats(review.product_id);
    const populated = await Review.findByPk(review.review_id, { include: reviewIncludes });
    return res.status(200).json({
      success: true,
      message: `Review marked as ${nextStatus}`,
      data: serializeReview(populated),
    });
  } catch (error) {
    return res.status(500).json({ success: false, message: "Internal Server Error", error: error.message });
  }
};

// DELETE /api/reviews/:id
const deleteReview = async (req, res) => {
  try {
    await ensureReviewColumns();
    const { id } = req.params;
    const review = await Review.findByPk(id);
    if (!review) return res.status(404).json({ success: false, message: "Review not found" });

    const productId = review.product_id;
    await review.destroy();
    await syncProductRatingStats(productId);
    return res.status(200).json({ success: true, message: "Review deleted successfully", data: { review_id: id } });
  } catch (error) {
    return res.status(500).json({ success: false, message: "Internal Server Error", error: error.message });
  }
};

// DELETE /api/reviews
const deleteAllReviews = async (req, res) => {
  try {
    await ensureReviewColumns();
    const count = await Review.destroy({ where: {} });
    return res.status(200).json({ success: true, message: "All reviews deleted successfully", deleted_count: count });
  } catch (error) {
    return res.status(500).json({ success: false, message: "Internal Server Error", error: error.message });
  }
};

module.exports = {
  getAllReviews,
  getProductReviews,
  getMyReviews,
  getAdminReviews,
  getReviewById,
  createReview,
  toggleReviewApproval,
  deleteReview,
  updateReview,
  deleteAllReviews,
};
