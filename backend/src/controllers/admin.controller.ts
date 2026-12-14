import { Response } from "express";
import { recalculateInstructorRating } from "./review.controller";
import { prisma } from "../lib/prisma";
import { AuthenticatedRequest } from "../middleware/auth.middleware";
import { supabase } from "../lib/supabase";
import type { verification_status_enum } from "../../generated/prisma/enums";

const uuidPattern = /^[0-9a-f]{8}-[0-9a-f]{4}-[1-8][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i;

// ----------------------------------------------------------------------
// 1. LIST ALL INSTRUCTORS (ADMIN)
// ----------------------------------------------------------------------

export async function getAdminInstructors(
    req: AuthenticatedRequest,
    res: Response
) {
    try {
        const page = Math.max(1, parseInt(String(req.query.page || "1"), 10) || 1);
        const limit = Math.min(100, Math.max(1, parseInt(String(req.query.limit || "20"), 10) || 20));
        const skip = (page - 1) * limit;

        const {
            account_status,
            verification_level,
            profile_status,
            search,
        } = req.query;

        const where: any = {};

        if (profile_status !== undefined && (typeof profile_status !== "string" || !["DRAFT", "PUBLISHED"].includes(profile_status.trim().toUpperCase()))) {
            return res.status(400).json({ success: false, message: "Invalid profile_status filter" });
        }
        if (verification_level !== undefined && (typeof verification_level !== "string" || !["UNVERIFIED", "PENDING", "VERIFIED", "PREMIUM_VERIFIED"].includes(verification_level.trim().toUpperCase()))) {
            return res.status(400).json({ success: false, message: "Invalid verification_level filter" });
        }
        if (account_status !== undefined && (typeof account_status !== "string" || !["ACTIVE", "INACTIVE", "SUSPENDED", "PENDING"].includes(account_status.trim().toUpperCase()))) {
            return res.status(400).json({ success: false, message: "Invalid account_status filter" });
        }

        if (typeof profile_status === "string" && profile_status.trim()) {
            where.profile_status = profile_status.trim().toUpperCase();
        }

        if (typeof verification_level === "string" && verification_level.trim()) {
            where.verification_level = verification_level.trim().toUpperCase();
        }

        if (typeof account_status === "string" && account_status.trim()) {
            where.users_instructors_user_idTousers = {
                account_status: account_status.trim().toUpperCase(),
            };
        }

        if (typeof search === "string" && search.trim()) {
            const term = search.trim();
            where.OR = [
                { headline: { contains: term, mode: "insensitive" } },
                { city: { contains: term, mode: "insensitive" } },
                {
                    users_instructors_user_idTousers: {
                        full_name: { contains: term, mode: "insensitive" },
                    },
                },
                {
                    users_instructors_user_idTousers: {
                        email: { contains: term, mode: "insensitive" },
                    },
                },
            ];
        }

        const [total, instructors] = await Promise.all([
            prisma.instructors.count({ where }),
            prisma.instructors.findMany({
                where,
                skip,
                take: limit,
                orderBy: { created_at: "desc" },
                include: {
                    users_instructors_user_idTousers: {
                        select: {
                            id: true,
                            full_name: true,
                            email: true,
                            phone: true,
                            role: true,
                            account_status: true,
                            created_at: true,
                            last_login: true,
                        },
                    },
                    users_instructors_verified_byTousers: {
                        select: {
                            id: true,
                            full_name: true,
                            email: true,
                        },
                    },
                    _count: {
                        select: {
                            instructor_certificates: true,
                            instructor_gallery: true,
                            instructor_yoga_styles: true,
                            instructor_services: true,
                            instructor_conditions: true,
                            availability: true,
                        },
                    },
                },
            }),
        ]);

        const formatted = instructors.map((inst) => ({
            id: inst.id,
            user_id: inst.user_id,
            user: inst.users_instructors_user_idTousers,
            headline: inst.headline,
            city: inst.city,
            state: inst.state,
            country: inst.country,
            hourly_rate: inst.hourly_rate ? Number(inst.hourly_rate) : null,
            teaching_mode: inst.teaching_mode,
            profile_status: inst.profile_status,
            profile_completion: inst.profile_completion ?? 0,
            verified: inst.verified ?? false,
            verification_level: inst.verification_level,
            verified_at: inst.verified_at,
            verified_by: inst.users_instructors_verified_byTousers,
            created_at: inst.created_at,
            counts: inst._count,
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
        console.error("Admin get instructors error:", error);

        return res.status(500).json({
            success: false,
            message: "Failed to fetch instructors",
        });
    }
}

export async function getAdminInstructorProfile(req: AuthenticatedRequest, res: Response) {
    try {
        const profile = await prisma.instructors.findUnique({
            where: { id: String(req.params.id) },
            select: {
                id: true,
                headline: true,
                bio: true,
                qualification: true,
                certification_body: true,
                years_teaching: true,
                hourly_rate: true,
                currency: true,
                city: true,
                state: true,
                country: true,
                teaching_mode: true,
                profile_status: true,
                profile_completion: true,
                verified: true,
                users_instructors_user_idTousers: {
                    select: { full_name: true, email: true, account_status: true },
                },
                instructor_yoga_styles: { select: { yoga_styles: { select: { style_name: true } } } },
                instructor_languages: { select: { languages: { select: { language_name: true } } } },
                instructor_services: { select: { services: { select: { service_name: true } } } },
                instructor_gallery: {
                    orderBy: { created_at: "desc" },
                    select: { id: true, image_url: true, caption: true },
                },
            },
        });
        if (!profile) return res.status(404).json({ success: false, message: "Instructor not found" });

        const {
            users_instructors_user_idTousers: user,
            instructor_yoga_styles: styles,
            instructor_languages: languages,
            instructor_services: services,
            instructor_gallery: gallery,
            ...details
        } = profile;
        res.setHeader("Cache-Control", "no-store");
        return res.json({
            success: true,
            data: {
                ...details,
                user,
                styles: styles.map(({ yoga_styles }) => yoga_styles.style_name),
                languages: languages.map(({ languages }) => languages.language_name),
                services: services.map(({ services }) => services.service_name),
                gallery,
            },
        });
    } catch (error: any) {
        console.error("Admin instructor profile load failed", { code: error?.code });
        return res.status(500).json({ success: false, message: "Failed to load the instructor profile" });
    }
}

// ----------------------------------------------------------------------
// 2. UPDATE INSTRUCTOR ACCOUNT STATUS (PENDING -> ACTIVE, ETC.)
// ----------------------------------------------------------------------

export async function updateInstructorAccountStatus(
    req: AuthenticatedRequest,
    res: Response
) {
    try {
        const id = String(req.params.id);
        const { account_status, profile_status } = req.body || {};

        if (!account_status && !profile_status) {
            return res.status(400).json({
                success: false,
                message: "account_status or profile_status must be provided",
            });
        }

        const validAccountStatuses = ["ACTIVE", "INACTIVE", "SUSPENDED", "PENDING"];
        if (account_status !== undefined && (typeof account_status !== "string" || !validAccountStatuses.includes(account_status.toUpperCase()))) {
            return res.status(400).json({
                success: false,
                message: `Invalid account_status. Must be one of: ${validAccountStatuses.join(", ")}`,
            });
        }

        const validProfileStatuses = ["DRAFT", "PUBLISHED"];
        if (profile_status !== undefined && (typeof profile_status !== "string" || !validProfileStatuses.includes(profile_status.toUpperCase()))) {
            return res.status(400).json({
                success: false,
                message: `Invalid profile_status. Must be one of: ${validProfileStatuses.join(", ")}`,
            });
        }

        const instructor = await prisma.instructors.findFirst({
            where: {
                OR: [{ id }, { user_id: id }],
            },
        });

        if (!instructor) {
            return res.status(404).json({
                success: false,
                message: "Instructor not found",
            });
        }

        await prisma.$transaction(async (tx) => {
            if (account_status) {
                await tx.users.update({
                    where: { id: instructor.user_id },
                    data: { account_status: account_status.toUpperCase() as any },
                });
            }

            if (profile_status) {
                await tx.instructors.update({
                    where: { id: instructor.id },
                    data: { profile_status: profile_status.toUpperCase(), updated_at: new Date() },
                });
            }
        });

        const updatedUser = await prisma.users.findUnique({
            where: { id: instructor.user_id },
            select: {
                id: true,
                full_name: true,
                email: true,
                role: true,
                account_status: true,
            },
        });

        const updatedInstructor = await prisma.instructors.findUnique({
            where: { id: instructor.id },
            select: {
                id: true,
                profile_status: true,
                profile_completion: true,
            },
        });

        return res.json({
            success: true,
            message: "Instructor status updated successfully",
            data: {
                user: updatedUser,
                instructor: updatedInstructor,
            },
        });
    } catch (error) {
        console.error("Update instructor status error:", error);

        return res.status(500).json({
            success: false,
            message: "Failed to update instructor status",
        });
    }
}

// ----------------------------------------------------------------------
// 3. UPDATE INSTRUCTOR VERIFICATION (ADMIN)
// ----------------------------------------------------------------------

export async function updateInstructorVerification(
    req: AuthenticatedRequest,
    res: Response
) {
    try {
        if (!req.user) {
            return res.status(401).json({
                success: false,
                message: "Authentication required",
            });
        }

        const id = String(req.params.id);
        const { verified, verification_level } = req.body || {};

        if (verified === undefined && !verification_level) {
            return res.status(400).json({
                success: false,
                message: "verified boolean or verification_level must be provided",
            });
        }

        const validLevels = ["UNVERIFIED", "PENDING", "VERIFIED", "PREMIUM_VERIFIED"];
        if (verified !== undefined && typeof verified !== "boolean") {
            return res.status(400).json({
                success: false,
                message: "verified must be a boolean",
            });
        }

        if (verification_level !== undefined && (typeof verification_level !== "string" || !validLevels.includes(verification_level.toUpperCase()))) {
            return res.status(400).json({
                success: false,
                message: `Invalid verification_level. Must be one of: ${validLevels.join(", ")}`,
            });
        }

        const normalizedLevel = typeof verification_level === "string" ? verification_level.toUpperCase() : undefined;
        if (verified !== undefined && normalizedLevel !== undefined) {
            const levelIsVerified = normalizedLevel === "VERIFIED" || normalizedLevel === "PREMIUM_VERIFIED";
            if (verified !== levelIsVerified) {
                return res.status(400).json({
                    success: false,
                    message: "verified and verification_level must describe the same verification state",
                });
            }
        }

        const instructor = await prisma.instructors.findFirst({
            where: {
                OR: [{ id }, { user_id: id }],
            },
        });

        if (!instructor) {
            return res.status(404).json({
                success: false,
                message: "Instructor not found",
            });
        }

        const isVerified = verified !== undefined ? verified : (normalizedLevel === "VERIFIED" || normalizedLevel === "PREMIUM_VERIFIED");
        const level = verification_level
            ? normalizedLevel
            : isVerified ? "VERIFIED" : "UNVERIFIED";

        const updated = await prisma.instructors.update({
            where: { id: instructor.id },
            data: {
                verified: isVerified,
                verification_level: level as any,
                verified_at: isVerified ? new Date() : null,
                verified_by: isVerified ? req.user.userId : null,
                updated_at: new Date(),
            },
            include: {
                users_instructors_user_idTousers: {
                    select: {
                        id: true,
                        full_name: true,
                        email: true,
                    },
                },
                users_instructors_verified_byTousers: {
                    select: {
                        id: true,
                        full_name: true,
                        email: true,
                    },
                },
            },
        });

        return res.json({
            success: true,
            message: "Instructor verification updated successfully",
            data: {
                id: updated.id,
                user: updated.users_instructors_user_idTousers,
                verified: updated.verified,
                verification_level: updated.verification_level,
                verified_at: updated.verified_at,
                verified_by: updated.users_instructors_verified_byTousers,
            },
        });
    } catch (error) {
        console.error("Update instructor verification error:", error);

        return res.status(500).json({
            success: false,
            message: "Failed to update instructor verification",
        });
    }
}

export async function getAdminCertificates(req: AuthenticatedRequest, res: Response) {
    try {
        const page = Math.max(1, parseInt(String(req.query.page || "1"), 10) || 1);
        const limit = Math.min(100, Math.max(1, parseInt(String(req.query.limit || "20"), 10) || 20));
        const { verification_status: status, instructor_id } = req.query;
        const valid = ["APPROVED", "REJECTED", "UNDER_REVIEW", "PENDING", "EXPIRED"];
        if (status !== undefined && (typeof status !== "string" || !valid.includes(status.toUpperCase()))) {
            return res.status(400).json({ success: false, message: "Invalid verification_status filter" });
        }
        if (instructor_id !== undefined && (typeof instructor_id !== "string" || !uuidPattern.test(instructor_id))) {
            return res.status(400).json({ success: false, message: "Invalid instructor ID" });
        }
        const where = {
            ...(status ? { verification_status: String(status).toUpperCase() as verification_status_enum } : {}),
            ...(typeof instructor_id === "string" ? { instructor_id } : {}),
        };
        const [total, rows] = await Promise.all([
            prisma.instructor_certificates.count({ where }),
            prisma.instructor_certificates.findMany({
                where, skip: (page - 1) * limit, take: limit,
                orderBy: { created_at: "desc" },
                include: { instructors: { select: { id: true, users_instructors_user_idTousers: { select: { full_name: true, email: true } } } } },
            }),
        ]);
        const data = await Promise.all(rows.map(async (row: any) => {
            let documentUrl: string | null = null;
            if (row.certificate_url?.startsWith("http")) documentUrl = row.certificate_url;
            else if (row.certificate_url) {
                try {
                    const result = await supabase.storage.from("certificates").createSignedUrl(row.certificate_url, 900);
                    documentUrl = result.data?.signedUrl || null;
                } catch { documentUrl = null; }
            }
            return {
                id: row.id, instructor_id: row.instructor_id,
                instructor: row.instructors?.users_instructors_user_idTousers,
                certificate_name: row.certificate_name, issuing_organization: row.issuing_organization,
                issue_date: row.issue_date, expiry_date: row.expiry_date,
                verification_status: row.verification_status, rejection_reason: row.rejection_reason,
                certificate_url: documentUrl, created_at: row.created_at,
            };
        }));
        res.setHeader("Cache-Control", "no-store");
        return res.json({ success: true, pagination: { total, page, limit, total_pages: Math.ceil(total / limit) || 1 }, data });
    } catch (error: any) {
        console.error("Admin certificate list failed", { code: error?.code });
        return res.status(500).json({ success: false, message: "Failed to retrieve certificates" });
    }
}

// ----------------------------------------------------------------------
// 4. VERIFY INDIVIDUAL CERTIFICATE (ADMIN)
// ----------------------------------------------------------------------

export async function verifyCertificate(
    req: AuthenticatedRequest,
    res: Response
) {
    try {
        if (!req.user) {
            return res.status(401).json({
                success: false,
                message: "Authentication required",
            });
        }

        const id = String(req.params.id);
        const { verification_status, rejection_reason } = req.body || {};

        const validStatuses = ["APPROVED", "REJECTED", "UNDER_REVIEW", "PENDING", "EXPIRED"];
        if (typeof verification_status !== "string" || !validStatuses.includes(verification_status.toUpperCase())) {
            return res.status(400).json({
                success: false,
                message: `Invalid verification_status. Must be one of: ${validStatuses.join(", ")}`,
            });
        }

        const certificate = await prisma.instructor_certificates.findUnique({
            where: { id },
        });

        if (!certificate) {
            return res.status(404).json({
                success: false,
                message: "Certificate not found",
            });
        }

        const updated = await prisma.instructor_certificates.update({
            where: { id },
            data: {
                verification_status: verification_status.toUpperCase() as any,
                verified_by: req.user.userId,
                verified_at: new Date(),
                rejection_reason: rejection_reason ? String(rejection_reason).trim() : null,
            },
        });

        return res.json({
            success: true,
            message: `Certificate ${verification_status.toLowerCase()} successfully`,
            data: {
                ...updated,
                file_size: updated.file_size ? Number(updated.file_size) : null,
            },
        });
    } catch (error) {
        console.error("Verify certificate error:", error);

        return res.status(500).json({
            success: false,
            message: "Failed to verify certificate",
        });
    }
}

// ----------------------------------------------------------------------
// 5. LIST ALL BOOKINGS (ADMIN)
// ----------------------------------------------------------------------

export async function getAdminBookings(req: AuthenticatedRequest, res: Response) {
    try {
        const page = Math.max(1, parseInt(String(req.query.page || "1"), 10) || 1);
        const limit = Math.min(100, Math.max(1, parseInt(String(req.query.limit || "20"), 10) || 20));
        const skip = (page - 1) * limit;

        const { status, instructor_id, client_id, search } = req.query;

        const where: any = {};

        if (status !== undefined && (typeof status !== "string" || !["PENDING", "CONFIRMED", "IN_PROGRESS", "COMPLETED", "CANCELLED", "RESCHEDULED", "NO_SHOW"].includes(status.trim().toUpperCase()))) {
            return res.status(400).json({ success: false, message: "Invalid booking status filter" });
        }
        if (instructor_id !== undefined && (typeof instructor_id !== "string" || !uuidPattern.test(instructor_id.trim()))) {
            return res.status(400).json({ success: false, message: "Invalid instructor_id filter" });
        }
        if (client_id !== undefined && (typeof client_id !== "string" || !uuidPattern.test(client_id.trim()))) {
            return res.status(400).json({ success: false, message: "Invalid client_id filter" });
        }

        if (typeof status === "string" && status.trim()) {
            where.session_status = status.trim().toUpperCase();
        }

        if (typeof instructor_id === "string" && instructor_id.trim()) {
            where.instructor_id = instructor_id.trim();
        }

        if (typeof client_id === "string" && client_id.trim()) {
            where.client_id = client_id.trim();
        }

        if (typeof search === "string" && search.trim()) {
            const term = search.trim();
            where.OR = [
                { session_title: { contains: term, mode: "insensitive" } },
                {
                    clients: {
                        users: {
                            full_name: { contains: term, mode: "insensitive" },
                        },
                    },
                },
                {
                    instructors: {
                        users_instructors_user_idTousers: {
                            full_name: { contains: term, mode: "insensitive" },
                        },
                    },
                },
            ];
        }

        const [total, bookings] = await Promise.all([
            prisma.sessions.count({ where }),
            prisma.sessions.findMany({
                where,
                skip,
                take: limit,
                orderBy: [{ session_date: "desc" }, { created_at: "desc" }],
                include: {
                    clients: {
                        include: {
                            users: {
                                select: {
                                    id: true,
                                    full_name: true,
                                    email: true,
                                    phone: true,
                                },
                            },
                        },
                    },
                    instructors: {
                        include: {
                            users_instructors_user_idTousers: {
                                select: {
                                    id: true,
                                    full_name: true,
                                    email: true,
                                    phone: true,
                                },
                            },
                        },
                    },
                    services: {
                        select: {
                            id: true,
                            service_name: true,
                        },
                    },
                },
            }),
        ]);

        return res.status(200).json({
            success: true,
            pagination: {
                total,
                page,
                limit,
                total_pages: Math.ceil(total / limit) || 1,
            },
            data: bookings,
        });
    } catch (error: any) {
        console.error("Get admin bookings error:", error);
        return res.status(500).json({
            success: false,
            message: "Failed to retrieve bookings",
        });
    }
}

// ----------------------------------------------------------------------
// 6. LIST ALL USERS (ADMIN)
// ----------------------------------------------------------------------

export async function getAdminUsers(req: AuthenticatedRequest, res: Response) {
    try {
        const page = Math.max(1, parseInt(String(req.query.page || "1"), 10) || 1);
        const limit = Math.min(100, Math.max(1, parseInt(String(req.query.limit || "20"), 10) || 20));
        const skip = (page - 1) * limit;

        const { role, account_status, search } = req.query;

        const where: any = {};

        if (role !== undefined && (typeof role !== "string" || !["CLIENT", "INSTRUCTOR", "ADMIN"].includes(role.trim().toUpperCase()))) {
            return res.status(400).json({ success: false, message: "Invalid role filter" });
        }
        if (account_status !== undefined && (typeof account_status !== "string" || !["ACTIVE", "INACTIVE", "SUSPENDED", "PENDING"].includes(account_status.trim().toUpperCase()))) {
            return res.status(400).json({ success: false, message: "Invalid account_status filter" });
        }

        if (typeof role === "string" && role.trim()) {
            where.role = role.trim().toUpperCase() as any;
        }

        if (typeof account_status === "string" && account_status.trim()) {
            where.account_status = account_status.trim().toUpperCase() as any;
        }

        if (typeof search === "string" && search.trim()) {
            const term = search.trim();
            where.OR = [
                { full_name: { contains: term, mode: "insensitive" } },
                { email: { contains: term, mode: "insensitive" } },
                { phone: { contains: term, mode: "insensitive" } },
            ];
        }

        const [total, users] = await Promise.all([
            prisma.users.count({ where }),
            prisma.users.findMany({
                where,
                skip,
                take: limit,
                orderBy: { created_at: "desc" },
                select: {
                    id: true,
                    full_name: true,
                    email: true,
                    phone: true,
                    role: true,
                    account_status: true,
                    profile_photo: true,
                    last_login: true,
                    created_at: true,
                },
            }),
        ]);

        return res.status(200).json({
            success: true,
            pagination: {
                total,
                page,
                limit,
                total_pages: Math.ceil(total / limit) || 1,
            },
            data: users,
        });
    } catch (error: any) {
        console.error("Get admin users error:", error);
        return res.status(500).json({
            success: false,
            message: "Failed to retrieve users",
        });
    }
}

export async function updateUserAccountStatus(req: AuthenticatedRequest, res: Response) {
    try {
        const userId = String(req.params.id);
        const status = req.body?.account_status;
        const allowed = ["ACTIVE", "INACTIVE", "SUSPENDED", "PENDING"];
        if (typeof status !== "string" || !allowed.includes(status.toUpperCase())) {
            return res.status(400).json({ success: false, message: "Invalid account_status" });
        }
        if (userId === req.user?.userId && status.toUpperCase() !== "ACTIVE") {
            return res.status(400).json({ success: false, message: "An administrator cannot deactivate their own account" });
        }
        const user = await prisma.users.update({
            where: { id: userId },
            data: { account_status: status.toUpperCase() as any, updated_at: new Date() },
            select: { id: true, full_name: true, email: true, role: true, account_status: true },
        });
        return res.json({ success: true, message: "User account status updated", data: user });
    } catch (error: any) {
        if (error?.code === "P2025") return res.status(404).json({ success: false, message: "User not found" });
        console.error("Admin update user status failed", { code: error?.code });
        return res.status(500).json({ success: false, message: "Failed to update account status" });
    }
}

// ----------------------------------------------------------------------
// 7. LIST ALL REVIEWS & MODERATE (ADMIN)
// ----------------------------------------------------------------------

export async function getAdminReviews(req: AuthenticatedRequest, res: Response) {
    try {
        const page = Math.max(1, parseInt(String(req.query.page || "1"), 10) || 1);
        const limit = Math.min(100, Math.max(1, parseInt(String(req.query.limit || "20"), 10) || 20));
        const skip = (page - 1) * limit;

        const { review_status, instructor_id, rating } = req.query;

        const where: any = {};

        if (review_status !== undefined && (typeof review_status !== "string" || !["VISIBLE", "HIDDEN", "REPORTED"].includes(review_status.trim().toUpperCase()))) {
            return res.status(400).json({ success: false, message: "Invalid review_status filter" });
        }
        if (instructor_id !== undefined && (typeof instructor_id !== "string" || !uuidPattern.test(instructor_id.trim()))) {
            return res.status(400).json({ success: false, message: "Invalid instructor_id filter" });
        }
        if (rating !== undefined && (typeof rating !== "string" || !/^[1-5]$/.test(rating))) {
            return res.status(400).json({ success: false, message: "Rating filter must be an integer from 1 to 5" });
        }

        if (typeof review_status === "string" && review_status.trim()) {
            where.review_status = review_status.trim().toUpperCase() as any;
        }

        if (typeof instructor_id === "string" && instructor_id.trim()) {
            where.instructor_id = instructor_id.trim();
        }

        if (rating !== undefined) {
            where.rating = Number(rating);
        }

        const [total, reviews] = await Promise.all([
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
                                    email: true,
                                },
                            },
                        },
                    },
                    instructors: {
                        include: {
                            users_instructors_user_idTousers: {
                                select: {
                                    full_name: true,
                                    email: true,
                                },
                            },
                        },
                    },
                },
            }),
        ]);

        return res.status(200).json({
            success: true,
            pagination: {
                total,
                page,
                limit,
                total_pages: Math.ceil(total / limit) || 1,
            },
            data: reviews,
        });
    } catch (error: any) {
        console.error("Get admin reviews error:", error);
        return res.status(500).json({
            success: false,
            message: "Failed to retrieve reviews",
        });
    }
}

export async function moderateReview(req: AuthenticatedRequest, res: Response) {
    try {
        const reviewId = String(req.params.id);
        const { review_status } = req.body || {};

        const validStatuses = ["VISIBLE", "HIDDEN", "REPORTED"];
        if (!review_status || !validStatuses.includes(String(review_status).toUpperCase())) {
            return res.status(400).json({
                success: false,
                message: `Invalid review_status. Must be one of: ${validStatuses.join(", ")}`,
            });
        }

        const existing = await prisma.reviews.findUnique({
            where: { id: reviewId },
        });

        if (!existing) {
            return res.status(404).json({
                success: false,
                message: "Review not found",
            });
        }

        const result = await prisma.$transaction(async (tx) => {
            const updated = await tx.reviews.update({
                where: { id: reviewId },
                data: {
                    review_status: String(review_status).toUpperCase() as any,
                    updated_at: new Date(),
                },
            });

            const stats = await recalculateInstructorRating(tx, existing.instructor_id);

            return { updated, ...stats };
        });

        return res.status(200).json({
            success: true,
            message: `Review marked as ${review_status}`,
            data: result.updated,
            instructor_stats: {
                average_rating: result.average_rating,
                total_reviews: result.total_reviews,
            },
        });
    } catch (error: any) {
        console.error("Moderate review error:", error);
        return res.status(500).json({
            success: false,
            message: "Failed to moderate review",
        });
    }
}

