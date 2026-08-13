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
            clientData.date_of_birth = body.date_of_birth ? new Date(body.date_of_birth) : null;
        }
        if (body.gender !== undefined) {
            clientData.gender = typeof body.gender === "string" ? body.gender.trim() : null;
        }
        if (body.emergency_contact !== undefined) {
            clientData.emergency_contact = typeof body.emergency_contact === "string" ? body.emergency_contact.trim() : null;
        }
        if (body.emergency_contact_name !== undefined) {
            clientData.emergency_contact_name = typeof body.emergency_contact_name === "string" ? body.emergency_contact_name.trim() : null;
        }
        if (body.health_conditions !== undefined) {
            clientData.health_conditions = typeof body.health_conditions === "string" ? body.health_conditions.trim() : null;
        }
        if (body.yoga_experience !== undefined) {
            clientData.yoga_experience = typeof body.yoga_experience === "string" ? body.yoga_experience.trim() : null;
        }
        if (body.fitness_goals !== undefined) {
            clientData.fitness_goals = typeof body.fitness_goals === "string" ? body.fitness_goals.trim() : null;
        }
        if (body.preferred_session_type !== undefined) {
            clientData.preferred_session_type = typeof body.preferred_session_type === "string" ? body.preferred_session_type.trim() : null;
        }
        if (body.preferred_language !== undefined) {
            clientData.preferred_language = typeof body.preferred_language === "string" ? body.preferred_language.trim() : null;
        }

        clientData.updated_at = new Date();

        // 2. Strict allowlist for basic user fields
        const userData: {
            full_name?: string;
            phone?: string | null;
            profile_photo?: string | null;
            updated_at?: Date;
        } = {};

        if (body.full_name !== undefined && typeof body.full_name === "string" && body.full_name.trim().length > 0) {
            userData.full_name = body.full_name.trim();
        }
        if (body.phone !== undefined) {
            userData.phone = typeof body.phone === "string" ? body.phone.trim() : null;
        }
        if (body.profile_photo !== undefined) {
            userData.profile_photo = typeof body.profile_photo === "string" ? body.profile_photo.trim() : null;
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
        console.error("Update client profile error:", error);
        return res.status(500).json({
            success: false,
            message: "Failed to update client profile",
        });
    }
}
