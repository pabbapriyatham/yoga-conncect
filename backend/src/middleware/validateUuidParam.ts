import { Request, Response, NextFunction } from "express";

const UUID_PATTERN = /^[0-9a-f]{8}-[0-9a-f]{4}-[1-8][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i;

export function validateUuidParam(paramName: string, label = "ID") {
    return (req: Request, res: Response, next: NextFunction) => {
        const value = req.params[paramName];
        if (typeof value !== "string" || !UUID_PATTERN.test(value)) {
            return res.status(400).json({
                success: false,
                message: `Invalid ${label}`,
            });
        }
        next();
    };
}
