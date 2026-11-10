import { pool } from "../src/lib/prisma";

// Read-only diagnostic. Never print connection strings or provider error text.
async function main() {
  try {
    if (!pool.options.ssl || typeof pool.options.ssl !== "object" || pool.options.ssl.rejectUnauthorized === false) {
      throw Object.assign(new Error(), { code: "UNVERIFIED_TLS" });
    }
    await pool.query("SELECT 1");
    console.log("Database connection: PASS (verified TLS; SELECT 1)");
  } catch (error: any) {
    const message = String(error?.message || "");
    const reason = error?.code === "UNVERIFIED_TLS" ? "This diagnostic requires verified TLS."
      : /tenant|user.*not found/i.test(message) ? "Provider rejected the tenant/user. Verify DATABASE_URL against the active project's Connect panel."
      : /password authentication/i.test(message) ? "Database authentication rejected. Verify the password in DATABASE_URL."
      : /cert|SSL|TLS/i.test(message) ? "TLS verification failed. Verify the provider CA configuration."
      : "Connection unavailable. Check the configured endpoint, network access and project status.";
    console.error(`Database connection: FAIL. ${reason}`);
    process.exitCode = 1;
  } finally {
    await pool.end();
  }
}

void main();
