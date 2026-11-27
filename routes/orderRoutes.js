const express = require("express");
const router = express.Router();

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

// GET all orders
router.get("/", getAllOrders);

// GET orders for a specific user
router.get("/user/:userId", getUserOrders);

// GET single order by ID
router.get("/:id", getOrderById);

// POST create a new order (Checkout)
router.post("/", createOrder);

// PUT update order by ID
router.put("/:id", updateOrder);

// PATCH update fulfillment status
router.patch("/:id/status", updateOrderStatus);

// PATCH update payment status
router.patch("/:id/payment-status", updatePaymentStatus);

// DELETE order by ID
router.delete("/:id", deleteOrder);

// DELETE all orders
router.delete("/", deleteAllOrders);

module.exports = router;
