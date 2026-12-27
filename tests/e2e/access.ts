import { chromium, expect } from "@playwright/test";

async function run() {
  const baseURL = process.env.TEST_PORT ? "http://localhost:" + process.env.TEST_PORT : "http://127.0.0.1:3488";
  const browser = await chromium.launch({ executablePath: process.env.CHROMIUM_PATH });
  try {
    const page = await browser.newPage({ baseURL });
    await page.context().addCookies(["villa-sol-demo", "villa-sol-admin-preview"].map(name => ({
      name, value: "expired", url: baseURL,
    })));
    // Check one-time delivery independently of the hosted auth provider.
    await page.context().addCookies([{ name: "villa-sol-notice", value: "signedOut.test", url: baseURL }]);
    await page.goto("/");
    const notice = page.locator("[data-sonner-toast]");
    await expect(notice).toHaveText("Signed out successfully", { timeout: 10000 });
    await expect(notice).toBeVisible();
    await expect(notice).toHaveCount(0, { timeout: 6500 });
    expect((await page.context().cookies()).some(c => c.name === "villa-sol-notice")).toBe(false);
    await page.reload();
    await expect(page.locator("#details").getByRole("button", { name: "Sign in to book" })).toBeVisible();
    await expect(page.locator("input[type=file]")).toHaveAttribute("required", "");
    await expect(page.locator("body")).not.toContainText(/demo|fictional|sample receipt/i);
    await expect(notice).toHaveCount(0);
    for (const [path, name] of [
      ["/booking", "Guest sign in"], ["/signup", "Create your account"],
      ["/admin", "Staff sign in"], ["/admin/signup", "Staff sign up"],
      ["/admin/team", "Staff sign in"], ["/admin/new", "Staff sign in"], ["/admin/maintenance", "Staff sign in"],
    ]) {
      await page.goto(path);
      await expect(page.getByRole("heading", { name, exact: true })).toBeVisible({ timeout: 15000 });
      await expect(page.locator("body")).not.toContainText(/demo|fictional/i);
      console.log(path, name);
    }
    expect((await page.request.post("/api/demo/start")).status()).toBe(404);
  } finally {
    await browser.close();
  }
}

run().catch(error => {
  console.error(error);
  process.exitCode = 1;
});
