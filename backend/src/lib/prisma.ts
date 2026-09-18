import dotenv from "dotenv";
import path from "path";

// Resolve the same backend root in source (src/lib) and compiled (dist/src/lib).
const compiled = path.basename(path.resolve(__dirname, "../..")) === "dist";
const backendRoot = path.resolve(__dirname, compiled ? "../../.." : "../..");
dotenv.config({ path: path.join(backendRoot, ".env"), quiet: true });

import { Pool } from "pg";
import { PrismaPg } from "@prisma/adapter-pg";
import { PrismaClient } from "../../generated/prisma/client";

import { databaseConfig } from "./databaseConfig";

export const pool = new Pool(databaseConfig(process.env));

const adapter = new PrismaPg(pool);

export const prisma = new PrismaClient({
  adapter,
});
