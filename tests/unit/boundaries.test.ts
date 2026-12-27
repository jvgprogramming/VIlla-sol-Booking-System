import test from "node:test";
import assert from "node:assert/strict";
import { formatMobile } from "@/lib/guest-contact";
import { quote } from "@/services/pricing.service";
import { bookingSchema } from "@/validations/booking.schema";
import { moveMonth } from "@/lib/display";
import { monthSchema, localDate } from "@/lib/dates";

test("year rollover, configured rates and the maximum guest count", () => {
  assert.equal(moveMonth("2027-01",-1),"2026-12");
  assert.equal(moveMonth("2026-12",1),"2027-01");
  for (const invalid of ["2027-13","2027-00","2027-1","2027-02-01"]) assert.equal(monthSchema.safeParse(invalid).success,false);
  for (const [packageKey,rate] of [["day",1450000],["overnight",1850000],["full",2200000]] as const) {
    const stay = quote({ packageKey, date: "2026-12-31", guestCount: 30 });
    assert.equal(stay.total,rate + 350000);
    assert.equal(localDate(stay.snapshot.check_out),packageKey === "day" ? "2026-12-31" : "2027-01-01");
  }
});

test("browser totals and session fields are discarded and demo contact rules enforced", () => {
  const draft = {
    date: "2028-12-01", packageKey: "full", guestCount: 21, requestId: crypto.randomUUID(),
    guestName: "Demo Guest", guestEmail: "demo@example.invalid", paymentMethod: "gcash", detailsConfirmed: true,
    demo_session_id: crypto.randomUUID(), total_amount_centavos: 1, extraGuest: 0,
  };
  const parsed = bookingSchema.parse(draft);
  for (const key of ["demo_session_id","total_amount_centavos","extraGuest"]) assert.ok(!(key in parsed));
  assert.equal(quote(parsed).total,2235000);
  for (const guestEmail of ["demo@google.com", "demo+stay@gmail.com", "test@example.org"]) {
    assert.equal(bookingSchema.parse({ ...draft, guestEmail }).guestEmail, guestEmail);
  }
  for (const guestPhone of ["09000000000", "0900 000 0000", "+63 900-000-0000"]) {
    assert.equal(bookingSchema.parse({ ...draft, guestPhone }).guestPhone, "0900 000 0000");
  }
  assert.equal(formatMobile("0900a000000012"), "0900 000 0000");
  assert.equal(formatMobile("+63 900 000 0000"), "0900 000 0000");
  for (const overrides of [{ guestEmail: "test@example" }, { guestPhone: "090000000000" }, { guestPhone: "08000000000" },{ detailsConfirmed: false },{ guestPhone: "123" },
    { guestCount: 30.5 },{ requestId: "bad" },{ paymentMethod: "cash" },{ packageKey: "unknown" }])
    assert.equal(bookingSchema.safeParse({ ...draft, ...overrides }).success, false);
});
