import { NextRequest, NextResponse } from "next/server";
import { decodeJwt } from "jose";
import { accountClient, accountCookie, accountCookies, renewalCookie } from "@/lib/account-auth";

export async function proxy(request: NextRequest) {
  const refresh = request.cookies.get(renewalCookie)?.value;
  if (!refresh) return NextResponse.next();
  const token = request.cookies.get(accountCookie)?.value;
  // Expiry is only a hint. The server verifies identity and permissions independently.
  if (token) {
    try {
      if ((decodeJwt(token).exp ?? 0) > Date.now() / 1000 + 60) return NextResponse.next();
    } catch { /* Recover a malformed access cookie from its independent renewal cookie. */ }
  }
  const { data, error } = await accountClient().auth.refreshSession({ refresh_token: refresh });
  if (!data.session) {
    if (error && (!error.status || error.status >= 500 || error.status === 429)) {
      return new NextResponse("Sign-in service unavailable. Please retry.", { status: 503, headers: { "Cache-Control": "no-store" } });
    }
    return NextResponse.next();
  }
  // Forward the rotated cookies to this render as well as subsequent browser requests.
  const updated = accountCookies(data.session);
  for (const item of updated) request.cookies.set(item.name, item.value);
  const response = NextResponse.next({ request: { headers: request.headers } });
  response.headers.set("Cache-Control", "private, no-store");
  for (const item of updated) response.cookies.set(item);
  return response;
}

export const config = { matcher: ["/", "/booking/:path*", "/admin/:path*", "/login", "/signup", "/account", "/api/receipts/:path*"] };
