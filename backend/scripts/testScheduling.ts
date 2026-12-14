import "dotenv/config";
import bcrypt from "bcrypt";
import { randomUUID } from "node:crypto";
import { assertDedicatedTestDatabase } from "../src/utils/testDatabaseSafety";

assertDedicatedTestDatabase(process.env);
process.env.DATABASE_URL = process.env.TEST_DATABASE_URL;

const { prisma, pool } = require("../src/lib/prisma");

type Result = { name: string; passed: boolean; error?: string };
const results: Result[] = [];
const createdUserIds: string[] = [];
let server: any;
let baseUrl = "";

function assert(condition: unknown, message: string): asserts condition {
  if (!condition) throw new Error(message);
}

async function test(name: string, fn: () => Promise<void>) {
  try {
    await fn();
    results.push({ name, passed: true });
    console.log(`PASS ${name}`);
  } catch (error: any) {
    results.push({ name, passed: false, error: error.message });
    console.error(`FAIL ${name}: ${error.message}`);
  }
}

async function request(path: string, method = "GET", token?: string, body?: unknown) {
  const response = await fetch(`${baseUrl}${path}`, {
    method,
    headers: {
      ...(token ? { Authorization: `Bearer ${token}` } : {}),
      ...(body !== undefined ? { "Content-Type": "application/json" } : {}),
    },
    body: body === undefined ? undefined : JSON.stringify(body),
  });
  const json = await response.json() as any;
  return { response, json };
}

async function login(email: string) {
  const { response, json } = await request("/api/auth/login", "POST", undefined, { email, password: "SecurePassword123!" });
  assert(response.status === 200, `login failed: ${response.status} ${json.message}`);
  return json.token as string;
}

async function setSchedule(token: string, timezone: string, duration = 60, notice = 0) {
  const { response, json } = await request("/api/instructors/me", "PATCH", token, {
    timezone,
    session_duration_minutes: duration,
    minimum_booking_notice: notice,
  });
  assert(response.status === 200, `schedule profile update failed: ${response.status} ${json.message}`);
}

async function book(token: string, instructorId: string, date: string, startTime: string, extra: Record<string, unknown> = {}) {
  return request("/api/bookings", "POST", token, {
    instructor_id: instructorId,
    session_date: date,
    start_time: startTime,
    ...extra,
  });
}

async function main() {
  const app = require("../src/server").default;
  server = app.listen(0, "127.0.0.1");
  await new Promise<void>((resolve) => server.once("listening", resolve));
  baseUrl = `http://127.0.0.1:${server.address().port}`;

  const suffix = randomUUID();
  const passwordHash = await bcrypt.hash("SecurePassword123!", 4);
  const instructorUser = await prisma.users.create({
    data: { full_name: "Timezone Instructor", email: `tz-instructor-${suffix}@example.test`, password_hash: passwordHash, role: "INSTRUCTOR", account_status: "ACTIVE" },
  });
  createdUserIds.push(instructorUser.id);
  const instructor = await prisma.instructors.create({
    data: { user_id: instructorUser.id, profile_status: "PUBLISHED", accepting_new_clients: true, hourly_rate: 1200, timezone: "Europe/Paris", availability_timezone_confirmed: true, session_duration_minutes: 60, minimum_booking_notice: 0 },
  });
  await prisma.availability.createMany({
    data: Array.from({ length: 7 }, (_, day) => ({ instructor_id: instructor.id, day_of_week: day, start_time: new Date("1970-01-01T00:00:00Z"), end_time: new Date("1970-01-01T23:59:00Z"), is_available: true })),
  });

  async function createClient(label: string) {
    const user = await prisma.users.create({ data: { full_name: label, email: `${label.toLowerCase().replace(/\s/g, "-")}-${suffix}@example.test`, password_hash: passwordHash, role: "CLIENT", account_status: "ACTIVE" } });
    createdUserIds.push(user.id);
    return login(user.email);
  }

  const instructorToken = await login(instructorUser.email);
  const clientToken = await createClient("Timezone Client");
  const concurrentToken = await createClient("Concurrency Client");

  await test("A Europe/Paris winter persists the correct UTC instant", async () => {
    await setSchedule(instructorToken, "Europe/Paris");
    const { response, json } = await book(clientToken, instructor.id, "2027-01-11", "09:00");
    assert(response.status === 201, `${response.status} ${json.message}`);
    const row = await prisma.sessions.findUnique({ where: { id: json.data.id } });
    assert(row.start_at?.toISOString() === "2027-01-11T08:00:00.000Z", `stored ${row.start_at?.toISOString()}`);
  });

  await test("B Europe/Paris summer persists the correct UTC instant", async () => {
    const { response, json } = await book(clientToken, instructor.id, "2027-07-12", "09:00");
    assert(response.status === 201, `${response.status} ${json.message}`);
    const row = await prisma.sessions.findUnique({ where: { id: json.data.id } });
    assert(row.start_at?.toISOString() === "2027-07-12T07:00:00.000Z", `stored ${row.start_at?.toISOString()}`);
  });

  await test("C Europe/Paris spring DST nonexistent local time is rejected", async () => {
    const { response, json } = await book(clientToken, instructor.id, "2027-03-28", "02:30");
    assert(response.status === 400 && /does not exist/i.test(json.message), `${response.status} ${json.message}`);
  });

  await test("D Europe/Paris fall DST ambiguous local time requires disambiguation", async () => {
    const rejected = await book(clientToken, instructor.id, "2027-10-31", "02:30");
    assert(rejected.response.status === 400 && /ambiguous/i.test(rejected.json.message), `${rejected.response.status} ${rejected.json.message}`);
    const accepted = await book(clientToken, instructor.id, "2027-10-31", "02:30", { disambiguation: "earlier" });
    assert(accepted.response.status === 201, `${accepted.response.status} ${accepted.json.message}`);
    assert(accepted.json.data.start_at === "2027-10-31T00:30:00.000Z", `returned ${accepted.json.data.start_at}`);
  });

  await test("E Asia/Kolkata conversion is date-specific and correct", async () => {
    await setSchedule(instructorToken, "Asia/Kolkata");
    const { response, json } = await book(clientToken, instructor.id, "2027-01-13", "09:00");
    assert(response.status === 201, `${response.status} ${json.message}`);
    assert(json.data.start_at === "2027-01-13T03:30:00.000Z", `returned ${json.data.start_at}`);
  });

  await test("F America/New_York conversion is correct", async () => {
    await setSchedule(instructorToken, "America/New_York");
    const { response, json } = await book(clientToken, instructor.id, "2027-01-14", "09:00");
    assert(response.status === 201, `${response.status} ${json.message}`);
    assert(json.data.start_at === "2027-01-14T14:00:00.000Z", `returned ${json.data.start_at}`);
  });

  await test("G Australia/Sydney conversion crosses the UTC date correctly", async () => {
    await setSchedule(instructorToken, "Australia/Sydney");
    const { response, json } = await book(clientToken, instructor.id, "2027-01-15", "09:00");
    assert(response.status === 201, `${response.status} ${json.message}`);
    assert(json.data.start_at === "2027-01-14T22:00:00.000Z", `returned ${json.data.start_at}`);
  });

  await test("H invalid instructor timezone is rejected by the API", async () => {
    const { response, json } = await request("/api/instructors/me", "PATCH", instructorToken, { timezone: "GMT+5:30" });
    assert(response.status === 400 && /IANA/i.test(json.message), `${response.status} ${json.message}`);
  });

  await test("H2 client cannot override the instructor timezone", async () => {
    const { response, json } = await book(clientToken, instructor.id, "2027-01-16", "09:00", { timezone: "Asia/Kolkata" });
    assert(response.status === 400 && /match the instructor/i.test(json.message), `${response.status} ${json.message}`);
  });

  await test("I past booking is rejected using the resolved instant", async () => {
    await setSchedule(instructorToken, "Europe/Paris");
    const { response, json } = await book(clientToken, instructor.id, "2026-09-21", "09:00");
    assert(response.status === 400 && /future/i.test(json.message), `${response.status} ${json.message}`);
  });

  await test("J minimum notice compares actual UTC instants", async () => {
    await setSchedule(instructorToken, "Europe/Paris", 60, 240);
    const near = new Date(Date.now() + 24 * 60 * 60 * 1000).toISOString().slice(0, 10);
    const { response, json } = await book(clientToken, instructor.id, near, "12:00");
    assert(response.status === 400 && /advance notice/i.test(json.message), `${response.status} ${json.message}`);
    await setSchedule(instructorToken, "Europe/Paris", 60, 0);
  });

  await test("K booking crossing instructor-local midnight is rejected", async () => {
    await setSchedule(instructorToken, "Europe/Paris", 120, 0);
    const { response, json } = await book(clientToken, instructor.id, "2027-02-06", "23:00");
    assert(response.status === 400 && /cross midnight/i.test(json.message), `${response.status} ${json.message}`);
    await setSchedule(instructorToken, "Europe/Paris", 60, 0);
  });

  let durationBookingId = "";
  await test("L authoritative duration rejects manipulation and derives endAt", async () => {
    const tampered = await book(clientToken, instructor.id, "2027-02-01", "09:00", { duration_minutes: 30 });
    assert(tampered.response.status === 400, `tampered duration returned ${tampered.response.status}`);
    const valid = await book(clientToken, instructor.id, "2027-02-01", "09:00");
    assert(valid.response.status === 201, `${valid.response.status} ${valid.json.message}`);
    durationBookingId = valid.json.data.id;
    const row = await prisma.sessions.findUnique({ where: { id: durationBookingId } });
    assert(row.end_at.getTime() - row.start_at.getTime() === 3_600_000, "persisted duration was not 60 minutes");
  });

  await test("M rescheduling resolves and stores a new canonical UTC window atomically", async () => {
    const created = await book(clientToken, instructor.id, "2027-02-02", "09:00");
    assert(created.response.status === 201, `${created.response.status} ${created.json.message}`);
    const moved = await request(`/api/bookings/${created.json.data.id}/reschedule`, "POST", clientToken, { new_session_date: "2027-02-03", new_start_time: "10:00", timezone: "Europe/Paris" });
    assert(moved.response.status === 200, `${moved.response.status} ${moved.json.message}`);
    const row = await prisma.sessions.findUnique({ where: { id: created.json.data.id } });
    assert(row.start_at.toISOString() === "2027-02-03T09:00:00.000Z", `stored ${row.start_at.toISOString()}`);
  });

  await test("N blocked instructor-local date rejects booking", async () => {
    const blocked = await request("/api/instructors/me/blocked-dates", "POST", instructorToken, { date: "2027-02-04", reason: "Personal holiday" });
    assert(blocked.response.status === 201, `${blocked.response.status} ${blocked.json.message}`);
    const attempt = await book(clientToken, instructor.id, "2027-02-04", "09:00");
    assert(attempt.response.status === 400 && /unavailable/i.test(attempt.json.message), `${attempt.response.status} ${attempt.json.message}`);
  });

  await test("N2 client cannot modify instructor blocked dates", async () => {
    const { response } = await request("/api/instructors/me/blocked-dates", "POST", clientToken, { date: "2027-02-07" });
    assert(response.status === 403, `client received ${response.status}`);
  });

  await test("O simultaneous bookings serialize to one success and one conflict", async () => {
    const payload = { instructor_id: instructor.id, session_date: "2027-02-05", start_time: "10:00", timezone: "Europe/Paris" };
    const slotsPath = `/api/instructors/${instructor.id}/booking-slots?date=${payload.session_date}`;
    const before = await request(slotsPath);
    assert(before.response.status === 200 && before.json.data.slots.some(slot => slot.start_time === "10:00:00"), "the free slot is missing from the public list");
    const [a, b] = await Promise.all([
      request("/api/bookings", "POST", clientToken, payload),
      request("/api/bookings", "POST", concurrentToken, payload),
    ]);
    const statuses = [a.response.status, b.response.status];
    const count = await prisma.sessions.count({ where: { instructor_id: instructor.id, start_at: new Date("2027-02-05T09:00:00.000Z") } });
    console.log(`SCHEDULING_CONCURRENCY attempts=2 successes=${statuses.filter((s) => s === 201).length} conflicts=${statuses.filter((s) => s === 409).length} final_rows=${count}`);
    assert(statuses.filter((s) => s === 201).length === 1 && statuses.filter((s) => s === 409).length === 1 && count === 1, `statuses=${statuses.join(",")} rows=${count}`);
    const after = await request(slotsPath);
    assert(after.response.status === 200 && !after.json.data.slots.some(slot => slot.start_time === "10:00:00"), "the occupied slot remained on the public list");
  });

  await test("P API returns canonical UTC ISO instants", async () => {
    const row = await prisma.sessions.findUnique({ where: { id: durationBookingId } });
    const detail = await request(`/api/bookings/${durationBookingId}`, "GET", clientToken);
    assert(detail.response.status === 200, `${detail.response.status} ${detail.json.message}`);
    assert(detail.json.data.start_at === row.start_at.toISOString() && /Z$/.test(detail.json.data.start_at), "response did not preserve canonical UTC ISO");
  });

  await test("Q API instant renders back to the instructor local time", async () => {
    const detail = await request(`/api/bookings/${durationBookingId}`, "GET", clientToken);
    const rendered = new Intl.DateTimeFormat("en-GB", { timeZone: detail.json.data.timezone, hour: "2-digit", minute: "2-digit", hourCycle: "h23" }).format(new Date(detail.json.data.start_at));
    assert(rendered === "09:00", `rendered ${rendered}`);
  });

  await test("R the same API instant renders correctly in a client timezone", async () => {
    const detail = await request(`/api/bookings/${durationBookingId}`, "GET", clientToken);
    const rendered = new Intl.DateTimeFormat("en-GB", { timeZone: "Asia/Kolkata", hour: "2-digit", minute: "2-digit", hourCycle: "h23" }).format(new Date(detail.json.data.start_at));
    assert(rendered === "13:30", `rendered ${rendered}`);
  });
}

main().catch((error) => {
  console.error(error);
  process.exitCode = 1;
}).finally(async () => {
  try {
    if (createdUserIds.length) await prisma.users.deleteMany({ where: { id: { in: createdUserIds } } });
  } finally {
    if (server) await new Promise<void>((resolve) => server.close(() => resolve()));
    await prisma.$disconnect();
    await pool.end();
  }
  const passed = results.filter((result) => result.passed).length;
  console.log(`TIMEZONE TESTS ${passed}/${results.length} passed`);
  if (passed !== results.length) {
    for (const result of results.filter((item) => !item.passed)) console.error(`${result.name}: ${result.error}`);
    process.exitCode = 1;
  }
});
