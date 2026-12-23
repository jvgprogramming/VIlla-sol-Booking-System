import type { Booking } from "@/repositories/booking-view.repository";

export const pageSize = 25;
export const defaults = { q: "", status: "", sort: "priority" };
export type Filters = typeof defaults;

export function readQuery(params: Pick<URLSearchParams, "get">) {
  const status = params.get("status") ?? "";
  const sort = params.get("sort");
  const page = Number(params.get("page"));
  return {
    q: params.get("q") ?? "",
    status: ["pending", "confirmed", "completed", "cancelled"].includes(status) ? status : "",
    sort: sort === "arrival" || sort === "total" ? sort : defaults.sort,
    page: Number.isSafeInteger(page) && page > 0 ? page : 1,
  };
}

export function bookingUrl(href: string, filters: Filters, page: number) {
  const url = new URL(href);
  // Preserve month, unrelated parameters and the current anchor.
  for (const key of ["q", "status", "sort"] as const) {
    if (filters[key] === defaults[key]) url.searchParams.delete(key);
    else url.searchParams.set(key, filters[key]);
  }
  if (page > 1) url.searchParams.set("page", String(page));
  else url.searchParams.delete("page");
  return url;
}

export function filterBookings(rows: Booking[], q: string, status: string) {
  const term = q.trim().toLowerCase();
  if (!term && !status) return rows;
  return rows.filter(b => (!status || b.status === status) &&
    (!term || (b.guest_name + " " + b.reference_id).toLowerCase().includes(term)));
}

export function sortBookings(matches: Booking[], sort: string) {
  // Copy only for non-default ordering. The source may be the original server array.
  if (sort === "arrival") return matches.slice().sort((a,b) => +a.check_in - +b.check_in);
  if (sort === "total") return matches.slice().sort((a,b) => b.total_amount_centavos - a.total_amount_centavos);
  return matches;
}
