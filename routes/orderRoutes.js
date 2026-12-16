const express = require("express");
const router = express.Router();
const { protect, attachOptionalUser } = require("../middleware/authMiddleware");
const { isAdmin, requireSelfOrAdmin } = require("../middleware/roleMiddleware");

const {
    getAllOrders,
    getUserOrders,
    getOrderById,
    trackOrderByNumber,
    getOrderInvoice,
    createOrder,
    updateOrder,
    updateOrderStatus,
    updateOrderTracking,
    updatePaymentStatus,
    deleteOrder,
    deleteAllOrders,
} = require("../controllers/orderController");

router.get("/track/:orderNumber", attachOptionalUser, trackOrderByNumber);
router.get("/:orderNumber/invoice", protect, getOrderInvoice);
router.get("/user/:userId", protect, requireSelfOrAdmin("userId"), getUserOrders);
router.post("/", attachOptionalUser, createOrder);
router.get("/:id", protect, getOrderById);

router.get("/", protect, isAdmin, getAllOrders);
router.put("/:id", protect, isAdmin, updateOrder);
router.patch("/:id/status", protect, isAdmin, updateOrderStatus);
router.patch("/:id/tracking", protect, isAdmin, updateOrderTracking);
router.patch("/:id/payment-status", protect, isAdmin, updatePaymentStatus);
router.delete("/:id", protect, isAdmin, deleteOrder);
router.delete("/", protect, isAdmin, deleteAllOrders);

module.exports = router;
