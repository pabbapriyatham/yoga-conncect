import { Router } from "express";
import { register, login, getCurrentUser } from "../controllers/auth.controller";
import { authenticate } from "../middleware/auth.middleware";
import { createAuthLimiter } from "../middleware/security.middleware";

const router = Router();
const authLimiter = createAuthLimiter();

router.post("/register", authLimiter, register);
router.post("/login", authLimiter, login);
router.get("/me", authenticate, getCurrentUser);

export default router;
