import { sampleReceipt } from "../receipt";
import { chromium, expect } from "@playwright/test";
import { AxeBuilder } from "@axe-core/playwright";
import { jwtVerify } from "jose";
import { sql } from "@/lib/db";
import { signingKey } from "@/config/env";
import { removeReceipts } from "@/services/storage.service";
import { receiptStorage } from "@/lib/supabase";

async function main() {
  const browser = await chromium.launch({ executablePath: process.env.CHROMIUM_PATH });
  const origin = "http://127.0.0.1:3488";
  const context = await browser.newContext({ baseURL: origin, viewport: { width: 390, height: 844 } });
  const guest = await context.newPage();
  const recovery = process.env.TEST_RECOVERY === "1";
  const errors: string[] = [];
  context.on("weberror", e => errors.push(e.error().name));
  const scan = async (page: typeof guest, name: string) => {
    await page.screenshot({ path: ".next/" + name + ".png", fullPage: true });
    expect(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth)).toBe(true);
    const { violations } = await new AxeBuilder({ page }).withTags(["wcag2a","wcag2aa","wcag21aa"]).analyze();
    for (const v of violations) console.log(name, v.id, v.nodes.map(n => n.target[0]).slice(0,3));
    errors.push(...violations.map(v => v.id));
  };
  try {
    if (recovery) {
      await guest.route("**/api/availability?*", route => route.fulfill({ status: 503 }), { times: 1 });
    }
    await guest.goto("/");
    if (recovery) await guest.getByText("Unable to check dates.", { exact: false }).waitFor();
    const dates = guest.locator('button[aria-label$=" available"]');
    await guest.locator('button[aria-label$=" past"],button[aria-label$=" available"],button[aria-label$=" booked"]').first().waitFor();
    if (!await dates.count()) await guest.getByLabel("Next month").click();
    await dates.first().waitFor();
    const performanceData = await guest.evaluate(() => ({
      domReadyMs: Math.round((performance.getEntriesByType("navigation")[0] as PerformanceNavigationTiming).domContentLoadedEventEnd),
      firstContentMs: Math.round(performance.getEntriesByName("first-contentful-paint")[0]?.startTime ?? 0),
    }));
    console.log("Mobile page", performanceData);
    await scan(guest, "guest");
    const choices = guest.locator("#stays button");
    for (const index of [1, 2, 0, 2, 0]) await choices.nth(index).evaluate(button => (button as HTMLButtonElement).click());
    await expect(choices.first()).toHaveAttribute("aria-pressed", "true");
    await expect(guest.locator("#stays [aria-pressed=true]")).toHaveCount(1);
    await dates.first().waitFor();
    await guest.emulateMedia({ reducedMotion: "reduce" });
    expect(await choices.first().locator(".stay-check").evaluate(el => getComputedStyle(el).transitionDuration)).toBe("0s");
    const date = (await dates.first().getAttribute("aria-label"))!.split(" ")[0];
    await dates.first().focus();
    await guest.keyboard.press("Enter");
    await expect(dates.first()).toHaveAttribute("aria-pressed", "true");
    await guest.emulateMedia({ reducedMotion: "no-preference" });
    await guest.getByLabel("Guests", { exact: true }).selectOption("22");
    await guest.getByLabel("Extra mattress", { exact: true }).selectOption("1");
    await expect(guest.locator("#stay-summary")).toContainText("₱15,700");
    const mobile = guest.getByLabel("Mobile number (optional)");
    await mobile.fill("0900");
    await guest.getByLabel("Email address").fill("demo@example.org");
    await guest.getByRole("checkbox").check();
    await guest.getByText("Submit booking request").click();
    await guest.getByText("Enter 11 digits starting with 09.").waitFor();
    await mobile.pressSequentially("000000012");
    await expect(mobile).toHaveValue("0900 000 0000");
    await mobile.fill("+63 900-000-0000");
    await expect(mobile).toHaveValue("0900 000 0000");
    if (recovery) {
      await guest.getByLabel("Special requests (optional)").fill("Fictional group celebration. " + "x".repeat(140));
      await guest.getByRole("combobox", { name: "Receipt" }).selectOption("file");
      const upload = guest.locator('input[type="file"]');
      await upload.setInputFiles({ name: "fake.png", mimeType: "image/png", buffer: Buffer.from("invalid") });
      await guest.getByText("Submit booking request").click();
      const review = guest.getByRole("alertdialog");
      await expect(review).toContainText("₱15,700");
      await guest.keyboard.press("Escape");
      await expect(review).toBeHidden();
      await guest.getByText("Submit booking request").click();
      await review.getByText("Send booking request").click();
      await guest.getByText("Choose a fictional JPEG", { exact: false }).waitFor();
      await expect(guest.getByLabel("Guests", { exact: true })).toHaveValue("22");
      await upload.setInputFiles({ name: "fictional.webp", mimeType: "image/webp", buffer: await sampleReceipt() });
    }
    await guest.getByText("Submit booking request").click();
    await guest.getByRole("alertdialog").getByText("Send booking request").click();
    await guest.waitForURL("**/booking/success/*", { timeout: 25000 });
    await guest.getByText("Pending — Awaiting Approval").waitFor();
    const reference = guest.url().split("/").at(-1)!;
    if (recovery) {
      const outsider = await browser.newContext({ baseURL: origin });
      try {
        const page = await outsider.newPage();
        await page.goto(guest.url());
        await page.getByText("This reservation is unavailable", { exact: false }).waitFor();
        await expect(page.getByText("Sofia Reyes")).toHaveCount(0);
        const anonymous = await outsider.request.get("/api/availability?month=2028-01&package=day");
        expect(anonymous.status()).toBe(401);
        const cookie = (await context.cookies(origin)).find(c => c.name === "villa-sol-demo")!;
        await outsider.addCookies([{ ...cookie, value: cookie.value + "x" }]);
        await page.reload();
        await page.getByText("This reservation is unavailable", { exact: false }).waitFor();
      } finally {
        await outsider.close();
      }
    }
    await scan(guest, "confirmation");
    console.log("Mobile booking confirmed pending");
    await guest.goto("/");
    await guest.locator('button[aria-label$=" available"],button[aria-label$=" past"]').first().waitFor();
    if (!await guest.getByLabel(date + " available").count()) await guest.getByLabel("Next month").click();
    await guest.getByLabel(date + " available").waitFor();
    const admin = await context.newPage();
    await admin.setViewportSize({ width: 1440, height: 960 });
    // Simulate returning after the old 15-second freshness window.
    const bookingsPage = await context.newPage();
    await bookingsPage.goto("/admin/bookings");
    await bookingsPage.getByText(reference).waitFor();
    const refreshes: string[] = [];
    bookingsPage.on("request", request => {
      if (request.headers().rsc && new URL(request.url()).pathname === "/admin/bookings") {
        refreshes.push(request.url());
      }
    });
    await bookingsPage.clock.setFixedTime(new Date(Date.now() + 60_000));
    await bookingsPage.evaluate(() => {
      window.dispatchEvent(new Event("focus"));
      document.dispatchEvent(new Event("visibilitychange"));
    });
    await bookingsPage.getByRole("searchbox").fill(reference);
    await expect(bookingsPage.locator("tbody tr")).toHaveCount(1);
    expect(refreshes).toHaveLength(0);
    await bookingsPage.close();
    console.log("Bookings focus and local search produced no route refreshes");

    await admin.goto("/admin");
    await admin.getByText(reference).waitFor();
    await scan(admin, "admin");
    const schedule = admin.getByRole("region", { name: "Stay schedule" });
    await expect(schedule.locator("time")).toHaveCount(7);
    await schedule.getByRole("button", { name: "Daily" }).click();
    await expect(schedule.locator("time")).toHaveCount(1);
    await schedule.getByRole("button", { name: "Monthly" }).click();
    await expect(schedule.locator("time").first()).toHaveText("01");
    await schedule.getByRole("button", { name: "Weekly" }).click();
    await admin.getByRole("button", { name: /^Pending \(/ }).click();
    await expect(admin.getByLabel("Filter status")).toHaveValue("pending");
    await admin.getByRole("button", { name: /^All stays \(/ }).click();
    await expect(admin.getByLabel("Filter status")).toHaveValue("");
    await admin.setViewportSize({ width: 390, height: 844 });
    await scan(admin, "overview-mobile");
    const values = admin.locator('[aria-label="Monthly overview"] .value-update');
    const tops = await values.evaluateAll(nodes => nodes.map(node => node.getBoundingClientRect().top));
    expect(tops[0]).toBeCloseTo(tops[1], 0);
    expect(tops[2]).toBeCloseTo(tops[3], 0);
    await admin.setViewportSize({ width: 1440, height: 960 });
    const reset = admin.getByRole("button", { name: "Reset demo" });
    for (const reducedMotion of ["no-preference", "reduce", "no-preference"] as const) {
      await admin.emulateMedia({ reducedMotion });
      await reset.focus();
      await admin.keyboard.press("Enter");
      const modal = admin.getByRole("dialog");
      await expect(modal).toBeVisible();
      const duration = await modal.evaluate(el => getComputedStyle(el).animationDuration);
      expect(duration).toBe(reducedMotion === "reduce" ? "0s" : "0.28s");
      await admin.keyboard.press("Escape");
      await expect(reset).toBeFocused();
      await expect(modal).toBeHidden();
      expect(await admin.evaluate(() => getComputedStyle(document.body).overflow)).not.toBe("hidden");
    }
    console.log("Rapid selections, reduced motion and keyboard dialog checks passed");
    await admin.getByLabel("Sort bookings").selectOption("total");
    await expect(admin.locator("tbody tr").first()).toContainText("₱23,000");
    await admin.getByLabel("Sort bookings").selectOption("priority");
    await admin.getByRole("searchbox").fill("missing-guest");
    await admin.getByRole("button", { name: "Clear filters" }).click();
    await expect(admin.getByRole("searchbox")).toHaveValue("");
    const pending = admin.getByRole("region", { name: "Monthly overview" }).getByText("Pending approvals").locator("..").locator("p").first();
    await expect(pending).toHaveText("3");
    await admin.getByRole("searchbox").fill(reference);
    await admin.getByLabel("Filter status").selectOption("pending");
    await expect(admin).toHaveURL(url => url.searchParams.get("q") === reference && url.searchParams.get("status") === "pending");
    await expect(admin.locator("tbody tr")).toHaveCount(1);
    await admin.reload();
    await expect(admin.getByRole("searchbox")).toHaveValue(reference);
    await expect(admin.getByLabel("Filter status")).toHaveValue("pending");
    if (recovery) await admin.route("**/api/receipts/**", route => route.fulfill({ status: 503 }), { times: 1 });
    await admin.getByText("Details", { exact: true }).click();
    const dialog = admin.getByRole("dialog");
    await expect(dialog).toContainText("demo@example.org 0900 000 0000");
    if (recovery) {
      const retry = dialog.getByRole("button", { name: "Receipt unavailable · Retry" });
      await retry.waitFor();
      const height = await dialog.evaluate(el => el.clientHeight);
      await retry.click();
      await expect(dialog.locator(".preview-image")).toHaveClass(/opacity-100/, { timeout: 15000 });
      expect(await dialog.evaluate(el => el.clientHeight)).toBe(height);
    }
    await expect.poll(() => dialog.getByRole("img").evaluate(el => (el as HTMLImageElement).naturalWidth), { timeout: 15000 }).toBeGreaterThan(0);
    await scan(admin, "receipt");
    await admin.keyboard.press("Tab");
    expect(await dialog.evaluate(el => el.contains(document.activeElement))).toBe(true);
    await admin.keyboard.press("Escape");
    await expect(dialog).toBeHidden();
    await expect(admin.getByRole("button", { name: "Details", exact: true })).toBeFocused();
    await admin.getByText("Approve", { exact: true }).click();
    const decision = admin.getByRole("alertdialog");
    await decision.getByText("Go back").click();
    await admin.getByText("Approve", { exact: true }).click();
    await decision.getByText("Confirm booking", { exact: true }).click();
    await admin.getByText("No matches.", { exact: false }).waitFor();
    const approved = Date.now();
    await expect(pending).toHaveText("2");
    await guest.getByLabel(date + " booked").waitFor({ timeout: 5000 });
    const elapsed = Date.now() - approved;
    console.log("Guest update after admin table refresh (ms)", elapsed);
    expect(elapsed).toBeLessThanOrEqual(5000);
    await admin.getByLabel("Filter status").selectOption("confirmed");
    await admin.getByText(reference).waitFor();
    console.log("Approval, private preview and availability refresh passed");
    if (recovery) {
      const proof = await context.newPage();
      await proof.goto("/booking");
      await proof.getByText(reference, { exact: false }).click();
      await proof.getByText("Print / Save PDF").waitFor();
      await proof.getByText("Request date change").click();
      await expect(proof.getByLabel(date + " current arrival")).toBeDisabled();
      await proof.getByLabel("New arrival").fill(date);
      await expect(proof.getByText("Send request")).toBeDisabled();
      const proposed = new Date(Date.parse(date) + 40 * 86400000).toISOString().slice(0,10);
      await proof.getByLabel("New arrival").fill(proposed);
      await expect(proof.getByLabel(proposed + " available")).toHaveAttribute("aria-pressed", "true");
      await proof.getByText("Send request").click();
      await proof.getByRole("alertdialog").getByText("Submit request").click();
      await proof.getByText("Withdraw request").waitFor();
      await admin.reload();
      await admin.getByText("Date change requested").waitFor();
      await admin.getByText("Details", { exact: true }).click();
      await dialog.getByText("Approve new date").click();
      await decision.getByText("Reschedule stay").click();
      await expect(dialog).toBeHidden({ timeout: 20000 });
      await admin.getByText("Details", { exact: true }).click();
      await dialog.getByText("Verify deposit").click();
      await expect(decision.getByText("Confirm payment")).toBeDisabled();
      await decision.getByRole("checkbox").check();
      await decision.getByText("Confirm payment").click();
      await expect(dialog).toBeHidden({ timeout: 20000 });
      await proof.reload();
      await proof.getByText(/Confirmation version 2/).waitFor();
      await proof.getByText(/Deposit receipt #/).waitFor();
      await proof.emulateMedia({ media: "print" });
      await proof.pdf({ path: ".next/demo-confirmation.pdf" });
      await proof.close();
      await admin.getByText("Details", { exact: true }).click();
      await dialog.getByText("Reschedule", { exact: true }).click();
      await dialog.getByLabel("New arrival").fill(date);
      await dialog.getByLabel(date + " available").click();
      await dialog.getByLabel("Reason for move").fill("Guest requested the original date");
      await dialog.getByRole("checkbox").check();
      await dialog.getByText("Confirm move").click();
      await decision.getByText("Move stay").click();
      await expect(dialog).toBeHidden({ timeout: 20000 });
      console.log("Guest request, approval, deposit, printable proof and staff move passed");
    }
    await admin.getByRole("link", { name: "Calendar" }).click();
    await admin.getByText("Master calendar").waitFor();
    if (!await admin.locator(".fc").getByText("Sofia Reyes").count()) await admin.getByLabel("Next month").click();
    await admin.locator(".fc").getByText("Sofia Reyes").first().waitFor();
    await admin.getByText("Booked revenue", { exact: true }).scrollIntoViewIfNeeded();
    await admin.locator(".recharts-surface").first().waitFor();
    await scan(admin, "calendar");
    await admin.locator(".fc").getByText("Sofia Reyes").first().click();
    await dialog.getByText("Cancel booking").click();
    await admin.keyboard.press("Escape");
    await expect(dialog).toBeVisible();
    await dialog.getByText("Cancel booking").click();
    await decision.getByText("Yes, cancel booking").click();
    await expect(dialog).toBeHidden({ timeout: 15000 });
    await guest.getByLabel(date + " available").waitFor({ timeout: 8000 });
    await admin.setViewportSize({ width: 390, height: 844 });
    await admin.locator("[data-sonner-toast]").first().waitFor({ state: "hidden" });
    await scan(admin, "agenda");
    await admin.getByRole("link", { name: "Bookings" }).click();
    const visibleTable = admin.locator("table:visible");
    await visibleTable.getByText(reference).waitFor();
    await scan(admin, "bookings");
    await admin.getByRole("button", { name: "Reset demo" }).click();
    await admin.getByRole("button", { name: "Restore sample bookings" }).click();
    await expect(visibleTable.locator("tbody tr")).toHaveCount(10, { timeout: 20000 });
    await expect(visibleTable.getByText(reference)).toHaveCount(0);
    if (recovery) {
      await admin.setViewportSize({ width: 1440, height: 960 });
      await admin.goto("/");
      await admin.getByRole("button", { name: /Overnight/ }).click();
      await admin.getByText("₱18,500", { exact: false }).first().waitFor();
      await admin.getByRole("button", { name: /22-Hour Stay/ }).click();
      await admin.getByLabel("Next month").click();
      await admin.locator('button[aria-label$=" available"]').first().click();
      await expect(admin.locator("#stay-summary")).toContainText("22-Hour Stay");
      await scan(admin, "guest-desktop");
      const edges = await admin.locator("#dates .surface, #extras .panel, .booking-grid > .panel").evaluateAll(nodes =>
        nodes.map(node => { const { x, width, top, height } = node.getBoundingClientRect(); return [x, width, top, height]; }));
      const [datesCard, extrasCard, detailsCard, summaryCard] = edges;
      expect(datesCard.slice(2)).toEqual(extrasCard.slice(2));
      expect(datesCard.slice(0, 2)).toEqual(detailsCard.slice(0, 2));
      expect(extrasCard.slice(0, 2)).toEqual(summaryCard.slice(0, 2));
    }
    console.log("Calendar, cancellation and reset passed");
    expect(errors).toEqual([]);
  } catch (error) {
    for (const [index, page] of context.pages().entries()) {
      await page.screenshot({ path: ".next/failed-" + index + ".png" }).catch(() => {});
    }
    throw error;
  } finally {
    const cookie = (await context.cookies(origin)).find(c => c.name === "villa-sol-demo");
    await browser.close();
    if (cookie) {
      const { payload } = await jwtVerify(cookie.value, signingKey(), { audience: "villa-sol", algorithms: ["HS256"] });
      const id = payload.sub!;
      const { data, error } = await receiptStorage().list(id);
      if (error) throw new Error("Test cleanup failed");
      await removeReceipts(data.map(item => id + "/" + item.name));
      await sql`delete from public.demo_sessions where id = ${id}`;
      console.log("Browser test session removed");
    }
  }
}

main().catch(error => {
  console.error(error.name, error.message.split("\n")[0].replace(/https?:\/\/\S+/g, "[url]"),
    error.stack.split("\n").filter((line: string) => line.includes("flow.ts:")).slice(-2));
  process.exitCode = 1;
}).finally(() => sql.end());
