import { Router } from "express";
import { authenticate } from "../middleware/auth.middleware";
import { requireRole } from "../middleware/role.middleware";
import {
    addFavorite,
    removeFavorite,
    getMyFavorites,
    checkIsFavorite,
} from "../controllers/favorite.controller";
import { validateUuidParam } from "../middleware/validateUuidParam";

const router = Router();

// All favorites routes are strictly for authenticated CLIENTs
router.get("/", authenticate, requireRole("CLIENT"), getMyFavorites);
router.get("/:instructorId", authenticate, requireRole("CLIENT"), validateUuidParam("instructorId", "instructor ID"), checkIsFavorite);
router.post("/:instructorId", authenticate, requireRole("CLIENT"), validateUuidParam("instructorId", "instructor ID"), addFavorite);
router.delete("/:instructorId", authenticate, requireRole("CLIENT"), validateUuidParam("instructorId", "instructor ID"), removeFavorite);

export default router;
