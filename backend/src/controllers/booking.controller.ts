import { Request, Response } from "express";
import { prisma } from "../lib/prisma";
import { parseBookingDate, parseClock, BookingInputError, slotContains } from "../utils/bookingValidation";
import {
    addMinutes,
    DstDisambiguation,
    formatInstantInTimeZone,
    localDateStorageValue,
    localDateTimeToUtc,
    parseLocalDate,
    SchedulingInputError,
    validateTimeZone,
} from "../utils/timezone";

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

function assertMinimumNotice(startAt: Date, minimumNoticeHours: number | null | undefined, now = new Date()) {
    const hours = minimumNoticeHours ?? 0;
    if (startAt.getTime() <= now.getTime()) throw new SchedulingInputError("Booking start time must be in the future");
    if (hours > 0 && startAt.getTime() < now.getTime() + hours * 3_600_000) {
        throw new SchedulingInputError(`Bookings require at least ${hours} hours advance notice`);
    }
}

function resolveBookingWindow(args: {
    date: unknown;
    startTime: unknown;
    requestedEndTime?: unknown;
    timezone: string;
    durationMinutes: number;
    disambiguation?: unknown;
}) {
    const start = localDateTimeToUtc(args.date, args.startTime, args.timezone, args.disambiguation);
    const endAt = addMinutes(start.instant, args.durationMinutes);
    const endLocal = formatInstantInTimeZone(endAt, args.timezone);
    if (endLocal.date !== start.localDate) {
        throw new SchedulingInputError("Bookings that cross midnight are not supported");
    }
    if (args.requestedEndTime !== undefined) {
        const requested = parseClock(args.requestedEndTime).toISOString().slice(11, 16);
        if (requested !== endLocal.time) {
            throw new SchedulingInputError(`end_time must match the authoritative ${args.durationMinutes}-minute duration`);
        }
    }
    return {
        startAt: start.instant,
        endAt,
        timezone: start.timeZone,
        localDate: start.localDate,
        date: parseBookingDate(start.localDate),
        start: parseClock(start.localTime),
        end: parseClock(endLocal.time),
        duration: args.durationMinutes,
        offset: start.offset,
        ambiguous: start.ambiguous,
    };
}

function legacySessionOverlaps(
    session: { start_at?: Date | null; end_at?: Date | null; start_time: Date; end_time: Date },
    startAt: Date,
    endAt: Date,
    localStart: Date,
    localEnd: Date,
) {
    if (session.start_at && session.end_at) return session.start_at < endAt && session.end_at > startAt;
    return parseTimeString(session.start_time) < localEnd && parseTimeString(session.end_time) > localStart;
}

const slotIntervalMs = 15 * 60_000;
const activeBookingStatuses = ["PENDING", "CONFIRMED", "IN_PROGRESS"] as const;

export async function getBookableSlots(req: Request, res: Response) {
    try {
        const date = parseLocalDate(req.query.date);
        const dateKey = date.toString();
        const parsedDate = parseBookingDate(dateKey);
        const instructor = await prisma.instructors.findFirst({
            where: {
                id: String(req.params.id),
                profile_status: "PUBLISHED",
                users_instructors_user_idTousers: { account_status: "ACTIVE" },
            },
            select: {
                id: true,
                timezone: true,
                availability_timezone_confirmed: true,
                accepting_new_clients: true,
                session_duration_minutes: true,
                minimum_booking_notice: true,
                availability: {
                    where: { day_of_week: { in: date.dayOfWeek === 7 ? [0, 7] : [date.dayOfWeek] } },
                    select: { day_of_week: true, start_time: true, end_time: true, is_available: true },
                },
            },
        });

        if (!instructor) return res.status(404).json({ success: false, message: "Instructor not found" });

        const timezone = instructor.timezone;
        const result = { date: dateKey, timezone, slots: [] as Array<{
            start_at: string;
            start_time: string;
            end_time: string;
            offset: string;
            disambiguation?: DstDisambiguation;
        }> };
        res.setHeader("Cache-Control", "no-store");
        if (!timezone || !instructor.availability_timezone_confirmed || instructor.accepting_new_clients === false) {
            return res.json({ success: true, message: "This instructor is currently unavailable for booking.", data: result });
        }

        const now = new Date();
        if (dateKey < formatInstantInTimeZone(now, timezone).date || !instructor.availability.length) {
            return res.json({ success: true, data: result });
        }
        const blocked = await prisma.instructor_blocked_dates.findUnique({
            where: { instructor_id_date: { instructor_id: instructor.id, date: parsedDate } },
            select: { date: true },
        });
        if (blocked) return res.json({ success: true, data: result });

        const dayStart = new Date(date.toZonedDateTime(timezone).startOfDay().epochMilliseconds);
        const dayEnd = new Date(date.add({ days: 1 }).toZonedDateTime(timezone).startOfDay().epochMilliseconds);
        const sessions = await prisma.sessions.findMany({
            where: {
                instructor_id: instructor.id,
                session_status: { in: [...activeBookingStatuses] },
                OR: [
                    { start_at: { lt: dayEnd }, end_at: { gt: dayStart } },
                    { start_at: null, session_date: parsedDate },
                ],
            },
            select: { start_at: true, end_at: true, start_time: true, end_time: true },
        });

        const candidates = new Set<string>();
        for (const slot of instructor.availability) {
            if (slot.is_available === false) continue;
            const end = parseClock(slot.end_time).getTime();
            for (let cursor = parseClock(slot.start_time).getTime(); cursor < end; cursor += slotIntervalMs) {
                candidates.add(new Date(cursor).toISOString().slice(11, 19));
            }
        }
        for (const startTime of candidates) {
            for (const disambiguation of ["earlier", "later"] as const) {
                try {
                    const window = resolveBookingWindow({
                        date: dateKey,
                        startTime,
                        timezone,
                        durationMinutes: instructor.session_duration_minutes,
                        disambiguation,
                    });
                    if (!window.ambiguous && disambiguation === "later") continue;
                    assertMinimumNotice(window.startAt, instructor.minimum_booking_notice, now);
                    if (!slotContains(instructor.availability, parsedDate, window.start, window.end)) continue;
                    if (sessions.some(session => legacySessionOverlaps(session, window.startAt, window.endAt, window.start, window.end))) continue;

                    result.slots.push({
                        start_at: window.startAt.toISOString(),
                        start_time: startTime,
                        end_time: window.end.toISOString().slice(11, 16),
                        offset: window.offset,
                        ...(window.ambiguous ? { disambiguation } : {}),
                    });
                } catch (error) {
                    if (!(error instanceof SchedulingInputError)) throw error;
                    // Past, nonexistent, or cross-midnight candidates cannot be booked.
                }
            }
        }
        result.slots.sort((left, right) => left.start_at.localeCompare(right.start_at));
        return res.json({ success: true, data: result });
    } catch (error) {
        if (error instanceof BookingInputError || error instanceof SchedulingInputError) {
            return res.status(400).json({ success: false, message: error.message });
        }
        console.error("List bookable slots failed", { name: error instanceof Error ? error.name : undefined });
        return res.status(500).json({ success: false, message: "Could not load instructor availability" });
    }
}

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
            timezone,
            disambiguation,
            duration_minutes,
        } = req.body || {};

        if (!userId) {
            return res.status(401).json({
                success: false,
                message: "Authentication required",
            });
        }

        if (!instructor_id || !session_date || !start_time) {
            return res.status(400).json({
                success: false,
                message: "instructor_id, session_date, and start_time are required",
            });
        }

        parseBookingDate(session_date);
        parseClock(start_time);
        if (end_time !== undefined) parseClock(end_time);
        if (is_trial !== undefined && typeof is_trial !== "boolean") throw new BookingInputError("is_trial must be a boolean");
        if (session_mode !== undefined && !["ONLINE", "OFFLINE", "HYBRID"].includes(session_mode)) throw new BookingInputError("Invalid session_mode");
        if (typeof instructor_id !== "string" || !/^[0-9a-f]{8}-[0-9a-f]{4}-[1-8][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i.test(instructor_id)) throw new BookingInputError("Invalid instructor_id");
        if (service_id !== undefined && service_id !== null && (typeof service_id !== "number" || !Number.isInteger(service_id) || service_id <= 0)) throw new BookingInputError("Invalid service_id");
        if (notes !== undefined && (typeof notes !== "string" || notes.length > 500)) throw new BookingInputError("notes must be a string of at most 500 characters");
        if (location !== undefined && typeof location !== "string") throw new BookingInputError("location must be a string");
        if (duration_minutes !== undefined && (typeof duration_minutes !== "number" || !Number.isInteger(duration_minutes))) throw new BookingInputError("duration_minutes must be a whole number");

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

        if (instructor.profile_status !== "PUBLISHED") throw new BookingInputError("Instructor profile is not published");
        if (!instructor.timezone || !instructor.availability_timezone_confirmed) throw new BookingInputError("Instructor must confirm an IANA timezone before accepting bookings");
        if (timezone !== undefined) {
            const requestedTimezone = validateTimeZone(timezone);
            if (requestedTimezone !== instructor.timezone) throw new BookingInputError("timezone must match the instructor's timezone");
        }
        const durationMinutes = is_trial ? (instructor.trial_duration_minutes ?? 30) : instructor.session_duration_minutes;
        if (duration_minutes !== undefined && duration_minutes !== durationMinutes) throw new BookingInputError("duration_minutes cannot override the instructor's authoritative duration");
        const window = resolveBookingWindow({
            date: session_date,
            startTime: start_time,
            requestedEndTime: end_time,
            timezone: instructor.timezone,
            durationMinutes,
            disambiguation,
        });
        const parsedDate = window.date;
        const parsedStartTime = window.start;
        const parsedEndTime = window.end;
        assertMinimumNotice(window.startAt, instructor.minimum_booking_notice);
        if (!slotContains(instructor.availability, parsedDate, parsedStartTime, parsedEndTime)) throw new BookingInputError("Selected time is outside the instructor's published availability");

        // 4. Validate Service if provided
        let serviceIdNum: number | null = null;
        let serviceName = "1-on-1 Yoga Session";
        if (service_id !== undefined && service_id !== null) {
            serviceIdNum = service_id;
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
            const lockKey = `inst_sched_${instructor.id}_${window.localDate}`;
            await tx.$executeRaw`SELECT pg_advisory_xact_lock(hashtext(${lockKey}))`;

            const blocked = await tx.instructor_blocked_dates.findUnique({
                where: { instructor_id_date: { instructor_id: instructor.id, date: parsedDate } },
            });
            if (blocked) throw new BookingInputError("Instructor is unavailable on the selected local date");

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
                    session_status: {
                        in: [...activeBookingStatuses],
                    },
                    OR: [
                        { start_at: { lt: window.endAt }, end_at: { gt: window.startAt } },
                        { start_at: null, session_date: parsedDate },
                    ],
                },
            });

            // Interval overlap check: start_time < existing.end_time AND end_time > existing.start_time
            const hasConflict = existingSessions.some((s) => {
                return legacySessionOverlaps(s, window.startAt, window.endAt, parsedStartTime, parsedEndTime);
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
                    session_description: notes ? notes : null,
                    session_date: parsedDate,
                    start_time: parsedStartTime,
                    end_time: parsedEndTime,
                    start_at: window.startAt,
                    end_at: window.endAt,
                    timezone: window.timezone,
                    duration_minutes: durationMinutes,
                    session_mode: session_mode ? String(session_mode).toUpperCase() as any : "ONLINE",
                    location: location || null,
                    session_fee: sessionFee,
                    platform_fee: platformFee,
                    instructor_amount: instructorAmount,
                    payment_status: "PENDING",
                    session_status: "PENDING",
                    notes: notes || null,
                },
                include: bookingInclude,
            });

            if (is_trial) await tx.instructor_trial_sessions.create({data:{instructor_id:instructor.id,client_id:client.id,session_id:created.id}});

            // Create notification for instructor
            await tx.notifications.create({
                data: {
                    user_id: instructor.users_instructors_user_idTousers.id,
                    title: "New Booking Request",
                    message: `New booking request from a client for ${serviceName} on ${window.localDate} at ${String(start_time).slice(0, 5)} (${window.timezone}).`,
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
        if (error instanceof BookingInputError || error instanceof SchedulingInputError) return res.status(400).json({success:false,message:error.message});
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

        const validStatuses = ["PENDING", "CONFIRMED", "IN_PROGRESS", "COMPLETED", "CANCELLED", "RESCHEDULED", "NO_SHOW"];
        if (status && !validStatuses.includes(status)) throw new BookingInputError("Invalid booking status filter");
        if (timeframe && !["upcoming", "past"].includes(timeframe)) throw new BookingInputError("Invalid booking timeframe filter");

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

        const now = new Date();
        const todayUtc = new Date(Date.UTC(now.getUTCFullYear(), now.getUTCMonth(), now.getUTCDate()));

        if (timeframe === "upcoming") {
            where.AND = [{ OR: [{ start_at: { gte: now } }, { start_at: null, session_date: { gte: todayUtc } }] }];
        } else if (timeframe === "past") {
            where.AND = [{ OR: [{ start_at: { lt: now } }, { start_at: null, session_date: { lt: todayUtc } }] }];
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

        const validStatuses = ["PENDING", "CONFIRMED", "IN_PROGRESS", "COMPLETED", "CANCELLED", "RESCHEDULED", "NO_SHOW"];
        if (status && !validStatuses.includes(status)) throw new BookingInputError("Invalid booking status filter");
        if (timeframe && !["upcoming", "past"].includes(timeframe)) throw new BookingInputError("Invalid booking timeframe filter");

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

        const now = new Date();
        const todayUtc = new Date(Date.UTC(now.getUTCFullYear(), now.getUTCMonth(), now.getUTCDate()));

        if (timeframe === "upcoming") {
            where.AND = [{ OR: [{ start_at: { gte: now } }, { start_at: null, session_date: { gte: todayUtc } }] }];
        } else if (timeframe === "past") {
            where.AND = [{ OR: [{ start_at: { lt: now } }, { start_at: null, session_date: { lt: todayUtc } }] }];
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

        // Validate that the session has actually occurred (end time has passed)
        const sessionEnd = booking.end_at ? new Date(booking.end_at) : new Date(booking.session_date);
        if (!booking.end_at) {
            const endTimeParts = booking.end_time.toISOString().match(/(\d{2}):(\d{2}):(\d{2})/);
            if (endTimeParts) sessionEnd.setUTCHours(parseInt(endTimeParts[1]), parseInt(endTimeParts[2]), parseInt(endTimeParts[3]));
        }
        if (sessionEnd > new Date()) {
            return res.status(400).json({
                success: false,
                message: "Cannot complete a session that hasn't ended yet",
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
        const { new_session_date, new_start_time, new_end_time, reason, timezone, disambiguation } = req.body || {};

        if (!userId) {
            return res.status(401).json({
                success: false,
                message: "Authentication required",
            });
        }

        if (!new_session_date || !new_start_time) {
            return res.status(400).json({
                success: false,
                message: "new_session_date and new_start_time are required",
            });
        }

        const booking = await prisma.sessions.findUnique({
            where: { id: bookingId },
            include: {
                instructors: { include: { availability: true } },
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

        if (!["PENDING", "CONFIRMED", "RESCHEDULED"].includes(booking.session_status || "")) throw new BookingInputError("This session cannot be rescheduled");
        if (!booking.instructors.timezone || !booking.instructors.availability_timezone_confirmed) throw new BookingInputError("Instructor must confirm an IANA timezone before rescheduling");
        if (!booking.duration_minutes) throw new BookingInputError("Historical booking has no authoritative duration and cannot be rescheduled automatically");
        if (timezone !== undefined && validateTimeZone(timezone) !== booking.instructors.timezone) throw new BookingInputError("timezone must match the instructor's timezone");
        const window = resolveBookingWindow({
            date: new_session_date,
            startTime: new_start_time,
            requestedEndTime: new_end_time,
            timezone: booking.instructors.timezone,
            durationMinutes: booking.duration_minutes,
            disambiguation,
        });
        const parsedDate = window.date, parsedStart = window.start, parsedEnd = window.end;
        assertMinimumNotice(window.startAt, booking.instructors.minimum_booking_notice);
        if (!slotContains(booking.instructors.availability, parsedDate, parsedStart, parsedEnd)) throw new BookingInputError("Selected time is outside the instructor's published availability");

        // Reschedule in database transaction with double-booking check and concurrency lock
        const updated = await prisma.$transaction(async (tx) => {
            const lockKey = `inst_sched_${booking.instructor_id}_${window.localDate}`;
            await tx.$executeRaw`SELECT pg_advisory_xact_lock(hashtext(${lockKey}))`;

            const blocked = await tx.instructor_blocked_dates.findUnique({
                where: { instructor_id_date: { instructor_id: booking.instructor_id, date: parsedDate } },
            });
            if (blocked) throw new BookingInputError("Instructor is unavailable on the selected local date");

            const conflicting = await tx.sessions.findMany({
                where: {
                    id: { not: bookingId },
                    instructor_id: booking.instructor_id,
                    session_status: { in: [...activeBookingStatuses] },
                    OR: [
                        { start_at: { lt: window.endAt }, end_at: { gt: window.startAt } },
                        { start_at: null, session_date: parsedDate },
                    ],
                },
            });

            const hasConflict = conflicting.some((s) => {
                return legacySessionOverlaps(s, window.startAt, window.endAt, parsedStart, parsedEnd);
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
                    start_at: window.startAt,
                    end_at: window.endAt,
                    timezone: window.timezone,
                    duration_minutes: booking.duration_minutes,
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
                    message: `Booking has been rescheduled to ${window.localDate} at ${String(new_start_time).slice(0, 5)} (${window.timezone}). Please review and confirm.`,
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
        if (error instanceof BookingInputError || error instanceof SchedulingInputError) return res.status(400).json({success:false,message:error.message});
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
