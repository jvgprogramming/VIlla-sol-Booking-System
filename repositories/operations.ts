import "server-only";
import type { TransactionSql } from "postgres";
import { sql } from "@/lib/db";
import { PROPERTY } from "@/lib/booking-scope";
import { quote } from "@/services/pricing.service";
import { BookingError } from "@/validations/booking.schema";
import { blockSchema, deskSchema, type DeskInput, type BlockInput } from "@/validations/operations";
import { localDate, shiftDate } from "@/lib/dates";
import { fromZonedTime } from "date-fns-tz";
import { resort } from "@/config/resort.config";
import { insertBooking } from "./booking.repository";

export async function createStay(actor: string, data: DeskInput) {
  const input = deskSchema.parse(data);
  const price = quote(input);
  return sql.begin(async tx => {
    await tx`select pg_advisory_xact_lock(hashtextextended(${actor}, 0))`;
    const [previous] = await tx`select reference_id from public.bookings
      where entered_by=${actor} and request_id=${input.requestId}`;
    if (previous) return previous.reference_id as string;
    const [{ now }] = await tx`select clock_timestamp() as now`;
    if (price.snapshot.check_out <= now || input.date < localDate(now))
      throw new BookingError("Choose a stay that has not ended and starts today or later.");
    const row = await insertBooking(tx, PROPERTY, crypto.randomUUID(), now, input, price, null, undefined, actor);
    return row.reference_id;
  });
}

export type Block = { id: string; start: string; end: string; reason: string };
export async function closures(month?: string) {
  const start = month ? fromZonedTime(month + "-01T00:00", resort.timeZone) : null;
  return Array.from(await sql<Block[]>`select id, reason,
    (starts_at at time zone 'Asia/Manila')::date::text as start,
    (ends_at at time zone 'Asia/Manila')::date::text as end
    from villa_private.closures where released_at is null
    ${start ? sql`and ends_at > ${start} and starts_at < ((${start}::timestamptz at time zone 'Asia/Manila' + interval '1 month') at time zone 'Asia/Manila')` : sql`and ends_at > now()`}
    order by starts_at`);
}

export async function closeDates(actor: string, data: BlockInput) {
  const { start, end, reason } = blockSchema.parse(data);
  if (start < localDate(new Date())) throw new BookingError("Choose today or a later date.");
  const midnight = (day: string) => fromZonedTime(day + "T00:00", resort.timeZone);
  await sql`insert into villa_private.closures (starts_at,ends_at,reason,created_by)
    values (${midnight(start)},${midnight(shiftDate(end,1))},${reason},${actor})`;
}

export async function reopen(actor: string, id: string) {
  const [row] = await sql`update villa_private.closures set released_by=${actor},released_at=now()
    where id=${id} and released_at is null and ends_at > now() returning id`;
  if (!row) throw new BookingError("This block is no longer active.");
}

export async function requestAccess(userId: string) {
  await sql`insert into villa_private.staff_requests (user_id)
    select ${userId}::uuid where not exists (select 1 from villa_private.team where user_id=${userId})
    on conflict (user_id) do update set requested_at=now(),decision=null,decided_at=null,decided_by=null
    where staff_requests.decision is not null`;
}

export async function pendingAccess(id: string) {
  return !!(await sql`select 1 from villa_private.staff_requests where user_id=${id} and decision is null`).length;
}

export async function pendingStaffCount() {
  const [row] = await sql`select count(*)::int as count from villa_private.staff_requests r
    where decision is null and not exists(select 1 from villa_private.team t where t.user_id=r.user_id)`;
  return row.count as number;
}

export async function teamList() {
  return Array.from(await sql<{ id:string; email:string; name:string|null; role:"pending"|"owner"|"staff" }[]>`
    select u.id,u.email,u.raw_user_meta_data->>'full_name' as name,coalesce(t.role,'pending') as role
    from auth.users u left join villa_private.team t on t.user_id=u.id
    left join villa_private.staff_requests r on r.user_id=u.id
    where u.deleted_at is null and (t.role is not null or (r.user_id is not null and r.decision is null))
    order by t.role nulls first,r.requested_at desc`);
}

export async function reviewStaff(actor: string, target: string, decision: "approve"|"decline"|"revoke") {
  await sql.begin(tx => decideStaffRequest(tx, actor, target, decision));
}

export async function decideStaffRequest(tx: TransactionSql, actor: string, target: string, decision: "approve"|"decline"|"revoke") {
  await tx`select pg_advisory_xact_lock(841028)`;
  const [owner] = await tx`select 1 from villa_private.team where user_id=${actor} and role='owner' for update`;
  if (!owner || actor === target) throw new BookingError("Only an owner can manage other staff.");
  if (decision === "revoke") {
    const [removed] = await tx`delete from villa_private.team where user_id=${target} and role='staff' returning user_id`;
    if (!removed) throw new BookingError("Staff access has already changed.");
    await tx`update villa_private.staff_requests set decision='revoked',decided_by=${actor},decided_at=now() where user_id=${target}`;
    return;
  }
  const [row] = await tx`update villa_private.staff_requests set decision=${decision === "approve" ? "approved" : "declined"},
    decided_by=${actor},decided_at=now() where user_id=${target} and decision is null
    and not exists(select 1 from villa_private.team where user_id=${target})
    and exists(select 1 from auth.users where id=${target} and deleted_at is null and email_confirmed_at is not null)
    returning user_id`;
  if (!row) throw new BookingError("This request is no longer pending.");
  if (decision === "approve") await tx`insert into villa_private.team(user_id,role) values(${target},'staff')`;
}
