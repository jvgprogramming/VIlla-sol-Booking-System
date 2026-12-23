import "server-only";
import { createClient, type Session } from "@supabase/supabase-js";
import { storageConfig } from "@/config/env";

export const accountCookie = "villa-sol-account";
export const renewalCookie = "villa-sol-renewal";
export const verifierCookie = "villa-sol-login-verifier";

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
export function accountClient(verifier?: string) {
  const { url, key } = storageConfig();
  const memory = new Map<string, string>();
  const verifierKey = "villa-login-code-verifier";
  if (verifier) memory.set(verifierKey, verifier);
  const { auth } = createClient(url, key, { auth: {
    autoRefreshToken: false, detectSessionInUrl: false, flowType: "pkce",
    storageKey: "villa-login", persistSession: true,
    storage: {
      getItem: key => memory.get(key) ?? null,
      setItem: (key, value) => { memory.set(key, value); },
      removeItem: key => { memory.delete(key); },
    },
  } });
  return {
    auth,
    verifier: () => ({ ...attributes, name: verifierCookie, value: memory.get(verifierKey) ?? "", maxAge: 3600 }),
  };
}

export function emailFailure(error: { code?: string; status?: number }) {
  if (error.code === "over_email_send_rate_limit")
    return "The resort’s sign-in email limit has been reached. No new link was sent. Use your password if you have one, or try again later.";
  if (error.status === 429)
    return "Too many sign-in requests. Please wait before trying again.";
  return "We couldn’t send the email. Check the address or try another sign-in method.";
}
