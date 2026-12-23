import { z } from "zod";
import { sql } from "@/lib/db";

// Operator-only. No public signup or browser action can assign a role.
async function main() {
  const args = z.tuple([z.uuid(), z.enum(["owner", "staff", "revoke"])]).safeParse(process.argv.slice(2));
  if (!args.success) throw new Error("Usage: npm run team -- <verified-user-uuid> <owner|staff|revoke>");
  const [id, role] = args.data;
  await sql.begin(async tx => {
    await tx`select pg_advisory_xact_lock(841028)`;
    const [current] = await tx`select role from villa_private.team where user_id = ${id}`;
    if (role !== "owner" && current?.role === "owner") {
      const [another] = await tx`select 1 from villa_private.team where role = 'owner' and user_id <> ${id} limit 1`;
      if (!another) throw new Error("Grant another owner before removing the last owner.");
    }
    if (role === "revoke") {
      await tx`delete from villa_private.team where user_id = ${id}`;
    } else {
      const [account] = await tx`select id from auth.users where id = ${id}
        and email_confirmed_at is not null and deleted_at is null`;
      if (!account) throw new Error("The account must exist and have a verified email.");
      await tx`insert into villa_private.team (user_id, role) values (${id}, ${role})
        on conflict (user_id) do update set role = excluded.role`;
    }
  });
  console.log("Team access updated.");
}

main().catch(error => {
  console.error(error instanceof Error && !("code" in error) ? error.message : "Team access update failed.");
  process.exitCode = 1;
}).finally(() => sql.end());
