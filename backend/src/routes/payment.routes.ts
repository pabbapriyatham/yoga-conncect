import { Router } from "express";
import { authenticate } from "../middleware/auth.middleware";
import { requireRole } from "../middleware/role.middleware";
import {
    getBookingPaymentDetails,
    createPaymentIntent,
    getMyInstructorPayouts,
} from "../controllers/payment.controller";

const router = Router();

router.get("/bookings/:bookingId", authenticate, getBookingPaymentDetails);
router.post("/bookings/:bookingId/intent", authenticate, requireRole("CLIENT"), createPaymentIntent);
router.get("/instructor/payouts", authenticate, requireRole("INSTRUCTOR"), getMyInstructorPayouts);

export default router;
