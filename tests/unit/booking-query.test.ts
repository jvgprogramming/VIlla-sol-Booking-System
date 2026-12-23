import test from "node:test";
import assert from "node:assert/strict";
import { bookingUrl, defaults, filterBookings, sortBookings, readQuery } from "@/components/admin/booking-query";
import type { Booking } from "@/repositories/booking-view.repository";

test("admin filters round trip without losing the selected month or anchor", () => {
  const original = "https://example.invalid/admin?month=2027-02#list";
  const filters = { q: "Sol & Co", sort: "total", status: "confirmed" };
  const url = bookingUrl(original, filters, 3);
  assert.deepEqual(readQuery(url.searchParams), { ...filters, page: 3 });
  assert.equal(bookingUrl(url.href, defaults, 1).href, original);
});

test("invalid admin URL values fall back to safe defaults", () => {
  for (const page of ["-1", "Infinity", "1.2", "abc", "0"]) {
    const params = new URLSearchParams({ status: "bad", sort: "bad", page });
    assert.deepEqual(readQuery(params), { ...defaults, page: 1 });
  }
});

test("search, status and ordering preserve the original booking priority", () => {
  const rows = [
    { guest_name: "Ana", reference_id: "SOL-12", status: "pending", check_in: new Date(2000), total_amount_centavos: 10 },
    { guest_name: "Mara", reference_id: "SOL-13", status: "confirmed", check_in: new Date(1000), total_amount_centavos: 20 },
  ] as Booking[];
  const [first, second] = rows;
  assert.deepEqual(filterBookings(rows, " ana ", ""), [first]);
  assert.deepEqual(filterBookings(rows, "sol-", "confirmed"), [second]);
  assert.equal(filterBookings(rows, "", ""), rows);
  assert.equal(sortBookings(rows, "priority"), rows);
  for (const sort of ["total", "arrival"]) {
    assert.deepEqual(sortBookings(rows, sort), [second, first]);
  }
  assert.deepEqual(rows, [first, second]);
});
