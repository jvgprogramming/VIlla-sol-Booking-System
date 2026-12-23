import { z } from "zod";

export const guestEmail = z.string().trim().pipe(z.email().max(254));

// Format partial input too. Normalize a pasted +63 prefix before applying the local limit.
export function formatMobile(value: string) {
  const digits = value.replace(/\D/g, "").replace(/^63/, "0").slice(0, 11);
  return [digits.slice(0, 4), digits.slice(4, 7), digits.slice(7)].filter(Boolean).join(" ");
}

// Validate the full server input before formatting so excess digits cannot be silently saved.
export const guestMobile = z.string().trim()
  .regex(/^(?:0|\+63[ -]?)9\d{2}[ -]?\d{3}[ -]?\d{4}$/)
  .transform(formatMobile);
