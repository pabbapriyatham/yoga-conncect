import { Router } from "express";
import {
    getAdminInstructors,
    getAdminInstructorProfile,
    updateInstructorAccountStatus,
    updateInstructorVerification,
    getAdminCertificates,
    verifyCertificate,
    getAdminBookings,
    getAdminUsers,
    updateUserAccountStatus,
    getAdminReviews,
    moderateReview,
} from "../controllers/admin.controller";

import { authenticate } from "../middleware/auth.middleware";
import { requireRole } from "../middleware/role.middleware";
import { validateUuidParam } from "../middleware/validateUuidParam";
import { getAdminPayments } from "../controllers/payment.controller";

const router = Router();

// Protect ALL admin routes with authenticate + requireRole("ADMIN")
router.use(authenticate, requireRole("ADMIN"));

// Instructor management
router.get("/instructors", getAdminInstructors);
router.get("/instructors/:id", validateUuidParam("id", "instructor ID"), getAdminInstructorProfile);
router.patch("/instructors/:id/status", validateUuidParam("id", "instructor ID"), updateInstructorAccountStatus);
router.patch("/instructors/:id/verification", validateUuidParam("id", "instructor ID"), updateInstructorVerification);
router.get("/certificates", getAdminCertificates);
router.patch("/certificates/:id/verify", validateUuidParam("id", "certificate ID"), verifyCertificate);

// Marketplace management
router.get("/bookings", getAdminBookings);
router.get("/users", getAdminUsers);
router.patch("/users/:id/status", validateUuidParam("id", "user ID"), updateUserAccountStatus);
router.get("/reviews", getAdminReviews);
router.get("/payments", getAdminPayments);
router.patch("/reviews/:id/moderate", validateUuidParam("id", "review ID"), moderateReview);

export default router;
