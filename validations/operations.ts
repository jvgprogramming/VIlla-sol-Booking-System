import { z } from "zod";
import { bookingSchema } from "./booking.schema";
import { guestEmail } from "@/lib/guest-contact";

export const deskSchema = bookingSchema.omit({ detailsConfirmed: true }).extend({
  guestEmail: guestEmail.optional(),
  source: z.enum(["walk-in","phone","messenger","other"]),
  paymentMethod: z.enum(["cash","gcash","bank_transfer"]),
}).refine(v => !!(v.guestEmail || v.guestPhone), "Provide a phone number or email.");
export type DeskInput = z.input<typeof deskSchema>;

export const blockSchema = z.object({
  start: z.iso.date(), end: z.iso.date(), reason: z.string().trim().min(1).max(160),
}).refine(v => v.end >= v.start && v.end <= "9999-12-30", "Choose a valid date range.");
export type BlockInput = z.input<typeof blockSchema>;
