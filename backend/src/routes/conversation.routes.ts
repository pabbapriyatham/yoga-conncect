import { NextFunction, Request, Response, Router } from "express";
import { Prisma } from "../../generated/prisma/client";
import { prisma } from "../lib/prisma";
import { authenticate, AuthenticatedRequest } from "../middleware/auth.middleware";
import { requireRole } from "../middleware/role.middleware";
import { validateUuidParam } from "../middleware/validateUuidParam";

const router = Router();
const pageSize = 40;
const directConversation = { conversation_type: "CLIENT_INSTRUCTOR" } as const;
const participantRoles = requireRole("CLIENT", "INSTRUCTOR");
const messageSelect = { id: true, sender_id: true, message: true, sent_at: true } as const;
const readableMessages: Prisma.messagesWhereInput = {
    message_type: "TEXT", OR: [{ is_deleted: false }, { is_deleted: null }],
};

router.use((_req, res, next) => { res.setHeader("Cache-Control", "no-store"); next(); });
router.use(authenticate);

function viewer(req: Request) {
    return (req as AuthenticatedRequest).user!;
}

function visibleTo(req: Request): Prisma.conversationsWhereInput {
    const { userId, role } = viewer(req);
    return role === "ADMIN" ? directConversation : {
        ...directConversation,
        conversation_participants: { some: { user_id: userId } },
    };
}

function pageNumber(value: unknown) {
    if (value === undefined) return 1;
    if (typeof value !== "string" || !/^[1-9]\d{0,5}$/.test(value)) return 0;
    return Number(value);
}

async function openConversation(clientId: string, instructorId: string) {
    return prisma.$transaction(async tx => {
        const lock = `conversation:${clientId}:${instructorId}`;
        await tx.$executeRaw`SELECT pg_advisory_xact_lock(hashtext(${lock}))`;
        const existing = await tx.conversations.findFirst({
            where: {
                ...directConversation,
                session_id: null,
                organization_id: null,
                conversation_participants: {
                    every: { user_id: { in: [clientId, instructorId] } },
                },
                AND: [clientId, instructorId].map(user_id => ({
                    conversation_participants: { some: { user_id } },
                })),
            },
            orderBy: { id: "asc" },
            select: { id: true },
        });
        return existing ?? tx.conversations.create({
            data: {
                ...directConversation,
                conversation_participants: { create: [clientId, instructorId].map(user_id => ({ user_id })) },
            },
            select: { id: true },
        });
    });
}

router.get("/", requireRole("CLIENT", "INSTRUCTOR", "ADMIN"), async (req, res) => {
    const page = pageNumber(req.query.page);
    if (!page) return res.status(400).json({ success: false, message: "Invalid page" });
    const rows = await prisma.conversations.findMany({
        where: visibleTo(req),
        orderBy: [{ last_message_at: { sort: "desc", nulls: "last" } }, { created_at: "desc" }, { id: "desc" }],
        skip: (page - 1) * pageSize,
        take: pageSize + 1,
        select: {
            id: true,
            last_message_at: true,
            conversation_participants: { select: { users: { select: { id: true, full_name: true, role: true } } } },
        },
    });
    res.json({ success: true, data: rows.slice(0, pageSize).map(row => ({
        id: row.id, last_message_at: row.last_message_at,
        participants: row.conversation_participants.map(participant => participant.users),
    })), has_more: rows.length > pageSize });
});

router.post("/instructors/:id", requireRole("CLIENT"), validateUuidParam("id", "instructor ID"), async (req, res) => {
    const instructor = await prisma.instructors.findFirst({
        where: {
            id: req.params.id as string,
            profile_status: "PUBLISHED",
            users_instructors_user_idTousers: { account_status: "ACTIVE", role: "INSTRUCTOR" },
        },
        select: { user_id: true },
    });
    if (!instructor) return res.status(404).json({ success: false, message: "Instructor not found" });
    const data = await openConversation(viewer(req).userId, instructor.user_id);
    res.json({ success: true, data });
});

router.post("/bookings/:id", requireRole("INSTRUCTOR"), validateUuidParam("id", "booking ID"), async (req, res) => {
    const instructorId = viewer(req).userId;
    const booking = await prisma.sessions.findFirst({
        where: {
            id: req.params.id as string,
            session_status: { in: ["PENDING", "CONFIRMED", "IN_PROGRESS", "COMPLETED"] },
            instructors: { user_id: instructorId },
            clients: { users: { account_status: "ACTIVE", role: "CLIENT" } },
        },
        select: { clients: { select: { user_id: true } } },
    });
    if (!booking) return res.status(404).json({ success: false, message: "Booking not found" });
    const data = await openConversation(booking.clients.user_id, instructorId);
    res.json({ success: true, data });
});

router.get("/:id/messages", requireRole("CLIENT", "INSTRUCTOR", "ADMIN"), validateUuidParam("id", "conversation ID"), async (req, res) => {
    const page = pageNumber(req.query.page);
    if (!page) return res.status(400).json({ success: false, message: "Invalid page" });
    const data = await prisma.conversations.findFirst({
        where: { id: req.params.id as string, ...visibleTo(req) },
        select: { messages: {
            where: readableMessages,
            orderBy: [{ sent_at: { sort: "desc", nulls: "last" } }, { id: "desc" }],
            skip: (page - 1) * pageSize, take: pageSize + 1, select: messageSelect,
        } },
    });
    if (!data) return res.status(404).json({ success: false, message: "Conversation not found" });
    res.json({ success: true, data: data.messages.slice(0, pageSize).reverse(), has_more: data.messages.length > pageSize });
});

router.post("/:id/messages", participantRoles, validateUuidParam("id", "conversation ID"), async (req, res) => {
    const message = typeof req.body?.message === "string" ? req.body.message.trim() : "";
    if (!message || message.length > 2000 || message.includes("\0")) {
        return res.status(400).json({ success: false, message: "Enter a message of 1 to 2,000 characters." });
    }
    const sender = viewer(req);
    const conversationId = req.params.id as string;
    const data = await prisma.$transaction(async tx => {
        const thread = await tx.conversations.findFirst({
            where: {
                id: conversationId,
                ...directConversation,
                AND: [
                    { conversation_participants: { some: { user_id: sender.userId } } },
                    { conversation_participants: { some: { users: {
                        role: sender.role === "CLIENT" ? "INSTRUCTOR" : "CLIENT", account_status: "ACTIVE",
                    } } } },
                ],
            },
            select: { id: true },
        });
        if (!thread) return null;
        const now = new Date();
        const saved = await tx.messages.create({
            data: { conversation_id: thread.id, sender_id: sender.userId, message, message_type: "TEXT", sent_at: now },
            select: messageSelect,
        });
        await tx.conversations.updateMany({
            where: { id: thread.id, OR: [{ last_message_at: null }, { last_message_at: { lt: now } }] },
            data: { last_message_at: now },
        });
        return saved;
    });
    if (!data) return res.status(404).json({ success: false, message: "Conversation not found or unavailable" });
    res.status(201).json({ success: true, data });
});

router.use((error: unknown, _req: Request, res: Response, _next: NextFunction) => {
    console.error("Messaging request failed", { code: (error as { code?: string })?.code });
    res.status(500).json({ success: false, message: "Messaging is temporarily unavailable" });
});

export default router;
