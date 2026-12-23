import "server-only";
import { z } from "zod";

export function databaseUrl() {
  if (!process.env.DATABASE_URL) throw new Error("DATABASE_URL is missing");
  return z.string().url().regex(/^postgres(ql)?:\/\//).parse(process.env.DATABASE_URL);
}

export function signingKey() {
  return new TextEncoder().encode(z.string().min(32).parse(process.env.DEMO_SESSION_SECRET));
}

export function storageConfig() {
  return {
    url: z.string().url().startsWith("https://").parse(process.env.SUPABASE_URL),
    key: z.string().min(1).parse(process.env.SUPABASE_SECRET_KEY),
  };
}
