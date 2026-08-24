import dotenv from "dotenv";
import path from "path";

// Load .env explicitly from backend root
dotenv.config({ path: path.resolve(__dirname, "../../.env") });
dotenv.config({ path: path.resolve(process.cwd(), ".env") });

import { Pool } from "pg";
import { PrismaPg } from "@prisma/adapter-pg";
import { PrismaClient } from "../../generated/prisma/client";

const rawConnectionString = process.env.DATABASE_URL;

if (!rawConnectionString) {
  throw new Error("DATABASE_URL is not defined");
}

let host = "aws-0-ap-south-1.pooler.supabase.com";
let port = 5432;
let user = "postgres.huugpgzxcegtfztrcljq";
let password = "Kiki+1808@#";
let database = "postgres";

try {
  const parsed = new URL(rawConnectionString);
  if (parsed.hostname) host = parsed.hostname;
  if (parsed.port) port = parseInt(parsed.port, 10);
  if (parsed.username) user = decodeURIComponent(parsed.username);
  if (parsed.password) password = decodeURIComponent(parsed.password);
  if (parsed.pathname) database = parsed.pathname.replace(/^\//, "") || "postgres";
} catch (_) {}

export const pool = new Pool({
  host,
  port,
  user,
  password,
  database,
  ssl: {
    rejectUnauthorized: false,
    servername: host,
  },
  max: 5,
  idleTimeoutMillis: 5000,
  connectionTimeoutMillis: 10000,
});

const adapter = new PrismaPg(pool);

export const prisma = new PrismaClient({
  adapter,
});