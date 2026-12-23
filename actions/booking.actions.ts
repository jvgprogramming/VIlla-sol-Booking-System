"use server";

import { revalidatePath } from "next/cache";
import { currentSession, type Access } from "@/lib/session";
import { submit, changeStatus, reset } from "@/services/booking.service";
import { BookingError, type BookingInput, type Change } from "@/validations/booking.schema";
import { recordActivity, type ActivityInput } from "@/services/activity.service";
import { ZodError } from "zod";

async function run<T>(permission: "account" | "team" | "demo", operation: (session: Access) => Promise<T>) {
  try {
    const session = await currentSession();
    if (!session) throw new BookingError("Sign in again to continue.");
    if ((permission === "team" && session.role === "guest") ||
        (permission === "demo" && session.role !== "demo"))
      throw new BookingError("You do not have access to this action.");
    const data = await operation(session);
    revalidatePath("/admin", "layout");
    revalidatePath("/booking", "layout");
    return { ok: true, data } as const;
  } catch (error) {
    const message = error instanceof BookingError ? error.message :
      error instanceof ZodError ? "Check your booking details and fictional contact information." :
      "Unable to save changes. Please retry.";
    return { ok: false, message } as const;
  }
}

export async function submitBooking(input: BookingInput, receipt: File | "sample") {
  return run("account", session => submit(session.id, session.email ? { ...input, guestEmail: session.email } : input, receipt, session.userId));
}

export async function updateBooking(id: string, action: Change) {
  return run("team", session => changeStatus(session.id, id, action));
}

export async function resetDemo() {
  return run("demo", session => reset(session.id));
}

export async function saveActivity(input: ActivityInput) {
  const own = input?.kind === "request" || input?.kind === "withdraw";
  return run(own ? "account" : "team", session => recordActivity(session.id, input, own ? session.userId : undefined));
}
