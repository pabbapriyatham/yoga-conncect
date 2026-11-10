import crypto from "node:crypto";
import { prisma } from "../lib/prisma";
import type { ProviderPayment, ProviderRefund } from "../lib/razorpay";

const TWO_DECIMAL_CURRENCIES = new Set(["INR"]);

export function moneyToSubunits(value: unknown, currency: string): bigint {
  const normalizedCurrency = currency.trim().toUpperCase();
  if (!TWO_DECIMAL_CURRENCIES.has(normalizedCurrency)) {
    throw Object.assign(new Error(`Unsupported payment currency: ${normalizedCurrency}`), { statusCode: 409, code: "UNSUPPORTED_CURRENCY" });
  }
  const text = String(value ?? "").trim();
  const match = /^(\d+)(?:\.(\d{1,2}))?$/.exec(text);
  if (!match) throw Object.assign(new Error("Booking amount is invalid"), { statusCode: 409, code: "INVALID_BOOKING_AMOUNT" });
  const result = BigInt(match[1]) * 100n + BigInt((match[2] || "").padEnd(2, "0"));
  if (result <= 0n || result > BigInt(Number.MAX_SAFE_INTEGER)) {
    throw Object.assign(new Error("Booking amount is outside the supported range"), { statusCode: 409, code: "INVALID_BOOKING_AMOUNT" });
  }
  return result;
}

export function subunitsAsNumber(value: bigint): number {
  const number = Number(value);
  if (!Number.isSafeInteger(number) || number <= 0) throw new Error("Payment amount cannot be represented safely");
  return number;
}

export function paymentReceipt(paymentId: string): string {
  return `ys_${paymentId.replace(/-/g, "")}`;
}

export function refundReceipt(paymentId: string): string {
  return `yr_${paymentId.replace(/-/g, "")}`;
}

export function verifyCheckoutSignature(orderId: string, paymentId: string, signature: string, secret: string): boolean {
  const expected = crypto.createHmac("sha256", secret).update(`${orderId}|${paymentId}`).digest("hex");
  if (!/^[a-f0-9]{64}$/i.test(signature) || expected.length !== signature.length) return false;
  return crypto.timingSafeEqual(Buffer.from(expected, "hex"), Buffer.from(signature, "hex"));
}

export function verifyWebhookSignature(rawBody: Buffer, signature: string, secret: string): boolean {
  const expected = crypto.createHmac("sha256", secret).update(rawBody).digest("hex");
  if (!/^[a-f0-9]{64}$/i.test(signature) || expected.length !== signature.length) return false;
  return crypto.timingSafeEqual(Buffer.from(expected, "hex"), Buffer.from(signature, "hex"));
}

function providerTimestamp(value: number | undefined): Date {
  return value && Number.isFinite(value) ? new Date(value * 1000) : new Date();
}

async function lockedPayment(tx: any, paymentId: string) {
  const preliminary = await tx.payments.findUnique({ where: { id: paymentId }, select: { session_id: true } });
  if (!preliminary) return null;
  await tx.$queryRaw`SELECT id FROM sessions WHERE id = ${preliminary.session_id}::uuid FOR UPDATE`;
  await tx.$queryRaw`SELECT id FROM payments WHERE id = ${paymentId}::uuid FOR UPDATE`;
  return tx.payments.findUnique({
    where: { id: paymentId },
    include: { sessions: { include: { clients: { select: { user_id: true } } } } },
  });
}

function assertProviderPayment(payment: any, entity: ProviderPayment): void {
  if (!payment.gateway_order_id || entity.order_id !== payment.gateway_order_id) throw Object.assign(new Error("Provider payment does not belong to this order"), { statusCode: 409 });
  if (!payment.amount_subunits || BigInt(entity.amount) !== payment.amount_subunits) throw Object.assign(new Error("Provider payment amount does not match the booking"), { statusCode: 409 });
  if (String(entity.currency).toUpperCase() !== payment.currency) throw Object.assign(new Error("Provider payment currency does not match the booking"), { statusCode: 409 });
  // Razorpay documents payment.failed -> payment.captured for late authorization
  // and in-app retries. A captured provider fact may replace the failed provider
  // attempt ID for the same authoritative order, but no client-declared state can.
  if (payment.gateway_payment_id && payment.gateway_payment_id !== entity.id && payment.transaction_status !== "FAILED") throw Object.assign(new Error("Payment attempt already references another provider payment"), { statusCode: 409 });
}

async function notify(tx: any, userId: string, title: string, message: string, sessionId: string) {
  await tx.notifications.create({ data: { user_id: userId, title, message, notification_type: "PAYMENT", redirect_url: `/dashboard/bookings/${sessionId}` } });
}

export async function recordAuthorizedPayment(paymentId: string, entity: ProviderPayment) {
  return prisma.$transaction(async (tx) => {
    const payment = await lockedPayment(tx, paymentId);
    if (!payment) throw Object.assign(new Error("Payment attempt not found"), { statusCode: 404 });
    assertProviderPayment(payment, entity);
    if (["SUCCESS", "REFUND_PENDING", "REFUNDED", "PARTIALLY_REFUNDED"].includes(payment.transaction_status || "")) return { payment, changed: false };
    if (payment.transaction_status === "FAILED") throw Object.assign(new Error("A failed payment attempt cannot be revived"), { statusCode: 409 });
    const updated = await tx.payments.update({ where: { id: payment.id }, data: { transaction_status: "AUTHORIZED", gateway_payment_id: entity.id, failure_code: null, failure_description: null, updated_at: new Date() } });
    await tx.sessions.update({ where: { id: payment.session_id }, data: { payment_status: "PROCESSING", updated_at: new Date() } });
    return { payment: updated, changed: true };
  });
}

export async function recordCapturedPayment(paymentId: string, entity: ProviderPayment, verifiedAt?: Date) {
  return prisma.$transaction(async (tx) => {
    const payment = await lockedPayment(tx, paymentId);
    if (!payment) throw Object.assign(new Error("Payment attempt not found"), { statusCode: 404 });
    assertProviderPayment(payment, entity);
    if (payment.transaction_status === "SUCCESS") return { payment, changed: false };
    if (["REFUND_PENDING", "REFUNDED", "PARTIALLY_REFUNDED"].includes(payment.transaction_status || "")) return { payment, changed: false };
    if (entity.status !== "captured" && entity.captured !== true) throw Object.assign(new Error("Provider payment is not captured"), { statusCode: 409 });
    const capturedAt = providerTimestamp(entity.created_at);
    const updated = await tx.payments.update({
      where: { id: payment.id },
      data: { transaction_status: "SUCCESS", gateway_payment_id: entity.id, gateway_transaction_id: entity.id, payment_date: capturedAt, verified_at: verifiedAt || new Date(), captured_at: capturedAt, failure_code: null, failure_description: null, updated_at: new Date() },
    });
    await tx.sessions.update({ where: { id: payment.session_id }, data: { payment_status: "PAID", updated_at: new Date() } });
    await notify(tx, payment.sessions.clients.user_id, "Payment successful", `Your payment of ${payment.currency} ${payment.amount} was confirmed.`, payment.session_id);
    return { payment: updated, changed: true };
  });
}

export async function recordFailedPayment(paymentId: string, entity: ProviderPayment) {
  return prisma.$transaction(async (tx) => {
    const payment = await lockedPayment(tx, paymentId);
    if (!payment) throw Object.assign(new Error("Payment attempt not found"), { statusCode: 404 });
    assertProviderPayment(payment, entity);
    if (["SUCCESS", "REFUND_PENDING", "REFUNDED", "PARTIALLY_REFUNDED"].includes(payment.transaction_status || "")) return { payment, changed: false };
    if (payment.transaction_status === "FAILED") return { payment, changed: false };
    const updated = await tx.payments.update({ where: { id: payment.id }, data: { transaction_status: "FAILED", gateway_payment_id: entity.id, failed_at: providerTimestamp(entity.created_at), failure_code: entity.error_code?.slice(0, 100) || "PAYMENT_FAILED", failure_description: entity.error_description?.slice(0, 500) || "Payment failed", updated_at: new Date() } });
    await tx.sessions.update({ where: { id: payment.session_id }, data: { payment_status: "FAILED", updated_at: new Date() } });
    await notify(tx, payment.sessions.clients.user_id, "Payment failed", "Your payment was not completed. You can safely try again.", payment.session_id);
    return { payment: updated, changed: true };
  });
}

export async function recordProcessedRefund(paymentId: string, entity: ProviderRefund) {
  return prisma.$transaction(async (tx) => {
    const payment = await lockedPayment(tx, paymentId);
    if (!payment) throw Object.assign(new Error("Payment attempt not found"), { statusCode: 404 });
    if (!payment.gateway_payment_id || entity.payment_id !== payment.gateway_payment_id) throw Object.assign(new Error("Refund does not belong to this payment"), { statusCode: 409 });
    if (!payment.amount_subunits || BigInt(entity.amount) !== payment.amount_subunits || String(entity.currency).toUpperCase() !== payment.currency) throw Object.assign(new Error("Refund amount or currency does not match"), { statusCode: 409 });
    if (payment.gateway_refund_id && payment.gateway_refund_id !== entity.id) throw Object.assign(new Error("Payment already references another refund"), { statusCode: 409 });
    if (payment.transaction_status === "REFUNDED") return { payment, changed: false };
    if (!["SUCCESS", "REFUND_PENDING"].includes(payment.transaction_status || "")) throw Object.assign(new Error("Payment is not refundable"), { statusCode: 409 });
    const refundedAt = providerTimestamp(entity.created_at);
    const updated = await tx.payments.update({ where: { id: payment.id }, data: { transaction_status: "REFUNDED", gateway_refund_id: entity.id, refund_amount: payment.amount, refunded_at: refundedAt, refund_request_token: null, updated_at: new Date() } });
    await tx.sessions.update({ where: { id: payment.session_id }, data: { payment_status: "REFUNDED", updated_at: new Date() } });
    await notify(tx, payment.sessions.clients.user_id, "Refund processed", `Your refund of ${payment.currency} ${payment.amount} was processed.`, payment.session_id);
    return { payment: updated, changed: true };
  });
}

export async function findPaymentAttemptForProviderEntity(entity: any): Promise<{ id: string } | null> {
  const internalId = typeof entity?.notes?.payment_id === "string" && /^[0-9a-f-]{36}$/i.test(entity.notes.payment_id) ? entity.notes.payment_id : undefined;
  const orderId = typeof entity?.order_id === "string" ? entity.order_id : undefined;
  const providerPaymentId = typeof entity?.id === "string" && entity.id.startsWith("pay_") ? entity.id : undefined;
  return prisma.payments.findFirst({ where: { OR: [internalId ? { id: internalId } : undefined, orderId ? { gateway_order_id: orderId } : undefined, providerPaymentId ? { gateway_payment_id: providerPaymentId } : undefined].filter(Boolean) as any }, select: { id: true } });
}
