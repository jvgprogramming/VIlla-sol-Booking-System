import { currentSession } from "@/lib/session";
import { receiptKey } from "@/repositories/booking.repository";
import { signedPreview } from "@/services/storage.service";
import { z } from "zod";

const headers = { "Cache-Control": "private, no-store", "Referrer-Policy": "no-referrer" };

export async function GET(_: Request, context: { params: Promise<{ bookingId: string }> }) {
  try {
    const session = await currentSession();
    if (!session) return new Response(null, { status: 401, headers });
    if (session.role === "guest") return new Response(null, { status: 403, headers });
    const id = z.uuid().safeParse((await context.params).bookingId);
    const key = id.success && await receiptKey(session.id, id.data);
    if (!key) return new Response(null, { status: 404, headers });
    return new Response(null, { status: 307, headers: { ...headers, Location: await signedPreview(key) } });
  } catch {
    return new Response(null, { status: 503, headers });
  }
}
