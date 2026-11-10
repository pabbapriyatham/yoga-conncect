import crypto from "node:crypto";
import { Request, Response } from "express";
import { prisma } from "../lib/prisma";
import { getRazorpayGateway, getRazorpayKeyId, getRazorpayKeySecret, getRazorpayWebhookSecret } from "../lib/razorpay";
import {
  findPaymentAttemptForProviderEntity,
  moneyToSubunits,
  paymentReceipt,
  recordAuthorizedPayment,
  recordCapturedPayment,
  recordFailedPayment,
  recordProcessedRefund,
  refundReceipt,
  subunitsAsNumber,
  verifyCheckoutSignature,
  verifyWebhookSignature,
} from "../services/payment.service";

const providerOrderPattern = /^order_[A-Za-z0-9]+$/;
const providerPaymentPattern = /^pay_[A-Za-z0-9]+$/;
const providerEventPattern = /^[A-Za-z0-9_.:-]{1,255}$/;
const reservationLifetimeMs = 2 * 60 * 1000;

function status(error: any, fallback = 500) {
  return Number.isInteger(error?.statusCode) ? error.statusCode : Number.isInteger(error?.status) ? error.status : fallback;
}

function safePayment(payment: any) {
  return {
    id: payment.id,
    session_id: payment.session_id,
    client_id: payment.client_id,
    instructor_id: payment.instructor_id,
    provider: payment.provider,
    payment_method: payment.payment_method,
    transaction_status: payment.transaction_status,
    amount: Number(payment.amount),
    amount_subunits: payment.amount_subunits == null ? null : Number(payment.amount_subunits),
    currency: payment.currency,
    platform_commission: Number(payment.platform_commission || 0),
    instructor_earning: Number(payment.instructor_earning || 0),
    gateway_order_id: payment.gateway_order_id,
    gateway_payment_id: payment.gateway_payment_id,
    gateway_refund_id: payment.gateway_refund_id,
    invoice_number: payment.invoice_number,
    payment_date: payment.payment_date,
    verified_at: payment.verified_at,
    captured_at: payment.captured_at,
    refunded_at: payment.refunded_at,
    refund_amount: Number(payment.refund_amount || 0),
    failure_code: payment.failure_code,
    failure_description: payment.failure_description,
    created_at: payment.created_at,
    updated_at: payment.updated_at,
  };
}

async function payableBooking(tx: any, bookingId: string, userId: string) {
  await tx.$queryRaw`SELECT id FROM sessions WHERE id = ${bookingId}::uuid FOR UPDATE`;
  const booking = await tx.sessions.findUnique({
    where: { id: bookingId },
    include: { clients: { select: { user_id: true } }, instructors: { select: { currency: true } } },
  });
  if (!booking) return { error: { status: 404, message: "Booking not found" } };
  if (booking.clients.user_id !== userId) return { error: { status: 403, message: "Only the booking client can initiate payment" } };
  if (!["PENDING", "CONFIRMED"].includes(booking.session_status || "")) return { error: { status: 409, message: "Booking is not payable in its current session state" } };
  if (["PAID", "REFUNDED"].includes(booking.payment_status || "")) return { error: { status: 409, message: "Booking has already been paid or refunded" } };
  const currency = String(booking.instructors.currency || "INR").toUpperCase();
  const amountSubunits = moneyToSubunits(booking.session_fee, currency);
  return { booking, currency, amountSubunits };
}

export async function getBookingPaymentDetails(req: Request, res: Response) {
  try {
    const userId = req.user?.userId;
    const userRole = req.user?.role;
    if (!userId) return res.status(401).json({ success: false, message: "Authentication required" });
    const booking = await prisma.sessions.findUnique({
      where: { id: String(req.params.bookingId) },
      include: { clients: { select: { user_id: true } }, instructors: { select: { user_id: true } }, payments: { orderBy: { created_at: "desc" } } },
    });
    if (!booking) return res.status(404).json({ success: false, message: "Booking not found" });
    if (booking.clients.user_id !== userId && booking.instructors.user_id !== userId && userRole !== "ADMIN") return res.status(403).json({ success: false, message: "You do not have permission to view this payment information" });
    return res.status(200).json({ success: true, data: { booking_id: booking.id, session_title: booking.session_title, session_fee: Number(booking.session_fee || 0), payment_status: booking.payment_status, payments: booking.payments.map(safePayment) } });
  } catch (error: any) {
    console.error("Get payment details failed", { code: error?.code });
    return res.status(500).json({ success: false, message: "Failed to retrieve payment details" });
  }
}

// Backward-compatible Phase B intent reservation. It never contacts Razorpay or claims success.
export async function createPaymentIntent(req: Request, res: Response) {
  try {
    const userId = req.user?.userId;
    const bookingId = String(req.params.bookingId);
    const method = String(req.body?.payment_method || "RAZORPAY").toUpperCase();
    if (!userId) return res.status(401).json({ success: false, message: "Authentication required" });
    if (!["RAZORPAY", "UPI", "CARD", "NET_BANKING", "WALLET", "CASH", "OTHER"].includes(method)) return res.status(400).json({ success: false, message: "Invalid payment method" });
    const result: any = await prisma.$transaction(async (tx) => {
      const context: any = await payableBooking(tx, bookingId, userId);
      if (context.error) return context.error;
      const existing = await tx.payments.findFirst({ where: { session_id: bookingId, transaction_status: { in: ["PENDING", "AUTHORIZED"] } }, orderBy: { created_at: "desc" } });
      if (existing) return { status: 200, payment: existing, currency: context.currency };
      const fee = Number(context.booking.session_fee || 0);
      const commission = Number(context.booking.platform_fee ?? Math.round(fee * 10) / 100);
      const earning = Number(context.booking.instructor_amount ?? fee - commission);
      if (![fee, commission, earning].every((amount) => Number.isFinite(amount) && amount >= 0) || Math.abs(fee - commission - earning) > 0.01) return { status: 409, message: "Booking amounts are inconsistent" };
      const payment = await tx.payments.create({ data: { session_id: context.booking.id, client_id: context.booking.client_id, instructor_id: context.booking.instructor_id, payment_method: method as any, transaction_status: "PENDING", provider: "RAZORPAY", currency: context.currency, amount_subunits: context.amountSubunits, amount: fee, platform_commission: commission, instructor_earning: earning, invoice_number: `INV-${crypto.randomUUID()}` } });
      return { status: 201, payment, currency: context.currency };
    });
    if (!result.payment) return res.status(result.status).json({ success: false, message: result.message });
    return res.status(result.status).json({ success: true, message: "Payment intent initialized; no payment has been collected", data: { ...safePayment(result.payment), payment_id: result.payment.id, processing_available: false } });
  } catch (error: any) {
    console.error("Create payment intent failed", { code: error?.code });
    return res.status(status(error)).json({ success: false, message: status(error) === 500 ? "Failed to initialize payment intent" : error.message });
  }
}

export async function createRazorpayOrder(req: Request, res: Response) {
  let reservation: any;
  try {
    const userId = req.user?.userId;
    const bookingId = String(req.params.bookingId);
    if (!userId) return res.status(401).json({ success: false, message: "Authentication required" });
    const gateway = getRazorpayGateway();
    const keyId = getRazorpayKeyId();
    const token = crypto.randomUUID();
    reservation = await prisma.$transaction(async (tx) => {
      const context: any = await payableBooking(tx, bookingId, userId);
      if (context.error) return context.error;
      let payment = await tx.payments.findFirst({ where: { session_id: bookingId, transaction_status: { in: ["PENDING", "AUTHORIZED"] } }, orderBy: { created_at: "desc" } });
      if (payment?.gateway_order_id) return { status: 200, payment, amountSubunits: context.amountSubunits, currency: context.currency, reuse: true };
      if (payment?.order_creation_started_at && Date.now() - payment.order_creation_started_at.getTime() < reservationLifetimeMs) return { status: 409, message: "Payment order creation is already in progress" };
      const fee = Number(context.booking.session_fee || 0);
      const commission = Number(context.booking.platform_fee ?? Math.round(fee * 10) / 100);
      const earning = Number(context.booking.instructor_amount ?? fee - commission);
      if (!payment) payment = await tx.payments.create({ data: { session_id: context.booking.id, client_id: context.booking.client_id, instructor_id: context.booking.instructor_id, payment_method: "RAZORPAY", transaction_status: "PENDING", provider: "RAZORPAY", currency: context.currency, amount_subunits: context.amountSubunits, amount: fee, platform_commission: commission, instructor_earning: earning, invoice_number: `INV-${crypto.randomUUID()}`, order_creation_token: token, order_creation_started_at: new Date() } });
      else payment = await tx.payments.update({ where: { id: payment.id }, data: { payment_method: "RAZORPAY", provider: "RAZORPAY", currency: context.currency, amount_subunits: context.amountSubunits, order_creation_token: token, order_creation_started_at: new Date(), updated_at: new Date() } });
      return { status: 201, payment, amountSubunits: context.amountSubunits, currency: context.currency, token, reuse: false };
    });
    if (!reservation.payment) return res.status(reservation.status).json({ success: false, message: reservation.message });
    if (reservation.reuse) return res.status(200).json({ success: true, message: "Existing Razorpay order reused", data: { key_id: keyId, payment_id: reservation.payment.id, order_id: reservation.payment.gateway_order_id, amount: Number(reservation.payment.amount_subunits), currency: reservation.payment.currency } });
    const receipt = paymentReceipt(reservation.payment.id);
    const amount = subunitsAsNumber(reservation.amountSubunits);
    let order: any = (await gateway.findOrdersByReceipt(receipt)).find((item) => item.receipt === receipt);
    if (!order) order = await gateway.createOrder({ amount, currency: reservation.currency, receipt, notes: { booking_id: bookingId, payment_id: reservation.payment.id } });
    if (!providerOrderPattern.test(String(order?.id || "")) || Number(order.amount) !== amount || String(order.currency).toUpperCase() !== reservation.currency) throw Object.assign(new Error("Razorpay returned an invalid order"), { code: "INVALID_PROVIDER_ORDER" });
    const saved = await prisma.$transaction(async (tx) => {
      await tx.$queryRaw`SELECT id FROM sessions WHERE id = ${bookingId}::uuid FOR UPDATE`;
      await tx.$queryRaw`SELECT id FROM payments WHERE id = ${reservation.payment.id}::uuid FOR UPDATE`;
      const current = await tx.payments.findUnique({ where: { id: reservation.payment.id } });
      if (!current) throw new Error("Payment attempt disappeared while creating the order");
      if (current.gateway_order_id && current.gateway_order_id !== order.id) throw Object.assign(new Error("Payment attempt already has another provider order"), { statusCode: 409 });
      const payment = await tx.payments.update({ where: { id: current.id }, data: { gateway_order_id: order.id, order_creation_token: null, order_creation_started_at: null, updated_at: new Date() } });
      await tx.sessions.update({ where: { id: bookingId }, data: { payment_status: "PROCESSING", updated_at: new Date() } });
      return payment;
    });
    return res.status(reservation.status).json({ success: true, message: "Razorpay order created", data: { key_id: keyId, payment_id: saved.id, order_id: saved.gateway_order_id, amount, currency: saved.currency } });
  } catch (error: any) {
    if (reservation?.payment?.id && reservation?.token) await prisma.$transaction(async (tx) => {
      await tx.$queryRaw`SELECT id FROM payments WHERE id = ${reservation.payment.id}::uuid FOR UPDATE`;
      const current = await tx.payments.findUnique({ where: { id: reservation.payment.id } });
      if (current?.order_creation_token === reservation.token && !current.gateway_order_id) {
        await tx.payments.update({ where: { id: current.id }, data: { transaction_status: "FAILED", failed_at: new Date(), failure_code: String(error?.code || "ORDER_CREATION_FAILED").slice(0, 100), failure_description: "Razorpay order creation failed", order_creation_token: null, order_creation_started_at: null, updated_at: new Date() } });
        await tx.sessions.update({ where: { id: current.session_id }, data: { payment_status: "FAILED", updated_at: new Date() } });
      }
    }).catch(() => undefined);
    console.error("Razorpay order creation failed", { code: error?.code });
    const code = status(error, error?.code === "PAYMENT_CONFIGURATION_MISSING" ? 503 : 502);
    return res.status(code).json({ success: false, message: code === 503 ? error.message : "Unable to create payment order. Please retry safely." });
  }
}

export async function verifyRazorpayPayment(req: Request, res: Response) {
  try {
    const userId = req.user?.userId;
    const { internal_payment_id, razorpay_order_id, razorpay_payment_id, razorpay_signature } = req.body || {};
    if (!userId) return res.status(401).json({ success: false, message: "Authentication required" });
    if (typeof internal_payment_id !== "string" || !/^[0-9a-f]{8}-[0-9a-f-]{27}$/i.test(internal_payment_id) || !providerOrderPattern.test(String(razorpay_order_id || "")) || !providerPaymentPattern.test(String(razorpay_payment_id || "")) || !/^[a-f0-9]{64}$/i.test(String(razorpay_signature || ""))) return res.status(400).json({ success: false, message: "Malformed payment verification payload" });
    const payment = await prisma.payments.findUnique({ where: { id: internal_payment_id }, include: { sessions: { include: { clients: { select: { user_id: true } } } } } });
    if (!payment) return res.status(404).json({ success: false, message: "Payment attempt not found" });
    if (payment.sessions.clients.user_id !== userId) return res.status(403).json({ success: false, message: "Only the booking client can verify this payment" });
    if (["REFUND_PENDING", "REFUNDED", "PARTIALLY_REFUNDED"].includes(payment.transaction_status || "")) return res.status(409).json({ success: false, message: "A refunded payment cannot be verified as a new success" });
    if (payment.gateway_order_id !== razorpay_order_id) return res.status(409).json({ success: false, message: "Order does not match this payment attempt" });
    if (!verifyCheckoutSignature(payment.gateway_order_id, razorpay_payment_id, razorpay_signature, getRazorpayKeySecret())) return res.status(400).json({ success: false, message: "Invalid payment signature" });
    const providerPayment = await getRazorpayGateway().fetchPayment(razorpay_payment_id);
    if (providerPayment.status === "captured" || providerPayment.captured === true) {
      const result = await recordCapturedPayment(payment.id, providerPayment, new Date());
      return res.status(200).json({ success: true, message: result.changed ? "Payment verified and confirmed" : "Payment was already confirmed", data: safePayment(result.payment) });
    }
    if (providerPayment.status === "authorized") {
      const result = await recordAuthorizedPayment(payment.id, providerPayment);
      return res.status(202).json({ success: true, message: "Payment is authorized and awaiting capture", data: safePayment(result.payment) });
    }
    if (providerPayment.status === "failed") { await recordFailedPayment(payment.id, providerPayment); return res.status(409).json({ success: false, message: "Razorpay reports that the payment failed" }); }
    return res.status(409).json({ success: false, message: "Payment has not been captured" });
  } catch (error: any) {
    console.error("Razorpay verification failed", { code: error?.code });
    const code = status(error, 502);
    return res.status(code).json({ success: false, message: code >= 500 ? "Unable to verify payment with Razorpay" : error.message });
  }
}

async function persistWebhookEvent(providerEventId: string, eventType: string, payloadHash: string, paymentId?: string) {
  try {
    await prisma.payment_webhook_events.create({ data: { provider_event_id: providerEventId, event_type: eventType, payload_hash: payloadHash, payment_id: paymentId, processed_at: new Date() } });
    return true;
  } catch (error: any) {
    if (error?.code === "P2002") return false;
    throw error;
  }
}

export async function handleRazorpayWebhook(req: Request, res: Response) {
  try {
    if (!Buffer.isBuffer(req.body)) return res.status(415).json({ success: false, message: "Webhook requires an application/json raw body" });
    const signature = String(req.headers["x-razorpay-signature"] || "");
    const eventId = String(req.headers["x-razorpay-event-id"] || "");
    if (!providerEventPattern.test(eventId) || !/^[a-f0-9]{64}$/i.test(signature)) return res.status(400).json({ success: false, message: "Malformed webhook headers" });
    if (!verifyWebhookSignature(req.body, signature, getRazorpayWebhookSecret())) return res.status(400).json({ success: false, message: "Invalid webhook signature" });
    const duplicate = await prisma.payment_webhook_events.findUnique({ where: { provider_event_id: eventId }, select: { id: true } });
    if (duplicate) return res.status(200).json({ success: true, duplicate: true });
    const payload = JSON.parse(req.body.toString("utf8"));
    const eventType = typeof payload?.event === "string" ? payload.event : "unknown";
    const payloadHash = crypto.createHash("sha256").update(req.body).digest("hex");
    let internalPaymentId: string | undefined;
    const paymentEntity = payload?.payload?.payment?.entity;
    const refundEntity = payload?.payload?.refund?.entity;
    if (["payment.authorized", "payment.captured", "payment.failed", "order.paid"].includes(eventType)) {
      if (!paymentEntity || !providerPaymentPattern.test(String(paymentEntity.id || ""))) throw Object.assign(new Error("Webhook payment entity is malformed"), { statusCode: 400 });
      const found = await findPaymentAttemptForProviderEntity(paymentEntity);
      if (found) {
        internalPaymentId = found.id;
        if (eventType === "payment.failed") await recordFailedPayment(found.id, paymentEntity);
        else if (eventType === "payment.authorized") await recordAuthorizedPayment(found.id, paymentEntity);
        else await recordCapturedPayment(found.id, paymentEntity);
      }
    } else if (eventType === "refund.processed" && refundEntity) {
      const found = await prisma.payments.findFirst({ where: { gateway_payment_id: refundEntity.payment_id }, select: { id: true } });
      if (found) { internalPaymentId = found.id; await recordProcessedRefund(found.id, refundEntity); }
    } else if (eventType === "refund.failed" && refundEntity) {
      const found = await prisma.payments.findFirst({ where: { gateway_payment_id: refundEntity.payment_id }, select: { id: true } });
      if (found) {
        internalPaymentId = found.id;
        await prisma.$transaction(async (tx) => {
          await tx.$queryRaw`SELECT id FROM payments WHERE id = ${found.id}::uuid FOR UPDATE`;
          const current = await tx.payments.findUnique({ where: { id: found.id } });
          if (current?.transaction_status === "REFUND_PENDING") {
            await tx.payments.update({ where: { id: found.id }, data: { transaction_status: "SUCCESS", refund_request_token: null, failure_code: "REFUND_FAILED", failure_description: "Razorpay refund failed", updated_at: new Date() } });
            await tx.sessions.update({ where: { id: current.session_id }, data: { payment_status: "PAID", updated_at: new Date() } });
          }
        });
      }
    }
    const inserted = await persistWebhookEvent(eventId, eventType, payloadHash, internalPaymentId);
    return res.status(200).json({ success: true, duplicate: !inserted });
  } catch (error: any) {
    console.error("Razorpay webhook processing failed", { code: error?.code, event: req.headers["x-razorpay-event-id"] });
    const code = status(error, error instanceof SyntaxError ? 400 : 500);
    return res.status(code).json({ success: false, message: code >= 500 ? "Webhook processing failed" : error.message });
  }
}

export async function refundRazorpayPayment(req: Request, res: Response) {
  let reservation: any;
  try {
    const paymentId = String(req.params.paymentId);
    const reason = typeof req.body?.reason === "string" ? req.body.reason.trim().slice(0, 500) : "Admin refund";
    const gateway = getRazorpayGateway();
    const token = crypto.randomUUID();
    reservation = await prisma.$transaction(async (tx) => {
      const preliminary = await tx.payments.findUnique({ where: { id: paymentId }, select: { session_id: true } });
      if (!preliminary) return { status: 404, message: "Payment not found" };
      await tx.$queryRaw`SELECT id FROM sessions WHERE id = ${preliminary.session_id}::uuid FOR UPDATE`;
      await tx.$queryRaw`SELECT id FROM payments WHERE id = ${paymentId}::uuid FOR UPDATE`;
      const payment = await tx.payments.findUnique({ where: { id: paymentId } });
      if (payment.transaction_status === "REFUNDED") return { status: 200, payment, reuse: true };
      if (!["SUCCESS", "REFUND_PENDING"].includes(payment.transaction_status || "")) return { status: 409, message: "Only a captured payment can be refunded" };
      if (!payment.gateway_payment_id || !payment.amount_subunits) return { status: 409, message: "Payment has no captured Razorpay transaction" };
      if (payment.gateway_refund_id) return { status: 202, payment, reuse: true };
      if (payment.refund_requested_at && Date.now() - payment.refund_requested_at.getTime() < reservationLifetimeMs) return { status: 409, message: "Refund creation is already in progress" };
      const updated = await tx.payments.update({ where: { id: payment.id }, data: { transaction_status: "REFUND_PENDING", refund_request_token: token, refund_requested_at: new Date(), refund_reason: reason, updated_at: new Date() } });
      return { status: 202, payment: updated, token, reuse: false };
    });
    if (!reservation.payment) return res.status(reservation.status).json({ success: false, message: reservation.message });
    if (reservation.reuse) return res.status(reservation.status).json({ success: true, message: reservation.status === 200 ? "Payment was already refunded" : "Refund is already processing", data: safePayment(reservation.payment) });
    const receipt = refundReceipt(paymentId);
    let refund: any = (await gateway.findRefunds(reservation.payment.gateway_payment_id)).find((item) => item.receipt === receipt);
    if (!refund) refund = await gateway.createFullRefund(reservation.payment.gateway_payment_id, { amount: subunitsAsNumber(reservation.payment.amount_subunits), receipt, notes: { payment_id: paymentId, booking_id: reservation.payment.session_id } });
    if (!/^rfnd_[A-Za-z0-9]+$/.test(String(refund?.id || "")) || refund.payment_id !== reservation.payment.gateway_payment_id || BigInt(refund.amount) !== reservation.payment.amount_subunits || String(refund.currency).toUpperCase() !== reservation.payment.currency) throw Object.assign(new Error("Razorpay returned an invalid refund"), { code: "INVALID_PROVIDER_REFUND" });
    if (refund.status === "processed") {
      const result = await recordProcessedRefund(paymentId, refund);
      return res.status(200).json({ success: true, message: "Refund processed", data: safePayment(result.payment) });
    }
    const updated = await prisma.payments.update({ where: { id: paymentId }, data: { gateway_refund_id: refund.id, refund_request_token: null, updated_at: new Date() } });
    return res.status(202).json({ success: true, message: "Refund accepted and awaiting provider processing", data: safePayment(updated) });
  } catch (error: any) {
    if (reservation?.payment?.id && reservation?.token) await prisma.payments.updateMany({ where: { id: reservation.payment.id, refund_request_token: reservation.token, transaction_status: "REFUND_PENDING" }, data: { transaction_status: "SUCCESS", refund_request_token: null, failure_code: String(error?.code || "REFUND_REQUEST_FAILED").slice(0, 100), failure_description: "Razorpay refund request failed", updated_at: new Date() } }).catch(() => undefined);
    console.error("Razorpay refund failed", { code: error?.code, paymentId: req.params.paymentId });
    const code = status(error, 502);
    return res.status(code).json({ success: false, message: code >= 500 ? "Unable to create refund. It is safe to retry." : error.message });
  }
}

export async function reconcileRazorpayPayment(req: Request, res: Response) {
  try {
    const payment = await prisma.payments.findUnique({ where: { id: String(req.params.paymentId) } });
    if (!payment) return res.status(404).json({ success: false, message: "Payment not found" });
    if (!payment.gateway_payment_id) return res.status(409).json({ success: false, message: "Payment has no Razorpay payment ID to reconcile" });
    const entity = await getRazorpayGateway().fetchPayment(payment.gateway_payment_id);
    let result: any;
    if ((entity.amount_refunded || 0) === Number(payment.amount_subunits) && payment.gateway_refund_id) {
      const refunds = await getRazorpayGateway().findRefunds(entity.id);
      const refund = refunds.find((item) => item.id === payment.gateway_refund_id && item.status === "processed");
      if (refund) result = await recordProcessedRefund(payment.id, refund);
    }
    if (!result && (entity.status === "captured" || entity.captured === true)) result = await recordCapturedPayment(payment.id, entity);
    else if (!result && entity.status === "authorized") result = await recordAuthorizedPayment(payment.id, entity);
    else if (!result && entity.status === "failed") result = await recordFailedPayment(payment.id, entity);
    if (!result) return res.status(409).json({ success: false, message: "Provider state does not permit a local transition" });
    return res.status(200).json({ success: true, message: "Payment reconciled", data: safePayment(result.payment) });
  } catch (error: any) {
    console.error("Payment reconciliation failed", { code: error?.code, paymentId: req.params.paymentId });
    const code = status(error, 502);
    return res.status(code).json({ success: false, message: code >= 500 ? "Unable to reconcile payment" : error.message });
  }
}

export async function getAdminPayments(req: Request, res: Response) {
  try {
    const page = Math.max(1, parseInt(String(req.query.page || "1"), 10) || 1);
    const limit = Math.min(100, Math.max(1, parseInt(String(req.query.limit || "50"), 10) || 50));
    const [total, rows] = await Promise.all([
      prisma.payments.count(),
      prisma.payments.findMany({ skip: (page - 1) * limit, take: limit, orderBy: { created_at: "desc" }, include: { sessions: { select: { id: true, session_title: true, session_status: true } }, clients: { include: { users: { select: { id: true, full_name: true, email: true } } } }, instructors: { include: { users_instructors_user_idTousers: { select: { id: true, full_name: true } } } } } }),
    ]);
    return res.status(200).json({ success: true, pagination: { total, page, limit, total_pages: Math.ceil(total / limit) || 1 }, data: rows.map((row: any) => ({ ...safePayment(row), booking: row.sessions, client: row.clients.users, instructor: row.instructors.users_instructors_user_idTousers })) });
  } catch (error: any) {
    console.error("Admin payment list failed", { code: error?.code });
    return res.status(500).json({ success: false, message: "Failed to retrieve payments" });
  }
}

export async function getMyInstructorPayouts(req: Request, res: Response) {
  try {
    const userId = req.user?.userId;
    const page = Math.max(1, parseInt(String(req.query.page || "1"), 10) || 1);
    const limit = Math.min(50, Math.max(1, parseInt(String(req.query.limit || "20"), 10) || 20));
    if (!userId) return res.status(401).json({ success: false, message: "Authentication required" });
    const instructor = await prisma.instructors.findUnique({ where: { user_id: userId }, select: { id: true } });
    if (!instructor) return res.status(404).json({ success: false, message: "Instructor profile not found" });
    const [total, payouts, earnings] = await Promise.all([
      prisma.instructor_payouts.count({ where: { instructor_id: instructor.id } }),
      prisma.instructor_payouts.findMany({ where: { instructor_id: instructor.id }, skip: (page - 1) * limit, take: limit, orderBy: { created_at: "desc" }, include: { payments: { select: { amount: true, invoice_number: true, payment_date: true } } } }),
      prisma.payments.aggregate({ where: { instructor_id: instructor.id, transaction_status: "SUCCESS" }, _sum: { instructor_earning: true } }),
    ]);
    return res.status(200).json({ success: true, summary: { total_earnings: Number(earnings._sum.instructor_earning || 0), total_payout_records: total }, pagination: { total, page, limit, total_pages: Math.ceil(total / limit) || 1 }, data: payouts });
  } catch (error: any) {
    console.error("Get instructor payouts failed", { code: error?.code });
    return res.status(500).json({ success: false, message: "Failed to retrieve payouts" });
  }
}
