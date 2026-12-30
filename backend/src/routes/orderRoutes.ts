import express from "express";

import {
  authMiddleware,
  requireRole,
} from "../middleware/authMiddleware";
import { userAuthMiddleware } from "../middleware/userAuthMiddleware";

import {
  createOrder,
  getMyOrders,
  getOrders,
  getOrderById,
  getOrderTracking,
  updateOrderStatus,
} from "../controllers/orderController";

const router = express.Router();

// Public/authenticated order creation (attaches userId when Bearer token is present)
router.post("/", createOrder);

// Authenticated customer order history (must stay above /:id)
router.get("/my-orders", userAuthMiddleware, getMyOrders);

// Admin-only order management
router.get(
  "/",
  authMiddleware,
  requireRole("admin"),
  getOrders,
);

router.get(
  "/:orderId/track",
  userAuthMiddleware,
  getOrderTracking,
);

router.get(
  "/:id",
  authMiddleware,
  requireRole("admin"),
  getOrderById,
);

router.put(
  "/:id",
  authMiddleware,
  requireRole("admin"),
  updateOrderStatus,
);

export default router;