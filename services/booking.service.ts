import "server-only";
import { PROPERTY } from "@/lib/booking-scope";
import { z } from "zod";
import { sql } from "@/lib/db";
import { lockSession, seed } from "@/repositories/demo.repository";
import { existingRequest, checkSlot, insertBooking, transition, clearBookings, receiptKey } from "@/repositories/booking.repository";
import { BookingError, bookingSchema, changeSchema, type Change, type BookingInput } from "@/validations/booking.schema";
import { quote } from "./pricing.service";
import { receiptBytes, uploadReceipt, removeReceipts } from "./storage.service";

export async function submit(session: string, raw: BookingInput, receipt: File, guestId?: string) {
  if (session === PROPERTY && !guestId) throw new BookingError("Sign in to book.");
  const input = bookingSchema.parse(raw);
  const price = quote(input);
  const id = crypto.randomUUID();
  const key = `${session}/${id}.webp`;
  let attemptedUpload = false;
  try {
    return await sql.begin(async tx => {
      if (guestId) await tx`select pg_advisory_xact_lock(hashtextextended(${guestId}, 0))`;
      const now = await lockSession(tx, session);
      const previous = await existingRequest(tx, session, input.requestId, guestId);
      if (previous) return previous;
      if (price.snapshot.check_in <= now) throw new BookingError("Choose a future stay.");
      await checkSlot(tx, session, price.snapshot, guestId);
      const bytes = await receiptBytes(receipt);
      const booking = await insertBooking(tx, session, id, now, input, price, key, guestId);
      attemptedUpload = true;
      await uploadReceipt(key, bytes);
      return booking;
    });
  } catch (error) {
    // A lost response can mean either the upload or the commit already succeeded.
    if (attemptedUpload) {
      if (!await receiptKey(session, id)) await removeReceipts([key]);
    }
    throw error;
  }
}

export async function changeStatus(session: string, id: string, action: Change) {
  try {
    return await transition(session, z.uuid().parse(id), changeSchema.parse(action));
  } catch (error) {
    if (error instanceof Error && "code" in error && error.code === "23P01")
      throw new BookingError("This time overlaps a reservation or a maintenance block.");
    throw error;
  }
}

export async function reset(session: string) {
  await sql.begin(async tx => {
    const now = await lockSession(tx, session);
    const keys = await clearBookings(tx, session);
    await seed(tx, session, now);
    await removeReceipts(keys);
  });
}
