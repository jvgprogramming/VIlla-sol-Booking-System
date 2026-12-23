import { NextResponse } from "next/server";

export async function GET() {
  if (process.env.NODE_ENV !== "development") {
    return new NextResponse(null, { status: 404 });
  }

  try {
    const { sql } = await import("@/lib/db");
    await sql`SELECT 1`;
    return NextResponse.json(
      { success: true, message: "Database connected successfully" },
      { headers: { "Cache-Control": "no-store" } },
    );
  } catch {
    return NextResponse.json(
      { success: false, message: "Database connection failed" },
      { status: 500, headers: { "Cache-Control": "no-store" } },
    );
  }
}
