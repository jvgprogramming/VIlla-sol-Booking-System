import test from "node:test";
import assert from "node:assert/strict";
import { blockSchema, deskSchema } from "@/validations/operations";
import { bookingSchema } from "@/validations/booking.schema";

test("manual stays require a valid contact and use configured rates", () => {
  const input = { requestId:crypto.randomUUID(), guestName:"Desk Test", source:"walk-in",
    paymentMethod:"cash",date:"2028-02-29",guestCount:2,packageKey:"day" };
  assert.equal(deskSchema.safeParse(input).success,false);
  assert.equal(deskSchema.safeParse({...input,guestPhone:"123"}).success,false);
  const guest = {...input,guestEmail:"guest@example.org",total:0,entered_by:"wrong"};
  const parsed = deskSchema.parse(guest);
  assert.equal("total" in parsed || "entered_by" in parsed,false);
  assert.equal(bookingSchema.safeParse({...guest,detailsConfirmed:true}).success,false);
  assert.equal(deskSchema.safeParse({...guest,guestCount:31}).success,false);
});

test("maintenance dates allow a single day and reject invalid ranges", () => {
  const day = { start:"2028-02-29",end:"2028-02-29",reason:"Repairs" };
  assert.ok(blockSchema.safeParse(day).success);
  for (const change of [{reason:" "},{end:"2028-02-28"},{start:"2028-02-30"}])
    assert.equal(blockSchema.safeParse({...day,...change}).success,false);
});
