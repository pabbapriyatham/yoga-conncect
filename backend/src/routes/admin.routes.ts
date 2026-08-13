import { Router } from "express";
import {
    getAdminInstructors,
    updateInstructorAccountStatus,
    updateInstructorVerification,
    verifyCertificate,
    getAdminBookings,
    getAdminUsers,
    getAdminReviews,
    moderateReview,
} from "../controllers/admin.controller";

import { authenticate } from "../middleware/auth.middleware";
import { requireRole } from "../middleware/role.middleware";

const router = Router();

// Protect ALL admin routes with authenticate + requireRole("ADMIN")
router.use(authenticate, requireRole("ADMIN"));

// Instructor management
router.get("/instructors", getAdminInstructors);
router.patch("/instructors/:id/status", updateInstructorAccountStatus);
router.patch("/instructors/:id/verification", updateInstructorVerification);
router.patch("/certificates/:id/verify", verifyCertificate);

// Marketplace management
router.get("/bookings", getAdminBookings);
router.get("/users", getAdminUsers);
router.get("/reviews", getAdminReviews);
router.patch("/reviews/:id/moderate", moderateReview);

export default router;
