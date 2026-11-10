import { Response } from "express";
import { prisma } from "../lib/prisma";
import { AuthenticatedRequest } from "../middleware/auth.middleware";
import { supabase } from "../lib/supabase";
import crypto from "crypto";
import { calculateAndSaveProfileCompletion } from "../utils/profileCompletion";
import { localDateStorageValue, SchedulingInputError, validateTimeZone } from "../utils/timezone";

// Helper to get or verify current instructor
async function getInstructorForUser(userId: string) {
    return prisma.instructors.findUnique({
        where: { user_id: userId },
    });
}

// ----------------------------------------------------------------------
// 1. INSTRUCTOR PROFILE (GET & PATCH)
// ----------------------------------------------------------------------

export async function getMyInstructorProfile(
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

        const instructor = await getInstructorForUser(req.user.userId);

        if (!instructor) {
            return res.status(404).json({
                success: false,
                message: "Instructor profile not found",
            });
        }

        const updatedScore = await calculateAndSaveProfileCompletion(instructor.id);

        const fullInstructor = await prisma.instructors.findUnique({
            where: { id: instructor.id },
            include: {
                users_instructors_user_idTousers: {
                    select: {
                        id: true,
                        full_name: true,
                        email: true,
                        phone: true,
                        profile_photo: true,
                        role: true,
                        account_status: true,
                    },
                },
            },
        });

        return res.json({
            success: true,
            data: {
                ...fullInstructor,
                profile_completion: updatedScore,
            },
        });
    } catch (error) {
        console.error("Get instructor profile error:", error);

        return res.status(500).json({
            success: false,
            message: "Failed to fetch instructor profile",
        });
    }
}

export async function updateMyInstructorProfile(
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

        const instructor = await getInstructorForUser(req.user.userId);

        if (!instructor) {
            return res.status(404).json({
                success: false,
                message: "Instructor profile not found",
            });
        }

        const body = req.body || {};
        const updateData: Record<string, any> = {};

        // Explicit allowlist of editable fields
        if (typeof body.headline === "string") updateData.headline = body.headline.trim();
        if (typeof body.bio === "string") updateData.bio = body.bio.trim();

        if (body.experience_years !== undefined) {
            const exp = body.experience_years;
            if (typeof exp !== "number" || !Number.isFinite(exp) || exp < 0) {
                return res.status(400).json({ success: false, message: "experience_years must be a non-negative number" });
            }
            updateData.experience_years = Math.floor(exp);
        }

        if (body.years_teaching !== undefined) {
            const yt = body.years_teaching;
            if (typeof yt !== "number" || !Number.isFinite(yt) || yt < 0) {
                return res.status(400).json({ success: false, message: "years_teaching must be a non-negative number" });
            }
            updateData.years_teaching = Math.floor(yt);
        }

        if (body.years_practicing !== undefined) {
            const yp = body.years_practicing;
            if (typeof yp !== "number" || !Number.isFinite(yp) || yp < 0) {
                return res.status(400).json({ success: false, message: "years_practicing must be a non-negative number" });
            }
            updateData.years_practicing = Math.floor(yp);
        }

        // Pricing validations (must be >= 0)
        if (body.hourly_rate !== undefined) {
            const rate = body.hourly_rate;
            if (typeof rate !== "number" || !Number.isFinite(rate) || rate < 0) {
                return res.status(400).json({ success: false, message: "hourly_rate must be a non-negative number" });
            }
            updateData.hourly_rate = rate;
        }

        if (body.trial_session_price !== undefined) {
            const rate = body.trial_session_price;
            if (typeof rate !== "number" || !Number.isFinite(rate) || rate < 0) {
                return res.status(400).json({ success: false, message: "trial_session_price must be a non-negative number" });
            }
            updateData.trial_session_price = rate;
        }

        if (body.group_session_price !== undefined) {
            const rate = body.group_session_price;
            if (typeof rate !== "number" || !Number.isFinite(rate) || rate < 0) {
                return res.status(400).json({ success: false, message: "group_session_price must be a non-negative number" });
            }
            updateData.group_session_price = rate;
        }

        if (body.corporate_session_price !== undefined) {
            const rate = body.corporate_session_price;
            if (typeof rate !== "number" || !Number.isFinite(rate) || rate < 0) {
                return res.status(400).json({ success: false, message: "corporate_session_price must be a non-negative number" });
            }
            updateData.corporate_session_price = rate;
        }

        if (body.currency !== undefined) {
            if (typeof body.currency !== "string" || !/^[A-Za-z]{3}$/.test(body.currency.trim())) {
                return res.status(400).json({ success: false, message: "currency must be a three-letter code" });
            }
            updateData.currency = body.currency.trim().toUpperCase();
        }

        if (body.offers_free_trial !== undefined) {
            if (typeof body.offers_free_trial !== "boolean") {
                return res.status(400).json({ success: false, message: "offers_free_trial must be a boolean" });
            }
            updateData.offers_free_trial = body.offers_free_trial;
        }

        if (body.trial_duration_minutes !== undefined) {
            const dur = body.trial_duration_minutes;
            if (typeof dur !== "number" || !Number.isFinite(dur) || dur <= 0) {
                return res.status(400).json({ success: false, message: "trial_duration_minutes must be greater than 0" });
            }
            updateData.trial_duration_minutes = Math.floor(dur);
        }

        if (typeof body.city === "string") updateData.city = body.city.trim();
        if (typeof body.state === "string") updateData.state = body.state.trim();
        if (typeof body.country === "string") updateData.country = body.country.trim();
        if (typeof body.address === "string") updateData.address = body.address.trim();

        if (body.latitude !== undefined && body.latitude !== null) {
            const lat = body.latitude;
            if (typeof lat !== "number" || !Number.isFinite(lat) || lat < -90 || lat > 90) {
                return res.status(400).json({ success: false, message: "latitude must be a number between -90 and 90" });
            }
            updateData.latitude = lat;
        }
        if (body.longitude !== undefined && body.longitude !== null) {
            const lng = body.longitude;
            if (typeof lng !== "number" || !Number.isFinite(lng) || lng < -180 || lng > 180) {
                return res.status(400).json({ success: false, message: "longitude must be a number between -180 and 180" });
            }
            updateData.longitude = lng;
        }

        if (typeof body.teaching_mode === "string") {
            const mode = body.teaching_mode.trim().toUpperCase();
            if (!["ONLINE", "OFFLINE", "HYBRID"].includes(mode)) {
                return res.status(400).json({ success: false, message: "teaching_mode must be ONLINE, OFFLINE, or HYBRID" });
            }
            updateData.teaching_mode = mode;
        }

        if (typeof body.response_time === "string") updateData.response_time = body.response_time.trim();
        if (body.accepting_new_clients !== undefined) {
            if (typeof body.accepting_new_clients !== "boolean") {
                return res.status(400).json({ success: false, message: "accepting_new_clients must be a boolean" });
            }
            updateData.accepting_new_clients = body.accepting_new_clients;
        }
        if (typeof body.qualification === "string") updateData.qualification = body.qualification.trim();
        if (typeof body.certification_body === "string") updateData.certification_body = body.certification_body.trim();

        if (body.teaching_since !== undefined) {
            if (body.teaching_since === null) {
                updateData.teaching_since = null;
            } else {
                const ts = new Date(body.teaching_since);
                if (isNaN(ts.getTime())) {
                    return res.status(400).json({ success: false, message: "Invalid teaching_since date format" });
                }
                updateData.teaching_since = ts;
            }
        }

        if (typeof body.website === "string") updateData.website = body.website.trim();
        if (typeof body.instagram_url === "string") updateData.instagram_url = body.instagram_url.trim();
        if (typeof body.linkedin_url === "string") updateData.linkedin_url = body.linkedin_url.trim();
        if (typeof body.youtube_url === "string") updateData.youtube_url = body.youtube_url.trim();
        if (typeof body.cancellation_policy === "string") updateData.cancellation_policy = body.cancellation_policy.trim();

        if (body.max_group_size !== undefined) {
            const mgs = body.max_group_size;
            if (typeof mgs !== "number" || !Number.isFinite(mgs) || mgs < 1) {
                return res.status(400).json({ success: false, message: "max_group_size must be at least 1" });
            }
            updateData.max_group_size = Math.floor(mgs);
        }

        if (body.minimum_booking_notice !== undefined) {
            const mbn = body.minimum_booking_notice;
            if (typeof mbn !== "number" || !Number.isFinite(mbn) || mbn < 0) {
                return res.status(400).json({ success: false, message: "minimum_booking_notice must be a non-negative number" });
            }
            updateData.minimum_booking_notice = Math.floor(mbn);
        }

        if (body.session_duration_minutes !== undefined) {
            const duration = body.session_duration_minutes;
            if (typeof duration !== "number" || !Number.isInteger(duration) || duration < 15 || duration > 480) {
                return res.status(400).json({ success: false, message: "session_duration_minutes must be a whole number between 15 and 480" });
            }
            updateData.session_duration_minutes = duration;
        }

        if (body.timezone !== undefined) {
            try {
                updateData.timezone = validateTimeZone(body.timezone);
                updateData.availability_timezone_confirmed = true;
            } catch (error) {
                if (error instanceof SchedulingInputError) {
                    return res.status(400).json({ success: false, message: error.message });
                }
                throw error;
            }
        }

        if (typeof body.profile_banner === "string") updateData.profile_banner = body.profile_banner.trim();

        updateData.updated_at = new Date();

        const updatedInstructor = await prisma.instructors.update({
            where: {
                id: instructor.id,
            },
            data: updateData,
        });

        const updatedScore = await calculateAndSaveProfileCompletion(instructor.id);

        return res.json({
            success: true,
            message: "Instructor profile updated successfully",
            data: {
                ...updatedInstructor,
                profile_completion: updatedScore,
            },
        });
    } catch (error) {
        console.error("Update instructor profile error:", error);

        return res.status(500).json({
            success: false,
            message: "Failed to update instructor profile",
        });
    }
}

// ----------------------------------------------------------------------
// 2. SPECIALIZATIONS (STYLES, SERVICES, CONDITIONS)
// ----------------------------------------------------------------------

export async function updateMySpecializations(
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

        const instructor = await getInstructorForUser(req.user.userId);

        if (!instructor) {
            return res.status(404).json({
                success: false,
                message: "Instructor profile not found",
            });
        }

        const {
            yoga_style_ids = [],
            service_ids = [],
            condition_ids = [],
        } = req.body || {};

        if (
            !Array.isArray(yoga_style_ids) ||
            !Array.isArray(service_ids) ||
            !Array.isArray(condition_ids)
        ) {
            return res.status(400).json({
                success: false,
                message: "Specialization data must be arrays",
            });
        }

        if (!yoga_style_ids.every((id: unknown) => typeof id === "number" && Number.isInteger(id) && id > 0) ||
            !service_ids.every((id: unknown) => typeof id === "number" && Number.isInteger(id) && id > 0) ||
            !condition_ids.every((condition: any) => condition && typeof condition === "object" &&
                typeof condition.id === "number" && Number.isInteger(condition.id) && condition.id > 0 &&
                (condition.years_experience == null || (typeof condition.years_experience === "number" && Number.isInteger(condition.years_experience) && condition.years_experience >= 0)))) {
            return res.status(400).json({ success: false, message: "Specialization IDs and experience values must be positive integers" });
        }

        // Validate IDs exist in master tables
        const cleanStyleIds = [...new Set<number>(yoga_style_ids)];
        const cleanServiceIds = [...new Set<number>(service_ids)];
        const cleanConditions = condition_ids.map((condition: any) => ({
            id: condition.id,
            years_experience: condition.years_experience ?? null,
        }));

        if (cleanStyleIds.length > 0) {
            const count = await prisma.yoga_styles.count({
                where: { id: { in: cleanStyleIds } },
            });
            if (count !== cleanStyleIds.length) {
                return res.status(400).json({ success: false, message: "One or more yoga style IDs are invalid" });
            }
        }

        if (cleanServiceIds.length > 0) {
            const count = await prisma.services.count({
                where: { id: { in: cleanServiceIds } },
            });
            if (count !== cleanServiceIds.length) {
                return res.status(400).json({ success: false, message: "One or more service IDs are invalid" });
            }
        }

        if (cleanConditions.length > 0) {
            const condIds = cleanConditions.map((c) => c.id);
            const count = await prisma.conditions.count({
                where: { id: { in: condIds } },
            });
            if (count !== condIds.length) {
                return res.status(400).json({ success: false, message: "One or more condition IDs are invalid" });
            }
        }

        await prisma.$transaction(async (tx) => {
            // Remove existing selections
            await tx.instructor_yoga_styles.deleteMany({
                where: { instructor_id: instructor.id },
            });

            await tx.instructor_services.deleteMany({
                where: { instructor_id: instructor.id },
            });

            await tx.instructor_conditions.deleteMany({
                where: { instructor_id: instructor.id },
            });

            // Add yoga styles
            if (cleanStyleIds.length > 0) {
                await tx.instructor_yoga_styles.createMany({
                    data: cleanStyleIds.map((id: number) => ({
                        instructor_id: instructor.id,
                        yoga_style_id: id,
                    })),
                });
            }

            // Add services
            if (cleanServiceIds.length > 0) {
                await tx.instructor_services.createMany({
                    data: cleanServiceIds.map((id: number) => ({
                        instructor_id: instructor.id,
                        service_id: id,
                    })),
                });
            }

            // Add conditions
            if (cleanConditions.length > 0) {
                await tx.instructor_conditions.createMany({
                    data: cleanConditions.map((condition) => ({
                        instructor_id: instructor.id,
                        condition_id: condition.id,
                        years_experience: condition.years_experience ?? null,
                    })),
                });
            }
        });

        await calculateAndSaveProfileCompletion(instructor.id);

        return res.json({
            success: true,
            message: "Instructor specializations updated successfully",
        });
    } catch (error) {
        console.error("Update specializations error:", error);

        return res.status(500).json({
            success: false,
            message: "Failed to update instructor specializations",
        });
    }
}

export async function getMySpecializations(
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

        const instructor = await getInstructorForUser(req.user.userId);

        if (!instructor) {
            return res.status(404).json({
                success: false,
                message: "Instructor profile not found",
            });
        }

        const [yogaStyles, services, conditions] = await Promise.all([
            prisma.instructor_yoga_styles.findMany({
                where: { instructor_id: instructor.id },
                include: { yoga_styles: true },
            }),
            prisma.instructor_services.findMany({
                where: { instructor_id: instructor.id },
                include: { services: true },
            }),
            prisma.instructor_conditions.findMany({
                where: { instructor_id: instructor.id },
                include: { conditions: true },
            }),
        ]);

        return res.json({
            success: true,
            data: {
                yoga_styles: yogaStyles.map((item) => item.yoga_styles),
                services: services.map((item) => item.services),
                conditions: conditions.map((item) => ({
                    ...item.conditions,
                    years_experience: item.years_experience,
                })),
            },
        });
    } catch (error) {
        console.error("Get specializations error:", error);

        return res.status(500).json({
            success: false,
            message: "Failed to fetch instructor specializations",
        });
    }
}

// ----------------------------------------------------------------------
// 3. LANGUAGES
// ----------------------------------------------------------------------

export const getMyLanguages = async (
    req: AuthenticatedRequest,
    res: Response
) => {
    try {
        if (!req.user) {
            return res.status(401).json({
                success: false,
                message: "Authentication required",
            });
        }

        const instructor = await getInstructorForUser(req.user.userId);

        if (!instructor) {
            return res.status(404).json({
                success: false,
                message: "Instructor profile not found",
            });
        }

        const instructorLanguages = await prisma.instructor_languages.findMany({
            where: { instructor_id: instructor.id },
            include: { languages: true },
        });

        return res.json({
            success: true,
            data: instructorLanguages.map((il) => il.languages),
        });
    } catch (error) {
        console.error("Get languages error:", error);

        return res.status(500).json({
            success: false,
            message: "Failed to fetch instructor languages",
        });
    }
};

export const updateMyLanguages = async (
    req: AuthenticatedRequest,
    res: Response
) => {
    try {
        if (!req.user) {
            return res.status(401).json({
                success: false,
                message: "Authentication required",
            });
        }

        const instructor = await getInstructorForUser(req.user.userId);

        if (!instructor) {
            return res.status(404).json({
                success: false,
                message: "Instructor profile not found",
            });
        }

        // Support both language_ids and languageIds
        const rawIds = req.body?.language_ids ?? req.body?.languageIds;

        if (!Array.isArray(rawIds)) {
            return res.status(400).json({
                success: false,
                message: "language_ids must be an array of numbers",
            });
        }

        if (!rawIds.every((id: unknown) => typeof id === "number" && Number.isInteger(id) && id > 0)) {
            return res.status(400).json({ success: false, message: "language_ids must contain only positive integers" });
        }

        const uniqueLanguageIds = [...new Set<number>(rawIds)];

        if (uniqueLanguageIds.length > 0) {
            const existingLanguages = await prisma.languages.findMany({
                where: { id: { in: uniqueLanguageIds } },
                select: { id: true },
            });

            if (existingLanguages.length !== uniqueLanguageIds.length) {
                return res.status(400).json({
                    success: false,
                    message: "One or more language IDs are invalid",
                });
            }
        }

        await prisma.$transaction([
            prisma.instructor_languages.deleteMany({
                where: { instructor_id: instructor.id },
            }),
            prisma.instructor_languages.createMany({
                data: uniqueLanguageIds.map((languageId) => ({
                    instructor_id: instructor.id,
                    language_id: languageId,
                })),
            }),
        ]);

        await calculateAndSaveProfileCompletion(instructor.id);

        const updatedLanguages = await prisma.instructor_languages.findMany({
            where: { instructor_id: instructor.id },
            include: { languages: true },
        });

        return res.json({
            success: true,
            message: "Instructor languages updated successfully",
            data: updatedLanguages.map((il) => il.languages),
        });
    } catch (error) {
        console.error("Update languages error:", error);

        return res.status(500).json({
            success: false,
            message: "Failed to update instructor languages",
        });
    }
};

// ----------------------------------------------------------------------
// 4. CERTIFICATES
// ----------------------------------------------------------------------

export async function getMyCertificates(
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

        const instructor = await getInstructorForUser(req.user.userId);

        if (!instructor) {
            return res.status(404).json({
                success: false,
                message: "Instructor profile not found",
            });
        }

        const certificates = await prisma.instructor_certificates.findMany({
            where: { instructor_id: instructor.id },
            orderBy: { created_at: "desc" },
        });

        // Convert BigInt file_size and create signed/public URLs for viewing
        const formattedCertificates = await Promise.all(
            certificates.map(async (cert) => {
                let viewUrl = cert.certificate_url;
                if (cert.certificate_url && !cert.certificate_url.startsWith("http")) {
                    try {
                        const { data } = await supabase.storage
                            .from("certificates")
                            .createSignedUrl(cert.certificate_url, 3600);
                        if (data?.signedUrl) {
                            viewUrl = data.signedUrl;
                        }
                    } catch (storageErr) {
                        console.error("Error creating signed URL for certificate:", storageErr);
                    }
                }

                return {
                    ...cert,
                    file_size: cert.file_size ? Number(cert.file_size) : null,
                    certificate_url: viewUrl,
                };
            })
        );

        return res.json({
            success: true,
            data: formattedCertificates,
        });
    } catch (error) {
        console.error("Get certificates error:", error);

        return res.status(500).json({
            success: false,
            message: "Failed to fetch certificates",
        });
    }
}

export async function createMyCertificate(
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

        const {
            certificate_name,
            issuing_organization,
            certificate_number,
            issue_date,
            expiry_date,
        } = req.body || {};

        if (typeof certificate_name !== "string" || !certificate_name.trim() || certificate_name.trim().length > 255) {
            return res.status(400).json({
                success: false,
                message: "Certificate name must be a non-empty string of at most 255 characters",
            });
        }

        if (typeof issuing_organization !== "string" || !issuing_organization.trim() || issuing_organization.trim().length > 255) {
            return res.status(400).json({
                success: false,
                message: "Issuing organization must be a non-empty string of at most 255 characters",
            });
        }

        if (certificate_number != null && (typeof certificate_number !== "string" || certificate_number.trim().length > 100)) {
            return res.status(400).json({ success: false, message: "Certificate number must be a string of at most 100 characters" });
        }

        if (!req.file) {
            return res.status(400).json({
                success: false,
                message: "Certificate file is required",
            });
        }

        const instructor = await getInstructorForUser(req.user.userId);

        if (!instructor) {
            return res.status(404).json({
                success: false,
                message: "Instructor profile not found",
            });
        }

        let parsedIssueDate: Date | null = null;
        let parsedExpiryDate: Date | null = null;

        if (issue_date != null && issue_date !== "") {
            if (typeof issue_date !== "string" || !/^\d{4}-\d{2}-\d{2}$/.test(issue_date)) {
                return res.status(400).json({
                    success: false,
                    message: "Issue date must use YYYY-MM-DD format",
                });
            }
            const dateObj = new Date(`${issue_date}T00:00:00.000Z`);
            if (Number.isNaN(dateObj.getTime()) || dateObj.toISOString().slice(0, 10) !== issue_date) {
                return res.status(400).json({ success: false, message: "Issue date must be a valid calendar date" });
            }
            parsedIssueDate = dateObj;
        }

        if (expiry_date != null && expiry_date !== "") {
            if (typeof expiry_date !== "string" || !/^\d{4}-\d{2}-\d{2}$/.test(expiry_date)) {
                return res.status(400).json({
                    success: false,
                    message: "Expiry date must use YYYY-MM-DD format",
                });
            }
            const dateObj = new Date(`${expiry_date}T00:00:00.000Z`);
            if (Number.isNaN(dateObj.getTime()) || dateObj.toISOString().slice(0, 10) !== expiry_date) {
                return res.status(400).json({ success: false, message: "Expiry date must be a valid calendar date" });
            }
            parsedExpiryDate = dateObj;
        }

        if (parsedIssueDate && parsedExpiryDate && parsedExpiryDate < parsedIssueDate) {
            return res.status(400).json({ success: false, message: "Expiry date cannot be before issue date" });
        }

        if (req.file.originalname.length > 255) {
            return res.status(400).json({ success: false, message: "Certificate filename is too long" });
        }

        // Generate safe storage filename
        const originalName = req.file.originalname;
        const extension = originalName.includes(".")
            ? originalName.split(".").pop()
            : "";

        const baseName = originalName.includes(".")
            ? originalName.substring(0, originalName.lastIndexOf("."))
            : originalName;

        const cleanBaseName = baseName
            .toLowerCase()
            .replace(/[^a-z0-9]/g, "-")
            .replace(/-+/g, "-")
            .replace(/^-|-$/g, "");

        const safeFilename = extension
            ? `${cleanBaseName}.${extension}`
            : cleanBaseName;

        const uuid = crypto.randomUUID();
        const storagePath = `instructors/${instructor.id}/${uuid}-${safeFilename}`;

        // Upload file to Supabase Storage
        const { error: uploadError } = await supabase.storage
            .from("certificates")
            .upload(storagePath, req.file.buffer, {
                contentType: req.file.mimetype,
                upsert: false,
            });

        if (uploadError) {
            console.error("Supabase Storage upload error:", uploadError);
            return res.status(500).json({
                success: false,
                message: "Failed to upload certificate to storage",
            });
        }

        try {
            const certificate = await prisma.instructor_certificates.create({
                data: {
                    instructor_id: instructor.id,
                    certificate_name: certificate_name.trim(),
                    issuing_organization: issuing_organization.trim(),
                    certificate_number: certificate_number ? certificate_number.trim() : null,
                    issue_date: parsedIssueDate,
                    expiry_date: parsedExpiryDate,
                    certificate_url: storagePath,
                    verification_status: "PENDING",
                    file_name: originalName,
                    file_type: req.file.mimetype,
                    file_size: req.file.size ? BigInt(req.file.size) : null,
                },
            });

            await calculateAndSaveProfileCompletion(instructor.id);

            // Get signed URL for response
            let viewUrl = storagePath;
            try {
                const { data } = await supabase.storage
                    .from("certificates")
                    .createSignedUrl(storagePath, 3600);
                if (data?.signedUrl) viewUrl = data.signedUrl;
            } catch (_) {}

            return res.status(201).json({
                success: true,
                message: "Certificate uploaded successfully",
                data: {
                    ...certificate,
                    file_size: certificate.file_size ? Number(certificate.file_size) : null,
                    certificate_url: viewUrl,
                },
            });
        } catch (dbError) {
            console.error("Database insert error, initiating rollback:", dbError);
            await supabase.storage.from("certificates").remove([storagePath]);

            return res.status(500).json({
                success: false,
                message: "Failed to save certificate record",
            });
        }
    } catch (error) {
        console.error("Create certificate error:", error);

        return res.status(500).json({
            success: false,
            message: "Something went wrong while processing the certificate",
        });
    }
}

export async function deleteMyCertificate(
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

        const instructor = await getInstructorForUser(req.user.userId);

        if (!instructor) {
            return res.status(404).json({
                success: false,
                message: "Instructor profile not found",
            });
        }

        const id = String(req.params.id);

        const certificate = await prisma.instructor_certificates.findFirst({
            where: {
                id,
                instructor_id: instructor.id, // Strict ownership check
            },
        });

        if (!certificate) {
            return res.status(404).json({
                success: false,
                message: "Certificate not found or not owned by you",
            });
        }

        // Delete from Supabase Storage if path exists
        if (certificate.certificate_url && !certificate.certificate_url.startsWith("http")) {
            try {
                await supabase.storage
                    .from("certificates")
                    .remove([certificate.certificate_url]);
            } catch (storageErr) {
                console.error("Error removing certificate from storage:", storageErr);
            }
        }

        await prisma.instructor_certificates.delete({
            where: { id: certificate.id },
        });

        await calculateAndSaveProfileCompletion(instructor.id);

        return res.json({
            success: true,
            message: "Certificate deleted successfully",
        });
    } catch (error) {
        console.error("Delete certificate error:", error);

        return res.status(500).json({
            success: false,
            message: "Failed to delete certificate",
        });
    }
}

// ----------------------------------------------------------------------
// 5. GALLERY
// ----------------------------------------------------------------------

export async function getMyGallery(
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

        const instructor = await getInstructorForUser(req.user.userId);

        if (!instructor) {
            return res.status(404).json({
                success: false,
                message: "Instructor profile not found",
            });
        }

        const gallery = await prisma.instructor_gallery.findMany({
            where: { instructor_id: instructor.id },
            orderBy: { created_at: "desc" },
        });

        return res.json({
            success: true,
            data: gallery,
        });
    } catch (error) {
        console.error("Get gallery error:", error);

        return res.status(500).json({
            success: false,
            message: "Failed to fetch gallery images",
        });
    }
}

export async function createMyGalleryImage(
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

        if (!req.file) {
            return res.status(400).json({
                success: false,
                message: "Image file is required",
            });
        }

        const instructor = await getInstructorForUser(req.user.userId);

        if (!instructor) {
            return res.status(404).json({
                success: false,
                message: "Instructor profile not found",
            });
        }

        if (req.body?.caption != null && typeof req.body.caption !== "string") {
            return res.status(400).json({ success: false, message: "Caption must be a string" });
        }
        const caption = req.body?.caption ? req.body.caption.trim() : null;
        if (caption && caption.length > 255) {
            return res.status(400).json({ success: false, message: "Caption cannot exceed 255 characters" });
        }

        // Generate safe storage filename
        const extensionByMime: Record<string, string> = {
            "image/jpeg": "jpg",
            "image/jpg": "jpg",
            "image/png": "png",
            "image/webp": "webp",
        };
        const extension = extensionByMime[req.file.mimetype];
        if (!extension) return res.status(400).json({ success: false, message: "Unsupported gallery image type" });

        const uuid = crypto.randomUUID();
        const storagePath = `instructors/${instructor.id}/${uuid}.${extension}`;

        // Upload to Supabase Storage gallery bucket
        const { error: uploadError } = await supabase.storage
            .from("gallery")
            .upload(storagePath, req.file.buffer, {
                contentType: req.file.mimetype,
                upsert: false,
            });

        if (uploadError) {
            console.error("Gallery upload error:", uploadError);
            return res.status(500).json({
                success: false,
                message: "Failed to upload image to storage",
            });
        }

        // Get public URL
        const { data: publicUrlData } = supabase.storage
            .from("gallery")
            .getPublicUrl(storagePath);

        const imageUrl = publicUrlData.publicUrl;

        try {
            const galleryItem = await prisma.instructor_gallery.create({
                data: {
                    instructor_id: instructor.id,
                    image_url: imageUrl,
                    caption,
                },
            });

            await calculateAndSaveProfileCompletion(instructor.id);

            return res.status(201).json({
                success: true,
                message: "Gallery image uploaded successfully",
                data: galleryItem,
            });
        } catch (dbError) {
            console.error("DB insert error for gallery, rolling back storage:", dbError);
            await supabase.storage.from("gallery").remove([storagePath]);

            return res.status(500).json({
                success: false,
                message: "Failed to save gallery item",
            });
        }
    } catch (error) {
        console.error("Create gallery image error:", error);

        return res.status(500).json({
            success: false,
            message: "Something went wrong while processing the image",
        });
    }
}

export async function deleteMyGalleryImage(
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

        const instructor = await getInstructorForUser(req.user.userId);

        if (!instructor) {
            return res.status(404).json({
                success: false,
                message: "Instructor profile not found",
            });
        }

        const id = String(req.params.id);

        const galleryItem = await prisma.instructor_gallery.findFirst({
            where: {
                id,
                instructor_id: instructor.id, // Strict ownership check
            },
        });

        if (!galleryItem) {
            return res.status(404).json({
                success: false,
                message: "Gallery image not found or not owned by you",
            });
        }

        // Try extracting storage path from URL if matching pattern
        if (galleryItem.image_url.includes("/gallery/")) {
            const parts = galleryItem.image_url.split("/gallery/");
            if (parts[1]) {
                try {
                    await supabase.storage.from("gallery").remove([parts[1]]);
                } catch (storageErr) {
                    console.error("Error removing gallery file from storage:", storageErr);
                }
            }
        }

        await prisma.instructor_gallery.delete({
            where: { id: galleryItem.id },
        });

        await calculateAndSaveProfileCompletion(instructor.id);

        return res.json({
            success: true,
            message: "Gallery image deleted successfully",
        });
    } catch (error) {
        console.error("Delete gallery image error:", error);

        return res.status(500).json({
            success: false,
            message: "Failed to delete gallery image",
        });
    }
}

// ----------------------------------------------------------------------
// 6. AVAILABILITY
// ----------------------------------------------------------------------

function parseTimeStringToDate(timeStr: string): Date | null {
    // Expected format: HH:mm or HH:mm:ss
    const match = timeStr.trim().match(/^(\d{1,2}):(\d{2})(?::(\d{2}))?$/);
    if (!match) return null;
    const hours = parseInt(match[1], 10);
    const minutes = parseInt(match[2], 10);
    const seconds = match[3] ? parseInt(match[3], 10) : 0;

    if (hours < 0 || hours > 23 || minutes < 0 || minutes > 59 || seconds < 0 || seconds > 59) {
        return null;
    }

    const d = new Date(Date.UTC(1970, 0, 1, hours, minutes, seconds));
    return d;
}

export async function getMyAvailability(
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

        const instructor = await getInstructorForUser(req.user.userId);

        if (!instructor) {
            return res.status(404).json({
                success: false,
                message: "Instructor profile not found",
            });
        }

        const availability = await prisma.availability.findMany({
            where: { instructor_id: instructor.id },
            orderBy: [{ day_of_week: "asc" }, { start_time: "asc" }],
        });

        const formatted = availability.map((slot) => ({
            id: slot.id,
            day_of_week: slot.day_of_week,
            start_time: slot.start_time.toISOString().slice(11, 16),
            end_time: slot.end_time.toISOString().slice(11, 16),
            is_available: slot.is_available ?? true,
        }));

        return res.json({
            success: true,
            data: formatted,
        });
    } catch (error) {
        console.error("Get availability error:", error);

        return res.status(500).json({
            success: false,
            message: "Failed to fetch availability",
        });
    }
}

export async function updateMyAvailability(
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

        const instructor = await getInstructorForUser(req.user.userId);

        if (!instructor) {
            return res.status(404).json({
                success: false,
                message: "Instructor profile not found",
            });
        }

        if (!instructor.timezone || !instructor.availability_timezone_confirmed) {
            return res.status(400).json({
                success: false,
                message: "Set and confirm your IANA timezone before publishing availability",
            });
        }

        const slots = Array.isArray(req.body) ? req.body : req.body.slots;

        if (!Array.isArray(slots)) {
            return res.status(400).json({
                success: false,
                message: "Availability slots must be an array",
            });
        }

        const validatedSlots: Array<{
            day_of_week: number;
            start_time: Date;
            end_time: Date;
            is_available: boolean;
            startMin: number;
            endMin: number;
        }> = [];

        for (let i = 0; i < slots.length; i++) {
            const slot = slots[i];
            const day = slot.day_of_week;

            // Support day 0-6 (0=Sunday ... 6=Saturday) or 1-7 (1=Monday ... 7=Sunday)
            if (typeof day !== "number" || !Number.isInteger(day) || day < 0 || day > 7) {
                return res.status(400).json({
                    success: false,
                    message: `Invalid day_of_week at index ${i}. Must be between 0 (Sunday) and 6 (Saturday), or 1 to 7`,
                });
            }

            // Normalize day to 0-6
            const normalizedDay = day === 7 ? 0 : day;

            if (!slot.start_time || typeof slot.start_time !== "string") {
                return res.status(400).json({
                    success: false,
                    message: `start_time is required as HH:mm at index ${i}`,
                });
            }

            if (!slot.end_time || typeof slot.end_time !== "string") {
                return res.status(400).json({
                    success: false,
                    message: `end_time is required as HH:mm at index ${i}`,
                });
            }

            const startDate = parseTimeStringToDate(slot.start_time);
            const endDate = parseTimeStringToDate(slot.end_time);

            if (!startDate || !endDate) {
                return res.status(400).json({
                    success: false,
                    message: `Invalid time format at index ${i}. Use HH:mm format (e.g. 09:00, 17:30)`,
                });
            }

            const startMin = startDate.getUTCHours() * 60 + startDate.getUTCMinutes();
            const endMin = endDate.getUTCHours() * 60 + endDate.getUTCMinutes();

            if (startMin >= endMin) {
                return res.status(400).json({
                    success: false,
                    message: `start_time must be strictly before end_time at index ${i}`,
                });
            }

            if (slot.is_available !== undefined && typeof slot.is_available !== "boolean") {
                return res.status(400).json({
                    success: false,
                    message: `is_available must be a boolean at index ${i}`,
                });
            }
            const isAvailable = slot.is_available ?? true;

            validatedSlots.push({
                day_of_week: normalizedDay,
                start_time: startDate,
                end_time: endDate,
                is_available: isAvailable,
                startMin,
                endMin,
            });
        }

        // Validate no overlapping available intervals on the same weekday
        const dayGroups = new Map<number, Array<{ startMin: number; endMin: number }>>();
        for (const slot of validatedSlots) {
            if (!slot.is_available) continue;
            if (!dayGroups.has(slot.day_of_week)) {
                dayGroups.set(slot.day_of_week, []);
            }
            const existing = dayGroups.get(slot.day_of_week)!;
            for (const other of existing) {
                if (slot.startMin < other.endMin && slot.endMin > other.startMin) {
                    return res.status(400).json({
                        success: false,
                        message: `Overlapping availability slots detected on day ${slot.day_of_week}`,
                    });
                }
            }
            existing.push({ startMin: slot.startMin, endMin: slot.endMin });
        }

        await prisma.$transaction([
            prisma.availability.deleteMany({
                where: { instructor_id: instructor.id },
            }),
            prisma.availability.createMany({
                data: validatedSlots.map((s) => ({
                    instructor_id: instructor.id,
                    day_of_week: s.day_of_week,
                    start_time: s.start_time,
                    end_time: s.end_time,
                    is_available: s.is_available,
                })),
            }),
        ]);

        await calculateAndSaveProfileCompletion(instructor.id);

        const newAvailability = await prisma.availability.findMany({
            where: { instructor_id: instructor.id },
            orderBy: [{ day_of_week: "asc" }, { start_time: "asc" }],
        });

        const formatted = newAvailability.map((slot) => ({
            id: slot.id,
            day_of_week: slot.day_of_week,
            start_time: slot.start_time.toISOString().slice(11, 16),
            end_time: slot.end_time.toISOString().slice(11, 16),
            is_available: slot.is_available ?? true,
        }));

        return res.json({
            success: true,
            message: "Instructor availability updated successfully",
            data: formatted,
        });
    } catch (error) {
        console.error("Update availability error:", error);

        return res.status(500).json({
            success: false,
            message: "Failed to update availability",
        });
    }
}

export async function getMyBlockedDates(req: AuthenticatedRequest, res: Response) {
    try {
        if (!req.user) return res.status(401).json({ success: false, message: "Authentication required" });
        const instructor = await getInstructorForUser(req.user.userId);
        if (!instructor) return res.status(404).json({ success: false, message: "Instructor profile not found" });
        const dates = await prisma.instructor_blocked_dates.findMany({
            where: { instructor_id: instructor.id },
            orderBy: { date: "asc" },
        });
        return res.json({
            success: true,
            data: dates.map((item) => ({ date: item.date.toISOString().slice(0, 10), reason: item.reason })),
        });
    } catch (error) {
        console.error("Get blocked dates error:", error);
        return res.status(500).json({ success: false, message: "Failed to fetch blocked dates" });
    }
}

export async function upsertMyBlockedDate(req: AuthenticatedRequest, res: Response) {
    try {
        if (!req.user) return res.status(401).json({ success: false, message: "Authentication required" });
        const instructor = await getInstructorForUser(req.user.userId);
        if (!instructor) return res.status(404).json({ success: false, message: "Instructor profile not found" });
        if (!instructor.timezone || !instructor.availability_timezone_confirmed) {
            return res.status(400).json({ success: false, message: "Set and confirm your IANA timezone before blocking dates" });
        }
        const date = localDateStorageValue(req.body?.date);
        const reason = req.body?.reason;
        if (reason !== undefined && (typeof reason !== "string" || reason.length > 250)) {
            return res.status(400).json({ success: false, message: "reason must be a string of at most 250 characters" });
        }
        const blocked = await prisma.$transaction(async (tx) => {
            const lockKey = `inst_sched_${instructor.id}_${date.toISOString().slice(0, 10)}`;
            await tx.$executeRaw`SELECT pg_advisory_xact_lock(hashtext(${lockKey}))`;
            return tx.instructor_blocked_dates.upsert({
                where: { instructor_id_date: { instructor_id: instructor.id, date } },
                update: { reason: reason?.trim() || null },
                create: { instructor_id: instructor.id, date, reason: reason?.trim() || null },
            });
        });
        return res.status(201).json({
            success: true,
            data: { date: blocked.date.toISOString().slice(0, 10), reason: blocked.reason },
        });
    } catch (error) {
        if (error instanceof SchedulingInputError) return res.status(400).json({ success: false, message: error.message });
        console.error("Upsert blocked date error:", error);
        return res.status(500).json({ success: false, message: "Failed to save blocked date" });
    }
}

export async function deleteMyBlockedDate(req: AuthenticatedRequest, res: Response) {
    try {
        if (!req.user) return res.status(401).json({ success: false, message: "Authentication required" });
        const instructor = await getInstructorForUser(req.user.userId);
        if (!instructor) return res.status(404).json({ success: false, message: "Instructor profile not found" });
        const date = localDateStorageValue(req.params.date);
        const deleted = await prisma.$transaction(async (tx) => {
            const lockKey = `inst_sched_${instructor.id}_${date.toISOString().slice(0, 10)}`;
            await tx.$executeRaw`SELECT pg_advisory_xact_lock(hashtext(${lockKey}))`;
            return tx.instructor_blocked_dates.deleteMany({ where: { instructor_id: instructor.id, date } });
        });
        if (!deleted.count) return res.status(404).json({ success: false, message: "Blocked date not found" });
        return res.json({ success: true, message: "Blocked date removed" });
    } catch (error) {
        if (error instanceof SchedulingInputError) return res.status(400).json({ success: false, message: error.message });
        console.error("Delete blocked date error:", error);
        return res.status(500).json({ success: false, message: "Failed to remove blocked date" });
    }
}
