import { z } from "zod";
import { guestEmail, guestMobile } from "@/lib/guest-contact";
import { staySchema } from "@/services/pricing.service";

export const bookingSchema = staySchema.extend({
  requestId: z.uuid(),
  guestName: z.string().trim().min(2).max(100),
  guestEmail,
  guestPhone: guestMobile.optional(),
  specialRequests: z.string().trim().max(500).optional(),
  paymentMethod: z.enum(["gcash", "bank_transfer"]),
  detailsConfirmed: z.literal(true),
});
export type BookingInput = z.input<typeof bookingSchema>;
export const changeSchema = z.enum(["approve", "cancel", "complete", "arrive", "depart", "noShow"]);
export type Change = z.infer<typeof changeSchema>;

export class BookingError extends Error {}
