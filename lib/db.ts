import "server-only";
import { readFileSync } from "node:fs";
import { join } from "node:path";
import postgres from "postgres";
import { databaseUrl } from "@/config/env";

const pool = globalThis as typeof globalThis & { villaDb?: ReturnType<typeof postgres> };

export function openDatabase() {
  const url = databaseUrl();
  const transactionPool = new URL(url).port === "6543";
  return postgres(url, {
    ssl: { ca: readFileSync(join(process.cwd(), "supabase-ca.crt"), "utf8"), rejectUnauthorized: true },
    prepare: false,
    max: 1,
    ...(transactionPool ? { max_pipeline: 1 } : {}),
    idle_timeout: 20,
    connect_timeout: 8,
  });
}

export const sql = pool.villaDb ??= openDatabase();
