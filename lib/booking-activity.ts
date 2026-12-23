import type { Booking } from "@/repositories/booking-view.repository";

export function activityState(b: Booking) {
  const changes = b.activity.filter(a => a.proposed_date);
  const payments = b.activity.filter(a => a.amount_centavos);
  const paid = payments.reduce((total, a) => total + (a.amount_centavos ?? 0), 0);
  const movable = b.upcoming && (b.status === "pending" || b.status === "confirmed");
  return {
    changes, payments, paid, movable, balance: b.total_amount_centavos - paid,
    request: movable && changes[0]?.kind === "request" ? changes[0] : undefined,
    version: 1 + changes.filter(a => a.kind === "move" || a.kind === "accept").length,
  };
}
