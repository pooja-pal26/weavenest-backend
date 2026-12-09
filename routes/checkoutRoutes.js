const express = require("express");
const router = express.Router();

const {
  getCheckoutConfig,
  updateCheckoutConfig,
  getCheckoutBootstrap,
  reverseGeocode,
  searchLocation,
  createRazorpayOrder,
  verifyRazorpayPaymentAndPlaceOrder,
} = require("../controllers/checkoutController");
const { attachOptionalUser, protect, isAdmin } = require("../middleware/authMiddleware");

router.get("/config", getCheckoutConfig);
router.put("/config", protect, isAdmin, updateCheckoutConfig);
router.get("/bootstrap", attachOptionalUser, getCheckoutBootstrap);
router.get("/reverse-geocode", reverseGeocode);
router.get("/search-location", searchLocation);
router.post("/razorpay/create-order", attachOptionalUser, createRazorpayOrder);
router.post("/razorpay/verify-and-place-order", attachOptionalUser, verifyRazorpayPaymentAndPlaceOrder);

module.exports = router;
