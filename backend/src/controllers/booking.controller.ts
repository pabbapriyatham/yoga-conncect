import { Request, Response } from "express";
import { prisma } from "../lib/prisma";
import { parseClock, validateBookingWindow, BookingInputError, slotContains } from "../utils/bookingValidation";

// Safe projection for Booking / Session records
const bookingInclude = {
    clients: {
        include: {
            users: {
                select: {
                    id: true,
                    full_name: true,
                    email: true,
                    phone: true,
                    profile_photo: true,
                },
            },
        },
    },
    instructors: {
        include: {
            users_instructors_user_idTousers: {
                select: {
                    id: true,
                    full_name: true,
                    email: true,
                    phone: true,
                    profile_photo: true,
                },
            },
        },
    },
    services: {
        select: {
            id: true,
            service_name: true,
            description: true,
        },
    },
    reviews: {
        select: {
            id: true,
            rating: true,
            review: true,
            created_at: true,
        },
    },
};

/**
 * Normalizes time string "HH:MM" or "HH:MM:SS" into a 1970-01-01 Date object for comparison
 */
const parseTimeString = parseClock;

/**
 * POST /api/bookings
 * Creates a new booking with authoritative server-side price calculation and double-booking conflict prevention
 */
export async function createBooking(req: Request, res: Response) {
    try {
        const userId = req.user?.userId;
        const {
            instructor_id,
            service_id,
            session_date,
            start_time,
            end_time,
            session_mode,
            notes,
            is_trial,
            location,
        } = req.body || {};

        if (!userId) {
            return res.status(401).json({
                success: false,
                message: "Authentication required",
            });
        }

        if (!instructor_id || !session_date || !start_time || !end_time) {
            return res.status(400).json({
                success: false,
                message: "instructor_id, session_date, start_time, and end_time are required",
            });
        }

        const window = validateBookingWindow(session_date, start_time, end_time);
        if (is_trial !== undefined && typeof is_trial !== "boolean") throw new BookingInputError("is_trial must be a boolean");
        if (session_mode !== undefined && !["ONLINE", "OFFLINE", "HYBRID"].includes(session_mode)) throw new BookingInputError("Invalid session_mode");
        if (typeof instructor_id !== "string" || !/^[0-9a-f-]{36}$/i.test(instructor_id)) throw new BookingInputError("Invalid instructor_id");

        // 1. Get or create client profile
        let client = await prisma.clients.findUnique({
            where: { user_id: userId },
            select: { id: true },
        });

        if (!client) {
            client = await prisma.clients.create({
                data: { user_id: userId },
                select: { id: true },
            });
        }

        // 2. Fetch instructor details
        const instructor = await prisma.instructors.findUnique({
            where: { id: String(instructor_id) },
            include: {
                users_instructors_user_idTousers: {
                    select: { id: true, account_status: true, full_name: true },
                },
                availability: true,
                instructor_services: {
                    include: { services: true },
                },
            },
        });

        if (!instructor || instructor.users_instructors_user_idTousers.account_status !== "ACTIVE") {
            return res.status(404).json({
                success: false,
                message: "Instructor not found or inactive",
            });
        }

        if (instructor.accepting_new_clients === false) {
            return res.status(400).json({
                success: false,
                message: "This instructor is currently not accepting new booking requests",
            });
        }

        const parsedDate = window.date;
        const parsedStartTime = window.start;
        const parsedEndTime = window.end;
        const durationMinutes = window.duration;
        if (instructor.profile_status !== "PUBLISHED") throw new BookingInputError("Instructor profile is not published");
        if (!slotContains(instructor.availability, parsedDate, parsedStartTime, parsedEndTime)) throw new BookingInputError("Selected time is outside the instructor's published availability");
        if (is_trial && durationMinutes !== (instructor.trial_duration_minutes ?? 30)) throw new BookingInputError("Trial duration must match the instructor's trial duration");

        // 4. Validate Service if provided
        let serviceIdNum: number | null = null;
        let serviceName = "1-on-1 Yoga Session";
        if (service_id !== undefined && service_id !== null) {
            serviceIdNum = Number(service_id);
            if (!Number.isInteger(serviceIdNum) || serviceIdNum <= 0) throw new BookingInputError("Invalid service_id");
            const matchedService = instructor.instructor_services.find((s) => s.service_id === serviceIdNum);
            if (!matchedService) throw new BookingInputError("Instructor does not offer this service");
            if (matchedService) {
                serviceName = matchedService.services.service_name;
            }
        }

        // 5. Authoritative Server-Side Price Calculation
        let sessionFee = 0;
        if (Boolean(is_trial)) {
            if (instructor.offers_free_trial) {
                sessionFee = 0;
            } else if (instructor.trial_session_price !== null && Number(instructor.trial_session_price) >= 0) {
                sessionFee = Number(instructor.trial_session_price);
            } else {
                sessionFee = Math.round((Number(instructor.hourly_rate ?? 1000) / 60) * durationMinutes);
            }
        } else {
            const hourlyRate = Number(instructor.hourly_rate ?? 1000);
            sessionFee = Math.round((hourlyRate / 60) * durationMinutes);
        }

        const platformFee = Math.round(sessionFee * 0.10); // 10% platform commission
        const instructorAmount = sessionFee - platformFee;

        // 6. Double-booking Protection inside Database Transaction with concurrency lock
        const newBooking = await prisma.$transaction(async (tx) => {
            // Acquire transaction-scoped advisory lock for the instructor and date to prevent race conditions
            const lockKey = `inst_sched_${instructor.id}_${parsedDate.toISOString().slice(0, 10)}`;
            await tx.$executeRaw`SELECT pg_advisory_xact_lock(hashtext(${lockKey}))`;

            if (is_trial) {
                const trialKey = `trial_${instructor.id}_${client.id}`;
                await tx.$executeRaw`SELECT pg_advisory_xact_lock(hashtext(${trialKey}))`;
                const used = await tx.instructor_trial_sessions.findUnique({where:{instructor_id_client_id:{instructor_id:instructor.id,client_id:client.id}}});
                if (used) throw new BookingInputError("A trial has already been booked with this instructor");
            }

            // Check for overlapping confirmed or pending sessions for this instructor on this date
            const existingSessions = await tx.sessions.findMany({
                where: {
                    instructor_id: instructor.id,
                    session_date: parsedDate,
                    session_status: {
                        in: ["PENDING", "CONFIRMED", "IN_PROGRESS"],
                    },
                },
            });

            // Interval overlap check: start_time < existing.end_time AND end_time > existing.start_time
            const hasConflict = existingSessions.some((s) => {
                const sStart = parseTimeString(s.start_time);
                const sEnd = parseTimeString(s.end_time);
                return parsedStartTime < sEnd && parsedEndTime > sStart;
            });

            if (hasConflict) {
                throw new Error("CONFLICT_SLOT_UNAVAILABLE");
            }

            // Create session
            const created = await tx.sessions.create({
                data: {
                    client_id: client.id,
                    instructor_id: instructor.id,
                    service_id: serviceIdNum,
                    session_title: `${serviceName} with ${instructor.users_instructors_user_idTousers.full_name}`,
                    session_description: notes ? String(notes).slice(0, 500) : null,
                    session_date: parsedDate,
                    start_time: parsedStartTime,
                    end_time: parsedEndTime,
                    duration_minutes: durationMinutes,
                    session_mode: session_mode ? String(session_mode).toUpperCase() as any : "ONLINE",
                    location: location ? String(location) : null,
                    session_fee: sessionFee,
                    platform_fee: platformFee,
                    instructor_amount: instructorAmount,
                    payment_status: "PENDING",
                    session_status: "PENDING",
                    notes: notes ? String(notes) : null,
                },
                include: bookingInclude,
            });

            if (is_trial) await tx.instructor_trial_sessions.create({data:{instructor_id:instructor.id,client_id:client.id,session_id:created.id}});

            // Create notification for instructor
            await tx.notifications.create({
                data: {
                    user_id: instructor.users_instructors_user_idTousers.id,
                    title: "New Booking Request",
                    message: `New booking request from a student for ${serviceName} on ${session_date}.`,
                    notification_type: "BOOKING",
                    redirect_url: `/instructor/bookings/${created.id}`,
                },
            });

            return created;
        });

        return res.status(201).json({
            success: true,
            message: "Booking request created successfully",
            data: newBooking,
        });
    } catch (error: any) {
        if (error instanceof BookingInputError) return res.status(400).json({success:false,message:error.message});
        if (error.code === "P2025") return res.status(409).json({success:false,message:"Booking changed during this request. Reload and try again."});
        if (error.message === "CONFLICT_SLOT_UNAVAILABLE") {
            return res.status(409).json({
                success: false,
                message: "Selected time slot is no longer available.",
            });
        }

        console.error("Create booking error:", error);
        return res.status(500).json({
            success: false,
            message: "Failed to create booking request",
        });
    }
}

/**
 * GET /api/bookings/me
 * Retrieves current client's bookings with pagination and filters
 */
export async function getMyClientBookings(req: Request, res: Response) {
    try {
        const userId = req.user?.userId;
        const page = Math.max(1, (parseInt(String(req.query.page || "1"), 10) || 1));
        const limit = Math.min(50, Math.max(1, (parseInt(String(req.query.limit || "10"), 10) || 10)));
        const skip = (page - 1) * limit;
        const status = req.query.status ? String(req.query.status).toUpperCase() : undefined;
        const timeframe = req.query.timeframe ? String(req.query.timeframe).toLowerCase() : undefined; // "upcoming" | "past"

        if (!userId) {
            return res.status(401).json({
                success: false,
                message: "Authentication required",
            });
        }

        const client = await prisma.clients.findUnique({
            where: { user_id: userId },
            select: { id: true },
        });

        if (!client) {
            return res.status(200).json({
                success: true,
                pagination: { total: 0, page: 1, limit, total_pages: 0 },
                data: [],
            });
        }

        const where: any = { client_id: client.id };

        if (status) {
            where.session_status = status;
        }

        const today = new Date();
        today.setHours(0, 0, 0, 0);

        if (timeframe === "upcoming") {
            where.session_date = { gte: today };
        } else if (timeframe === "past") {
            where.session_date = { lt: today };
        }

        const [total, bookings] = await Promise.all([
            prisma.sessions.count({ where }),
            prisma.sessions.findMany({
                where,
                skip,
                take: limit,
                orderBy: [{ session_date: "desc" }, { start_time: "desc" }],
                include: bookingInclude,
            }),
        ]);

        return res.status(200).json({
            success: true,
            pagination: {
                total,
                page,
                limit,
                total_pages: Math.ceil(total / limit) || 1,
            },
            data: bookings,
        });
    } catch (error: any) {
        if (error instanceof BookingInputError) return res.status(400).json({success:false,message:error.message});
        if (error.code === "P2025") return res.status(409).json({success:false,message:"Booking changed during this request. Reload and try again."});
        console.error("Get client bookings error:", error);
        return res.status(500).json({
            success: false,
            message: "Failed to retrieve bookings",
        });
    }
}

/**
 * GET /api/instructor/bookings
 * Retrieves current instructor's bookings with pagination and filters
 */
export async function getMyInstructorBookings(req: Request, res: Response) {
    try {
        const userId = req.user?.userId;
        const page = Math.max(1, (parseInt(String(req.query.page || "1"), 10) || 1));
        const limit = Math.min(50, Math.max(1, (parseInt(String(req.query.limit || "10"), 10) || 10)));
        const skip = (page - 1) * limit;
        const status = req.query.status ? String(req.query.status).toUpperCase() : undefined;
        const timeframe = req.query.timeframe ? String(req.query.timeframe).toLowerCase() : undefined;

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

        const where: any = { instructor_id: instructor.id };

        if (status) {
            where.session_status = status;
        }

        const today = new Date();
        today.setHours(0, 0, 0, 0);

        if (timeframe === "upcoming") {
            where.session_date = { gte: today };
        } else if (timeframe === "past") {
            where.session_date = { lt: today };
        }

        const [total, bookings] = await Promise.all([
            prisma.sessions.count({ where }),
            prisma.sessions.findMany({
                where,
                skip,
                take: limit,
                orderBy: [{ session_date: "desc" }, { start_time: "desc" }],
                include: bookingInclude,
            }),
        ]);

        return res.status(200).json({
            success: true,
            pagination: {
                total,
                page,
                limit,
                total_pages: Math.ceil(total / limit) || 1,
            },
            data: bookings,
        });
    } catch (error: any) {
        if (error instanceof BookingInputError) return res.status(400).json({success:false,message:error.message});
        if (error.code === "P2025") return res.status(409).json({success:false,message:"Booking changed during this request. Reload and try again."});
        console.error("Get instructor bookings error:", error);
        return res.status(500).json({
            success: false,
            message: "Failed to retrieve instructor bookings",
        });
    }
}

/**
 * GET /api/bookings/:id
 * Retrieves detail view of a booking. Strictly accessible only by booking's client, booking's instructor, or admin.
 */
export async function getBookingById(req: Request, res: Response) {
    try {
        const userId = req.user?.userId;
        const userRole = req.user?.role;
        const bookingId = String(req.params.id);

        if (!userId) {
            return res.status(401).json({
                success: false,
                message: "Authentication required",
            });
        }

        const booking = await prisma.sessions.findUnique({
            where: { id: bookingId },
            include: bookingInclude,
        });

        if (!booking) {
            return res.status(404).json({
                success: false,
                message: "Booking not found",
            });
        }

        // Ownership authorization check
        const isClient = booking.clients.user_id === userId;
        const isInstructor = booking.instructors.user_id === userId;
        const isAdmin = userRole === "ADMIN";

        if (!isClient && !isInstructor && !isAdmin) {
            return res.status(403).json({
                success: false,
                message: "You do not have permission to view this booking",
            });
        }

        return res.status(200).json({
            success: true,
            data: booking,
        });
    } catch (error: any) {
        if (error instanceof BookingInputError) return res.status(400).json({success:false,message:error.message});
        if (error.code === "P2025") return res.status(409).json({success:false,message:"Booking changed during this request. Reload and try again."});
        console.error("Get booking detail error:", error);
        return res.status(500).json({
            success: false,
            message: "Failed to retrieve booking details",
        });
    }
}

/**
 * PATCH /api/bookings/:id/accept
 * Instructor accepts a pending booking request
 */
export async function acceptBooking(req: Request, res: Response) {
    try {
        const userId = req.user?.userId;
        const bookingId = String(req.params.id);

        if (!userId) {
            return res.status(401).json({
                success: false,
                message: "Authentication required",
            });
        }

        const booking = await prisma.sessions.findUnique({
            where: { id: bookingId },
            include: {
                instructors: { select: { user_id: true } },
                clients: { select: { user_id: true } },
            },
        });

        if (!booking) {
            return res.status(404).json({
                success: false,
                message: "Booking not found",
            });
        }

        if (booking.instructors.user_id !== userId) {
            return res.status(403).json({
                success: false,
                message: "Only the designated instructor can accept this booking",
            });
        }

        if (booking.session_status !== "PENDING") {
            return res.status(400).json({
                success: false,
                message: `Cannot accept booking in ${booking.session_status} status`,
            });
        }

        const updated = await prisma.$transaction(async (tx) => {
            const resSession = await tx.sessions.update({
                where: { id: bookingId, session_status: booking.session_status, updated_at: booking.updated_at, session_date: booking.session_date, start_time: booking.start_time, end_time: booking.end_time },
                data: {
                    session_status: "CONFIRMED",
                    updated_at: new Date(),
                },
                include: bookingInclude,
            });

            await tx.notifications.create({
                data: {
                    user_id: booking.clients.user_id,
                    title: "Booking Confirmed",
                    message: `Your booking for ${resSession.session_title} has been confirmed by the instructor.`,
                    notification_type: "BOOKING",
                    redirect_url: `/bookings/${bookingId}`,
                },
            });

            return resSession;
        });

        return res.status(200).json({
            success: true,
            message: "Booking confirmed successfully",
            data: updated,
        });
    } catch (error: any) {
        if (error instanceof BookingInputError) return res.status(400).json({success:false,message:error.message});
        if (error.code === "P2025") return res.status(409).json({success:false,message:"Booking changed during this request. Reload and try again."});
        console.error("Accept booking error:", error);
        return res.status(500).json({
            success: false,
            message: "Failed to accept booking",
        });
    }
}

/**
 * PATCH /api/bookings/:id/reject
 * Instructor rejects a pending booking request
 */
export async function rejectBooking(req: Request, res: Response) {
    try {
        const userId = req.user?.userId;
        const bookingId = String(req.params.id);
        const { reason } = req.body || {};

        if (!userId) {
            return res.status(401).json({
                success: false,
                message: "Authentication required",
            });
        }

        const booking = await prisma.sessions.findUnique({
            where: { id: bookingId },
            include: {
                instructors: { select: { user_id: true } },
                clients: { select: { user_id: true } },
            },
        });

        if (!booking) {
            return res.status(404).json({
                success: false,
                message: "Booking not found",
            });
        }

        if (booking.instructors.user_id !== userId) {
            return res.status(403).json({
                success: false,
                message: "Only the designated instructor can reject this booking",
            });
        }

        if (booking.session_status !== "PENDING") {
            return res.status(400).json({
                success: false,
                message: `Cannot reject booking in ${booking.session_status} status`,
            });
        }

        const updated = await prisma.$transaction(async (tx) => {
            const resSession = await tx.sessions.update({
                where: { id: bookingId, session_status: booking.session_status, updated_at: booking.updated_at, session_date: booking.session_date, start_time: booking.start_time, end_time: booking.end_time },
                data: {
                    session_status: "CANCELLED",
                    cancellation_reason: reason ? String(reason).slice(0, 500) : "Declined by instructor",
                    cancelled_by: userId,
                    updated_at: new Date(),
                },
                include: bookingInclude,
            });

            await tx.notifications.create({
                data: {
                    user_id: booking.clients.user_id,
                    title: "Booking Request Declined",
                    message: `Your booking request was declined: ${reason || "No reason provided"}`,
                    notification_type: "BOOKING",
                    redirect_url: `/bookings/${bookingId}`,
                },
            });

            return resSession;
        });

        return res.status(200).json({
            success: true,
            message: "Booking request declined",
            data: updated,
        });
    } catch (error: any) {
        if (error instanceof BookingInputError) return res.status(400).json({success:false,message:error.message});
        if (error.code === "P2025") return res.status(409).json({success:false,message:"Booking changed during this request. Reload and try again."});
        console.error("Reject booking error:", error);
        return res.status(500).json({
            success: false,
            message: "Failed to reject booking",
        });
    }
}

/**
 * PATCH /api/bookings/:id/complete
 * Instructor or Admin marks a confirmed booking as completed
 */
export async function completeBooking(req: Request, res: Response) {
    try {
        const userId = req.user?.userId;
        const userRole = req.user?.role;
        const bookingId = String(req.params.id);

        if (!userId) {
            return res.status(401).json({
                success: false,
                message: "Authentication required",
            });
        }

        const booking = await prisma.sessions.findUnique({
            where: { id: bookingId },
            include: {
                instructors: { select: { id: true, user_id: true } },
                clients: { select: { user_id: true } },
            },
        });

        if (!booking) {
            return res.status(404).json({
                success: false,
                message: "Booking not found",
            });
        }

        const isInstructor = booking.instructors.user_id === userId;
        const isAdmin = userRole === "ADMIN";

        if (!isInstructor && !isAdmin) {
            return res.status(403).json({
                success: false,
                message: "Only the instructor or admin can mark a booking as completed",
            });
        }

        if (booking.session_status !== "CONFIRMED" && booking.session_status !== "IN_PROGRESS") {
            return res.status(400).json({
                success: false,
                message: `Cannot complete booking in ${booking.session_status} status`,
            });
        }

        const updated = await prisma.$transaction(async (tx) => {
            const resSession = await tx.sessions.update({
                where: { id: bookingId, session_status: booking.session_status, updated_at: booking.updated_at, session_date: booking.session_date, start_time: booking.start_time, end_time: booking.end_time },
                data: {
                    session_status: "COMPLETED",
                    updated_at: new Date(),
                },
                include: bookingInclude,
            });

            // Increment instructor's total_sessions counter
            await tx.instructors.update({
                where: { id: booking.instructor_id },
                data: {
                    total_sessions: { increment: 1 },
                },
            });

            // Notify client to leave a review
            await tx.notifications.create({
                data: {
                    user_id: booking.clients.user_id,
                    title: "Session Completed",
                    message: `Your session with your instructor has ended. Share your feedback by leaving a review!`,
                    notification_type: "BOOKING",
                    redirect_url: `/instructors/${booking.instructor_id}/review?session=${bookingId}`,
                },
            });

            return resSession;
        });

        return res.status(200).json({
            success: true,
            message: "Booking marked as completed",
            data: updated,
        });
    } catch (error: any) {
        if (error instanceof BookingInputError) return res.status(400).json({success:false,message:error.message});
        if (error.code === "P2025") return res.status(409).json({success:false,message:"Booking changed during this request. Reload and try again."});
        console.error("Complete booking error:", error);
        return res.status(500).json({
            success: false,
            message: "Failed to complete booking",
        });
    }
}

/**
 * POST /api/bookings/:id/cancel
 * Client, Instructor, or Admin cancels a booking
 */
export async function cancelBooking(req: Request, res: Response) {
    try {
        const userId = req.user?.userId;
        const userRole = req.user?.role;
        const bookingId = String(req.params.id);
        const { reason } = req.body || {};

        if (!userId) {
            return res.status(401).json({
                success: false,
                message: "Authentication required",
            });
        }

        const booking = await prisma.sessions.findUnique({
            where: { id: bookingId },
            include: {
                instructors: { select: { user_id: true } },
                clients: { select: { user_id: true } },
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
                message: "You do not have permission to cancel this booking",
            });
        }

        if (booking.session_status === "COMPLETED" || booking.session_status === "CANCELLED") {
            return res.status(400).json({
                success: false,
                message: `Cannot cancel booking that is already ${booking.session_status}`,
            });
        }

        const updated = await prisma.$transaction(async (tx) => {
            const resSession = await tx.sessions.update({
                where: { id: bookingId, session_status: booking.session_status, updated_at: booking.updated_at, session_date: booking.session_date, start_time: booking.start_time, end_time: booking.end_time },
                data: {
                    session_status: "CANCELLED",
                    cancellation_reason: reason ? String(reason).slice(0, 500) : "Cancelled by user",
                    cancelled_by: userId,
                    updated_at: new Date(),
                },
                include: bookingInclude,
            });

            // Notify the other party
            const notifyRecipientUserId = isClient ? booking.instructors.user_id : booking.clients.user_id;
            await tx.notifications.create({
                data: {
                    user_id: notifyRecipientUserId,
                    title: "Booking Cancelled",
                    message: `Booking for ${resSession.session_title} was cancelled: ${reason || "No reason given"}.`,
                    notification_type: "BOOKING",
                    redirect_url: `/bookings/${bookingId}`,
                },
            });

            return resSession;
        });

        return res.status(200).json({
            success: true,
            message: "Booking cancelled successfully",
            data: updated,
        });
    } catch (error: any) {
        if (error instanceof BookingInputError) return res.status(400).json({success:false,message:error.message});
        if (error.code === "P2025") return res.status(409).json({success:false,message:"Booking changed during this request. Reload and try again."});
        console.error("Cancel booking error:", error);
        return res.status(500).json({
            success: false,
            message: "Failed to cancel booking",
        });
    }
}

/**
 * POST /api/bookings/:id/reschedule
 * Reschedules a booking to a new date/time with conflict validation
 */
export async function rescheduleBooking(req: Request, res: Response) {
    try {
        const userId = req.user?.userId;
        const userRole = req.user?.role;
        const bookingId = String(req.params.id);
        const { new_session_date, new_start_time, new_end_time, reason } = req.body || {};

        if (!userId) {
            return res.status(401).json({
                success: false,
                message: "Authentication required",
            });
        }

        if (!new_session_date || !new_start_time || !new_end_time) {
            return res.status(400).json({
                success: false,
                message: "new_session_date, new_start_time, and new_end_time are required",
            });
        }

        const booking = await prisma.sessions.findUnique({
            where: { id: bookingId },
            include: {
                instructors: { select: { id: true, user_id: true } },
                clients: { select: { user_id: true } },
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
                message: "You do not have permission to reschedule this booking",
            });
        }

        if (booking.session_status === "COMPLETED" || booking.session_status === "CANCELLED") {
            return res.status(400).json({
                success: false,
                message: `Cannot reschedule booking in ${booking.session_status} status`,
            });
        }

        const window = validateBookingWindow(new_session_date, new_start_time, new_end_time);
        const parsedDate = window.date, parsedStart = window.start, parsedEnd = window.end;
        const durationMinutes = window.duration;
        if (!["PENDING", "CONFIRMED", "RESCHEDULED"].includes(booking.session_status || "")) throw new BookingInputError("This session cannot be rescheduled");
        if (durationMinutes !== booking.duration_minutes) throw new BookingInputError("Rescheduling must preserve the original duration and price");
        const availability = await prisma.availability.findMany({where:{instructor_id:booking.instructor_id}});
        if (!slotContains(availability, parsedDate, parsedStart, parsedEnd)) throw new BookingInputError("Selected time is outside the instructor's published availability");

        // Reschedule in database transaction with double-booking check and concurrency lock
        const updated = await prisma.$transaction(async (tx) => {
            const lockKey = `inst_sched_${booking.instructor_id}_${String(new_session_date).slice(0, 10)}`;
            await tx.$executeRaw`SELECT pg_advisory_xact_lock(hashtext(${lockKey}))`;

            const conflicting = await tx.sessions.findMany({
                where: {
                    id: { not: bookingId },
                    instructor_id: booking.instructor_id,
                    session_date: parsedDate,
                    session_status: { in: ["PENDING", "CONFIRMED", "IN_PROGRESS"] },
                },
            });

            const hasConflict = conflicting.some((s) => {
                const sStart = parseTimeString(s.start_time);
                const sEnd = parseTimeString(s.end_time);
                return parsedStart < sEnd && parsedEnd > sStart;
            });

            if (hasConflict) {
                throw new Error("CONFLICT_SLOT_UNAVAILABLE");
            }

            const resSession = await tx.sessions.update({
                where: { id: bookingId, session_status: booking.session_status, updated_at: booking.updated_at, session_date: booking.session_date, start_time: booking.start_time, end_time: booking.end_time },
                data: {
                    session_date: parsedDate,
                    start_time: parsedStart,
                    end_time: parsedEnd,
                    duration_minutes: durationMinutes,
                    session_status: "PENDING", // Rescheduled bookings need re-confirmation
                    notes: reason ? `Rescheduled: ${reason}` : booking.notes,
                    updated_at: new Date(),
                },
                include: bookingInclude,
            });

            const notifyRecipientUserId = isClient ? booking.instructors.user_id : booking.clients.user_id;
            await tx.notifications.create({
                data: {
                    user_id: notifyRecipientUserId,
                    title: "Booking Rescheduled",
                    message: `Booking has been rescheduled to ${new_session_date}. Please review and confirm.`,
                    notification_type: "BOOKING",
                    redirect_url: `/bookings/${bookingId}`,
                },
            });

            return resSession;
        });

        return res.status(200).json({
            success: true,
            message: "Booking rescheduled successfully",
            data: updated,
        });
    } catch (error: any) {
        if (error instanceof BookingInputError) return res.status(400).json({success:false,message:error.message});
        if (error.code === "P2025") return res.status(409).json({success:false,message:"Booking changed during this request. Reload and try again."});
        if (error.message === "CONFLICT_SLOT_UNAVAILABLE") {
            return res.status(409).json({
                success: false,
                message: "Selected time slot is no longer available.",
            });
        }

        console.error("Reschedule booking error:", error);
        return res.status(500).json({
            success: false,
            message: "Failed to reschedule booking",
        });
    }
}
