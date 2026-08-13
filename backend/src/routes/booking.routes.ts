import { Router } from "express";
import { authenticate } from "../middleware/auth.middleware";
import { requireRole } from "../middleware/role.middleware";
import {
    createBooking,
    getMyClientBookings,
    getBookingById,
    acceptBooking,
    rejectBooking,
    completeBooking,
    cancelBooking,
    rescheduleBooking,
} from "../controllers/booking.controller";

const router = Router();

// Client booking endpoints
router.post("/", authenticate, requireRole("CLIENT"), createBooking);
router.get("/me", authenticate, requireRole("CLIENT"), getMyClientBookings);

// Instructor / Participant actions
router.patch("/:id/accept", authenticate, requireRole("INSTRUCTOR"), acceptBooking);
router.patch("/:id/reject", authenticate, requireRole("INSTRUCTOR"), rejectBooking);
router.patch("/:id/complete", authenticate, completeBooking);
router.post("/:id/cancel", authenticate, cancelBooking);
router.post("/:id/reschedule", authenticate, rescheduleBooking);

// Detail lookup (permission enforced in controller)
router.get("/:id", authenticate, getBookingById);

export default router;
