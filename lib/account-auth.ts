import "server-only";
import { createClient, type Session } from "@supabase/supabase-js";
import { storageConfig } from "@/config/env";

export const previewCookie = "villa-sol-admin-preview";
export const accountCookie = "villa-sol-account";
export const renewalCookie = "villa-sol-renewal";

const attributes = {
  path: "/", httpOnly: true, secure: process.env.NODE_ENV === "production", sameSite: "lax" as const,
};

export function accountCookies(session: Session) {
  return [
    { name: accountCookie, value: session.access_token, ...attributes, maxAge: session.expires_in },
    { name: renewalCookie, value: session.refresh_token, ...attributes, maxAge: 7 * 86400 },
  ];
}

// Never let the auth flow change the credentials of the privileged storage client.
export function accountClient() {
  const { url, key } = storageConfig();
  return createClient(url, key, { auth: {
    autoRefreshToken: false, detectSessionInUrl: false, persistSession: false,
  } });
}
