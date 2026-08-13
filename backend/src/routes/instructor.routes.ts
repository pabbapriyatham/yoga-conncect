import { Router } from "express";
import {
    getMyInstructorProfile,
    updateMyInstructorProfile,
    updateMySpecializations,
    getMySpecializations,
    getMyLanguages,
    updateMyLanguages,
    getMyCertificates,
    createMyCertificate,
    deleteMyCertificate,
    getMyGallery,
    createMyGalleryImage,
    deleteMyGalleryImage,
    getMyAvailability,
    updateMyAvailability,
} from "../controllers/instructor.controller";

import { getMyInstructorBookings } from "../controllers/booking.controller";

import {
    getPublicInstructors,
    getPublicInstructorById,
} from "../controllers/public.controller";

import { authenticate } from "../middleware/auth.middleware";
import { requireRole } from "../middleware/role.middleware";
import { uploadCertificate, uploadGalleryImage } from "../middleware/upload.middleware";

const router = Router();

// ======================================================================
// 1. AUTHENTICATED INSTRUCTOR MANAGEMENT ROUTES (/me/*)
// (Must be defined BEFORE /:id to prevent routing conflicts)
// ======================================================================

// Profile
router.get(
    "/me",
    authenticate,
    requireRole("INSTRUCTOR"),
    getMyInstructorProfile
);

router.patch(
    "/me",
    authenticate,
    requireRole("INSTRUCTOR"),
    updateMyInstructorProfile
);

// Specializations
router.get(
    "/me/specializations",
    authenticate,
    requireRole("INSTRUCTOR"),
    getMySpecializations
);

router.put(
    "/me/specializations",
    authenticate,
    requireRole("INSTRUCTOR"),
    updateMySpecializations
);

// Languages
router.get(
    "/me/languages",
    authenticate,
    requireRole("INSTRUCTOR"),
    getMyLanguages
);

router.put(
    "/me/languages",
    authenticate,
    requireRole("INSTRUCTOR"),
    updateMyLanguages
);

// Certificates
router.get(
    "/me/certificates",
    authenticate,
    requireRole("INSTRUCTOR"),
    getMyCertificates
);

router.post(
    "/me/certificates",
    authenticate,
    requireRole("INSTRUCTOR"),
    uploadCertificate,
    createMyCertificate
);

router.delete(
    "/me/certificates/:id",
    authenticate,
    requireRole("INSTRUCTOR"),
    deleteMyCertificate
);

// Gallery
router.get(
    "/me/gallery",
    authenticate,
    requireRole("INSTRUCTOR"),
    getMyGallery
);

router.post(
    "/me/gallery",
    authenticate,
    requireRole("INSTRUCTOR"),
    uploadGalleryImage,
    createMyGalleryImage
);

router.delete(
    "/me/gallery/:id",
    authenticate,
    requireRole("INSTRUCTOR"),
    deleteMyGalleryImage
);

// Availability
router.get(
    "/me/availability",
    authenticate,
    requireRole("INSTRUCTOR"),
    getMyAvailability
);

router.put(
    "/me/availability",
    authenticate,
    requireRole("INSTRUCTOR"),
    updateMyAvailability
);

// Bookings
router.get(
    "/me/bookings",
    authenticate,
    requireRole("INSTRUCTOR"),
    getMyInstructorBookings
);

// ======================================================================
// 2. PUBLIC MARKETPLACE ROUTES
// ======================================================================

// Public discovery list with search, filter, pagination
router.get("/", getPublicInstructors);

// Public single instructor profile
router.get("/:id", getPublicInstructorById);

export default router;