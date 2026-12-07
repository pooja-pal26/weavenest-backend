const express = require("express");
const router = express.Router();
const { protect } = require("../middleware/authMiddleware");

const {
  getAccountOverview,
  updateAccountProfile,
  getAccountOrders,
  getAccountOrderByNumber,
  cancelAccountOrder,
  getSavedUpis,
  createSavedUpi,
  deleteSavedUpi,
  getSavedCards,
  createSavedCard,
  deleteSavedCard,
} = require("../controllers/accountController");

// All account endpoints require an authenticated user
router.use(protect);

// Account summary & profile
router.get("/overview", getAccountOverview);
router.put("/profile", updateAccountProfile);
router.get("/orders", getAccountOrders);
router.get("/orders/:orderNumber", getAccountOrderByNumber);
router.patch("/orders/:orderNumber/cancel", cancelAccountOrder);

// Saved UPI endpoints
router.get("/upi", getSavedUpis);
router.post("/upi", createSavedUpi);
router.delete("/upi/:id", deleteSavedUpi);

// Saved Cards endpoints (masked last4 only)
router.get("/cards", getSavedCards);
router.post("/cards", createSavedCard);
router.delete("/cards/:id", deleteSavedCard);

module.exports = router;
