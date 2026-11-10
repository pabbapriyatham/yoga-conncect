import { Request, Response } from "express";
import { prisma } from "../lib/prisma";

/**
 * Helper to retrieve or initialize the client record for the authenticated user
 */
async function getClientId(userId: string): Promise<string> {
    let client = await prisma.clients.findUnique({
        where: { user_id: userId },
        select: { id: true },
    });

    if (!client) {
        client = await prisma.clients.create({
            data: { user_id: userId },
            select: { id: true },
        });
    }

    return client.id;
}

/**
 * POST /api/favorites/:instructorId
 * Saves an instructor to the client's favorites
 */
export async function addFavorite(req: Request, res: Response) {
    try {
        const userId = req.user?.userId;
        const instructorId = String(req.params.instructorId || req.params.id);

        if (!userId) {
            return res.status(401).json({
                success: false,
                message: "Authentication required",
            });
        }

        if (!instructorId) {
            return res.status(400).json({
                success: false,
                message: "Instructor ID is required",
            });
        }

        // 1. Verify instructor exists
        const instructor = await prisma.instructors.findUnique({
            where: { id: instructorId },
            include: {
                users_instructors_user_idTousers: {
                    select: { account_status: true },
                },
            },
        });

        if (!instructor || instructor.profile_status !== "PUBLISHED" || instructor.users_instructors_user_idTousers.account_status !== "ACTIVE") {
            return res.status(404).json({
                success: false,
                message: "Instructor not found or inactive",
            });
        }

        const clientId = await getClientId(userId);

        // 2. Upsert favorite to prevent duplicates
        const favorite = await prisma.favorites.upsert({
            where: {
                client_id_instructor_id: {
                    client_id: clientId,
                    instructor_id: instructorId,
                },
            },
            create: {
                client_id: clientId,
                instructor_id: instructorId,
            },
            update: {},
        });

        return res.status(201).json({
            success: true,
            message: "Instructor added to favorites",
            data: {
                instructor_id: favorite.instructor_id,
                created_at: favorite.created_at,
            },
        });
    } catch (error: any) {
        console.error("Add favorite error:", error);
        return res.status(500).json({
            success: false,
            message: "Failed to add instructor to favorites",
        });
    }
}

/**
 * DELETE /api/favorites/:instructorId
 * Removes an instructor from the client's favorites
 */
export async function removeFavorite(req: Request, res: Response) {
    try {
        const userId = req.user?.userId;
        const instructorId = String(req.params.instructorId || req.params.id);

        if (!userId) {
            return res.status(401).json({
                success: false,
                message: "Authentication required",
            });
        }

        if (!instructorId) {
            return res.status(400).json({
                success: false,
                message: "Instructor ID is required",
            });
        }

        const clientId = await getClientId(userId);

        await prisma.favorites.deleteMany({
            where: {
                client_id: clientId,
                instructor_id: instructorId,
            },
        });

        return res.status(200).json({
            success: true,
            message: "Instructor removed from favorites",
        });
    } catch (error: any) {
        console.error("Remove favorite error:", error);
        return res.status(500).json({
            success: false,
            message: "Failed to remove instructor from favorites",
        });
    }
}

/**
 * GET /api/favorites
 * Lists all instructors favorited by the current client
 */
export async function getMyFavorites(req: Request, res: Response) {
    try {
        const userId = req.user?.userId;

        if (!userId) {
            return res.status(401).json({
                success: false,
                message: "Authentication required",
            });
        }

        const clientId = await getClientId(userId);

        const favorites = await prisma.favorites.findMany({
            where: {
                client_id: clientId,
                instructors: {
                    profile_status: "PUBLISHED",
                    users_instructors_user_idTousers: { account_status: "ACTIVE" },
                },
            },
            orderBy: { created_at: "desc" },
            include: {
                instructors: {
                    select: {
                        id: true,
                        headline: true,
                        bio: true,
                        city: true,
                        state: true,
                        country: true,
                        teaching_mode: true,
                        experience_years: true,
                        hourly_rate: true,
                        trial_session_price: true,
                        currency: true,
                        average_rating: true,
                        total_reviews: true,
                        verified: true,
                        verification_level: true,
                        profile_banner: true,
                        users_instructors_user_idTousers: {
                            select: {
                                full_name: true,
                                profile_photo: true,
                            },
                        },
                        instructor_yoga_styles: {
                            include: {
                                yoga_styles: {
                                    select: {
                                        id: true,
                                        style_name: true,
                                    },
                                },
                            },
                        },
                    },
                },
            },
        });

        const data = favorites.map((f) => ({
            id: f.instructors.id,
            full_name: f.instructors.users_instructors_user_idTousers.full_name,
            profile_photo: f.instructors.users_instructors_user_idTousers.profile_photo,
            headline: f.instructors.headline,
            bio: f.instructors.bio,
            city: f.instructors.city,
            state: f.instructors.state,
            country: f.instructors.country,
            teaching_mode: f.instructors.teaching_mode,
            experience_years: f.instructors.experience_years,
            hourly_rate: f.instructors.hourly_rate ? Number(f.instructors.hourly_rate) : null,
            trial_session_price: f.instructors.trial_session_price ? Number(f.instructors.trial_session_price) : null,
            currency: f.instructors.currency,
            average_rating: f.instructors.average_rating ? Number(f.instructors.average_rating) : 0,
            total_reviews: f.instructors.total_reviews || 0,
            verified: f.instructors.verified || false,
            verification_level: f.instructors.verification_level,
            profile_banner: f.instructors.profile_banner,
            favorited_at: f.created_at,
            yoga_styles: f.instructors.instructor_yoga_styles.map((s) => s.yoga_styles),
        }));

        return res.status(200).json({
            success: true,
            message: "Favorites retrieved successfully",
            data,
        });
    } catch (error: any) {
        console.error("Get favorites error:", error);
        return res.status(500).json({
            success: false,
            message: "Failed to retrieve favorites",
        });
    }
}

/**
 * GET /api/favorites/:instructorId
 * Checks whether the current client has favorited a specific instructor
 */
export async function checkIsFavorite(req: Request, res: Response) {
    try {
        const userId = req.user?.userId;
        const instructorId = String(req.params.instructorId || req.params.id);

        if (!userId) {
            return res.status(401).json({
                success: false,
                message: "Authentication required",
            });
        }

        const clientId = await getClientId(userId);

        const existing = await prisma.favorites.findUnique({
            where: {
                client_id_instructor_id: {
                    client_id: clientId,
                    instructor_id: instructorId,
                },
            },
        });

        return res.status(200).json({
            success: true,
            data: {
                instructor_id: instructorId,
                is_favorited: Boolean(existing),
            },
        });
    } catch (error: any) {
        console.error("Check favorite error:", error);
        return res.status(500).json({
            success: false,
            message: "Failed to check favorite status",
        });
    }
}
