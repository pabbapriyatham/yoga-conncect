import { Request, Response, NextFunction } from "express";
import jwt from "jsonwebtoken";
import { prisma } from "../lib/prisma";

export interface AuthenticatedRequest extends Request {
    user?: {
        userId: string;
        role: string;
    };
}

export async function authenticate(
    req: AuthenticatedRequest,
    res: Response,
    next: NextFunction
) {
    try {
        const authHeader = req.headers.authorization;

        if (!authHeader || !authHeader.startsWith("Bearer ")) {
            return res.status(401).json({
                success: false,
                message: "Authentication required",
            });
        }

        const token = authHeader.split(" ")[1];

        const jwtSecret = process.env.JWT_SECRET;

        if (!jwtSecret) {
            return res.status(503).json({success:false,message:"Authentication is temporarily unavailable"});
        }

        const decoded = jwt.verify(token, jwtSecret, {algorithms:["HS256"]}) as {
            userId: string;
            role: string;
        };

        if (!decoded || typeof decoded.userId !== "string" || !/^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(decoded.userId)) {
            return res.status(401).json({success:false,message:"Invalid or expired token"});
        }
        const user = await prisma.users.findUnique({where:{id:decoded.userId},select:{id:true,role:true,account_status:true}});
        if (!user || user.account_status !== "ACTIVE") {
            return res.status(401).json({success:false,message:"Your account is no longer active. Please sign in again."});
        }
        req.user = {userId:user.id,role:user.role};

        next();
    } catch (error) {
        if (!(error instanceof jwt.JsonWebTokenError) && !(error instanceof jwt.TokenExpiredError)) {
            return res.status(503).json({success:false,message:"Authentication is temporarily unavailable"});
        }
        return res.status(401).json({
            success: false,
            message: "Invalid or expired token",
        });
    }
}
