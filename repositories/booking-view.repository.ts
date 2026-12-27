import "server-only";
import { scopeFilter } from "@/lib/booking-scope";
import { sql } from "@/lib/db";

export type Activity = {
  id: string; kind: "request" | "withdraw" | "decline" | "accept" | "move" | "deposit" | "balance";
  previous_date: string | null; proposed_date: string | null; amount_centavos: number | null;
  note: string | null; created_at: string;
};

export type Booking = {
  id: string; reference_id: string; guest_name: string; guest_email: string | null; source: string;
  arrived_at: Date | null; departed_at: Date | null; no_show_at: Date | null;
  guest_phone: string | null; special_requests: string | null; guest_count: number;
  check_in: Date; check_out: Date; package_name: string; payment_method: string;
  total_amount_centavos: number; downpayment_centavos: number; base_rate_centavos: number;
  status: "confirmed" | "pending" | "cancelled" | "completed";
  can_complete: boolean; upcoming: boolean; package_key: string; revision: string;
  activity: Activity[];
  extras: { name: string; quantity: number; total: number }[];
};

export async function bookings(session: string, reference?: string, guestId?: string) {
  const rows = await sql<Booking[]>`
    select b.id, b.source, b.arrived_at, b.departed_at, b.no_show_at, b.package_key, b.updated_at::text as revision, b.check_in > now() as upcoming,
      coalesce((select json_agg(json_build_object('id', a.id::text, 'kind', a.kind,
        'previous_date', a.previous_date, 'proposed_date', a.proposed_date, 'note', a.note,
        'amount_centavos', a.amount_centavos, 'created_at', a.created_at) order by a.id desc)
        from public.booking_activity a where a.booking_id = b.id), '[]') as activity,
      reference_id, guest_name, guest_email, guest_phone, special_requests,
      guest_count, check_in, check_out, package_name, payment_method, total_amount_centavos,
      downpayment_centavos, base_rate_centavos, status, check_out <= now() as can_complete,
      coalesce((select json_agg(json_build_object('name', addon_name, 'quantity', quantity,
        'total', line_total_centavos) order by addon_key)
        from public.booking_addons where booking_id = b.id), '[]') as extras
    from public.bookings b where ${scopeFilter(session)}
      ${guestId ? sql`and guest_user_id = ${guestId}` : sql``}
      ${reference === undefined ? sql`` : sql`and reference_id = ${reference}`}
    order by (status = 'pending') desc, created_at desc, check_in asc`;
  return Array.from(rows);
}
