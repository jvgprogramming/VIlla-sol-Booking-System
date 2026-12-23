import "server-only";
import { resort } from "@/config/resort.config";
import { monthSchema, schedule, shiftDate } from "@/lib/dates";
import { packageKey } from "@/services/pricing.service";
import { blockedIntervals } from "@/repositories/booking.repository";

export async function availability(sessionId: string, month: string, key: string) {
  const first = monthSchema.parse(month) + "-01";
  const selected = packageKey.parse(key);
  const stay = resort.packages.find(p => p.key === selected)!;
  const days = [];
  for (let i = 0; i < 31; i++) {
    const date = shiftDate(first, i);
    if (!date.startsWith(month)) break;
    days.push({ date, ...schedule(date, stay) });
  }
  const { intervals, now } = await blockedIntervals(sessionId, days[0].check_in, days.at(-1)!.check_out);
  return days.map(day => ({
    date: day.date,
    status: day.check_in <= now ? "past" :
      intervals.some(b => b.check_in < day.check_out && day.check_in < b.check_out) ? "booked" : "available",
  }));
}
