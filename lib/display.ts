import { formatInTimeZone } from "date-fns-tz";
import { resort } from "@/config/resort.config";

const currency = new Intl.NumberFormat("en-PH", {
  style: "currency", currency: "PHP", minimumFractionDigits: 0, maximumFractionDigits: 2,
});
export const pesos = (amount: number) => currency.format(amount / 100);
export const manila = (date: Date, pattern = "MMM d, yyyy · h:mm a") =>
  formatInTimeZone(date, resort.timeZone, pattern);
export const monthTitle = (month: string) => manila(new Date(month + "-01T00:00Z"), "MMMM yyyy");
export function moveMonth(month: string, delta: number) {
  const date = new Date(month + "-01T00:00Z");
  date.setUTCMonth(date.getUTCMonth() + delta);
  return date.toISOString().slice(0, 7);
}
