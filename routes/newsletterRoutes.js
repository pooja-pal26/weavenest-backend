const express = require("express");
const router = express.Router();

const {
  getAllSubscribers,
  subscribeNewsletter,
  deleteSubscriber,
} = require("../controllers/newsletterController");

router.get("/", getAllSubscribers);
router.post("/", subscribeNewsletter);
router.delete("/:id", deleteSubscriber);

module.exports = router;
