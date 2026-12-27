"use server";

import { accountClient, accountCookie, accountCookies, renewalCookie } from "@/lib/account-auth";
import { cookies } from "next/headers";
import { redirect } from "next/navigation";
import { z } from "zod";
import { currentSession, teamRole } from "@/lib/session";
import { supabaseAdmin } from "@/lib/supabase";
import { requestAccess } from "@/repositories/operations";
import { canResetGuest } from "@/repositories/guest.repository";
import { guestEmail } from "@/lib/guest-contact";
import { noticeCookie, type notices } from "@/lib/account-notices";

// Only a message code and a unique event ID cross the redirect. No account data.
function notify(jar: Awaited<ReturnType<typeof cookies>>, code: keyof typeof notices) {
  jar.set(noticeCookie, code + "." + crypto.randomUUID(), {
    path: "/", sameSite: "lax", maxAge: 30, secure: process.env.NODE_ENV === "production",
  });
}

const newPassword = z.string().min(8).max(128);

async function authenticate(form: FormData, mode: "guest" | "signup" | "staff") {
  const email = guestEmail.safeParse(form.get("email"));
  const password = newPassword.safeParse(form.get("password"));
  if (!email.success || !password.success) return "Enter a valid email and a password of 8 to 128 characters.";
  const credentials = { email: email.data, password: password.data };
  try {
    if (mode === "signup") {
      const name = z.string().trim().min(2).max(100).safeParse(form.get("name"));
      if (!name.success) return "Enter your full name.";
      // Only these guest fields are accepted. This never sends a confirmation message.
      const created = await supabaseAdmin.auth.admin.createUser({
        ...credentials, email_confirm: true, user_metadata: { full_name: name.data },
      });
      if (created.error) {
        if (["email_exists", "user_already_exists"].includes(created.error.code ?? "")) return "Email already registered. Sign in instead.";
        return created.error.code === "weak_password" ? "Choose a stronger password." : "Could not create your account. Please try again.";
      }
    }
    const { auth } = accountClient();
    const { data, error } = await auth.signInWithPassword(credentials);
    const denied = mode === "staff" ? "Sign-in failed. Check your credentials and staff access." : "Incorrect email or password.";
    if (error || !data.session) return mode === "signup" ? "Account created. Please sign in." : denied;
    if (!data.user.email_confirmed_at || (mode === "staff" && !await teamRole(data.user.id))) {
      await auth.signOut({ scope: "local" });
      return denied;
    }
    if (mode === "signup" && form.get("intent") === "staffSignup") await requestAccess(data.user.id);
    const jar = await cookies();
    for (const item of accountCookies(data.session)) jar.set(item);
    // Staff registration displays its own confirmation inside the access dialog.
    if (mode !== "signup" || form.get("intent") !== "staffSignup") {
      notify(jar, mode === "signup" ? "registered" : "signedIn");
    }
  } catch {
    return "Sign-in unavailable. Please retry.";
  }
  return "";
}

export async function staffSignIn(_previous: string, form: FormData) {
  const error = await authenticate(form, "staff");
  if (error) return error;
  redirect("/admin");
}

export async function signIn(_previous: string, form: FormData) {
  const staffSignup = form.get("intent") === "staffSignup";
  const signup = staffSignup || form.get("intent") === "signup";
  const error = await authenticate(form, signup ? "signup" : "guest");
  if (error || form.get("next") === "inline") return error;
  // Staff registration uses the same guest account. Only the operator grants a team role.
  if (staffSignup) redirect("/admin/signup");
  // Only return to known guest destinations.
  const next = form.get("next");
  if (next === "/" || next === "/booking" || next === "/account") redirect(next);
  redirect(signup ? "/" : "/booking");
}

export async function changePassword(_previous: string, form: FormData) {
  const session = await currentSession();
  if (!session?.userId || !session.email) return "Sign in again to continue.";
  const password = newPassword.safeParse(form.get("password"));
  const current = form.get("current");
  if (!password.success || typeof current !== "string" || !current) return "Enter both passwords.";
  if (current === password.data) return "Choose a different password.";
  const { auth } = accountClient();
  try {
    const { data } = await auth.signInWithPassword({ email: session.email, password: current });
    if (data.user?.id !== session.userId) return "Current password is incorrect.";
    const { error } = await auth.updateUser({ password: password.data });
    if (error) return "Could not change the password. Choose a stronger password and retry.";
  } catch {
    return "Unable to change your password. Please try again.";
  } finally {
    await auth.signOut({ scope: "local" }).catch(() => null);
  }
  return endSession("passwordChanged");
}

export async function resetGuestPassword(_previous: string, form: FormData) {
  const actor = await currentSession();
  if (!actor || (actor.role !== "owner" && actor.role !== "staff")) return "Staff access required.";
  const id = z.uuid().safeParse(form.get("guestId"));
  const password = newPassword.safeParse(form.get("password"));
  if (!password.success || !id.success || !await canResetGuest(id.data)) return "Choose a guest and a valid temporary password.";
  const { error } = await supabaseAdmin.auth.admin.updateUserById(id.data, { password: password.data });
  if (error) return "Unable to set a password. Check the guest and try again.";
  notify(await cookies(), "passwordReset");
  return "";
}

export async function signOut(): Promise<never> {
  return endSession("signedOut");
}

async function endSession(message: "signedOut" | "passwordChanged"): Promise<never> {
  const jar = await cookies();
  const token = jar.get(accountCookie)?.value;
  jar.delete(accountCookie);
  jar.delete(renewalCookie);
  if (token) await supabaseAdmin.auth.admin.signOut(token, "local").catch(() => null);
  notify(jar, message);
  redirect("/");
}
