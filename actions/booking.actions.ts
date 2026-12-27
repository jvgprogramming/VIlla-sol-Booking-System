"use server";

import { revalidatePath } from "next/cache";
import { currentSession, type Access } from "@/lib/session";
import { submit, changeStatus } from "@/services/booking.service";
import { BookingError, type BookingInput, type Change } from "@/validations/booking.schema";
import { recordActivity, type ActivityInput } from "@/services/activity.service";
import { cancelUpcomingBooking } from "@/repositories/booking.repository";
import { createStay, closeDates, reopen, requestAccess, reviewStaff } from "@/repositories/operations";
import type { BlockInput, DeskInput } from "@/validations/operations";
import { z, ZodError } from "zod";

async function run<T>(permission: "account" | "team" | "owner", operation: (session: Access) => Promise<T>) {
  try {
    const session = await currentSession();
    if (!session) throw new BookingError("Sign in again to continue.");
    if (permission === "team" && session.role === "guest")
      throw new BookingError("You do not have access to this action.");
    if (permission === "owner" && session.role !== "owner") throw new BookingError("Owner access required.");
    const data = await operation(session);
    revalidatePath("/admin", "layout");
    revalidatePath("/booking", "layout");
    return { ok: true, data } as const;
  } catch (error) {
    const message = error instanceof BookingError ? error.message :
      error instanceof ZodError ? "Check the dates, guest details and other required fields." :
      error instanceof Error && "code" in error && error.code === "23P01" ? "These dates overlap another stay or maintenance block." :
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

export async function addDeskStay(input: DeskInput) {
  return run("team", session => createStay(session.userId, input));
}

export async function addBlock(input: BlockInput) {
  return run("team", session => closeDates(session.userId, input));
}

export async function removeBlock(id: string) {
  return run("team", session => reopen(session.userId, z.uuid().parse(id)));
}

export async function applyForStaff() {
  return run("account", async session => {
    if (session.role !== "guest") throw new BookingError("You already have access.");
    await requestAccess(session.userId);
    revalidatePath("/admin/signup");
  });
}

export async function decideAccess(id: string, decision: "approve"|"decline"|"revoke") {
  return run("owner", session => reviewStaff(session.userId, z.uuid().parse(id),
    z.enum(["approve","decline","revoke"]).parse(decision)));
}
