import "server-only";
import { accountCookie } from "@/lib/account-auth";
import { cookies } from "next/headers";
import { cache } from "react";
import { sql } from "@/lib/db";
import { supabaseAdmin } from "@/lib/supabase";
import { PROPERTY } from "@/lib/booking-scope";
import { decodeJwt } from "jose";
import { z } from "zod";

export type Access = { id: string; role: "guest" | "staff" | "owner"; userId: string; email: string; name?: string };

// Verify the token before reading the session ID. Roles never come from user-editable claims.
export const currentSession = cache(async (): Promise<Access | null> => {
  const token = (await cookies()).get(accountCookie)?.value;
  if (!token) return null;
  const { data: { user }, error } = await supabaseAdmin.auth.getUser(token);
  if (error && (!error.status || error.status >= 500 || error.status === 429)) throw new Error("Account service unavailable.");
  if (error || !user?.email_confirmed_at || !user.email) return null;
  const claims = decodeJwt(token);
  const sid = z.uuid().safeParse(claims.session_id);
  if (!sid.success) return null;
  // Team membership alone never elevates a passwordless guest session.
  const team = Array.isArray(claims.amr) && claims.amr.some(entry => entry?.method === "password")
    ? await teamRole(user.id) : null;
  const [identity] = await sql`
    select 1 from auth.sessions s
    where s.id = ${sid.data} and s.user_id = ${user.id}
    and (s.not_after is null or s.not_after > now())`;
  return identity ? { id: PROPERTY, userId: user.id, email: user.email, name: typeof user.user_metadata.full_name === "string" ? user.user_metadata.full_name : undefined, role: team ?? "guest" } : null;
});

export async function teamRole(userId: string) {
  const [row] = await sql<{ role: "owner" | "staff" }[]>`
    select role from villa_private.team where user_id = ${userId}`;
  return row?.role;
}
