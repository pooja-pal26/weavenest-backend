const express = require("express");
const router = express.Router();
const { protect } = require("../middleware/authMiddleware");
const { isAdmin } = require("../middleware/roleMiddleware");

const {
    getAllOrders,
    getUserOrders,
    getOrderById,
    createOrder,
    updateOrder,
    updateOrderStatus,
    updatePaymentStatus,
    deleteOrder,
    deleteAllOrders,
} = require("../controllers/orderController");

router.get("/user/:userId", getUserOrders);
router.post("/", createOrder);
router.get("/:id", getOrderById);

router.get("/", protect, isAdmin, getAllOrders);
router.put("/:id", protect, isAdmin, updateOrder);
router.patch("/:id/status", protect, isAdmin, updateOrderStatus);
router.patch("/:id/payment-status", protect, isAdmin, updatePaymentStatus);
router.delete("/:id", protect, isAdmin, deleteOrder);
router.delete("/", protect, isAdmin, deleteAllOrders);

module.exports = router;
