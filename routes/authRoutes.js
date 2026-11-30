const express = require("express");
const router = express.Router();

const {
    register,
    login,
    sendVerificationCode,
    verifyEmail,
    forgotPassword,
    resetPassword,
    getMe,
    updateMe,
} = require("../controllers/authController");

const { protect, attachOptionalUser } = require("../middleware/authMiddleware");

// Public auth routes
router.post("/register", register);
router.post("/login", login);
router.post("/send-verification", attachOptionalUser, sendVerificationCode);
router.post("/verify-email", attachOptionalUser, verifyEmail);
router.post("/forgot-password", forgotPassword);
router.post("/reset-password", resetPassword);

// Protected profile routes
router.get("/me", protect, getMe);
router.put("/me", protect, updateMe);

module.exports = router;
