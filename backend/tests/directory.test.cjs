const { test, before, after } = require("node:test");
const assert = require("node:assert/strict");

process.env.NODE_ENV = "production";
process.env.YOGASPHERE_MODE = "directory";
process.env.RAZORPAY_KEY_ID = "";
process.env.RAZORPAY_KEY_SECRET = "";
process.env.RAZORPAY_WEBHOOK_SECRET = "";

const prisma = {
  $queryRaw: async () => [{ ready: 1 }],
  yoga_styles: { findMany: async () => [{ id: 1, style_name: "Hatha" }] },
};
const db = require.resolve("../dist/src/lib/prisma");
require.cache[db] = { id: db, filename: db, loaded: true, exports: { prisma, pool: { end: async () => {} } } };
const storage = require.resolve("../dist/src/lib/supabase");
require.cache[storage] = { id: storage, filename: storage, loaded: true, exports: { supabase: {} } };
const app = require("../dist/src/server").default;
let server;
let base;

before(async () => {
  server = app.listen(0, "127.0.0.1");
  await new Promise(resolve => server.once("listening", resolve));
  base = "http://127.0.0.1:" + server.address().port;
});
after(async () => {
  server.closeAllConnections();
  await new Promise(resolve => server.close(resolve));
});

test("production directory starts without payment credentials and retains directory APIs", async () => {
  const features = await fetch(base + "/api/features");
  assert.equal(features.status, 200);
  assert.equal(features.headers.get("cache-control"), "no-store");
  assert.deepEqual((await features.json()).data, { mode: "directory" });
  assert.equal((await fetch(base + "/api/ready")).status, 200);
  const catalog = await fetch(base + "/api/catalog/yoga-styles");
  assert.equal(catalog.status, 200);
  assert.deepEqual((await catalog.json()).data, [{ id: 1, style_name: "Hatha" }]);
  assert.equal((await fetch(base + "/api/auth/register", { method: "POST" })).status, 400);
  assert.equal((await fetch(base + "/api/admin/instructors")).status, 401);
});

test("directory mode blocks direct booking, scheduling and payment requests", async () => {
  const id = "11111111-1111-4111-8111-111111111111";
  const disabled = [
    ["POST", "/api/bookings"],
    ["GET", "/api/bookings/me"],
    ["GET", "/api/instructors/me/bookings?limit=50"],
    ["GET", "/api/instructors/" + id + "/booking-slots?date=2099-01-05"],
    ["PUT", "/api/instructors/me/availability"],
    ["POST", "/api/instructors/me/blocked-dates"],
    ["POST", "/api/payments/bookings/" + id + "/order"],
    ["POST", "/api/payments/verify"],
    ["POST", "/api/payments/webhook"],
    ["GET", "/api/admin/bookings"],
    ["GET", "/api/admin/payments"],
  ];
  for (const [method, path] of disabled) {
    const response = await fetch(base + path, { method });
    assert.equal(response.status, 503, method + " " + path);
    assert.equal((await response.json()).success, false);
  }
});
