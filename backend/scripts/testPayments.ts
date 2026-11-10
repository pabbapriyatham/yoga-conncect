import "dotenv/config";
import bcrypt from "bcrypt";
import crypto, { randomUUID } from "node:crypto";
import { assertDedicatedTestDatabase } from "../src/utils/testDatabaseSafety";

assertDedicatedTestDatabase(process.env);
process.env.DATABASE_URL = process.env.TEST_DATABASE_URL;
process.env.NODE_ENV = "test";
process.env.RAZORPAY_KEY_ID = "rzp_test_yogasphere_automated";
process.env.RAZORPAY_KEY_SECRET = "payment-test-secret-not-for-deployment";
process.env.RAZORPAY_WEBHOOK_SECRET = "webhook-test-secret-not-for-deployment";

const { prisma, pool } = require("../src/lib/prisma");
const { setRazorpayGatewayForTests } = require("../src/lib/razorpay");

type Result = { name: string; passed: boolean; error?: string };
const results: Result[] = [];
const createdUserIds: string[] = [];
const eventPrefix = `evt_test_${randomUUID().replace(/-/g, "")}`;
let server: any;
let baseUrl = "";

function assert(condition: unknown, message: string): asserts condition {
  if (!condition) throw new Error(message);
}

async function test(name: string, fn: () => Promise<void>) {
  try { await fn(); results.push({ name, passed: true }); console.log(`PASS ${name}`); }
  catch (error: any) { results.push({ name, passed: false, error: error.message }); console.error(`FAIL ${name}: ${error.message}`); }
}

class FakeRazorpayGateway {
  orders: any[] = [];
  payments = new Map<string, any>();
  refunds: any[] = [];
  createOrderCalls = 0;
  createRefundCalls = 0;
  failNextOrder = false;
  invalidNextOrder = false;

  async createOrder(input: any) {
    this.createOrderCalls++;
    if (this.failNextOrder) { this.failNextOrder = false; throw Object.assign(new Error("provider unavailable"), { code: "PROVIDER_UNAVAILABLE" }); }
    const order = { id: `order_mock${String(this.createOrderCalls).padStart(6, "0")}`, amount: this.invalidNextOrder ? input.amount + 1 : input.amount, currency: input.currency, receipt: input.receipt, status: "created", notes: input.notes };
    this.invalidNextOrder = false;
    this.orders.push(order);
    return order;
  }
  async findOrdersByReceipt(receipt: string) { return this.orders.filter((order) => order.receipt === receipt); }
  async fetchPayment(paymentId: string) {
    const payment = this.payments.get(paymentId);
    if (!payment) throw Object.assign(new Error("payment not found"), { code: "BAD_REQUEST_ERROR" });
    return payment;
  }
  async createFullRefund(paymentId: string, input: any) {
    this.createRefundCalls++;
    const payment = this.payments.get(paymentId);
    if (!payment) throw new Error("payment not found");
    const refund = { id: `rfnd_mock${String(this.createRefundCalls).padStart(6, "0")}`, payment_id: paymentId, amount: input.amount, currency: payment.currency, status: "processed", receipt: input.receipt, notes: input.notes, created_at: Math.floor(Date.now() / 1000) };
    this.refunds.push(refund);
    return refund;
  }
  async findRefunds(paymentId: string) { return this.refunds.filter((refund) => refund.payment_id === paymentId); }
}

const gateway = new FakeRazorpayGateway();
setRazorpayGatewayForTests(gateway);

async function request(path: string, method = "GET", token?: string, body?: unknown) {
  const response = await fetch(`${baseUrl}${path}`, { method, headers: { ...(token ? { Authorization: `Bearer ${token}` } : {}), ...(body !== undefined ? { "Content-Type": "application/json" } : {}) }, body: body === undefined ? undefined : JSON.stringify(body) });
  const json = await response.json().catch(() => ({})) as any;
  return { response, json };
}

async function webhook(eventId: string, payload: any, valid = true) {
  const raw = JSON.stringify(payload);
  const signature = crypto.createHmac("sha256", valid ? process.env.RAZORPAY_WEBHOOK_SECRET! : "forged-secret").update(raw).digest("hex");
  const response = await fetch(`${baseUrl}/api/payments/webhook`, { method: "POST", headers: { "Content-Type": "application/json", "X-Razorpay-Signature": signature, "X-Razorpay-Event-Id": eventId }, body: raw });
  return { response, json: await response.json() as any };
}

function checkoutSignature(orderId: string, paymentId: string) {
  return crypto.createHmac("sha256", process.env.RAZORPAY_KEY_SECRET!).update(`${orderId}|${paymentId}`).digest("hex");
}

async function main() {
  const app = require("../src/server").default;
  server = app.listen(0, "127.0.0.1");
  await new Promise<void>((resolve) => server.once("listening", resolve));
  baseUrl = `http://127.0.0.1:${server.address().port}`;

  const suffix = randomUUID();
  const password = "SecurePassword123!";
  const passwordHash = await bcrypt.hash(password, 4);
  async function user(role: "CLIENT" | "INSTRUCTOR" | "ADMIN", label: string) {
    const row = await prisma.users.create({ data: { full_name: label, email: `${label.toLowerCase().replace(/\s/g, "-")}-${suffix}@example.test`, password_hash: passwordHash, role, account_status: "ACTIVE" } });
    createdUserIds.push(row.id);
    return row;
  }
  const adminUser = await user("ADMIN", "Payment Admin");
  const instructorUser = await user("INSTRUCTOR", "Payment Instructor");
  const clientUser = await user("CLIENT", "Payment Client");
  const otherClientUser = await user("CLIENT", "Other Payment Client");
  const instructor = await prisma.instructors.create({ data: { user_id: instructorUser.id, currency: "INR", hourly_rate: 1234.56, profile_status: "PUBLISHED", timezone: "Asia/Kolkata", availability_timezone_confirmed: true } });
  const client = await prisma.clients.create({ data: { user_id: clientUser.id } });
  const otherClient = await prisma.clients.create({ data: { user_id: otherClientUser.id } });
  let sequence = 0;
  async function newBooking(owner = client) {
    sequence++;
    return prisma.sessions.create({ data: { client_id: owner.id, instructor_id: instructor.id, session_title: `Payment Test ${sequence}`, session_date: new Date(`2027-11-${String(1 + sequence).padStart(2, "0")}T00:00:00Z`), start_time: new Date("1970-01-01T09:00:00Z"), end_time: new Date("1970-01-01T10:00:00Z"), start_at: new Date(`2027-11-${String(1 + sequence).padStart(2, "0")}T03:30:00Z`), end_at: new Date(`2027-11-${String(1 + sequence).padStart(2, "0")}T04:30:00Z`), timezone: "Asia/Kolkata", duration_minutes: 60, session_fee: 1234.56, platform_fee: 123.46, instructor_amount: 1111.10, session_status: "CONFIRMED", payment_status: "PENDING" } });
  }
  async function login(email: string) { const r = await request("/api/auth/login", "POST", undefined, { email, password }); assert(r.response.status === 200, `login failed ${r.response.status}`); return r.json.token as string; }
  const adminToken = await login(adminUser.email);
  const clientToken = await login(clientUser.email);
  const otherClientToken = await login(otherClientUser.email);
  async function createOrder(bookingId: string, token = clientToken, body: any = {}) { return request(`/api/payments/bookings/${bookingId}/order`, "POST", token, body); }
  function captured(order: any, id: string) { const entity = { id, order_id: order.order_id, amount: order.amount, currency: order.currency, status: "captured", captured: true, created_at: Math.floor(Date.now() / 1000), notes: { payment_id: order.payment_id } }; gateway.payments.set(id, entity); return entity; }

  const primary = await newBooking();
  await test("A unauthenticated order creation is rejected", async () => { assert((await createOrder(primary.id, "")).response.status === 401, "expected 401"); });
  await test("B malformed booking identifiers are rejected", async () => { assert((await createOrder("not-a-uuid")).response.status === 400, "expected 400"); });
  await test("C another client cannot pay the booking", async () => { assert((await createOrder(primary.id, otherClientToken)).response.status === 403, "expected 403"); });
  let primaryOrder: any;
  await test("D order amount and currency are database-authoritative", async () => {
    const result = await createOrder(primary.id, clientToken, { amount: 1, currency: "USD", payment_status: "PAID" });
    assert(result.response.status === 201, `${result.response.status} ${result.json.message}`);
    primaryOrder = result.json.data;
    assert(primaryOrder.amount === 123456 && primaryOrder.currency === "INR", JSON.stringify(primaryOrder));
    assert(!JSON.stringify(result.json).includes(process.env.RAZORPAY_KEY_SECRET!), "secret leaked");
  });
  await test("E repeated order requests reuse the pending provider order", async () => {
    const before = gateway.createOrderCalls; const result = await createOrder(primary.id); assert(result.response.status === 200 && result.json.data.order_id === primaryOrder.order_id, "order was not reused"); assert(gateway.createOrderCalls === before, "duplicate provider order created");
  });
  await test("F concurrent duplicate requests create at most one provider order", async () => {
    const booking = await newBooking(); const before = gateway.createOrderCalls; const attempts = await Promise.all([createOrder(booking.id), createOrder(booking.id)]); assert(attempts.some((r) => [200, 201].includes(r.response.status)), "no successful order request"); assert(gateway.createOrderCalls - before === 1, `created ${gateway.createOrderCalls - before} orders`);
  });
  await test("G provider failure never creates false success and permits a new attempt", async () => {
    const booking = await newBooking(); gateway.failNextOrder = true; const failed = await createOrder(booking.id); assert(failed.response.status === 502, `expected 502 got ${failed.response.status}`); const row = await prisma.sessions.findUnique({ where: { id: booking.id } }); assert(row.payment_status === "FAILED", "booking was not marked failed"); const retry = await createOrder(booking.id); assert(retry.response.status === 201, `${retry.response.status} ${retry.json.message}`);
  });
  await test("H malformed verification identifiers are rejected", async () => { assert((await request("/api/payments/verify", "POST", clientToken, {})).response.status === 400, "expected 400"); });
  const primaryEntity = captured(primaryOrder, "pay_mockprimary001");
  await test("I fake checkout signatures are rejected", async () => {
    const r = await request("/api/payments/verify", "POST", clientToken, { internal_payment_id: primaryOrder.payment_id, razorpay_order_id: primaryOrder.order_id, razorpay_payment_id: primaryEntity.id, razorpay_signature: "0".repeat(64) }); assert(r.response.status === 400, `expected 400 got ${r.response.status}`);
  });
  await test("J mismatched orders are rejected", async () => {
    const r = await request("/api/payments/verify", "POST", clientToken, { internal_payment_id: primaryOrder.payment_id, razorpay_order_id: "order_wrong000001", razorpay_payment_id: primaryEntity.id, razorpay_signature: checkoutSignature("order_wrong000001", primaryEntity.id) }); assert(r.response.status === 409, `expected 409 got ${r.response.status}`);
  });
  await test("K another client cannot verify a payment", async () => {
    const r = await request("/api/payments/verify", "POST", otherClientToken, { internal_payment_id: primaryOrder.payment_id, razorpay_order_id: primaryOrder.order_id, razorpay_payment_id: primaryEntity.id, razorpay_signature: checkoutSignature(primaryOrder.order_id, primaryEntity.id) }); assert(r.response.status === 403, `expected 403 got ${r.response.status}`);
  });
  await test("L fake payment IDs cannot create payment success", async () => {
    const fake = "pay_missing000001"; const r = await request("/api/payments/verify", "POST", clientToken, { internal_payment_id: primaryOrder.payment_id, razorpay_order_id: primaryOrder.order_id, razorpay_payment_id: fake, razorpay_signature: checkoutSignature(primaryOrder.order_id, fake) }); assert(r.response.status === 502, `expected 502 got ${r.response.status}`);
  });
  async function mismatch(field: "order_id" | "amount" | "currency", value: any) {
    const entity = { ...primaryEntity, id: `pay_${field.replace(/_/g, "")}bad001`, [field]: value }; gateway.payments.set(entity.id, entity); return request("/api/payments/verify", "POST", clientToken, { internal_payment_id: primaryOrder.payment_id, razorpay_order_id: primaryOrder.order_id, razorpay_payment_id: entity.id, razorpay_signature: checkoutSignature(primaryOrder.order_id, entity.id) });
  }
  await test("M provider order mismatch is rejected", async () => { assert((await mismatch("order_id", "order_providerwrong1")).response.status === 409, "expected 409"); });
  await test("N provider amount mismatch is rejected", async () => { assert((await mismatch("amount", primaryOrder.amount + 1)).response.status === 409, "expected 409"); });
  await test("O provider currency mismatch is rejected", async () => { assert((await mismatch("currency", "USD")).response.status === 409, "expected 409"); });
  await test("P valid captured payment is server-verified and persisted", async () => {
    const r = await request("/api/payments/verify", "POST", clientToken, { internal_payment_id: primaryOrder.payment_id, razorpay_order_id: primaryOrder.order_id, razorpay_payment_id: primaryEntity.id, razorpay_signature: checkoutSignature(primaryOrder.order_id, primaryEntity.id) }); assert(r.response.status === 200 && r.json.data.transaction_status === "SUCCESS", `${r.response.status} ${r.json.message}`); const booking = await prisma.sessions.findUnique({ where: { id: primary.id } }); assert(booking.payment_status === "PAID" && booking.session_status === "CONFIRMED", "booking/payment state collapsed");
  });
  await test("Q verification retries are idempotent", async () => {
    const before = await prisma.notifications.count({ where: { user_id: clientUser.id, notification_type: "PAYMENT", redirect_url: `/dashboard/bookings/${primary.id}` } }); const r = await request("/api/payments/verify", "POST", clientToken, { internal_payment_id: primaryOrder.payment_id, razorpay_order_id: primaryOrder.order_id, razorpay_payment_id: primaryEntity.id, razorpay_signature: checkoutSignature(primaryOrder.order_id, primaryEntity.id) }); const after = await prisma.notifications.count({ where: { user_id: clientUser.id, notification_type: "PAYMENT", redirect_url: `/dashboard/bookings/${primary.id}` } }); assert(r.response.status === 200 && before === after, "retry duplicated side effects");
  });
  await test("R forged webhook signatures are rejected", async () => { const r = await webhook(`${eventPrefix}_forged`, { event: "payment.captured" }, false); assert(r.response.status === 400, "expected 400"); });

  const webhookBooking = await newBooking(); const webhookOrderResult = await createOrder(webhookBooking.id); const webhookOrder = webhookOrderResult.json.data; const webhookEntity = captured(webhookOrder, "pay_mockwebhook001");
  const capturedPayload = { event: "payment.captured", payload: { payment: { entity: webhookEntity } } };
  await test("S signed raw-body payment.captured webhook updates PostgreSQL", async () => { const r = await webhook(`${eventPrefix}_captured`, capturedPayload); assert(r.response.status === 200, `${r.response.status} ${r.json.message}`); const row = await prisma.payments.findUnique({ where: { id: webhookOrder.payment_id } }); assert(row.transaction_status === "SUCCESS", "webhook did not capture payment"); });
  await test("T duplicate webhook delivery is idempotent", async () => { const before = await prisma.notifications.count({ where: { redirect_url: `/dashboard/bookings/${webhookBooking.id}` } }); const r = await webhook(`${eventPrefix}_captured`, capturedPayload); const after = await prisma.notifications.count({ where: { redirect_url: `/dashboard/bookings/${webhookBooking.id}` } }); assert(r.response.status === 200 && r.json.duplicate === true && before === after, "duplicate was not idempotent"); });
  await test("U order.paid after payment.captured does not duplicate effects", async () => { const before = await prisma.notifications.count({ where: { redirect_url: `/dashboard/bookings/${webhookBooking.id}` } }); const r = await webhook(`${eventPrefix}_orderpaid`, { event: "order.paid", payload: { payment: { entity: webhookEntity }, order: { entity: { id: webhookOrder.order_id, status: "paid" } } } }); const after = await prisma.notifications.count({ where: { redirect_url: `/dashboard/bookings/${webhookBooking.id}` } }); assert(r.response.status === 200 && before === after, "order.paid duplicated notification"); });

  await test("V failed payments persist safely and permit a new attempt", async () => {
    const booking = await newBooking(); const order = (await createOrder(booking.id)).json.data; const entity = { ...captured(order, "pay_mockfailed001"), status: "failed", captured: false, error_code: "BAD_REQUEST_ERROR", error_description: "Test decline" }; gateway.payments.set(entity.id, entity); const r = await webhook(`${eventPrefix}_failed`, { event: "payment.failed", payload: { payment: { entity } } }); assert(r.response.status === 200, `${r.response.status}`); const row = await prisma.payments.findUnique({ where: { id: order.payment_id } }); assert(row.transaction_status === "FAILED", "failure not persisted"); assert((await createOrder(booking.id)).response.status === 201, "new attempt not allowed");
  });
  await test("V2 signed late capture corrects a provider-reported failure", async () => {
    const booking = await newBooking(); const order = (await createOrder(booking.id)).json.data; const id = "pay_mocklatecapture1"; const failed = { ...captured(order, id), status: "failed", captured: false, error_code: "BAD_REQUEST_ERROR", error_description: "Temporary failure" }; gateway.payments.set(id, failed); const failedResult = await webhook(`${eventPrefix}_latefailed`, { event: "payment.failed", payload: { payment: { entity: failed } } }); assert(failedResult.response.status === 200, "failed event rejected"); const capturedEntity = { ...failed, status: "captured", captured: true, error_code: null, error_description: null }; gateway.payments.set(id, capturedEntity); const capturedResult = await webhook(`${eventPrefix}_latecaptured`, { event: "payment.captured", payload: { payment: { entity: capturedEntity } } }); assert(capturedResult.response.status === 200, `${capturedResult.response.status} ${capturedResult.json.message}`); const row = await prisma.payments.findUnique({ where: { id: order.payment_id } }); assert(row.transaction_status === "SUCCESS", "late capture was not reconciled");
  });
  await test("W signed webhook with forged amount is rejected", async () => {
    const booking = await newBooking(); const order = (await createOrder(booking.id)).json.data; const entity = { ...captured(order, "pay_mockbadamount001"), amount: order.amount + 5 }; const r = await webhook(`${eventPrefix}_badamount`, { event: "payment.captured", payload: { payment: { entity } } }); assert(r.response.status === 409, `expected 409 got ${r.response.status}`); const row = await prisma.payments.findUnique({ where: { id: order.payment_id } }); assert(row.transaction_status === "PENDING", "forged amount changed state");
  });
  await test("X webhook and frontend verification race to one final state", async () => {
    const booking = await newBooking(); const order = (await createOrder(booking.id)).json.data; const entity = captured(order, "pay_mockrace001"); const [verifyResult, webhookResult] = await Promise.all([request("/api/payments/verify", "POST", clientToken, { internal_payment_id: order.payment_id, razorpay_order_id: order.order_id, razorpay_payment_id: entity.id, razorpay_signature: checkoutSignature(order.order_id, entity.id) }), webhook(`${eventPrefix}_race`, { event: "payment.captured", payload: { payment: { entity } } })]); assert(verifyResult.response.status === 200 && webhookResult.response.status === 200, `race statuses ${verifyResult.response.status}/${webhookResult.response.status}`); const count = await prisma.notifications.count({ where: { redirect_url: `/dashboard/bookings/${booking.id}`, title: "Payment successful" } }); assert(count === 1, `race created ${count} notifications`);
  });
  await test("Y clients cannot issue refunds", async () => { assert((await request(`/api/payments/${primaryOrder.payment_id}/refund`, "POST", clientToken, {})).response.status === 403, "expected 403"); });
  await test("Z administrator full refund is authoritative", async () => { const r = await request(`/api/payments/${primaryOrder.payment_id}/refund`, "POST", adminToken, { amount: 1, reason: "Approved" }); assert(r.response.status === 200 && r.json.data.transaction_status === "REFUNDED", `${r.response.status} ${r.json.message}`); assert(gateway.refunds.at(-1).amount === primaryOrder.amount, "client amount controlled refund"); });
  await test("AA duplicate refund requests do not call Razorpay twice", async () => { const before = gateway.createRefundCalls; const r = await request(`/api/payments/${primaryOrder.payment_id}/refund`, "POST", adminToken, {}); assert(r.response.status === 200 && gateway.createRefundCalls === before, "duplicate refund created"); });
  await test("AB refunded payments cannot create orders or verify as new success", async () => { assert((await createOrder(primary.id)).response.status === 409, "refunded booking accepted order"); const r = await request("/api/payments/verify", "POST", clientToken, { internal_payment_id: primaryOrder.payment_id, razorpay_order_id: primaryOrder.order_id, razorpay_payment_id: primaryEntity.id, razorpay_signature: checkoutSignature(primaryOrder.order_id, primaryEntity.id) }); assert(r.response.status === 409, "refunded payment reverified"); });
  await test("AC admin payment visibility contains provider state but no secrets", async () => { const r = await request("/api/admin/payments", "GET", adminToken); const text = JSON.stringify(r.json); assert(r.response.status === 200 && Array.isArray(r.json.data) && r.json.data.some((p: any) => p.id === primaryOrder.payment_id), "payment absent"); assert(!text.includes(process.env.RAZORPAY_KEY_SECRET!) && !text.includes(process.env.RAZORPAY_WEBHOOK_SECRET!), "secret exposed"); });
  await test("AD authorized reconciliation path can reach captured state", async () => { const booking = await newBooking(); const order = (await createOrder(booking.id)).json.data; const entity = captured(order, "pay_mockreconcile001"); await prisma.payments.update({ where: { id: order.payment_id }, data: { gateway_payment_id: entity.id } }); const r = await request(`/api/payments/${order.payment_id}/reconcile`, "POST", adminToken); assert(r.response.status === 200 && r.json.data.transaction_status === "SUCCESS", `${r.response.status} ${r.json.message}`); });
  await test("AE authorized payments remain processing until capture", async () => { const booking = await newBooking(); const order = (await createOrder(booking.id)).json.data; const id = "pay_mockauthorized1"; const entity = { ...captured(order, id), status: "authorized", captured: false }; gateway.payments.set(id, entity); const r = await request("/api/payments/verify", "POST", clientToken, { internal_payment_id: order.payment_id, razorpay_order_id: order.order_id, razorpay_payment_id: id, razorpay_signature: checkoutSignature(order.order_id, id) }); assert(r.response.status === 202 && r.json.data.transaction_status === "AUTHORIZED", `${r.response.status} ${r.json.message}`); const row = await prisma.sessions.findUnique({ where: { id: booking.id } }); assert(row.payment_status === "PROCESSING" && row.session_status === "CONFIRMED", "authorized state was collapsed"); });
  await test("AF malformed provider order rolls back to a retryable failed attempt", async () => { const booking = await newBooking(); gateway.invalidNextOrder = true; const r = await createOrder(booking.id); assert(r.response.status === 502, `expected 502 got ${r.response.status}`); const payments = await prisma.payments.findMany({ where: { session_id: booking.id } }); assert(payments.length === 1 && payments[0].transaction_status === "FAILED" && !payments[0].gateway_order_id, "invalid provider result persisted"); });

  const passed = results.filter((result) => result.passed).length;
  console.log(`\nPAYMENT TESTS ${passed}/${results.length} passed`);
  if (passed !== results.length) throw new Error(`${results.length - passed} payment tests failed`);
}

main().catch((error) => { console.error(error); process.exitCode = 1; }).finally(async () => {
  try {
    await prisma.payment_webhook_events.deleteMany({ where: { provider_event_id: { startsWith: eventPrefix } } });
    if (createdUserIds.length) await prisma.users.deleteMany({ where: { id: { in: createdUserIds } } });
  } finally {
    if (server) await new Promise<void>((resolve) => server.close(() => resolve()));
    setRazorpayGatewayForTests(null);
    await prisma.$disconnect();
    await pool.end();
  }
});
