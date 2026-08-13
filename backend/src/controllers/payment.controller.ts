import { Request, Response } from "express";
import { prisma } from "../lib/prisma";

/**
 * GET /api/payments/bookings/:bookingId
 * Retrieves payment details and invoice status for a booking
 */
export async function getBookingPaymentDetails(req: Request, res: Response) {
    try {
        const userId = req.user?.userId;
        const userRole = req.user?.role;
        const bookingId = String(req.params.bookingId);

        if (!userId) {
            return res.status(401).json({
                success: false,
                message: "Authentication required",
            });
        }

        const booking = await prisma.sessions.findUnique({
            where: { id: bookingId },
            include: {
                clients: { select: { user_id: true } },
                instructors: { select: { user_id: true } },
                payments: {
                    orderBy: { created_at: "desc" },
                },
            },
        });

        if (!booking) {
            return res.status(404).json({
                success: false,
                message: "Booking not found",
            });
        }

        const isClient = booking.clients.user_id === userId;
        const isInstructor = booking.instructors.user_id === userId;
        const isAdmin = userRole === "ADMIN";

        if (!isClient && !isInstructor && !isAdmin) {
            return res.status(403).json({
                success: false,
                message: "You do not have permission to view this payment information",
            });
        }

        return res.status(200).json({
            success: true,
            data: {
                booking_id: booking.id,
                session_title: booking.session_title,
                session_fee: booking.session_fee ? Number(booking.session_fee) : 0,
                payment_status: booking.payment_status,
                payments: booking.payments,
            },
        });
    } catch (error: any) {
        console.error("Get payment details error:", error);
        return res.status(500).json({
            success: false,
            message: "Failed to retrieve payment details",
        });
    }
}

/**
 * POST /api/payments/bookings/:bookingId/intent
 * Initializes a payment intent record for a booking with server-calculated amounts
 */
export async function createPaymentIntent(req: Request, res: Response) {
    try {
        const userId = req.user?.userId;
        const bookingId = String(req.params.bookingId);
        const { payment_method } = req.body;

        if (!userId) {
            return res.status(401).json({
                success: false,
                message: "Authentication required",
            });
        }

        const booking = await prisma.sessions.findUnique({
            where: { id: bookingId },
            include: {
                clients: { select: { id: true, user_id: true } },
                instructors: { select: { id: true } },
            },
        });

        if (!booking) {
            return res.status(404).json({
                success: false,
                message: "Booking not found",
            });
        }

        if (booking.clients.user_id !== userId) {
            return res.status(403).json({
                success: false,
                message: "Only the booking client can initiate payment",
            });
        }

        if (booking.payment_status === "PAID") {
            return res.status(400).json({
                success: false,
                message: "This booking is already paid",
            });
        }

        const fee = Number(booking.session_fee || 0);
        const commission = Number(booking.platform_fee || Math.round(fee * 0.10));
        const earning = Number(booking.instructor_amount || (fee - commission));

        const method = payment_method && ["RAZORPAY", "UPI", "CARD", "NET_BANKING", "WALLET", "CASH", "OTHER"].includes(String(payment_method).toUpperCase())
            ? String(payment_method).toUpperCase() as any
            : "RAZORPAY";

        const payment = await prisma.payments.create({
            data: {
                session_id: booking.id,
                client_id: booking.client_id,
                instructor_id: booking.instructor_id,
                payment_method: method,
                transaction_status: "PENDING",
                amount: fee,
                platform_commission: commission,
                instructor_earning: earning,
                invoice_number: `INV-${Date.now()}-${Math.floor(1000 + Math.random() * 9000)}`,
            },
        });

        return res.status(201).json({
            success: true,
            message: "Payment intent initialized successfully",
            data: {
                payment_id: payment.id,
                invoice_number: payment.invoice_number,
                amount: Number(payment.amount),
                currency: "INR",
                transaction_status: payment.transaction_status,
                payment_method: payment.payment_method,
            },
        });
    } catch (error: any) {
        console.error("Create payment intent error:", error);
        return res.status(500).json({
            success: false,
            message: "Failed to initialize payment intent",
        });
    }
}

/**
 * GET /api/instructor/payouts
 * Retrieves instructor's payout history and earnings summary
 */
export async function getMyInstructorPayouts(req: Request, res: Response) {
    try {
        const userId = req.user?.userId;
        const page = Math.max(1, parseInt(String(req.query.page || "1"), 10));
        const limit = Math.min(50, Math.max(1, parseInt(String(req.query.limit || "20"), 10)));
        const skip = (page - 1) * limit;

        if (!userId) {
            return res.status(401).json({
                success: false,
                message: "Authentication required",
            });
        }

        const instructor = await prisma.instructors.findUnique({
            where: { user_id: userId },
            select: { id: true },
        });

        if (!instructor) {
            return res.status(404).json({
                success: false,
                message: "Instructor profile not found",
            });
        }

        const [total, payouts, earnings] = await Promise.all([
            prisma.instructor_payouts.count({ where: { instructor_id: instructor.id } }),
            prisma.instructor_payouts.findMany({
                where: { instructor_id: instructor.id },
                skip,
                take: limit,
                orderBy: { created_at: "desc" },
                include: {
                    payments: {
                        select: {
                            amount: true,
                            invoice_number: true,
                            payment_date: true,
                        },
                    },
                },
            }),
            prisma.payments.aggregate({
                where: {
                    instructor_id: instructor.id,
                    transaction_status: "SUCCESS",
                },
                _sum: {
                    instructor_earning: true,
                },
            }),
        ]);

        return res.status(200).json({
            success: true,
            summary: {
                total_earnings: earnings._sum.instructor_earning ? Number(earnings._sum.instructor_earning) : 0,
                total_payout_records: total,
            },
            pagination: {
                total,
                page,
                limit,
                total_pages: Math.ceil(total / limit) || 1,
            },
            data: payouts,
        });
    } catch (error: any) {
        console.error("Get instructor payouts error:", error);
        return res.status(500).json({
            success: false,
            message: "Failed to retrieve payouts",
        });
    }
}
