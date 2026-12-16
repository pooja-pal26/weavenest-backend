const express = require("express");
const router = express.Router();

const {
  getCheckoutConfig,
  updateCheckoutConfig,
  getCheckoutBootstrap,
  reverseGeocode,
  searchLocation,
  validateCoupon,
  createRazorpayOrder,
  verifyRazorpayPaymentAndPlaceOrder,
  recordRazorpayPaymentFailure,
  getAdminPaymentHistory,
} = require("../controllers/checkoutController");
const { attachOptionalUser, protect, isAdmin } = require("../middleware/authMiddleware");

router.get("/config", getCheckoutConfig);
router.put("/config", protect, isAdmin, updateCheckoutConfig);
router.get("/bootstrap", attachOptionalUser, getCheckoutBootstrap);
router.get("/reverse-geocode", reverseGeocode);
router.get("/search-location", searchLocation);
router.post("/validate-coupon", attachOptionalUser, validateCoupon);
router.post("/razorpay/create-order", attachOptionalUser, createRazorpayOrder);
router.post("/razorpay/verify-and-place-order", attachOptionalUser, verifyRazorpayPaymentAndPlaceOrder);
router.post("/razorpay/record-failure", attachOptionalUser, recordRazorpayPaymentFailure);
router.get("/payments", protect, isAdmin, getAdminPaymentHistory);

module.exports = router;
