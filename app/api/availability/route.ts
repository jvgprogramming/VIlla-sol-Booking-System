import { currentSession } from "@/lib/session";
import { demoMode, PROPERTY } from "@/lib/booking-scope";
import { availability } from "@/services/availability.service";
import { ZodError } from "zod";

const headers = { "Cache-Control": "private, no-store" };

export async function GET(request: Request) {
  try {
    const session = demoMode() ? await currentSession() : { id: PROPERTY };
    if (!session) return new Response(null, { status: 401, headers });
    const params = new URL(request.url).searchParams;
    return Response.json(await availability(session.id, params.get("month") ?? "", params.get("package") ?? ""), { headers });
  } catch (error) {
    return new Response(null, { status: error instanceof ZodError ? 400 : 503, headers });
  }
}
