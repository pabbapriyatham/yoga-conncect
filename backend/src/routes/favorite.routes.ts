import { Router } from "express";
import { authenticate } from "../middleware/auth.middleware";
import { requireRole } from "../middleware/role.middleware";
import {
    addFavorite,
    removeFavorite,
    getMyFavorites,
    checkIsFavorite,
} from "../controllers/favorite.controller";

const router = Router();

// All favorites routes are strictly for authenticated CLIENTs
router.get("/", authenticate, requireRole("CLIENT"), getMyFavorites);
router.get("/:instructorId", authenticate, requireRole("CLIENT"), checkIsFavorite);
router.post("/:instructorId", authenticate, requireRole("CLIENT"), addFavorite);
router.delete("/:instructorId", authenticate, requireRole("CLIENT"), removeFavorite);

export default router;
