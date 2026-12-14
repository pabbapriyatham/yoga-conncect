import express, { Request, Response, NextFunction } from "express";
import cors from "cors";
import helmet from "helmet";
import morgan from "morgan";
import "dotenv/config";

import authRoutes from "./routes/auth.routes";
import instructorRoutes from "./routes/instructor.routes";
import catalogRoutes from "./routes/catalog.routes";
import adminRoutes from "./routes/admin.routes";
import clientRoutes from "./routes/client.routes";
import favoriteRoutes from "./routes/favorite.routes";
import reviewRoutes from "./routes/review.routes";
import bookingRoutes from "./routes/booking.routes";
import notificationRoutes from "./routes/notification.routes";
import paymentRoutes from "./routes/payment.routes";
import conversationRoutes from "./routes/conversation.routes";
import { handleRazorpayWebhook } from "./controllers/payment.controller";
import { assertRazorpayConfiguration } from "./lib/razorpay";

import { prisma, pool } from "./lib/prisma";
import { originAllowed } from "./middleware/security.middleware";

const app = express();
const PORT = process.env.PORT || 3000;

const releaseMode = process.env.YOGASPHERE_MODE ?? "marketplace";
if (releaseMode !== "marketplace" && releaseMode !== "directory") {
    throw new Error("YOGASPHERE_MODE must be marketplace or directory");
}
if (releaseMode === "marketplace" && process.env.NODE_ENV === "production") {
    assertRazorpayConfiguration();
}

// Security & utility middleware
app.use(helmet());
app.use(morgan("dev"));

// Browser allowlist; bearer-token APIs remain accessible to non-browser clients.
app.use(cors({
    origin: (origin, callback) => {
        if (originAllowed(origin)) return callback(null, true);
        callback(Object.assign(new Error("Origin is not allowed"), {status:403}));
    },
    credentials: true,
    methods: ["GET", "POST", "PUT", "PATCH", "DELETE", "OPTIONS"],
    allowedHeaders: ["Content-Type", "Authorization", "Accept"],
}));

app.get("/api/features", (_req, res) => {
    res.setHeader("Cache-Control", "no-store");
    res.json({ success: true, data: { mode: releaseMode } });
});

if (releaseMode === "directory") {
    app.use([
        "/api/bookings",
        "/api/payments",
        "/api/admin/bookings",
        "/api/admin/payments",
        "/api/instructors/me/bookings",
        "/api/instructors/me/availability",
        "/api/instructors/me/blocked-dates",
        "/api/instructors/:id/booking-slots",
    ], (_req, res) => {
        res.status(503).json({
            success: false,
            message: "Bookings and payments are unavailable in directory mode.",
        });
    });
}

// Razorpay signs the exact request bytes. This route must precede JSON parsing.
app.post("/api/payments/webhook", express.raw({ type: "application/json", limit: "1mb" }), handleRazorpayWebhook);

app.use(express.json({ limit: "10mb" }));
app.use(express.urlencoded({ extended: true, limit: "10mb" }));

// Root welcome endpoint
app.get("/", (_req: Request, res: Response) => {
    res.json({
        success: true,
        message: "Yogasphere API is running",
        version: "1.0.0",
    });
});

// Health check endpoint for deployment & monitoring
app.get("/api/health", (_req: Request, res: Response) => {
    res.status(200).json({
        success: true,
        message: "Yogasphere API is healthy",
    });
});

// Readiness reports dependency health separately from process liveness.
app.get("/api/ready", async (_req: Request, res: Response) => {
    try {
        await prisma.$queryRaw`SELECT 1`;
        res.json({success:true,message:"Database is ready"});
    } catch {
        res.status(503).json({success:false,message:"Database is unavailable"});
    }
});



// Core API Routes
app.use("/api/auth", authRoutes);
app.use("/api/instructors", instructorRoutes);
app.use("/api/catalog", catalogRoutes);
app.use("/api/admin", adminRoutes);

// Phase 3 Marketplace API Routes
app.use("/api/clients", clientRoutes);
app.use("/api/favorites", favoriteRoutes);
app.use("/api/reviews", reviewRoutes);
app.use("/api/bookings", bookingRoutes);
app.use("/api/notifications", notificationRoutes);
app.use("/api/payments", paymentRoutes);
app.use("/api/conversations", conversationRoutes);

// 404 Route Not Found Handler
app.use((req: Request, res: Response) => {
    res.status(404).json({
        success: false,
        message: `Endpoint ${req.method} ${req.originalUrl} not found`,
    });
});

// Central Error Handling Middleware
app.use((err: any, _req: Request, res: Response, _next: NextFunction) => {
    // Parser errors can carry the submitted body, including passwords.
    console.error("Request failed", { name: err.name, status: err.status || 500 });

    // JSON syntax parse error
    if (err instanceof SyntaxError && "body" in err) {
        return res.status(400).json({
            success: false,
            message: "Malformed JSON payload in request body",
        });
    }

    // Default error response without leaking stack traces or internal secrets
    const statusCode = err.status || err.statusCode || 500;
    const message = err.message || "Internal server error";

    return res.status(statusCode).json({
        success: false,
        message: statusCode === 500 && process.env.NODE_ENV === "production"
            ? "An unexpected error occurred on the server"
            : message,
    });
});

if (require.main === module) {
    const server = app.listen(Number(PORT), "0.0.0.0", () => {
        console.log(`Server running on port ${PORT}`);
    });
    const shutdown = () => {
        const timeout = setTimeout(() => process.exit(1), 10000);
        timeout.unref();
        server.close(async () => {
            try { await prisma.$disconnect(); await pool.end(); } finally { clearTimeout(timeout); }
        });
    };
    process.once("SIGTERM", shutdown);
    process.once("SIGINT", shutdown);
}

export default app;
