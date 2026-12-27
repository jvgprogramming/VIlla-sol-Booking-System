import "server-only";
import { PROPERTY, scopeFilter } from "@/lib/booking-scope";
import { z } from "zod";
import { sql } from "@/lib/db";
import { lockSession } from "@/repositories/demo.repository";
import { resort } from "@/config/resort.config";
import { localDate, schedule } from "@/lib/dates";
import { BookingError } from "@/validations/booking.schema";

const inputSchema = z.object({
  id: z.uuid(), revision: z.string().min(1).max(80),
  kind: z.enum(["request","withdraw","decline","accept","move","deposit","balance"]),
  date: z.iso.date().optional(), note: z.string().trim().max(300).optional(), agreed: z.boolean().optional(),
});
export type ActivityInput = z.input<typeof inputSchema>;

export async function recordActivity(session: string, input: ActivityInput, guestId?: string) {
  const { id, revision, kind, date, note, agreed } = inputSchema.parse(input);
  if (session === PROPERTY && (kind === "request" || kind === "withdraw") && !guestId)
    throw new BookingError("Sign in to manage your stay.");
  try {
    await sql.begin(async tx => {
      const now = await lockSession(tx, session);
      // Serialize decisions and reject stale drags, repeat clicks and stale payment forms.
      const [b] = await tx`select package_key, check_in, status, total_amount_centavos, downpayment_centavos
        from public.bookings where ${scopeFilter(session)} and id=${id}
        ${guestId ? tx`and guest_user_id = ${guestId}` : tx``}
        and updated_at::text=${revision} for update`;
      if (!b) throw new BookingError("Booking changed. Refresh and review its latest details.");
      if (b.status === "cancelled") throw new BookingError("This booking was cancelled.");

      if (kind === "deposit" || kind === "balance") {
        const paid = await tx`select kind from public.booking_activity where booking_id=${id} and amount_centavos is not null`;
        if (!agreed || paid.some(p => p.kind === kind) || (kind === "balance" && (!paid.length || b.status === "pending")))
          throw new BookingError("Check the payment stage and verify the payment first.");
        const amount = kind === "deposit" ? b.downpayment_centavos : b.total_amount_centavos - b.downpayment_centavos;
        await tx`insert into public.booking_activity (booking_id, kind, amount_centavos)
          values (${id}, ${kind}, ${amount})`;
      } else {
        if (b.status === "completed" || b.check_in <= now) throw new BookingError("Only upcoming stays can move.");
        const [latest] = await tx`select kind, proposed_date::text as day from public.booking_activity
          where booking_id=${id} and proposed_date is not null order by id desc limit 1`;
        const requested = latest?.kind === "request";
        const direct = kind === "request" || kind === "move";
        if (direct === requested) throw new BookingError("Review the current date request first.");
        if (kind === "move" && !agreed) throw new BookingError("Confirm guest agreement first.");
        if ((kind === "move" || kind === "decline") && !note) throw new BookingError("Enter a reason.");
        const target = direct ? date : latest.day;
        const previous = localDate(b.check_in);
        const pkg = resort.packages.find(p => p.key === b.package_key);
        if (!pkg || !target || target === previous) throw new BookingError("Choose a different arrival date.");
        if (kind !== "withdraw" && kind !== "decline") {
          const slot = schedule(target, pkg);
          if (slot.check_in <= now) throw new BookingError("Choose a future arrival.");
          const conflict = await tx`select 1 from public.bookings where ${scopeFilter(session)}
            and id<>${id} and status in ('confirmed','completed')
            and check_in < ${slot.check_out} and check_out > ${slot.check_in} limit 1`;
          const closed = session === PROPERTY && (await tx`select 1 from villa_private.closures where released_at is null
            and starts_at < ${slot.check_out} and ends_at > ${slot.check_in} limit 1`).length;
          if (closed || conflict.length) throw new BookingError("That time is booked. The original dates are unchanged.");
          // Keep the current slot until approval. The exclusion constraint guards concurrent approvals.
          if (kind !== "request") await tx`update public.bookings set check_in=${slot.check_in},
            check_out=${slot.check_out} where id=${id} and ${scopeFilter(session)}`;
        }
        await tx`insert into public.booking_activity (booking_id, kind, previous_date, proposed_date, note)
          values (${id}, ${kind}, ${previous}, ${target}, ${note || null})`;
      }
      await tx`update public.bookings set updated_at=clock_timestamp() where id=${id} and ${scopeFilter(session)}`;
    });
  } catch (error) {
    if (error instanceof Error && "code" in error && error.code === "23P01")
      throw new BookingError("That time is booked. The original dates are unchanged.");
    throw error;
  }
}
