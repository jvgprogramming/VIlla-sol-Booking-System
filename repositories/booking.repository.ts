import "server-only";
import { PROPERTY, scopeFilter } from "@/lib/booking-scope";
import type { ISql, TransactionSql } from "postgres";
import { sql } from "@/lib/db";
import type { quote } from "@/services/pricing.service";
import { BookingError, type Change, type bookingSchema } from "@/validations/booking.schema";
import { resort } from "@/config/resort.config";
import { localDate } from "@/lib/dates";
import type { deskSchema } from "@/validations/operations";
import { randomInt } from "node:crypto";
import type { z } from "zod";

type Interval = { check_in: Date; check_out: Date };
type Result = { id: string; reference_id: string; status: string; total_amount_centavos: number; downpayment_centavos: number };

export async function blockedIntervals(session: string, start: Date, end: Date) {
  const [row] = await sql<{ now: Date }[]>`select now() as now`;
  const intervals = await sql<Interval[]>`
    select check_in, check_out from public.bookings
    where ${scopeFilter(session)} and status in ('confirmed','completed')
      and check_in < ${end} and check_out > ${start}
    ${session === PROPERTY ? sql`union all select starts_at, ends_at from villa_private.closures
      where released_at is null and starts_at < ${end} and ends_at > ${start}` : sql``}`;
  return { intervals, now: row.now };
}

export async function receiptKey(session: string, id: string) {
  const [row] = await sql<{ receipt_object_key: string }[]>`
    select receipt_object_key from public.bookings where ${scopeFilter(session)} and id = ${id}`;
  const key = row?.receipt_object_key;
  return key === `${session}/${id}.webp` ? key : null;
}

export async function existingRequest(tx: TransactionSql, session: string, request: string, guestId?: string) {
  const [row] = await tx<Result[]>`
    select id, reference_id, status, total_amount_centavos, downpayment_centavos
    from public.bookings where ${scopeFilter(session)} and request_id = ${request}
    ${guestId ? tx`and guest_user_id = ${guestId}` : tx``}`;
  return row;
}

export async function checkSlot(tx: TransactionSql, session: string, slot: Interval, guestId?: string) {
  const [counts] = await tx<{ busy: boolean; limited: boolean }[]>`
    select exists(select 1 from public.bookings where ${scopeFilter(session)}
      and status in ('confirmed','completed') and check_in < ${slot.check_out}
      and check_out > ${slot.check_in}) as busy,
      count(*) filter(where created_at > now() - interval '1 minute'
        and receipt_object_key not like 'sample/%') >= 10
      or (${session !== PROPERTY} and count(*) >= 110) as limited
    from public.bookings where ${scopeFilter(session)}
      ${guestId ? tx`and guest_user_id = ${guestId}` : tx``}`;
  if (counts.busy) throw new BookingError("This stay is already booked.");
  if (counts.limited) throw new BookingError("Too many requests. Try again later.");
}

export async function insertBooking(tx: TransactionSql, session: string, id: string, now: Date,
  input: z.output<typeof bookingSchema | typeof deskSchema>, price: ReturnType<typeof quote>, key: string | null, guestId?: string, actor?: string) {
  const prefix = resort.referencePrefix + "-" + localDate(now).slice(0, 4);
  for (let attempt = 0; attempt < 5; attempt++) {
    const record = {
      ...price.snapshot, id, demo_session_id: session === PROPERTY ? null : session, guest_user_id: guestId ?? null, request_id: input.requestId,
      reference_id: prefix + "-" + (session === PROPERTY ? randomInt(10000000, 100000000) : randomInt(1000, 10000)),
      guest_name: input.guestName, guest_email: input.guestEmail ?? null,
      ...(actor && "source" in input ? { entered_by: actor, source: input.source } : {}), guest_phone: input.guestPhone ?? null,
      special_requests: input.specialRequests ?? null, payment_method: input.paymentMethod, receipt_object_key: key,
    };
    const [row] = await tx<Result[]>`
      insert into public.bookings ${tx(record)}
      on conflict do nothing
      returning id, reference_id, status, total_amount_centavos, downpayment_centavos`;
    if (!row) continue;
    if (price.lines.length) {
      await tx`insert into public.booking_addons ${tx(price.lines.map(line => ({ ...line, booking_id: id })))}`;
    }
    if (actor) await tx`update public.bookings set status='confirmed', approved_at=now() where id=${id}`;
    return row;
  }
  throw new BookingError("Unable to allocate a reference. Please retry.");
}

export async function transition(session: string, id: string, change: Change, db: ISql = sql) {
  if (change === "arrive" || change === "depart" || change === "noShow") {
    const [row] = await db`update public.bookings set updated_at=now(),
      arrived_at=case when ${change}='arrive' then now() else arrived_at end,
      departed_at=case when ${change}='depart' then now() else departed_at end,
      no_show_at=case when ${change}='noShow' then now() else no_show_at end,
      status=${change === "depart" ? "completed" : change === "noShow" ? "cancelled" : "confirmed"}
      where id=${id} and demo_session_id is null and ${session === PROPERTY} and status='confirmed'
      and ((${change}='depart' and arrived_at is not null)
        or (arrived_at is null and check_in <= now() and
          (${change}='noShow' or (${change}='arrive' and now() < check_out))))
      returning status`;
    if (!row) throw new BookingError("This stay is no longer eligible. Refresh and check its schedule.");
    return row.status as string;
  }
  const target = { approve: "confirmed", complete: "completed", cancel: "cancelled" }[change];
  const [row] = await db<{ status: string }[]>`
    update public.bookings set status = ${target},
      approved_at = case when ${change} = 'approve' then now() else approved_at end, updated_at = now()
    where id = ${id} and ${scopeFilter(session)}
      ${session === PROPERTY ? db`` : db`and exists (select 1 from public.demo_sessions where id = ${session} and expires_at > now())`}
      and ((${change} = 'approve' and status = 'pending')
        or (${change} = 'cancel' and arrived_at is null and status in ('pending','confirmed'))
        or (${change} = 'complete' and status = 'confirmed' and arrived_at is null and check_out <= now()))
    returning status`;
  if (!row) throw new BookingError("Booking unavailable or transition no longer allowed.");
  return row.status;
}

export async function clearBookings(tx: TransactionSql, session: string) {
  if (session === PROPERTY) throw new BookingError("Permanent bookings cannot be reset.");
  const rows = await tx<{ id: string; receipt_object_key: string }[]>`
    delete from public.bookings where ${scopeFilter(session)} returning id, receipt_object_key`;
  return rows.filter(row => row.receipt_object_key === `${session}/${row.id}.webp`).map(row => row.receipt_object_key);
}

export async function cancelUpcomingBooking(id: string, guestId: string) {
  const [row] = await sql`
    update public.bookings set status = 'cancelled', updated_at = now()
    where id = ${id} and guest_user_id = ${guestId} and demo_session_id is null
      and status in ('pending','confirmed') and check_in > now()
    returning status`;
  if (!row) throw new BookingError("This booking is no longer available to cancel.");
  return row.status as string;
}
