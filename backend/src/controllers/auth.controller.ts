import { Request, Response } from "express";
import bcrypt from "bcrypt";
import { prisma } from "../lib/prisma";
import jwt from "jsonwebtoken";
import { validatePassword } from "../utils/passwordValidation";
import { AuthenticatedRequest } from "../middleware/auth.middleware";

export async function register(req: Request, res: Response) {
    try {
        const {
            full_name,
            email,
            phone,
            password,
            role,
        } = req.body || {};

        // 1. Check required fields
        if (typeof full_name !== "string" || !full_name.trim() || full_name.trim().length > 150 ||
            typeof email !== "string" || email.trim().length > 255 || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email.trim()) ||
            typeof password !== "string" || !role ||
            (phone != null && (typeof phone !== "string" || phone.trim().length > 20))) {
            return res.status(400).json({
                success: false,
                message: "Full name, email, password and role are required",
            });
        }

        // 2. Only allow CLIENT or INSTRUCTOR registration
        if (role !== "CLIENT" && role !== "INSTRUCTOR") {
            return res.status(400).json({
                success: false,
                message: "Invalid registration role",
            });
        }

        // 3. Validate password strength against security policy
        const passwordValidation = validatePassword(password);
        if (!passwordValidation.valid) {
            return res.status(400).json({
                success: false,
                message: "Password does not meet security requirements",
                errors: {
                    password: passwordValidation.errors,
                },
            });
        }

        // 4. Check if email already exists
        const existingUser = await prisma.users.findUnique({
            where: {
                email: email.toLowerCase().trim(),
            },
        });

        if (existingUser) {
            return res.status(409).json({
                success: false,
                message: "An account with this email already exists",
            });
        }

        // 4. Hash password
        const passwordHash = await bcrypt.hash(password, 12);

        // Create both records atomically; a failed profile must not strand a user.
        const user = await prisma.$transaction(async tx => {
        const created = await tx.users.create({
            data: {
                full_name: full_name.trim(),
                email: email.toLowerCase().trim(),
                phone: phone?.trim() || null,
                password_hash: passwordHash,
                role,
                account_status: role === "CLIENT" ? "ACTIVE" : "PENDING",
            },
        });

        // 6. Create the appropriate profile
        if (role === "CLIENT") {
            await tx.clients.create({
                data: {
                    user_id: created.id,
                },
            });
        }

        if (role === "INSTRUCTOR") {
            await tx.instructors.create({
                data: {
                    user_id: created.id,
                },
            });
        }

        return created;
        });

        // 7. Never return password_hash
        return res.status(201).json({
            success: true,
            message: "Account created successfully",
            user: {
                id: user.id,
                full_name: user.full_name,
                email: user.email,
                phone: user.phone,
                role: user.role,
            },
        });

    } catch (error: any) {
        if (error.code === "P2002") return res.status(409).json({success:false,message:"An account with this email or phone already exists"});
        console.error("Registration failed", {code:error.code});

        return res.status(500).json({
            success: false,
            message: "Something went wrong while creating the account",
        });
    }
}
export async function login(req: Request, res: Response) {
    try {
        const { email, password } = req.body || {};

        if (typeof email !== "string" || !email.trim() || email.length > 255 || typeof password !== "string" || !password || Buffer.byteLength(password, "utf8") > 72) {
            return res.status(400).json({
                success: false,
                message: "Email and password are required",
            });
        }

        const user = await prisma.users.findUnique({
            where: {
                email: email.toLowerCase().trim(),
            },
        });

        if (!user) {
            return res.status(401).json({
                success: false,
                message: "Invalid email or password",
            });
        }

        const passwordMatches = await bcrypt.compare(
            password,
            user.password_hash
        );

        if (!passwordMatches) {
            return res.status(401).json({
                success: false,
                message: "Invalid email or password",
            });
        }

        if (user.account_status !== "ACTIVE") {
            return res.status(403).json({
                success: false,
                message: "Your account is not active",
            });
        }

        const jwtSecret = process.env.JWT_SECRET;

        if (!jwtSecret) {
            throw new Error("JWT_SECRET is not defined");
        }

        const token = jwt.sign(
            {
                userId: user.id,
                role: user.role,
            },
            jwtSecret,
            {
                expiresIn: "1h",
            }
        );

        await prisma.users.update({
            where: {
                id: user.id,
            },
            data: {
                last_login: new Date(),
            },
        });

        return res.json({
            success: true,
            message: "Login successful",
            token,
            user: {
                id: user.id,
                full_name: user.full_name,
                email: user.email,
                phone: user.phone,
                role: user.role,
            },
        });
    } catch (error) {
        console.error("Login error:", error);

        return res.status(500).json({
            success: false,
            message: "Something went wrong during login",
        });
    }
}

/** GET /api/auth/me - return the current active account for session restoration. */
export async function getCurrentUser(req: AuthenticatedRequest, res: Response) {
    const userId = req.user?.userId;
    if (!userId) {
        return res.status(401).json({ success: false, message: "Authentication required" });
    }
    try {
        const user = await prisma.users.findUnique({
            where: { id: userId },
            select: { id: true, full_name: true, email: true, phone: true, role: true, account_status: true },
        });
        if (!user || user.account_status !== "ACTIVE") {
            return res.status(401).json({ success: false, message: "Your account is no longer active. Please sign in again." });
        }
        return res.json({ success: true, user: { id: user.id, full_name: user.full_name, email: user.email, phone: user.phone, role: user.role, account_status: user.account_status } });
    } catch (error: any) {
        console.error("Current user lookup failed", { code: error?.code });
        return res.status(503).json({ success: false, message: "Unable to restore your session right now" });
    }
}
