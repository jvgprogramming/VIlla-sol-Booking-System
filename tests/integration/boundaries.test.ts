import test from "node:test";
import assert from "node:assert/strict";
import { openDatabase, sql } from "@/lib/db";
import { dashboard } from "@/repositories/analytics.repository";
import { transition, checkSlot } from "@/repositories/booking.repository";
import { changeStatus } from "@/services/booking.service";
import { BookingError } from "@/validations/booking.schema";

test("independent connections, adjacent stays and Manila month accounting", async t => {
  const other = openDatabase();
  const [{ id }] = await sql<{ id: string }[]>`insert into public.demo_sessions default values returning id`;
  t.after(async () => {
    try {
      await sql`delete from public.demo_sessions where id = ${id}`;
    } finally {
      await Promise.all([other.end(), sql.end()]);
    }
  });
  const fixture = (n: number, start: string, end: string, status = "pending") => ({
    demo_session_id: id, id: crypto.randomUUID(), guest_name: "Boundary Guest",
    guest_email: "boundary@example.invalid", guest_count: 10, package_key: "day",
    package_name: "Boundary fixture", payment_method: "gcash",
    reference_id: "TEST-" + n, status, receipt_object_key: "sample/" + crypto.randomUUID() + ".webp",
    base_rate_centavos: 100001, check_in: new Date(start + "+08:00"), check_out: new Date(end + "+08:00"),
    approved_at: status === "confirmed" ? new Date("2024-01-01T00:00Z") : null,
  });
  const records = [
    fixture(1,"2024-01-31T22:00","2024-02-01T06:00","confirmed"),
    fixture(2,"2024-02-01T06:00","2024-02-02T00:00","confirmed"),
    fixture(3,"2024-02-02T08:00","2024-02-02T17:00","cancelled"),
    fixture(4,"2024-02-29T20:00","2024-03-01T01:00"),
    fixture(5,"2024-02-29T21:00","2024-03-01T00:00"),
  ];
  await sql`insert into public.bookings ${sql(records)}`;
  const [odd] = await sql`select downpayment_centavos from public.bookings where demo_session_id = ${id} limit 1`;
  assert.equal(odd.downpayment_centavos, 50001);
  const before = await dashboard(id, "2024-02");
  assert.equal(before.days, 29);
  assert.equal(before.occupied_days, 1);
  assert.equal(before.booked_centavos, 100001);
  assert.equal(before.pending, 2);
  assert.deepEqual(before.revenue.map(r => r.booked_centavos), [0,0,0,0,100001,100001]);
  assert.equal(await changeStatus(id, records[1].id, "complete"), "completed");
  await assert.rejects(changeStatus(id, records[1].id, "cancel"), BookingError);
  await assert.rejects(changeStatus(id, records[2].id, "approve"), BookingError);
  await other`select 1`;
  // Hold the winning transaction open while another physical connection attempts approval.
  let contender: Promise<string> | undefined;
  await sql.begin(async tx => {
    assert.equal(await transition(id, records[3].id, "approve", tx), "confirmed");
    contender = transition(id, records[4].id, "approve", other);
    contender.catch(() => {});
    await tx`select pg_sleep(0.5)`;
  });
  await assert.rejects(contender!, { code: "23P01" });
  const after = await dashboard(id, "2024-02");
  assert.equal(after.booked_centavos, 200002);
  assert.equal(after.occupied_days, 2);
  assert.equal(after.confirmed, 1);
  assert.equal(after.pending, 1);
  const march = await dashboard(id, "2024-03");
  assert.equal(march.occupied_days, 1);
  assert.equal(march.booked_centavos, 0);
  const recent = Array.from({ length: 10 }, (_, i) => ({
    ...fixture(i + 10, "2024-04-01T00:00","2024-04-01T01:00"),
    receipt_object_key: id + "/" + crypto.randomUUID() + ".webp",
  }));
  await sql`insert into public.bookings ${sql(recent)}`;
  await assert.rejects(sql.begin(tx => checkSlot(tx, id, recent[0])), /limit reached/);
});
