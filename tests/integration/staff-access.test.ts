import test from "node:test";
import assert from "node:assert/strict";
import { sql } from "@/lib/db";
import { supabaseAdmin } from "@/lib/supabase";
import { decideStaffRequest, requestAccess, pendingAccess, teamList } from "@/repositories/operations";
import { canResetGuest } from "@/repositories/guest.repository";

test("only an owner can decide pending staff requests", async t => {
  const ids: string[] = [];
  t.after(async () => {
    await sql.end();
    for (const id of ids) {
      const { error } = await supabaseAdmin.auth.admin.deleteUser(id);
      if (error) throw new Error("Unable to remove temporary access-test identity.");
    }
  });
  async function fixture() {
    const { data, error } = await supabaseAdmin.auth.admin.createUser({
      email: "villa-access-" + crypto.randomUUID() + "@example.com",
      password: crypto.randomUUID() + "Aa2!", email_confirm: true,
    });
    if (error || !data.user) throw new Error("Unable to create temporary access-test identity.");
    ids.push(data.user.id);
    return data.user.id;
  }
  const owner = await fixture();
  const applicant = await fixture();
  await requestAccess(applicant);
  await requestAccess(applicant);
  assert.equal(await pendingAccess(applicant),true);
  assert.equal(await canResetGuest(applicant),false);
  assert.equal((await teamList()).filter(row => row.id === applicant && row.role === "pending").length,1);
  // Both grants stay inside one uncommitted transaction and cannot authorize browser sessions.
  const rollback = new Error("rollback all access changes");
  await assert.rejects(sql.begin(async tx => {
    await tx`insert into villa_private.team(user_id,role) values (${owner},'owner')`;
    await assert.rejects(decideStaffRequest(tx,applicant,applicant,"approve"), /Only an owner/);
    await assert.rejects(decideStaffRequest(tx,owner,owner,"revoke"), /Only an owner/);
    await decideStaffRequest(tx,owner,applicant,"approve");
    assert.equal((await tx`select role from villa_private.team where user_id=${applicant}`)[0].role,"staff");
    await assert.rejects(decideStaffRequest(tx,applicant,owner,"revoke"), /Only an owner/);
    await assert.rejects(decideStaffRequest(tx,owner,applicant,"approve"), /no longer pending/);
    await decideStaffRequest(tx,owner,applicant,"revoke");
    assert.equal((await tx`select 1 from villa_private.team where user_id=${applicant}`).length,0);
    throw rollback;
  }),rollback);
  await assert.rejects(sql.begin(async tx => {
    await tx`insert into villa_private.team(user_id,role) values (${owner},'owner')`;
    await decideStaffRequest(tx,owner,applicant,"decline");
    assert.equal((await tx`select decision from villa_private.staff_requests where user_id=${applicant}`)[0].decision,"declined");
    throw rollback;
  }),rollback);
  assert.equal(await pendingAccess(applicant),true);
});
