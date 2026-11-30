const express = require("express");
const router = express.Router();
const { protect } = require("../middleware/authMiddleware");
const { isAdmin } = require("../middleware/roleMiddleware");

const {
  getAllSubscribers,
  subscribeNewsletter,
  deleteSubscriber,
} = require("../controllers/newsletterController");

router.post("/", subscribeNewsletter);
router.get("/", protect, isAdmin, getAllSubscribers);
router.delete("/:id", protect, isAdmin, deleteSubscriber);

module.exports = router;
