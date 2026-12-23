import { formatInTimeZone, fromZonedTime } from "date-fns-tz";
import { resort } from "@/config/resort.config";
import { z } from "zod";

export const monthSchema = z.string().regex(/^[1-9]\d{3}-(0[1-9]|1[0-2])$/);
export const localDate = (date: Date) => formatInTimeZone(date, resort.timeZone, "yyyy-MM-dd");

export function shiftDate(date: string, days: number) {
  const value = new Date(date + "T00:00:00Z");
  value.setUTCDate(value.getUTCDate() + days);
  return value.toISOString().slice(0, 10);
}

export function schedule(day: string, stay: typeof resort.packages[number]) {
  const at = (date: string, time: string) => fromZonedTime(date + "T" + time, resort.timeZone);
  return {
    check_in: at(day, stay.start),
    check_out: at(shiftDate(day, stay.nights), stay.end),
  };
}
