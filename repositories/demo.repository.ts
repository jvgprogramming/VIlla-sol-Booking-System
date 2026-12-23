import "server-only";
import { PROPERTY } from "@/lib/booking-scope";
import { sql } from "@/lib/db";
import type { TransactionSql } from "postgres";
import { demoBookings } from "@/data/demo-bookings";
import { BookingError } from "@/validations/booking.schema";

type Session = { id: string; expires_at: Date };

export async function activeSession(id: string) {
  const [session] = await sql<Session[]>`
    select id, expires_at from public.demo_sessions
    where id = ${id} and expires_at > now()
  `;
  return session ?? null;
}

export async function lockSession(tx: TransactionSql, id: string) {
  if (id === PROPERTY) {
    // Account bookings lock the affected row or request instead of the entire resort.
    const [clock] = await tx`select clock_timestamp() as now`;
    return clock.now as Date;
  }
  const [session] = await tx<{ now: Date }[]>`
    select clock_timestamp() as now from public.demo_sessions
    where id = ${id} and expires_at > clock_timestamp() for update
  `;
  if (!session) throw new BookingError("Start a new demo session.");
  return session.now;
}

export async function seed(tx: TransactionSql, id: string, now: Date) {
  const records = demoBookings(id, now);
  await tx`insert into public.bookings ${tx(records.map(r => r.booking))}`;
  await tx`insert into public.booking_addons ${tx(records.flatMap(r => r.lines))}`;
}

// A still-valid Phase 1 cookie can refer to a session created before fixtures existed.
export function ensureSeeded(id: string) {
  return sql.begin(async tx => {
    const now = await lockSession(tx, id);
    const [existing] = await tx`select 1 from public.bookings where demo_session_id = ${id} limit 1`;
    if (!existing) await seed(tx, id, now);
  });
}

export function createSession() {
  return sql.begin(async (tx) => {
    // Serialize the global creation limit across app instances.
    await tx`select pg_advisory_xact_lock(841027)`;
    const [session] = await tx<(Session & { created_at: Date })[]>`
      insert into public.demo_sessions (id)
      select gen_random_uuid()
      where (select count(*) from public.demo_sessions
             where created_at > now() - interval '1 minute') < 30
      returning id, expires_at, created_at
    `;
    if (session) await seed(tx, session.id, session.created_at);
    return session ?? null;
  });
}
