import "server-only";
import { accountCookie } from "@/lib/account-auth";
import { cookies } from "next/headers";
import { cache } from "react";
import { sql } from "@/lib/db";
import { supabaseAdmin } from "@/lib/supabase";
import { demoMode, PROPERTY } from "@/lib/booking-scope";
import { decodeJwt, jwtVerify, SignJWT } from "jose";
import { z } from "zod";
import { signingKey } from "@/config/env";
import { activeSession } from "@/repositories/demo.repository";

export const cookieName = "villa-sol-demo";
const audience = "villa-sol";

export function signSession(id: string, expires: Date) {
  return new SignJWT({})
    .setProtectedHeader({ alg: "HS256" })
    .setSubject(id)
    .setAudience(audience)
    .setIssuedAt()
    .setExpirationTime(Math.floor(expires.getTime() / 1000))
    .sign(signingKey());
}

export async function demoSession() {
  if (!demoMode()) return null;
  const token = (await cookies()).get(cookieName)?.value;
  if (!token) return null;
  const verified = await jwtVerify(token, signingKey(), {
    algorithms: ["HS256"], audience, maxTokenAge: "24h", requiredClaims: ["exp", "sub"],
  }).catch(() => null);
  const id = z.uuid().safeParse(verified?.payload.sub);
  return id.success ? activeSession(id.data) : null;
}

export type Access = { id: string; role: "guest" | "staff" | "owner" | "demo"; userId?: string; email?: string };

// Verify the token before reading the session ID. Roles never come from user-editable claims.
export const currentSession = cache(async (): Promise<Access | null> => {
  if (demoMode()) {
    const demo = await demoSession();
    return demo ? { id: demo.id, role: "demo" } : null;
  }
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
  return identity ? { id: PROPERTY, userId: user.id, email: user.email, role: team ?? "guest" } : null;
});

export async function teamRole(userId: string) {
  const [row] = await sql<{ role: "owner" | "staff" }[]>`
    select role from villa_private.team where user_id = ${userId}`;
  return row?.role;
}
