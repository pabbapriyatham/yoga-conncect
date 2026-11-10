import { Request, Response } from "express";
import jwt from "jsonwebtoken";
import { prisma } from "../lib/prisma";

/**
 * Optional client identification helper from Bearer token
 */
async function getOptionalClientId(req: Request): Promise<string | null> {
    try {
        const authHeader = req.headers.authorization;
        if (!authHeader || !authHeader.startsWith("Bearer ")) return null;
        const token = authHeader.split(" ")[1];
        const jwtSecret = process.env.JWT_SECRET;
        if (!jwtSecret) return null;
        const decoded = jwt.verify(token, jwtSecret, { algorithms: ["HS256"] }) as any;
        if (typeof decoded?.userId !== "string") return null;

        const user = await prisma.users.findUnique({
            where: { id: decoded.userId },
            select: { role: true, account_status: true },
        });
        if (!user || user.role !== "CLIENT" || user.account_status !== "ACTIVE") return null;

        const client = await prisma.clients.findUnique({
            where: { user_id: decoded.userId },
            select: { id: true },
        });
        return client?.id || null;
    } catch {
        return null;
    }
}

// ----------------------------------------------------------------------
// 1. PUBLIC INSTRUCTOR MARKETPLACE SEARCH / LISTING
// ----------------------------------------------------------------------

export async function getPublicInstructors(req: Request, res: Response) {
    try {
        const page = Math.max(1, parseInt(String(req.query.page || "1"), 10) || 1);
        const limit = Math.min(50, Math.max(1, parseInt(String(req.query.limit || "20"), 10) || 20));
        const skip = (page - 1) * limit;

        const {
            city,
            country,
            teaching_mode,
            style_id,
            service_id,
            condition_id,
            language_id,
            min_price,
            max_price,
            search,
            featured,
            min_rating,
            min_experience,
            verified_only,
        } = req.query;

        // Build Prisma where clause
        const where: any = {
            profile_status: "PUBLISHED",
            users_instructors_user_idTousers: {
                account_status: "ACTIVE",
            },
        };

        if (teaching_mode !== undefined && (typeof teaching_mode !== "string" || !["ONLINE", "OFFLINE", "HYBRID"].includes(teaching_mode.trim().toUpperCase()))) {
            return res.status(400).json({ success: false, message: "Invalid teaching_mode filter" });
        }
        for (const [name, value] of [["featured", featured], ["verified_only", verified_only]] as const) {
            if (value !== undefined && (typeof value !== "string" || !["true", "false"].includes(value.toLowerCase()))) {
                return res.status(400).json({ success: false, message: `${name} must be true or false` });
            }
        }
        for (const [name, value] of [["min_price", min_price], ["max_price", max_price], ["min_rating", min_rating], ["min_experience", min_experience]] as const) {
            if (value !== undefined && (typeof value !== "string" || value.trim() === "" || !Number.isFinite(Number(value)) || Number(value) < 0)) {
                return res.status(400).json({ success: false, message: `${name} must be a non-negative number` });
            }
        }
        if (min_price !== undefined && max_price !== undefined && Number(min_price) > Number(max_price)) {
            return res.status(400).json({ success: false, message: "min_price cannot exceed max_price" });
        }
        for (const [name, value] of [["style_id", style_id], ["service_id", service_id], ["condition_id", condition_id], ["language_id", language_id]] as const) {
            if (value !== undefined && (typeof value !== "string" || !/^\d+$/.test(value) || Number(value) < 1)) {
                return res.status(400).json({ success: false, message: `${name} must be a positive integer` });
            }
        }

        if (typeof city === "string" && city.trim()) {
            where.city = {
                contains: city.trim(),
                mode: "insensitive",
            };
        }

        if (typeof country === "string" && country.trim()) {
            where.country = {
                contains: country.trim(),
                mode: "insensitive",
            };
        }

        if (typeof teaching_mode === "string" && teaching_mode.trim()) {
            where.teaching_mode = {
                equals: teaching_mode.trim().toUpperCase(),
                mode: "insensitive",
            };
        }

        if (featured !== undefined) {
            where.featured = String(featured).toLowerCase() === "true";
        }

        if (verified_only !== undefined && String(verified_only).toLowerCase() === "true") {
            where.verified = true;
        }

        if (min_rating !== undefined) {
            const r = Number(min_rating);
            if (!isNaN(r) && r >= 0) {
                where.average_rating = { gte: r };
            }
        }

        if (min_experience !== undefined) {
            const exp = Number(min_experience);
            if (!isNaN(exp) && exp >= 0) {
                where.experience_years = { gte: exp };
            }
        }

        // Pricing filter (hourly_rate)
        if (min_price !== undefined || max_price !== undefined) {
            where.hourly_rate = {};
            if (min_price !== undefined) {
                const min = Number(min_price);
                if (!isNaN(min) && min >= 0) {
                    where.hourly_rate.gte = min;
                }
            }
            if (max_price !== undefined) {
                const max = Number(max_price);
                if (!isNaN(max) && max >= 0) {
                    where.hourly_rate.lte = max;
                }
            }
        }

        // Style ID filter
        if (style_id !== undefined) {
            const sId = Number(style_id);
            if (!isNaN(sId)) {
                where.instructor_yoga_styles = {
                    some: {
                        yoga_style_id: sId,
                    },
                };
            }
        }

        // Service ID filter
        if (service_id !== undefined) {
            const srvId = Number(service_id);
            if (!isNaN(srvId)) {
                where.instructor_services = {
                    some: {
                        service_id: srvId,
                    },
                };
            }
        }

        // Condition ID filter
        if (condition_id !== undefined) {
            const cId = Number(condition_id);
            if (!isNaN(cId)) {
                where.instructor_conditions = {
                    some: {
                        condition_id: cId,
                    },
                };
            }
        }

        if (language_id !== undefined) {
            where.instructor_languages = { some: { language_id: Number(language_id) } };
        }

        // General text search
        if (typeof search === "string" && search.trim()) {
            const term = search.trim();
            where.OR = [
                { headline: { contains: term, mode: "insensitive" } },
                { bio: { contains: term, mode: "insensitive" } },
                { city: { contains: term, mode: "insensitive" } },
                { state: { contains: term, mode: "insensitive" } },
                { country: { contains: term, mode: "insensitive" } },
                {
                    users_instructors_user_idTousers: {
                        full_name: { contains: term, mode: "insensitive" },
                    },
                },
            ];
        }

        const optionalClientId = await getOptionalClientId(req);

        const [total, instructors] = await Promise.all([
            prisma.instructors.count({ where }),
            prisma.instructors.findMany({
                where,
                skip,
                take: limit,
                orderBy: [
                    { featured: "desc" },
                    { average_rating: "desc" },
                    { total_reviews: "desc" },
                    { created_at: "desc" },
                ],
                include: {
                    users_instructors_user_idTousers: {
                        select: {
                            id: true,
                            full_name: true,
                            profile_photo: true,
                        },
                    },
                    instructor_yoga_styles: {
                        include: {
                            yoga_styles: true,
                        },
                    },
                    instructor_services: {
                        include: {
                            services: true,
                        },
                    },
                    instructor_languages: {
                        include: {
                            languages: true,
                        },
                    },
                },
            }),
        ]);

        let favoritedInstructorIds = new Set<string>();
        if (optionalClientId) {
            const favs = await prisma.favorites.findMany({
                where: { client_id: optionalClientId },
                select: { instructor_id: true },
            });
            favoritedInstructorIds = new Set(favs.map((f) => f.instructor_id));
        }

        const formatted = instructors.map((inst) => ({
            id: inst.id,
            user_id: inst.user_id,
            user: {
                id: inst.users_instructors_user_idTousers.id,
                full_name: inst.users_instructors_user_idTousers.full_name,
                profile_photo: inst.users_instructors_user_idTousers.profile_photo,
            },
            headline: inst.headline,
            bio: inst.bio,
            experience_years: inst.experience_years,
            hourly_rate: inst.hourly_rate ? Number(inst.hourly_rate) : null,
            trial_session_price: inst.trial_session_price ? Number(inst.trial_session_price) : null,
            group_session_price: inst.group_session_price ? Number(inst.group_session_price) : null,
            corporate_session_price: inst.corporate_session_price ? Number(inst.corporate_session_price) : null,
            currency: inst.currency,
            offers_free_trial: inst.offers_free_trial,
            trial_duration_minutes: inst.trial_duration_minutes,
            session_duration_minutes: inst.session_duration_minutes,
            timezone: inst.timezone,
            city: inst.city,
            state: inst.state,
            country: inst.country,
            teaching_mode: inst.teaching_mode,
            average_rating: inst.average_rating ? Number(inst.average_rating) : 0,
            total_reviews: inst.total_reviews ?? 0,
            total_sessions: inst.total_sessions ?? 0,
            verified: inst.verified ?? false,
            verification_level: inst.verification_level,
            profile_banner: inst.profile_banner,
            profile_completion: inst.profile_completion ?? 0,
            featured: inst.featured ?? false,
            accepting_new_clients: inst.accepting_new_clients ?? true,
            is_favorited: optionalClientId ? favoritedInstructorIds.has(inst.id) : false,
            yoga_styles: inst.instructor_yoga_styles.map((s) => s.yoga_styles),
            services: inst.instructor_services.map((s) => s.services),
            languages: inst.instructor_languages.map((l) => l.languages),
        }));

        const totalPages = Math.ceil(total / limit);

        return res.json({
            success: true,
            data: formatted,
            pagination: {
                page,
                limit,
                total,
                total_pages: totalPages,
            },
        });
    } catch (error) {
        console.error("Get public instructors error:", error);

        return res.status(500).json({
            success: false,
            message: "Failed to fetch instructors",
        });
    }
}

// ----------------------------------------------------------------------
// 2. PUBLIC INSTRUCTOR DETAIL PROFILE
// ----------------------------------------------------------------------

export async function getPublicInstructorById(req: Request, res: Response) {
    try {
        const id = String(req.params.id);

        if (!id || id === "undefined") {
            return res.status(400).json({
                success: false,
                message: "Instructor ID is required",
            });
        }

        const optionalClientId = await getOptionalClientId(req);

        // Support lookup by instructor.id or instructor.user_id
        const instructor = await prisma.instructors.findFirst({
            where: {
                OR: [
                    { id: id },
                    { user_id: id },
                ],
                profile_status: "PUBLISHED",
                users_instructors_user_idTousers: {
                    account_status: "ACTIVE",
                },
            },
            include: {
                users_instructors_user_idTousers: {
                    select: {
                        id: true,
                        full_name: true,
                        profile_photo: true,
                        created_at: true,
                    },
                },
                instructor_yoga_styles: {
                    include: {
                        yoga_styles: true,
                    },
                },
                instructor_services: {
                    include: {
                        services: true,
                    },
                },
                instructor_conditions: {
                    include: {
                        conditions: true,
                    },
                },
                instructor_languages: {
                    include: {
                        languages: true,
                    },
                },
                instructor_gallery: {
                    select: {
                        id: true,
                        image_url: true,
                        caption: true,
                        created_at: true,
                    },
                    orderBy: {
                        created_at: "desc",
                    },
                },
                instructor_certificates: {
                    where: {
                        verification_status: "APPROVED",
                    },
                    select: {
                        id: true,
                        certificate_name: true,
                        issuing_organization: true,
                        issue_date: true,
                        expiry_date: true,
                        verification_status: true,
                    },
                },
                availability: {
                    select: {
                        id: true,
                        day_of_week: true,
                        start_time: true,
                        end_time: true,
                        is_available: true,
                    },
                    orderBy: [
                        { day_of_week: "asc" },
                        { start_time: "asc" },
                    ],
                },
                reviews: {
                    where: {
                        review_status: "VISIBLE",
                    },
                    take: 5,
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
                    },
                },
            },
        });

        if (!instructor) {
            return res.status(404).json({
                success: false,
                message: "Instructor not found",
            });
        }

        // Increment profile views asynchronously without blocking response
        prisma.instructors.update({
            where: { id: instructor.id },
            data: {
                profile_views: {
                    increment: 1,
                },
            },
        }).catch((err) => console.error("Error incrementing profile views:", err));

        let isFavorited = false;
        if (optionalClientId) {
            const fav = await prisma.favorites.findUnique({
                where: {
                    client_id_instructor_id: {
                        client_id: optionalClientId,
                        instructor_id: instructor.id,
                    },
                },
            });
            isFavorited = Boolean(fav);
        }

        const formattedAvailability = (instructor.availability || []).map((slot) => ({
            id: slot.id,
            day_of_week: slot.day_of_week,
            start_time: slot.start_time.toISOString().slice(11, 16),
            end_time: slot.end_time.toISOString().slice(11, 16),
            is_available: slot.is_available ?? true,
        }));

        const formattedRecentReviews = (instructor.reviews || []).map((r) => ({
            id: r.id,
            rating: r.rating,
            review_title: r.review_title,
            review: r.review,
            reviewer: r.anonymous
                ? { full_name: "Anonymous Student", profile_photo: null }
                : {
                    full_name: r.clients.users.full_name,
                    profile_photo: r.clients.users.profile_photo,
                },
            created_at: r.created_at,
        }));

        const responseData = {
            id: instructor.id,
            user_id: instructor.user_id,
            user: {
                id: instructor.users_instructors_user_idTousers?.id,
                full_name: instructor.users_instructors_user_idTousers?.full_name,
                profile_photo: instructor.users_instructors_user_idTousers?.profile_photo,
                member_since: instructor.users_instructors_user_idTousers?.created_at,
            },
            headline: instructor.headline,
            bio: instructor.bio,
            experience_years: instructor.experience_years,
            years_teaching: instructor.years_teaching,
            years_practicing: instructor.years_practicing,
            teaching_since: instructor.teaching_since,
            qualification: instructor.qualification,
            certification_body: instructor.certification_body,
            hourly_rate: instructor.hourly_rate ? Number(instructor.hourly_rate) : null,
            trial_session_price: instructor.trial_session_price ? Number(instructor.trial_session_price) : null,
            group_session_price: instructor.group_session_price ? Number(instructor.group_session_price) : null,
            corporate_session_price: instructor.corporate_session_price ? Number(instructor.corporate_session_price) : null,
            currency: instructor.currency,
            offers_free_trial: instructor.offers_free_trial,
            trial_duration_minutes: instructor.trial_duration_minutes,
            session_duration_minutes: instructor.session_duration_minutes,
            timezone: instructor.timezone,
            availability_timezone_confirmed: instructor.availability_timezone_confirmed,
            city: instructor.city,
            state: instructor.state,
            country: instructor.country,
            address: instructor.address,
            latitude: instructor.latitude ? Number(instructor.latitude) : null,
            longitude: instructor.longitude ? Number(instructor.longitude) : null,
            teaching_mode: instructor.teaching_mode,
            average_rating: instructor.average_rating ? Number(instructor.average_rating) : 0,
            total_reviews: instructor.total_reviews ?? 0,
            total_sessions: instructor.total_sessions ?? 0,
            verified: instructor.verified ?? false,
            verification_level: instructor.verification_level,
            profile_banner: instructor.profile_banner,
            profile_completion: instructor.profile_completion ?? 0,
            profile_status: instructor.profile_status,
            featured: instructor.featured ?? false,
            accepting_new_clients: instructor.accepting_new_clients ?? true,
            is_favorited: isFavorited,
            response_time: instructor.response_time,
            response_rate: instructor.response_rate ? Number(instructor.response_rate) : null,
            website: instructor.website,
            instagram_url: instructor.instagram_url,
            linkedin_url: instructor.linkedin_url,
            youtube_url: instructor.youtube_url,
            cancellation_policy: instructor.cancellation_policy,
            max_group_size: instructor.max_group_size,
            minimum_booking_notice: instructor.minimum_booking_notice,
            yoga_styles: (instructor.instructor_yoga_styles || []).map((s) => s.yoga_styles),
            services: (instructor.instructor_services || []).map((s) => s.services),
            conditions: (instructor.instructor_conditions || []).map((c) => ({
                ...c.conditions,
                years_experience: c.years_experience,
            })),
            languages: (instructor.instructor_languages || []).map((l) => l.languages),
            gallery: instructor.instructor_gallery || [],
            certificates: instructor.instructor_certificates || [],
            availability: formattedAvailability,
            recent_reviews: formattedRecentReviews,
        };

        return res.json({
            success: true,
            data: responseData,
        });
    } catch (error) {
        console.error("Get public instructor detail error:", error);

        return res.status(500).json({
            success: false,
            message: "Failed to fetch instructor details",
        });
    }
}
