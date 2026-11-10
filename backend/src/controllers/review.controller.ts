import { Request, Response } from "express";
import { prisma } from "../lib/prisma";

/**
 * Helper to recalculate and persist an instructor's aggregate rating in a transaction
 */
export async function recalculateInstructorRating(tx: any, instructorId: string) {
    // Every rating writer (including admin moderation) uses this same lock.
    const key = `instructor_rating_${instructorId}`;
    await tx.$executeRaw`SELECT pg_advisory_xact_lock(hashtext(${key}))`;
    const aggregations = await tx.reviews.aggregate({
        where: {
            instructor_id: instructorId,
            review_status: "VISIBLE",
        },
        _avg: {
            rating: true,
        },
        _count: {
            id: true,
        },
    });

    const avgRating = aggregations._avg.rating ? Number(aggregations._avg.rating.toFixed(2)) : 0;
    const totalCount = aggregations._count.id || 0;

    await tx.instructors.update({
        where: { id: instructorId },
        data: {
            average_rating: avgRating,
            total_reviews: totalCount,
            updated_at: new Date(),
        },
    });

    return { average_rating: avgRating, total_reviews: totalCount };
}

/**
 * GET /api/instructors/:instructorId/reviews
 * Public endpoint returning visible reviews with reviewer display and rating summary
 */
export async function getInstructorReviews(req: Request, res: Response) {
    try {
        const instructorId = String(req.params.instructorId || req.params.id);
        const page = Math.max(1, (parseInt(String(req.query.page || "1"), 10) || 1));
        const limit = Math.min(50, Math.max(1, (parseInt(String(req.query.limit || "10"), 10) || 10)));
        const skip = (page - 1) * limit;

        const where = {
            instructor_id: instructorId,
            review_status: "VISIBLE" as const,
        };

        const [total, reviews, instructor] = await Promise.all([
            prisma.reviews.count({ where }),
            prisma.reviews.findMany({
                where,
                skip,
                take: limit,
                orderBy: { created_at: "desc" },
                include: {
                    clients: {
                        include: {
                            users: {
                                select: {
                                    full_name: true,
                                    profile_photo: true,
                                },
                            },
                        },
                    },
                    sessions: {
                        select: {
                            session_title: true,
                            session_date: true,
                            services: {
                                select: {
                                    service_name: true,
                                },
                            },
                        },
                    },
                },
            }),
            prisma.instructors.findFirst({
                where: {
                    id: instructorId,
                    profile_status: "PUBLISHED",
                    users_instructors_user_idTousers: { account_status: "ACTIVE" },
                },
                select: {
                    average_rating: true,
                    total_reviews: true,
                },
            }),
        ]);

        if (!instructor) {
            return res.status(404).json({
                success: false,
                message: "Instructor not found",
            });
        }

        // Compute rating distribution
        const distribution = { 5: 0, 4: 0, 3: 0, 2: 0, 1: 0 };
        const allVisible = await prisma.reviews.findMany({
            where,
            select: { rating: true },
        });

        for (const r of allVisible) {
            if (r.rating in distribution) {
                distribution[r.rating as keyof typeof distribution]++;
            }
        }

        const data = reviews.map((r) => ({
            id: r.id,
            rating: r.rating,
            review_title: r.review_title,
            review: r.review,
            would_recommend: r.would_recommend,
            anonymous: r.anonymous,
            reviewer: r.anonymous
                ? { full_name: "Anonymous Student", profile_photo: null }
                : {
                    full_name: r.clients.users.full_name,
                    profile_photo: r.clients.users.profile_photo,
                },
            session: r.sessions
                ? {
                    title: r.sessions.session_title,
                    date: r.sessions.session_date,
                    service: r.sessions.services?.service_name || null,
                }
                : null,
            created_at: r.created_at,
        }));

        return res.status(200).json({
            success: true,
            summary: {
                average_rating: instructor.average_rating ? Number(instructor.average_rating) : 0,
                total_reviews: instructor.total_reviews || 0,
                distribution,
            },
            pagination: {
                total,
                page,
                limit,
                total_pages: Math.ceil(total / limit) || 1,
            },
            data,
        });
    } catch (error: any) {
        console.error("Get instructor reviews error:", error);
        return res.status(500).json({
            success: false,
            message: "Failed to retrieve instructor reviews",
        });
    }
}

/**
 * POST /api/instructors/:instructorId/reviews
 * Creates a review for an instructor following a completed booking session
 */
export async function createReview(req: Request, res: Response) {
    try {
        const userId = req.user?.userId;
        const instructorId = String(req.params.instructorId || req.params.id);
        const { session_id, rating, review_title, review, would_recommend, anonymous } = req.body || {};

        if (!userId) {
            return res.status(401).json({
                success: false,
                message: "Authentication required",
            });
        }

        if (!session_id) {
            return res.status(400).json({
                success: false,
                message: "Session ID is required to leave a review",
            });
        }

        if (typeof session_id !== "string" || !/^[0-9a-f]{8}-[0-9a-f]{4}-[1-8][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i.test(session_id)) {
            return res.status(400).json({ success: false, message: "Invalid session ID" });
        }

        const ratingNum = rating;
        if (typeof ratingNum !== "number" || !Number.isInteger(ratingNum) || ratingNum < 1 || ratingNum > 5) {
            return res.status(400).json({
                success: false,
                message: "Rating must be an integer between 1 and 5",
            });
        }

        if (review && typeof review === "string" && review.length > 2000) {
            return res.status(400).json({
                success: false,
                message: "Review text cannot exceed 2000 characters",
            });
        }

        if (would_recommend !== undefined && typeof would_recommend !== "boolean") {
            return res.status(400).json({ success: false, message: "would_recommend must be a boolean" });
        }
        if (anonymous !== undefined && typeof anonymous !== "boolean") {
            return res.status(400).json({ success: false, message: "anonymous must be a boolean" });
        }

        // 1. Get client record
        let client = await prisma.clients.findUnique({
            where: { user_id: userId },
            select: { id: true },
        });

        if (!client) {
            return res.status(403).json({
                success: false,
                message: "Only registered clients can submit reviews",
            });
        }

        // 2. Validate session eligibility
        const session = await prisma.sessions.findUnique({
            where: { id: String(session_id) },
            include: {
                instructors: {
                    select: { user_id: true },
                },
            },
        });

        if (!session) {
            return res.status(404).json({
                success: false,
                message: "Booking session not found",
            });
        }

        if (session.client_id !== client.id) {
            return res.status(403).json({
                success: false,
                message: "You can only review sessions you participated in",
            });
        }

        if (session.instructor_id !== instructorId) {
            return res.status(400).json({
                success: false,
                message: "Session does not match the specified instructor",
            });
        }

        if (session.session_status !== "COMPLETED") {
            return res.status(400).json({
                success: false,
                message: "You can only review a booking after it has been completed",
            });
        }

        const sessionEnd = session.end_at ? new Date(session.end_at) : new Date(session.session_date);
        if (!session.end_at) {
            const endTimeParts = session.end_time.toISOString().match(/(\d{2}):(\d{2}):(\d{2})/);
            if (endTimeParts) sessionEnd.setUTCHours(Number(endTimeParts[1]), Number(endTimeParts[2]), Number(endTimeParts[3]));
        }
        if (sessionEnd > new Date()) {
            return res.status(400).json({
                success: false,
                message: "You cannot review a session before it has ended",
            });
        }

        // 3. Check for existing review
        const existingReview = await prisma.reviews.findUnique({
            where: { session_id: String(session_id) },
        });

        if (existingReview) {
            return res.status(409).json({
                success: false,
                message: "This session has already been reviewed",
            });
        }

        // 4. Create review and recalculate instructor rating in atomic transaction
        const result = await prisma.$transaction(async (tx) => {
            const newReview = await tx.reviews.create({
                data: {
                    session_id: String(session_id),
                    client_id: client.id,
                    instructor_id: instructorId,
                    rating: ratingNum,
                    review_title: review_title ? String(review_title).slice(0, 255) : null,
                    review: review ? String(review) : null,
                    would_recommend: would_recommend ?? true,
                    anonymous: anonymous ?? false,
                    review_status: "VISIBLE",
                },
            });

            const updatedStats = await recalculateInstructorRating(tx, instructorId);

            // Create notification for instructor
            await tx.notifications.create({
                data: {
                    user_id: session.instructors.user_id,
                    title: "New Review Received",
                    message: `A client left a ${ratingNum}-star review for your session.`,
                    notification_type: "REVIEW",
                    redirect_url: `/instructor/reviews`,
                },
            });

            return { newReview, updatedStats };
        });

        return res.status(201).json({
            success: true,
            message: "Review submitted successfully",
            data: result.newReview,
            instructor_stats: result.updatedStats,
        });
    } catch (error: any) {
        if (error.code === "P2002") {
            return res.status(409).json({ success: false, message: "This session has already been reviewed" });
        }

        console.error("Create review error:", error);
        return res.status(500).json({
            success: false,
            message: "Failed to submit review",
        });
    }
}

/**
 * PATCH /api/reviews/:reviewId
 * Allows review author to edit review text or rating
 */
export async function updateReview(req: Request, res: Response) {
    try {
        const userId = req.user?.userId;
        const reviewId = String(req.params.reviewId || req.params.id);
        const { rating, review_title, review, would_recommend, anonymous } = req.body || {};

        if (!userId) {
            return res.status(401).json({
                success: false,
                message: "Authentication required",
            });
        }

        const client = await prisma.clients.findUnique({
            where: { user_id: userId },
            select: { id: true },
        });

        const existing = await prisma.reviews.findUnique({
            where: { id: reviewId },
        });

        if (!existing) {
            return res.status(404).json({
                success: false,
                message: "Review not found",
            });
        }

        if (!client || existing.client_id !== client.id) {
            return res.status(403).json({
                success: false,
                message: "You can only edit your own reviews",
            });
        }

        const updateData: any = { updated_at: new Date() };

        if (rating !== undefined) {
            const ratingNum = rating;
            if (typeof ratingNum !== "number" || !Number.isInteger(ratingNum) || ratingNum < 1 || ratingNum > 5) {
                return res.status(400).json({
                    success: false,
                    message: "Rating must be an integer between 1 and 5",
                });
            }
            updateData.rating = ratingNum;
        }

        if (review_title !== undefined) {
            updateData.review_title = review_title ? String(review_title).slice(0, 255) : null;
        }

        if (review !== undefined) {
            if (review && String(review).length > 2000) {
                return res.status(400).json({
                    success: false,
                    message: "Review text cannot exceed 2000 characters",
                });
            }
            updateData.review = review ? String(review) : null;
        }

        if (would_recommend !== undefined) {
            if (typeof would_recommend !== "boolean") {
                return res.status(400).json({ success: false, message: "would_recommend must be a boolean" });
            }
            updateData.would_recommend = would_recommend;
        }

        if (anonymous !== undefined) {
            if (typeof anonymous !== "boolean") {
                return res.status(400).json({ success: false, message: "anonymous must be a boolean" });
            }
            updateData.anonymous = anonymous;
        }

        const result = await prisma.$transaction(async (tx) => {
            const updated = await tx.reviews.update({
                where: { id: reviewId },
                data: updateData,
            });

            const updatedStats = await recalculateInstructorRating(tx, existing.instructor_id);

            return { updated, updatedStats };
        });

        return res.status(200).json({
            success: true,
            message: "Review updated successfully",
            data: result.updated,
            instructor_stats: result.updatedStats,
        });
    } catch (error: any) {
        console.error("Update review error:", error);
        return res.status(500).json({
            success: false,
            message: "Failed to update review",
        });
    }
}

/**
 * DELETE /api/reviews/:reviewId
 * Allows review author to delete their review
 */
export async function deleteReview(req: Request, res: Response) {
    try {
        const userId = req.user?.userId;
        const reviewId = String(req.params.reviewId || req.params.id);

        if (!userId) {
            return res.status(401).json({
                success: false,
                message: "Authentication required",
            });
        }

        const client = await prisma.clients.findUnique({
            where: { user_id: userId },
            select: { id: true },
        });

        const existing = await prisma.reviews.findUnique({
            where: { id: reviewId },
        });

        if (!existing) {
            return res.status(404).json({
                success: false,
                message: "Review not found",
            });
        }

        if (!client || existing.client_id !== client.id) {
            return res.status(403).json({
                success: false,
                message: "You can only delete your own reviews",
            });
        }

        await prisma.$transaction(async (tx) => {
            await tx.reviews.delete({
                where: { id: reviewId },
            });

            await recalculateInstructorRating(tx, existing.instructor_id);
        });

        return res.status(200).json({
            success: true,
            message: "Review deleted successfully",
        });
    } catch (error: any) {
        console.error("Delete review error:", error);
        return res.status(500).json({
            success: false,
            message: "Failed to delete review",
        });
    }
}
