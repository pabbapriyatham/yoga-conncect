import type { PoolConfig } from "pg";

export function databaseConfig(env: NodeJS.ProcessEnv): PoolConfig {
  let url: URL;
  try { url = new URL(env.DATABASE_URL || ""); } catch { throw new Error("DATABASE_URL must be a valid PostgreSQL connection URL"); }
  if (!["postgres:", "postgresql:"].includes(url.protocol) || !url.hostname || !url.username || !url.password || !url.pathname.slice(1)) {
    throw new Error("DATABASE_URL requires a PostgreSQL host, username, password and database");
  }
  const local = ["localhost", "127.0.0.1", "[::1]"].includes(url.hostname);
  const mode = env.PGSSLMODE || url.searchParams.get("sslmode") || (local ? "disable" : "verify-full");
  if (!["disable", "require", "verify-ca", "verify-full", "no-verify"].includes(mode)) {
    throw new Error("Unsupported PGSSLMODE; use disable for local PostgreSQL or verify-full for hosted databases");
  }
  if (env.NODE_ENV === "production" && (mode === "disable" || mode === "no-verify")) {
    throw new Error("Production database connections require verified TLS");
  }
  try {
    return {
      host: url.hostname, port: Number(url.port || 5432),
      user: decodeURIComponent(url.username), password: decodeURIComponent(url.password),
      database: decodeURIComponent(url.pathname.slice(1)),
      ssl: mode === "disable" ? false : { rejectUnauthorized: mode !== "no-verify", ...(env.DATABASE_SSL_CA ? { ca: env.DATABASE_SSL_CA.replace(/\\n/g, "\n") } : {}) },
      max: 5, idleTimeoutMillis: 5000, connectionTimeoutMillis: 10000,
    };
  } catch { throw new Error("DATABASE_URL contains invalid URL encoding"); }
}
