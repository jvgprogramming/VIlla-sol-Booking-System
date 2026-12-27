import { chromium, expect } from "@playwright/test";
import { jwtVerify } from "jose";
import { signingKey } from "@/config/env";
import { accountCookie, previewCookie } from "@/lib/account-auth";
import { sql } from "@/lib/db";

async function run() {
  const origin = "http://127.0.0.1:3488";
  const browser = await chromium.launch({ executablePath: process.env.CHROMIUM_PATH });
  const page = await browser.newPage({ baseURL: origin });
  let id: string | undefined;
  try {
    await page.goto("/login");
    await expect(page.getByRole("heading", { name: "Guest sign in" })).toBeVisible();
    await page.getByRole("button", { name: "Continue as demo admin" }).click();
    await expect(page.getByRole("button", { name: "Exit demo" })).toBeVisible({ timeout: 20000 });
    const cookies = await page.context().cookies(origin);
    expect(cookies.some(c => c.name === accountCookie)).toBe(false);
    const preview = cookies.find(c => c.name === previewCookie);
    if (!preview?.httpOnly) throw new Error("Missing private demo session");
    id = (await jwtVerify(preview.value, signingKey(), { audience: "villa-sol", algorithms: ["HS256"] })).payload.sub;
    if (!id) throw new Error("Missing demo ID");
    const samples = await sql`select reference_id from public.bookings where demo_session_id = ${id}`;
    expect(samples).toHaveLength(10);
    await page.goto("/admin/guests");
    await page.waitForURL(origin + "/admin");
    await page.goto("/booking");
    await expect(page.locator('a[href^="/booking/success/"]')).toHaveCount(samples.length);
    for (const sample of samples) await expect(page.getByText(sample.reference_id, { exact: false })).toBeVisible();
    await page.goto("/admin");
    await page.getByRole("button", { name: "Exit demo" }).click();
    await expect(page.getByRole("alertdialog")).toBeVisible();
    await page.keyboard.press("Escape");
    await expect(page.getByRole("button", { name: "Exit demo" })).toBeFocused();
    await page.getByRole("button", { name: "Exit demo" }).click();
    await page.getByRole("alertdialog").getByRole("button", { name: "Exit demo" }).click();
    await page.waitForURL(origin + "/");
    await page.goto("/admin");
    await expect(page.getByRole("heading", { name: "Staff sign in" })).toBeVisible();
    await expect(page.getByRole("button", { name: "Continue as demo admin" })).toBeVisible();
    console.log("Demo login, sample bookings, exit and staff sign-in passed");
  } finally {
    await browser.close();
    if (id) await sql`delete from public.demo_sessions where id = ${id}`;
  }
}

run().catch(error => {
  console.error(error.message);
  process.exitCode = 1;
}).finally(() => sql.end());
