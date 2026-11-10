import { Router } from "express";
import { authenticate } from "../middleware/auth.middleware";
import { requireRole } from "../middleware/role.middleware";
import {
    getInstructorReviews,
    createReview,
    updateReview,
    deleteReview,
} from "../controllers/review.controller";
import { validateUuidParam } from "../middleware/validateUuidParam";

const router = Router();

// Public review lookup on instructor
router.get("/instructors/:instructorId/reviews", validateUuidParam("instructorId", "instructor ID"), getInstructorReviews);

// Client actions
router.post("/instructors/:instructorId/reviews", authenticate, requireRole("CLIENT"), validateUuidParam("instructorId", "instructor ID"), createReview);
router.patch("/:reviewId", authenticate, requireRole("CLIENT"), validateUuidParam("reviewId", "review ID"), updateReview);
router.delete("/:reviewId", authenticate, requireRole("CLIENT"), validateUuidParam("reviewId", "review ID"), deleteReview);

export default router;
