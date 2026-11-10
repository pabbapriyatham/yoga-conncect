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
import { validateUuidParam } from "../middleware/validateUuidParam";

const router = Router();

// Client booking endpoints
router.post("/", authenticate, requireRole("CLIENT"), createBooking);
router.get("/me", authenticate, requireRole("CLIENT"), getMyClientBookings);

// Instructor / Participant actions
router.patch("/:id/accept", authenticate, requireRole("INSTRUCTOR"), validateUuidParam("id", "booking ID"), acceptBooking);
router.patch("/:id/reject", authenticate, requireRole("INSTRUCTOR"), validateUuidParam("id", "booking ID"), rejectBooking);
router.patch("/:id/complete", authenticate, validateUuidParam("id", "booking ID"), completeBooking);
router.post("/:id/cancel", authenticate, validateUuidParam("id", "booking ID"), cancelBooking);
router.post("/:id/reschedule", authenticate, validateUuidParam("id", "booking ID"), rescheduleBooking);

// Detail lookup (permission enforced in controller)
router.get("/:id", authenticate, validateUuidParam("id", "booking ID"), getBookingById);

export default router;
