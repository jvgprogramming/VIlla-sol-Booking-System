import { sampleReceipt } from "../receipt";
import test from "node:test";
import assert from "node:assert/strict";
import { sql } from "@/lib/db";
import { receiptStorage } from "@/lib/supabase";
import { createSession, ensureSeeded } from "@/repositories/demo.repository";
import { receiptKey } from "@/repositories/booking.repository";
import { dashboard } from "@/repositories/analytics.repository";
import { submit, changeStatus, reset } from "@/services/booking.service";
import { availability } from "@/services/availability.service";
import { receiptBytes, signedPreview, removeReceipts } from "@/services/storage.service";
import { shiftDate, localDate } from "@/lib/dates";
import { BookingError } from "@/validations/booking.schema";
import { bookings } from "@/repositories/booking-view.repository";
import { cleanupExpired } from "@/services/cleanup.service";
import { activeSession } from "@/repositories/demo.repository";
import { uploadReceipt } from "@/services/storage.service";
import sharp from "sharp";

test("isolated demo lifecycle on Supabase", async t => {
  const sessions: string[] = [];
  t.after(async () => {
    try {
      for (const id of sessions) {
        const { data, error } = await receiptStorage().list(id, { limit: 110 });
        if (error) throw new Error("Test storage cleanup unavailable");
        await removeReceipts(data.map(item => id + "/" + item.name));
        await sql`delete from public.demo_sessions where id = ${id}`;
      }
    } finally {
      await sql.end();
    }
  });
  const fresh = async () => {
    const session = await createSession();
    assert.ok(session);
    sessions.push(session.id);
    return session;
  };
  const a = await fresh();
  const b = await fresh();
  await ensureSeeded(a.id);
  const date = shiftDate(localDate(a.created_at), 62);
  const month = date.slice(0,7);
  const input = { requestId: crypto.randomUUID(), guestName: "Test Guest", guestEmail: "guest@example.invalid",
    date, packageKey: "day", guestCount: 22, mattress: 1, paymentMethod: "gcash", detailsConfirmed: true } as const;
  const count = async (id: string) => (await sql`select count(*)::int as n from public.bookings where demo_session_id = ${id}`)[0].n;
  const status = async (key: string) => (await availability(a.id, month, key)).find(d => d.date === date)?.status;
  assert.equal(await count(a.id), 10);
  assert.equal((await dashboard(a.id, month)).pending, 2);
  const file = new File([new Uint8Array(await sampleReceipt())], "test.webp", { type: "image/webp" });
  await assert.rejects(submit(a.id, { ...input, date: "2000-01-01" }, file), BookingError);
  await assert.rejects(receiptBytes(new File(["fake"], "test.png", { type: "image/png" })), BookingError);
  await assert.rejects(receiptBytes(new File([new Uint8Array(2097153)], "large.png", { type: "image/png" })), BookingError);
  const bytes = new Uint8Array(await sampleReceipt());
  for (const format of ["jpeg", "png"] as const) {
    const image = new Uint8Array(await sharp(bytes).toFormat(format).toBuffer());
    const converted = await receiptBytes(new File([image], "demo." + format, { type: "image/" + format }));
    assert.equal((await sharp(converted).metadata()).format, "webp");
  }
  await assert.rejects(receiptBytes(new File([bytes.slice(0, 64)], "truncated.webp", { type: "image/webp" })), BookingError);
  await assert.rejects(receiptBytes(new File([bytes], "fake.png", { type: "image/png" })), BookingError);
  const [first, retry] = await Promise.all([submit(a.id, input, file), submit(a.id, input, file)]);
  assert.equal(first.id, retry.id);
  assert.equal(first.status, "pending");
  assert.equal(first.total_amount_centavos, 1570000);
  assert.equal(first.downpayment_centavos, 785000);
  assert.equal(await count(a.id), 11);
  const [lines] = await sql`
    select sum(line_total_centavos)::int as total from public.booking_addons l
    join public.bookings b on b.id = l.booking_id
    where b.demo_session_id = ${a.id} and b.id = ${first.id}`;
  assert.equal(lines.total, 120000);
  const key = await receiptKey(a.id, first.id);
  assert.ok(key);
  assert.equal(await receiptKey(b.id, first.id), null);
  assert.equal((await bookings(b.id, first.reference_id)).length, 0);
  assert.equal((await bookings(a.id, first.reference_id)).length, 1);
  assert.equal((await bookings(a.id, "unknown")).length, 0);
  const preview = await fetch(await signedPreview(key));
  assert.equal(preview.status, 200);
  await preview.arrayBuffer();
  await assert.rejects(changeStatus(b.id, first.id, "approve"), BookingError);
  const second = await submit(a.id, { ...input, requestId: crypto.randomUUID() }, file);
  assert.equal(await status("day"), "available");
  const ids = [first.id, second.id];
  const results = await Promise.allSettled(ids.map(id => changeStatus(a.id, id, "approve")));
  assert.equal(results.filter(r => r.status === "fulfilled").length, 1);
  const loser = results.find(r => r.status === "rejected");
  assert.ok(loser?.reason instanceof BookingError && loser.reason.message.includes("already covers"));
  const winner = ids[results.findIndex(r => r.status === "fulfilled")];
  assert.equal(await status("day"), "booked");
  assert.equal(await status("full"), "booked");
  assert.equal(await status("overnight"), "available");
  const metrics = await dashboard(a.id, month);
  assert.equal(metrics.booked_centavos, 1570000);
  assert.equal(metrics.confirmed, 1);
  assert.equal(metrics.pending, 3);
  assert.equal(metrics.occupied_days, 1);
  assert.equal(metrics.revenue.length, 6);
  assert.equal(metrics.revenue.at(-1)?.booked_centavos, 1570000);
  await assert.rejects(changeStatus(a.id, winner, "complete"), BookingError);
  await assert.rejects(submit(a.id, { ...input, requestId: crypto.randomUUID() }, file), BookingError);
  assert.equal(await changeStatus(a.id, winner, "cancel"), "cancelled");
  assert.equal(await status("day"), "available");
  assert.equal((await dashboard(a.id, month)).booked_centavos, 0);
  await reset(a.id);
  assert.equal(await count(a.id), 10);
  assert.equal(await count(b.id), 10);
  assert.equal(await receiptKey(a.id, first.id), null);
  assert.equal((await receiptStorage().list(a.id)).data?.length, 0);
  const original = globalThis.fetch;
  let lost = false;
  const mock = t.mock.method(globalThis, "fetch", async (url: RequestInfo | URL, init?: RequestInit) => {
    const response = await original(url, init);
    if (init?.method === "POST" && response.ok && !lost) {
      lost = true;
      return Response.json({ message: "Simulated failed upload" }, { status: 400 });
    }
    return response;
  });
  try {
    await assert.rejects(submit(a.id, input, file), BookingError);
    assert.ok(lost);
  } finally {
    mock.mock.restore();
  }
  assert.equal(await count(a.id), 10);
  assert.equal((await receiptStorage().list(a.id)).data?.length, 0);
  assert.equal(await cleanupExpired(a.id), false);
  await uploadReceipt(a.id + "/" + crypto.randomUUID() + ".webp", await sampleReceipt());
  await sql`update public.demo_sessions set created_at = now() - interval '25 hours',
    expires_at = now() - interval '1 hour' where id = ${a.id}`;
  assert.equal(await activeSession(a.id), null);
  await assert.rejects(reset(a.id), BookingError);
  await assert.rejects(submit(a.id, input, file), BookingError);
  const offline = t.mock.method(globalThis, "fetch", async () => Response.json({}, { status: 400 }));
  try {
    await assert.rejects(cleanupExpired(a.id));
  } finally {
    offline.mock.restore();
  }
  assert.equal(await count(a.id), 10);
  assert.equal(await cleanupExpired(a.id), true);
  assert.equal(await cleanupExpired(a.id), false);
  assert.equal(await count(a.id), 0);
  assert.equal((await receiptStorage().list(a.id)).data?.length, 0);
  assert.equal(await count(b.id), 10);
});
