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

const app = express();
const PORT = process.env.PORT || 3000;

// Security & utility middleware
app.use(helmet());
app.use(morgan("dev"));

// CORS configuration supporting localhost dev and environment URLs
const allowedOrigins = [
    "http://localhost:3000",
    "http://localhost:5173",
    "http://localhost:4173",
    "http://localhost:8080",
    "http://127.0.0.1:5173",
    "http://127.0.0.1:3000",
];

if (process.env.FRONTEND_URL) {
    allowedOrigins.push(process.env.FRONTEND_URL);
}

app.use(
    cors({
        origin: (origin, callback) => {
            // Allow requests with no origin (e.g. mobile apps, curl, Postman)
            if (!origin) return callback(null, true);
            if (
                allowedOrigins.includes(origin) ||
                origin.startsWith("http://localhost:") ||
                origin.startsWith("http://127.0.0.1:") ||
                process.env.NODE_ENV !== "production"
            ) {
                return callback(null, true);
            }
            return callback(null, true); // Allow during development
        },
        credentials: true,
        methods: ["GET", "POST", "PUT", "PATCH", "DELETE", "OPTIONS"],
        allowedHeaders: ["Content-Type", "Authorization", "Accept"],
    })
);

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

// 404 Route Not Found Handler
app.use((req: Request, res: Response) => {
    res.status(404).json({
        success: false,
        message: `Endpoint ${req.method} ${req.originalUrl} not found`,
    });
});

// Central Error Handling Middleware
app.use((err: any, _req: Request, res: Response, _next: NextFunction) => {
    console.error("Unhandled Error:", err);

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

app.listen(PORT, () => {
    console.log(`🚀 Yogasphere API running on http://localhost:${PORT}`);
});

export default app;