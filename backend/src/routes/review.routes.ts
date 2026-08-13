import { Router } from "express";
import { authenticate } from "../middleware/auth.middleware";
import { requireRole } from "../middleware/role.middleware";
import {
    getInstructorReviews,
    createReview,
    updateReview,
    deleteReview,
} from "../controllers/review.controller";

const router = Router();

// Public review lookup on instructor
router.get("/instructors/:instructorId/reviews", getInstructorReviews);

// Client actions
router.post("/instructors/:instructorId/reviews", authenticate, requireRole("CLIENT"), createReview);
router.patch("/:reviewId", authenticate, requireRole("CLIENT"), updateReview);
router.delete("/:reviewId", authenticate, requireRole("CLIENT"), deleteReview);

export default router;
