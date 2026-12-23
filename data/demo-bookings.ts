import { localDate, shiftDate } from "@/lib/dates";
import { quote } from "@/services/pricing.service";
import { resort } from "@/config/resort.config";

const fixtures = [
  ["Maria Santos", "full", 3, "confirmed", {}],
  ["James Villanueva", "overnight", 6, "confirmed", {}],
  ["Patricia Reyes", "day", 2, "pending", {}],
  ["Carlo Mendoza", "overnight", -8, "completed", { videoke: 1 }],
  ["Angelica Cruz", "full", 12, "confirmed", {}],
  ["Rafael Bautista", "day", -4, "cancelled", { mattress: 2 }],
  ["Nicole Garcia", "overnight", -39, "completed", { videoke: 1 }],
  ["Mark Dela Peña", "full", 9, "pending", { grill: 1, mattress: 1 }],
  ["Camille Flores", "day", -70, "completed", {}],
  ["Miguel Ramos", "full", -102, "completed", {}],
] as const;

export function demoBookings(sessionId: string, now: Date) {
  const today = localDate(now);
  return fixtures.map(([name, packageKey, offset, status, extras], i) => {
    const date = shiftDate(today, offset);
    const { lines, snapshot } = quote({ date, packageKey, guestCount: 10 + i, ...extras });
    const id = crypto.randomUUID();
    const created = new Date(Math.min(now.getTime(), snapshot.check_in.getTime() - 86400000));
    return {
      booking: {
        ...snapshot, id, demo_session_id: sessionId,
        reference_id: `${resort.referencePrefix}-${localDate(created).slice(0, 4)}-${1001 + i}`,
        guest_name: name, guest_email: `guest${i + 1}@example.invalid`,
        payment_method: i % 2 ? "bank_transfer" : "gcash", status,
        receipt_object_key: `sample/${id}.webp`,
        approved_at: status === "confirmed" || status === "completed" ? created : null,
        created_at: created, updated_at: status === "completed" ? snapshot.check_out : created,
      },
      lines: lines.map(line => ({ ...line, booking_id: id })),
    };
  });
}
