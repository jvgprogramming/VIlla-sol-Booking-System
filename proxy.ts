import { NextRequest, NextResponse } from "next/server";
import { decodeJwt } from "jose";
import { accountClient, accountCookie, accountCookies, renewalCookie, verifierCookie } from "@/lib/account-auth";

export async function proxy(request: NextRequest) {
  if (process.env.BOOKING_MODE === "demo") return NextResponse.next();
  const code = request.nextUrl.searchParams.get("code");
  const verifier = request.cookies.get(verifierCookie)?.value;
  const callback = ["/", "/auth/callback", "/login", "/booking"].includes(request.nextUrl.pathname);
  if (request.method === "GET" && callback && (code || request.nextUrl.searchParams.has("error_code") ||
      request.nextUrl.searchParams.has("error") || request.nextUrl.pathname === "/auth/callback")) {
    // Next requires absolute redirects. Preserve the local hostname used for the cookies.
    const redirect = (path: string) => {
      const target = new URL(path, request.url);
      if (target.hostname === "localhost" && request.headers.get("host")?.split(":")[0] === "127.0.0.1") {
        target.hostname = "127.0.0.1";
      }
      return NextResponse.redirect(target, { status: 303,
        headers: { "Cache-Control": "private, no-store", "Referrer-Policy": "no-referrer" } });
    };
    if (!code) return redirect("/login?link=expired");
    if (!verifier) return redirect("/login?link=browser");
    const { data } = await accountClient(verifier).auth.exchangeCodeForSession(code);
    // A stale link must not erase the verifier for a newer email.
    if (!data.session) return redirect("/login?link=expired");
    const response = redirect("/booking");
    response.cookies.delete(verifierCookie);
    for (const item of accountCookies(data.session)) response.cookies.set(item);
    return response;
  }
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

export const config = { matcher: ["/", "/booking/:path*", "/admin/:path*", "/login", "/auth/callback", "/api/receipts/:path*"] };
