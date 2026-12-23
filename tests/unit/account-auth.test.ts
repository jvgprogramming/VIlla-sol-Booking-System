import test from "node:test";
import assert from "node:assert/strict";
import { NextRequest } from "next/server";
import { proxy } from "@/proxy";
import { accountClient, accountCookie, emailFailure, renewalCookie } from "@/lib/account-auth";

test("email quota errors never imply a new link was delivered", () => {
  const message = emailFailure({ code: "over_email_send_rate_limit", status: 429 });
  assert.match(message, /No new link was sent/);
  assert.doesNotMatch(message, /minute/);
});

test("email link exchanges with the initiating browser's verifier and retains both credentials", async t => {
  process.env.SUPABASE_URL = "https://auth.example.invalid";
  process.env.SUPABASE_SECRET_KEY = "fictional-test-key";
  const calls: string[] = [];
  t.mock.method(globalThis, "fetch", async (url: string, options: RequestInit) => {
    const endpoint = new URL(url);
    calls.push(endpoint.pathname);
    const body = JSON.parse(String(options.body));
    if (endpoint.pathname.endsWith("/otp")) {
      assert.ok(body.code_challenge);
      return Response.json({});
    }
    assert.equal(endpoint.searchParams.get("grant_type"), "pkce");
    assert.ok(body.code_verifier);
    return Response.json({ user: { id: "test" }, access_token: "test-access",
      refresh_token: "test-refresh", token_type: "bearer", expires_in: 3600 });
  });
  const initiator = accountClient();
  const sent = await initiator.auth.signInWithOtp({ email: "test@example.invalid" });
  assert.equal(sent.error, null);
  const pending = initiator.verifier();
  assert.ok(pending.httpOnly && pending.value);
  const request = new NextRequest("https://villa.example.invalid/?code=test-code");
  request.cookies.set(pending.name, pending.value);
  const response = await proxy(request);
  assert.equal(response.status, 303);
  assert.equal(response.headers.get("location"), "https://villa.example.invalid/booking");
  assert.deepEqual(calls, ["/auth/v1/otp", "/auth/v1/token"]);
  const access = response.cookies.get(accountCookie);
  const renewal = response.cookies.get(renewalCookie);
  assert.ok(access?.httpOnly && renewal?.httpOnly && renewal.maxAge! > access.maxAge!);
  assert.equal(response.cookies.get(pending.name)?.value, "");
});
