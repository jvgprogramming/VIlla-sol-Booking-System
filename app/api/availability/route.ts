import { PROPERTY } from "@/lib/booking-scope";
import { availability } from "@/services/availability.service";
import { ZodError } from "zod";

const headers = { "Cache-Control": "private, no-store" };

export async function GET(request: Request) {
  try {
    const params = new URL(request.url).searchParams;
    return Response.json(await availability(PROPERTY, params.get("month") ?? "", params.get("package") ?? ""), { headers });
  } catch (error) {
    return new Response(null, { status: error instanceof ZodError ? 400 : 503, headers });
  }
}
