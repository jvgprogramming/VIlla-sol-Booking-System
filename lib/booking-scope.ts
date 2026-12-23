import "server-only";
import { sql } from "@/lib/db";

// Only server code selects this scope. Visitor IDs are always UUIDs.
export const PROPERTY = "property";
export function scopeFilter(scope: string) {
  return scope === PROPERTY ? sql`demo_session_id is null` : sql`demo_session_id = ${scope}`;
}

export function demoMode() {
  return process.env.BOOKING_MODE === "demo";
}
