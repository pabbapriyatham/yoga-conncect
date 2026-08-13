import { Router } from "express";
import { authenticate } from "../middleware/auth.middleware";
import {
    getMyNotifications,
    markNotificationAsRead,
    markAllNotificationsAsRead,
} from "../controllers/notification.controller";

const router = Router();

// All notification endpoints are guarded by authenticate
router.get("/", authenticate, getMyNotifications);
router.patch("/read-all", authenticate, markAllNotificationsAsRead);
router.patch("/:id/read", authenticate, markNotificationAsRead);

export default router;
