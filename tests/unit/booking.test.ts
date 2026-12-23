import test from "node:test";
import assert from "node:assert/strict";
import { quote } from "@/services/pricing.service";
import { demoBookings } from "@/data/demo-bookings";
import { localDate } from "@/lib/dates";

const base = { date: "2028-02-29", packageKey: "day", guestCount: 20 } as const;

test("centavos, capacity and server-derived extras", () => {
  assert.equal(quote(base).total, 1450000);
  const manipulated = { ...base, guestCount: 23, mattress: 2, grill: 1, videoke: 1, total: 1, extraGuest: 0 };
  const price = quote(manipulated);
  assert.equal(price.total, 1805000);
  assert.equal(price.downpayment, 902500);
  assert.equal(price.lines[0].quantity, 3);
  for (const invalid of [{ guestCount: 31 }, { guestCount: 0 }, { mattress: 6 }, { grill: 2 }, { videoke: -1 }, { mattress: 1.5 }, { date: "2027-02-29" }])
    assert.throws(() => quote({ ...base, ...invalid }));
});

test("Manila stays cross midnight and leap day correctly", () => {
  for (const [packageKey, start, end] of [
    ["day", "2028-02-29T00:00", "2028-02-29T09:00"],
    ["overnight", "2028-02-29T11:00", "2028-02-29T23:00"],
    ["full", "2028-02-29T06:00", "2028-03-01T04:00"],
  ] as const) {
    const stay = quote({ ...base, packageKey }).snapshot;
    assert.equal(stay.check_in.toISOString(), start + ":00.000Z");
    assert.equal(stay.check_out.toISOString(), end + ":00.000Z");
  }
  assert.equal(localDate(new Date("2027-12-31T16:00:00Z")), "2028-01-01");
});

test("ten fixtures with coherent line items and no blocking overlaps", () => {
  const rows = demoBookings(crypto.randomUUID(), new Date("2028-01-01T00:00Z"));
  assert.equal(rows.length, 10);
  for (const { booking, lines } of rows) {
    assert.equal(booking.addons_total_centavos, lines.reduce((n, l) => n + l.quantity * l.unit_price_centavos, 0));
  }
  const stays = rows.map(r => r.booking).filter(b => b.approved_at).sort((a,b) => +a.check_in - +b.check_in);
  for (let i = 1; i < stays.length; i++) assert.ok(stays[i-1].check_out <= stays[i].check_in);
});
