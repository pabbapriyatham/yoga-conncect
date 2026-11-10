import { Request, Response } from "express";
import { prisma } from "../lib/prisma";

// Safe projection for Client Profile responses
const clientProfileInclude = {
    users: {
        select: {
            id: true,
            full_name: true,
            email: true,
            phone: true,
            profile_photo: true,
            preferred_language: true,
            role: true,
            account_status: true,
            created_at: true,
        },
    },
};

/**
 * GET /api/clients/me
 * Retrieves current authenticated client's profile
 */
export async function getMyClientProfile(req: Request, res: Response) {
    try {
        const userId = req.user?.userId;

        if (!userId) {
            return res.status(401).json({
                success: false,
                message: "Authentication required",
            });
        }

        // Find or auto-initialize client record if missing
        let client = await prisma.clients.findUnique({
            where: { user_id: userId },
            include: clientProfileInclude,
        });

        if (!client) {
            client = await prisma.clients.create({
                data: {
                    user_id: userId,
                },
                include: clientProfileInclude,
            });
        }

        return res.status(200).json({
            success: true,
            message: "Client profile retrieved successfully",
            data: client,
        });
    } catch (error: any) {
        console.error("Get client profile error:", error);
        return res.status(500).json({
            success: false,
            message: "Failed to retrieve client profile",
        });
    }
}

/**
 * PATCH /api/clients/me
 * Updates current authenticated client's profile with strict allowlist
 */
export async function updateMyClientProfile(req: Request, res: Response) {
    try {
        const userId = req.user?.userId;

        if (!userId) {
            return res.status(401).json({
                success: false,
                message: "Authentication required",
            });
        }

        const body = req.body || {};

        // 1. Strict allowlist for clients table
        const clientData: {
            date_of_birth?: Date | null;
            gender?: string | null;
            emergency_contact?: string | null;
            emergency_contact_name?: string | null;
            health_conditions?: string | null;
            yoga_experience?: string | null;
            fitness_goals?: string | null;
            preferred_session_type?: string | null;
            preferred_language?: string | null;
            updated_at?: Date;
        } = {};

        if (body.date_of_birth !== undefined) {
            if (body.date_of_birth === null || body.date_of_birth === "") {
                clientData.date_of_birth = null;
            } else if (typeof body.date_of_birth !== "string" || !/^\d{4}-\d{2}-\d{2}$/.test(body.date_of_birth)) {
                return res.status(400).json({ success: false, message: "date_of_birth must use YYYY-MM-DD format" });
            } else {
                const parsed = new Date(`${body.date_of_birth}T00:00:00.000Z`);
                if (Number.isNaN(parsed.getTime()) || parsed.toISOString().slice(0, 10) !== body.date_of_birth) {
                    return res.status(400).json({ success: false, message: "date_of_birth must be a valid calendar date" });
                }
                clientData.date_of_birth = parsed;
            }
        }
        const clientStringFields = [
            "gender", "emergency_contact", "emergency_contact_name", "health_conditions",
            "yoga_experience", "fitness_goals", "preferred_session_type", "preferred_language",
        ] as const;
        for (const field of clientStringFields) {
            if (body[field] === undefined) continue;
            if (body[field] !== null && typeof body[field] !== "string") {
                return res.status(400).json({ success: false, message: `${field} must be a string or null` });
            }
            (clientData as any)[field] = body[field] === null ? null : body[field].trim();
        }

        clientData.updated_at = new Date();

        // 2. Strict allowlist for basic user fields
        const userData: {
            full_name?: string;
            phone?: string | null;
            profile_photo?: string | null;
            updated_at?: Date;
        } = {};

        if (body.full_name !== undefined) {
            if (typeof body.full_name !== "string" || !body.full_name.trim() || body.full_name.trim().length > 150) {
                return res.status(400).json({ success: false, message: "full_name must be a non-empty string of at most 150 characters" });
            }
            userData.full_name = body.full_name.trim();
        }
        if (body.phone !== undefined) {
            if (body.phone !== null && (typeof body.phone !== "string" || body.phone.trim().length > 20)) {
                return res.status(400).json({ success: false, message: "phone must be a string of at most 20 characters or null" });
            }
            userData.phone = body.phone === null ? null : body.phone.trim() || null;
        }
        if (body.profile_photo !== undefined) {
            if (body.profile_photo !== null && typeof body.profile_photo !== "string") {
                return res.status(400).json({ success: false, message: "profile_photo must be a string or null" });
            }
            userData.profile_photo = body.profile_photo === null ? null : body.profile_photo.trim() || null;
        }

        if (Object.keys(userData).length > 0) {
            userData.updated_at = new Date();
        }

        // 3. Perform atomic update
        const updatedClient = await prisma.$transaction(async (tx) => {
            if (Object.keys(userData).length > 0) {
                await tx.users.update({
                    where: { id: userId },
                    data: userData,
                });
            }

            return tx.clients.upsert({
                where: { user_id: userId },
                create: {
                    user_id: userId,
                    ...clientData,
                },
                update: clientData,
                include: clientProfileInclude,
            });
        });

        return res.status(200).json({
            success: true,
            message: "Client profile updated successfully",
            data: updatedClient,
        });
    } catch (error: any) {
        if (error.code === "P2002") {
            return res.status(409).json({ success: false, message: "That phone number is already in use" });
        }
        console.error("Update client profile error:", error);
        return res.status(500).json({
            success: false,
            message: "Failed to update client profile",
        });
    }
}
