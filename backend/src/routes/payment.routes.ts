import { Router } from "express";
import { authenticate } from "../middleware/auth.middleware";
import { requireRole } from "../middleware/role.middleware";
import {
    getBookingPaymentDetails,
    createPaymentIntent,
    getMyInstructorPayouts,
    createRazorpayOrder,
    verifyRazorpayPayment,
    refundRazorpayPayment,
    reconcileRazorpayPayment,
} from "../controllers/payment.controller";
import { validateUuidParam } from "../middleware/validateUuidParam";

const router = Router();

router.get("/bookings/:bookingId", authenticate, validateUuidParam("bookingId", "booking ID"), getBookingPaymentDetails);
router.post("/bookings/:bookingId/intent", authenticate, requireRole("CLIENT"), validateUuidParam("bookingId", "booking ID"), createPaymentIntent);
router.post("/bookings/:bookingId/order", authenticate, requireRole("CLIENT"), validateUuidParam("bookingId", "booking ID"), createRazorpayOrder);
router.post("/verify", authenticate, requireRole("CLIENT"), verifyRazorpayPayment);
router.post("/:paymentId/refund", authenticate, requireRole("ADMIN"), validateUuidParam("paymentId", "payment ID"), refundRazorpayPayment);
router.post("/:paymentId/reconcile", authenticate, requireRole("ADMIN"), validateUuidParam("paymentId", "payment ID"), reconcileRazorpayPayment);
router.get("/instructor/payouts", authenticate, requireRole("INSTRUCTOR"), getMyInstructorPayouts);

export default router;
