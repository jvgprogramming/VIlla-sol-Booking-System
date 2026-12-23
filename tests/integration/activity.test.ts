import test from "node:test";
import assert from "node:assert/strict";
import { sql } from "@/lib/db";
import { createSession, ensureSeeded } from "@/repositories/demo.repository";
import { bookings } from "@/repositories/booking-view.repository";
import { localDate, shiftDate } from "@/lib/dates";
import { activityState } from "@/lib/booking-activity";
import { recordActivity } from "@/services/activity.service";
import { removeReceipts } from "@/services/storage.service";
import { receiptStorage } from "@/lib/supabase";

test("date changes preserve the original slot and verified payments", async t => {
  const session = await createSession();
  assert.ok(session);
  const id = session.id;
  t.after(async () => {
    try {
      const { data } = await receiptStorage().list(id);
      if (data?.length) await removeReceipts(data.map(item => id + "/" + item.name));
      await sql`delete from public.demo_sessions where id = ${id}`;
    } finally { await sql.end(); }
  });
  await ensureSeeded(id);
  const all = await bookings(id);
  const b = all.find(b => b.status === "confirmed" && b.upcoming)!;
  const other = all.find(r => r.status === "confirmed" && r.id !== b.id)!;
  const reload = async () => (await bookings(id, b.reference_id))[0];
  const date = shiftDate(localDate(b.check_in), 28);
  const deposit = { id: b.id, revision: b.revision, kind: "deposit" as const, agreed: true };
  await assert.rejects(recordActivity(crypto.randomUUID(), deposit));
  await recordActivity(id, deposit);
  await assert.rejects(recordActivity(id, deposit));
  const paid = await reload();
  assert.equal(activityState(paid).paid, b.downpayment_centavos);
  await assert.rejects(recordActivity(id, { id: b.id, revision: paid.revision, kind: "request", date: localDate(other.check_in) }));
  await recordActivity(id, { id: b.id, revision: paid.revision, kind: "request", date });
  const pending = await reload();
  assert.equal(+pending.check_in, +b.check_in);
  assert.equal(activityState(pending).request?.proposed_date, date);
  const accept = () => recordActivity(id, { id: b.id, revision: pending.revision, kind: "accept" });
  const decisions = await Promise.allSettled([accept(), accept()]);
  assert.equal(decisions.filter(result => result.status === "fulfilled").length, 1);
  const moved = await reload();
  assert.equal(localDate(moved.check_in), date);
  assert.equal(moved.status, "confirmed");
  assert.equal(activityState(moved).version, 2);
  await recordActivity(id, { id: b.id, revision: moved.revision, kind: "balance", agreed: true });
  assert.equal(activityState(await reload()).balance, 0);

  for (const kind of ["withdraw", "decline"] as const) {
    const before = await reload();
    await recordActivity(id, { id: b.id, revision: before.revision, kind: "request", date: localDate(b.check_in) });
    const review = await reload();
    await recordActivity(id, { id: b.id, revision: review.revision, kind, note: "Keep the confirmed dates" });
    const unchanged = await reload();
    assert.equal(+unchanged.check_in, +moved.check_in);
    assert.equal(activityState(unchanged).request, undefined);
    assert.equal(activityState(unchanged).version, 2);
    assert.equal(activityState(unchanged).balance, 0);
  }
});
