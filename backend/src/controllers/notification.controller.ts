import { Request, Response } from "express";
import { prisma } from "../lib/prisma";

/**
 * Utility helper to create a system notification for a specific user
 */
export async function createNotification(
    userId: string,
    title: string,
    message: string,
    type: "BOOKING" | "PAYMENT" | "REMINDER" | "REVIEW" | "SYSTEM" | "ORGANIZATION" = "SYSTEM",
    redirectUrl?: string
) {
    try {
        return await prisma.notifications.create({
            data: {
                user_id: userId,
                title: title.slice(0, 255),
                message,
                notification_type: type,
                redirect_url: redirectUrl || null,
                is_read: false,
            },
        });
    } catch (error) {
        console.error("Failed to create notification helper error:", error);
        return null;
    }
}

/**
 * GET /api/notifications
 * Retrieves paginated notifications for the authenticated user with unread counter
 */
export async function getMyNotifications(req: Request, res: Response) {
    try {
        const userId = req.user?.userId;
        const page = Math.max(1, (parseInt(String(req.query.page || "1"), 10) || 1));
        const limit = Math.min(50, Math.max(1, (parseInt(String(req.query.limit || "20"), 10) || 20)));
        const skip = (page - 1) * limit;

        if (!userId) {
            return res.status(401).json({
                success: false,
                message: "Authentication required",
            });
        }

        const [total, unreadCount, notifications] = await Promise.all([
            prisma.notifications.count({ where: { user_id: userId } }),
            prisma.notifications.count({ where: { user_id: userId, is_read: false } }),
            prisma.notifications.findMany({
                where: { user_id: userId },
                skip,
                take: limit,
                orderBy: { created_at: "desc" },
            }),
        ]);

        return res.status(200).json({
            success: true,
            summary: {
                unread_count: unreadCount,
                total_notifications: total,
            },
            pagination: {
                total,
                page,
                limit,
                total_pages: Math.ceil(total / limit) || 1,
            },
            data: notifications,
        });
    } catch (error: any) {
        console.error("Get notifications error:", error);
        return res.status(500).json({
            success: false,
            message: "Failed to retrieve notifications",
        });
    }
}

/**
 * PATCH /api/notifications/:id/read
 * Marks a single notification as read
 */
export async function markNotificationAsRead(req: Request, res: Response) {
    try {
        const userId = req.user?.userId;
        const notificationId = String(req.params.id);

        if (!userId) {
            return res.status(401).json({
                success: false,
                message: "Authentication required",
            });
        }

        const existing = await prisma.notifications.findUnique({
            where: { id: notificationId },
        });

        if (!existing || existing.user_id !== userId) {
            return res.status(404).json({
                success: false,
                message: "Notification not found",
            });
        }

        const updated = await prisma.notifications.update({
            where: { id: notificationId },
            data: { is_read: true },
        });

        return res.status(200).json({
            success: true,
            message: "Notification marked as read",
            data: updated,
        });
    } catch (error: any) {
        console.error("Mark notification read error:", error);
        return res.status(500).json({
            success: false,
            message: "Failed to mark notification as read",
        });
    }
}

/**
 * PATCH /api/notifications/read-all
 * Marks all notifications for the authenticated user as read
 */
export async function markAllNotificationsAsRead(req: Request, res: Response) {
    try {
        const userId = req.user?.userId;

        if (!userId) {
            return res.status(401).json({
                success: false,
                message: "Authentication required",
            });
        }

        const result = await prisma.notifications.updateMany({
            where: { user_id: userId, is_read: false },
            data: { is_read: true },
        });

        return res.status(200).json({
            success: true,
            message: "All notifications marked as read",
            count: result.count,
        });
    } catch (error: any) {
        console.error("Mark all notifications read error:", error);
        return res.status(500).json({
            success: false,
            message: "Failed to mark all notifications as read",
        });
    }
}
