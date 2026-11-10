import { Router } from "express";
import { authenticate } from "../middleware/auth.middleware";
import {
    getMyNotifications,
    markNotificationAsRead,
    markAllNotificationsAsRead,
} from "../controllers/notification.controller";
import { validateUuidParam } from "../middleware/validateUuidParam";

const router = Router();

// All notification endpoints are guarded by authenticate
router.get("/", authenticate, getMyNotifications);
router.patch("/read-all", authenticate, markAllNotificationsAsRead);
router.patch("/:id/read", authenticate, validateUuidParam("id", "notification ID"), markNotificationAsRead);

export default router;
