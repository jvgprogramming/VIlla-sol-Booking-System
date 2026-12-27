import test from "node:test";
import assert from "node:assert/strict";
import { NextRequest } from "next/server";
import { proxy } from "@/proxy";
import { accountCookie, renewalCookie } from "@/lib/account-auth";

test("refresh rotates both HTTP-only credentials without email", async t => {
  process.env.SUPABASE_URL = "https://auth.example.invalid";
  process.env.SUPABASE_SECRET_KEY = "fictional-test-key";
  t.mock.method(globalThis, "fetch", async (url: string) => {
    assert.equal(new URL(url).searchParams.get("grant_type"), "refresh_token");
    return Response.json({ user: { id: "test" }, access_token: "test-access",
      refresh_token: "test-refresh", token_type: "bearer", expires_in: 3600 });
  });
  const request = new NextRequest("https://villa.example.invalid/account");
  request.cookies.set(renewalCookie, "old-refresh");
  const response = await proxy(request);
  const access = response.cookies.get(accountCookie);
  const renewal = response.cookies.get(renewalCookie);
  assert.ok(access?.httpOnly && renewal?.httpOnly && renewal.maxAge! > access.maxAge!);
  assert.equal(access.value, "test-access");
  assert.equal(renewal.value, "test-refresh");
  assert.equal(response.headers.get("Cache-Control"), "private, no-store");
});

test("anonymous guest navigation never starts an auth request", async t => {
  const fetch = t.mock.method(globalThis, "fetch", () => { throw new Error("Unexpected request"); });
  const response = await proxy(new NextRequest("https://villa.example.invalid/login"));
  assert.equal(response.status, 200);
  assert.equal(fetch.mock.callCount(), 0);
});
