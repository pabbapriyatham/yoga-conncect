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
    getMyBlockedDates,
    upsertMyBlockedDate,
    deleteMyBlockedDate,
} from "../controllers/instructor.controller";

import { getBookableSlots, getMyInstructorBookings } from "../controllers/booking.controller";

import {
    getPublicInstructors,
    getPublicInstructorById,
} from "../controllers/public.controller";

import { authenticate } from "../middleware/auth.middleware";
import { requireRole } from "../middleware/role.middleware";
import { uploadCertificate, uploadGalleryImage } from "../middleware/upload.middleware";
import { validateUuidParam } from "../middleware/validateUuidParam";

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
    validateUuidParam("id", "certificate ID"),
    deleteMyCertificate
);

router.get(
    "/me/blocked-dates",
    authenticate,
    requireRole("INSTRUCTOR"),
    getMyBlockedDates
);

router.post(
    "/me/blocked-dates",
    authenticate,
    requireRole("INSTRUCTOR"),
    upsertMyBlockedDate
);

router.delete(
    "/me/blocked-dates/:date",
    authenticate,
    requireRole("INSTRUCTOR"),
    deleteMyBlockedDate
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
    validateUuidParam("id", "gallery image ID"),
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

// Public date-specific availability for standard bookings.
router.get("/:id/booking-slots", validateUuidParam("id", "instructor ID"), getBookableSlots);

// Public single instructor profile
router.get("/:id", validateUuidParam("id", "instructor ID"), getPublicInstructorById);

export default router;
