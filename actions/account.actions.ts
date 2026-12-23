"use server";

import { accountClient, emailFailure, accountCookie, accountCookies, renewalCookie, verifierCookie } from "@/lib/account-auth";
import { cookies, headers } from "next/headers";
import { redirect } from "next/navigation";
import { z } from "zod";
import { teamRole } from "@/lib/session";
import { demoMode } from "@/lib/booking-scope";
import { supabaseAdmin } from "@/lib/supabase";
import { guestEmail } from "@/lib/guest-contact";

async function passwordLogin(form: FormData, staff: boolean) {
  const email = guestEmail.safeParse(form.get("email"));
  const password = z.string().min(1).max(1024).safeParse(form.get("password"));
  const denied = staff ? "Sign-in failed. Check your credentials and staff access." : "Check your email and password, or use a sign-in link.";
  if (!email.success || !password.success || demoMode()) return denied;
  try {
    const { auth } = accountClient();
    const { data, error } = await auth.signInWithPassword({ email: email.data, password: password.data });
    if (error || !data.session) return denied;
    if (!data.user.email_confirmed_at || (staff && !await teamRole(data.user.id))) {
      await auth.signOut({ scope: "local" });
      return denied;
    }
    const jar = await cookies();
    jar.delete(verifierCookie);
    for (const item of accountCookies(data.session)) jar.set(item);
  } catch {
    return "Sign-in unavailable. Please retry.";
  }
  return "";
}

export async function staffSignIn(_previous: string, form: FormData): Promise<string> {
  const error = await passwordLogin(form, true);
  if (error) return error;
  redirect("/admin");
}

type LoginState = { email: string; error: string };

export async function signIn(previous: LoginState, form: FormData): Promise<LoginState> {
  const email = guestEmail.safeParse(form.get("email"));
  if (demoMode() || !email.success) return { email: "", error: "Enter a valid email address." };
  const address = email.data;
  const next = form.get("next");
  if (form.get("intent") === "password") {
    const error = await passwordLogin(form, false);
    if (error || next === "inline") return { email: "", error };
    redirect("/booking");
  }
  const verify = form.get("intent") === "verify";
  try {
    const { auth, verifier } = accountClient();
    if (!verify) {
      // Keep localhost and 127.0.0.1 distinct. The browser stores the verifier by host.
      const origin = (await headers()).get("origin") ?? "";
      const local = /^https?:\/\/(localhost|127\.0\.0\.1)(:\d+)?$/.test(origin);
      const site = process.env.APP_URL || (local ? origin : undefined);
      const { error } = await auth.signInWithOtp({
        email: address, options: { emailRedirectTo: site ? new URL("/", site).href : undefined },
      });
      if (!error) (await cookies()).set(verifier());
      return error ? { email: previous.email, error: emailFailure(error) } : { email: address, error: "" };
    }
    const code = z.string().trim().regex(/^\d{6,10}$/).safeParse(form.get("code"));
    if (!code.success) return { email: address, error: "Enter the numeric code from your email." };
    const { data, error } = await auth.verifyOtp({ type: "email", email: address, token: code.data });
    if (error || !data.session) return { email: address, error: "Invalid or expired code. Try again or request another." };
    const jar = await cookies();
    jar.delete(verifierCookie);
    for (const item of accountCookies(data.session)) jar.set(item);
  } catch {
    return { email: verify ? address : "", error: "Sign-in is unavailable. Please retry." };
  }
  if (next === "inline") return { email: "", error: "" };
  redirect("/booking");
}

export async function signOut() {
  const jar = await cookies();
  const token = jar.get(accountCookie)?.value;
  jar.delete(accountCookie);
  jar.delete(renewalCookie);
  jar.delete(verifierCookie);
  if (token) await supabaseAdmin.auth.admin.signOut(token, "local").catch(() => null);
  redirect("/");
}
