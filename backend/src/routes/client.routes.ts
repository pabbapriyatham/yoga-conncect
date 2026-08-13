import { Router } from "express";
import { authenticate } from "../middleware/auth.middleware";
import { requireRole } from "../middleware/role.middleware";
import { getMyClientProfile, updateMyClientProfile } from "../controllers/client.controller";

const router = Router();

// Client profile endpoints guarded by authenticate + requireRole("CLIENT")
router.get("/me", authenticate, requireRole("CLIENT"), getMyClientProfile);
router.patch("/me", authenticate, requireRole("CLIENT"), updateMyClientProfile);

export default router;
