"use server";

import { revalidatePath } from "next/cache";
import { currentSession, type Access } from "@/lib/session";
import { submit, changeStatus } from "@/services/booking.service";
import { BookingError, type BookingInput, type Change } from "@/validations/booking.schema";
import { recordActivity, type ActivityInput } from "@/services/activity.service";
import { cancelUpcomingBooking } from "@/repositories/booking.repository";
import { z, ZodError } from "zod";

async function run<T>(permission: "account" | "team", operation: (session: Access) => Promise<T>) {
  try {
    const session = await currentSession();
    if (!session) throw new BookingError("Sign in again to continue.");
    if (permission === "team" && session.role === "guest")
      throw new BookingError("You do not have access to this action.");
    const data = await operation(session);
    revalidatePath("/admin", "layout");
    revalidatePath("/booking", "layout");
    return { ok: true, data } as const;
  } catch (error) {
    const message = error instanceof BookingError ? error.message :
      error instanceof ZodError ? "Check your booking details and contact information." :
      "Unable to save changes. Please retry.";
    return { ok: false, message } as const;
  }
}

export async function submitBooking(input: BookingInput, receipt: File) {
  if (!(receipt instanceof File)) return { ok: false, message: "Attach your deposit receipt." } as const;
  return run("account", session => submit(session.id, { ...input, guestEmail: session.email }, receipt, session.userId));
}

export async function updateBooking(id: string, action: Change) {
  return run("team", session => changeStatus(session.id, id, action));
}

export async function saveActivity(input: ActivityInput) {
  const own = input?.kind === "request" || input?.kind === "withdraw";
  return run(own ? "account" : "team", session => recordActivity(session.id, input, own ? session.userId : undefined));
}

export async function cancelOwnBooking(id: string) {
  return run("account", session => {
    if (!session.userId) throw new BookingError("Sign in to manage your booking.");
    return cancelUpcomingBooking(z.uuid().parse(id), session.userId);
  });
}
