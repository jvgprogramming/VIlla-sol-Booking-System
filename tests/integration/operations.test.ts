import test from "node:test";
import assert from "node:assert/strict";
import { sql } from "@/lib/db";
import { PROPERTY } from "@/lib/booking-scope";
import { shiftDate } from "@/lib/dates";
import { closeDates, closures, createStay, reopen } from "@/repositories/operations";
import { bookings } from "@/repositories/booking-view.repository";
import { transition } from "@/repositories/booking.repository";
import { availability } from "@/services/availability.service";
import { recordActivity } from "@/services/activity.service";
import { activityState } from "@/lib/booking-activity";

test("front desk, payment records, maintenance and visit transitions", async t => {
  const actor = crypto.randomUUID();
  const day = "2091-03-30";
  const after = shiftDate(day, 1);
  const input = { requestId:crypto.randomUUID(), guestName:"Operations Test", guestPhone:"09170000000",
    date:day, source:"phone", paymentMethod:"cash", packageKey:"overnight", guestCount:21 } as const;
  t.after(async () => {
    try {
      await sql`delete from public.bookings where entered_by=${actor}`;
      await sql`delete from villa_private.closures where created_by=${actor}`;
    } finally { await sql.end(); }
  });
  const available = async () => (await availability(PROPERTY, day.slice(0,7),"overnight")).find(d=>d.date===day)?.status;
  const closure = { start:after,end:after,reason:actor };
  await closeDates(actor,closure);
  const block = (await closures(after.slice(0,7))).find(b=>b.reason===actor)!;
  assert.equal(block.end,shiftDate(after,1));
  assert.equal(await available(),"booked");
  await assert.rejects(createStay(actor,input), { code:"23P01" });
  await reopen(actor,block.id);
  assert.equal(await available(),"available");
  const ref = await createStay(actor,input);
  assert.equal(await createStay(actor,input),ref);
  assert.equal(await available(),"booked");
  await assert.rejects(closeDates(actor,closure), { code:"23P01" });
  await assert.rejects(createStay(actor,{...input,requestId:crypto.randomUUID()}), {code:"23P01"});
  const read = async () => (await bookings(PROPERTY,ref))[0];
  const stay = await read();
  assert.equal(stay.status,"confirmed");
  assert.equal(stay.total_amount_centavos,1885000);
  assert.equal((await bookings(PROPERTY,ref,actor)).length,0);
  await assert.rejects(transition(PROPERTY,stay.id,"arrive"));
  await assert.rejects(transition(PROPERTY,stay.id,"noShow"));
  await recordActivity(PROPERTY,{kind:"deposit",id:stay.id,revision:stay.revision,agreed:true});
  const paid = await read();
  assert.equal(activityState(paid).balance,942500);
  await recordActivity(PROPERTY,{kind:"balance",id:stay.id,revision:paid.revision,agreed:true});
  assert.equal(activityState(await read()).balance,0);
  // Exercise current-time transitions inside a rollback so no current dates are reserved.
  const rollback = new Error("rollback test");
  for (const noShow of [false,true]) {
    await assert.rejects(sql.begin(async tx => {
      await tx`update public.bookings set check_in=now()-interval '1 minute',check_out=now()+interval '1 minute'
        where id=${stay.id} and entered_by=${actor}`;
      if (noShow) assert.equal(await transition(PROPERTY,stay.id,"noShow",tx),"cancelled");
      else {
        await assert.rejects(transition(PROPERTY,stay.id,"depart",tx));
        assert.equal(await transition(PROPERTY,stay.id,"arrive",tx),"confirmed");
        await assert.rejects(transition(PROPERTY,stay.id,"cancel",tx));
        assert.equal(await transition(PROPERTY,stay.id,"depart",tx),"completed");
      }
      throw rollback;
    }),rollback);
  }
});
