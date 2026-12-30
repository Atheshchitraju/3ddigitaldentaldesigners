import express from "express";
import { authMiddleware, requireRole } from "../middleware/authMiddleware";
import {
  getAdminScannerBookings,
  assignScannerBooking,
  getAgentScannerBookings,
  updateAgentScannerLocation,
} from "../controllers/bookingController";

const adminRouter = express.Router();

adminRouter.get(
  "/scanner-bookings",
  authMiddleware,
  requireRole("Admin"),
  getAdminScannerBookings,
);

adminRouter.patch(
  "/scanner-bookings/:bookingId/assign",
  authMiddleware,
  requireRole("Admin"),
  assignScannerBooking,
);

const agentRouter = express.Router();

agentRouter.get(
  "/scanner-bookings",
  authMiddleware,
  requireRole("Employee"),
  getAgentScannerBookings,
);

agentRouter.patch(
  "/scanner-bookings/:bookingId/location",
  authMiddleware,
  requireRole("Employee"),
  updateAgentScannerLocation,
);

export { adminRouter, agentRouter };
