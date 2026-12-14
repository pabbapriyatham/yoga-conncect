import { Request, Response } from "express";
import { prisma } from "../lib/prisma";

export async function getYogaStyles(
    req: Request,
    res: Response
) {
    try {
        const styles = await prisma.yoga_styles.findMany({
            orderBy: {
                id: "asc",
            },
        });

        return res.json({
            success: true,
            data: styles,
        });
    } catch (error) {
        console.error("Get yoga styles error:", error);

        return res.status(500).json({
            success: false,
            message: "Failed to fetch yoga styles",
        });
    }
}

export async function getServices(
    req: Request,
    res: Response
) {
    try {
        const services = await prisma.services.findMany({
            orderBy: {
                id: "asc",
            },
        });

        return res.json({
            success: true,
            data: services,
        });
    } catch (error) {
        console.error("Get services error:", error);

        return res.status(500).json({
            success: false,
            message: "Failed to fetch services",
        });
    }
}

export async function getConditions(
    req: Request,
    res: Response
) {
    try {
        const conditions = await prisma.conditions.findMany({
            orderBy: {
                id: "asc",
            },
        });

        return res.json({
            success: true,
            data: conditions,
        });
    } catch (error) {
        console.error("Get conditions error:", error);

        return res.status(500).json({
            success: false,
            message: "Failed to fetch conditions",
        });
    }
}

export async function getLanguages(
    req: Request,
    res: Response
) {
    try {
        const languages = await prisma.languages.findMany({
            orderBy: {
                id: "asc",
            },
        });

        return res.json({
            success: true,
            data: languages,
        });
    } catch (error) {
        console.error("Get languages error:", error);

        return res.status(500).json({
            success: false,
            message: "Failed to fetch languages",
        });
    }
}

export async function getKarnatakaLocations(_req: Request, res: Response) {
    try {
        const locations = await prisma.karnataka_locations.findMany({
            orderBy: { name: "asc" },
        });
        return res.json({ success: true, data: locations });
    } catch (error) {
        console.error("Get Karnataka locations error:", error);
        return res.status(500).json({ success: false, message: "Failed to fetch Karnataka locations" });
    }
}
