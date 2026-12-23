import { NextRequest, NextResponse } from "next/server";
import { cookieName, demoSession, signSession } from "@/lib/session";
import { createSession, ensureSeeded } from "@/repositories/demo.repository";
import { signingKey } from "@/config/env";
import { demoMode } from "@/lib/booking-scope";

const headers = { "Cache-Control": "private, no-store" };

export async function POST(request: NextRequest) {
  if (!demoMode()) return new NextResponse(null, { status: 404, headers });
  const origin = request.headers.get("origin");
  const host = request.headers.get("host");
  const secure = request.headers.get("x-forwarded-proto") === "https" ||
    request.nextUrl.protocol === "https:";
  if (!host || origin !== `${secure ? "https" : "http"}://${host}`) {
    return new NextResponse(null, { status: 403, headers });
  }
  try {
    signingKey();
    const existing = await demoSession();
    if (existing) await ensureSeeded(existing.id);
    const session = existing ?? await createSession();
    if (!session) return new NextResponse(null, { status: 429, headers });
    const response = new NextResponse(null, { status: 204, headers });
    response.cookies.set(cookieName, await signSession(session.id, session.expires_at), {
      httpOnly: true, secure, sameSite: "lax", path: "/", expires: session.expires_at,
    });
    return response;
  } catch {
    return new NextResponse(null, { status: 503, headers });
  }
}
