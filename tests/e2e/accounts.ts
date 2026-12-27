import { sampleReceipt } from "../receipt";
import { chromium, expect } from "@playwright/test";
import { supabaseAdmin } from "@/lib/supabase";
import { sql } from "@/lib/db";
import { removeReceipts } from "@/services/storage.service";
import { submit, changeStatus } from "@/services/booking.service";
import { recordActivity } from "@/services/activity.service";
import { bookings } from "@/repositories/booking-view.repository";
import { canResetGuest } from "@/repositories/guest.repository";
import { cancelUpcomingBooking } from "@/repositories/booking.repository";
import { PROPERTY } from "@/lib/booking-scope";
import { localDate, shiftDate } from "@/lib/dates";

const origin = "http://127.0.0.1:3488";
const ids: string[] = [];


async function run() {
  const browser = await chromium.launch({ executablePath: process.env.CHROMIUM_PATH });
  try {
    const visitor = await browser.newPage({ baseURL: origin });
    await visitor.goto("/admin");
    await visitor.getByText("Staff sign in").waitFor();
    expect((await visitor.request.post("/api/demo/start")).status()).toBe(404);
    console.log("Anonymous access and demo bootstrap blocked");

    async function account(inline = false) {
      const email = "villa-test-" + crypto.randomUUID() + "@example.com";
      const password = crypto.randomUUID() + "!Aa2";
      const context = await browser.newContext({ baseURL: origin });
      const page = await context.newPage();
      const original = await context.newPage();
      await original.goto("/");
      await original.getByRole("link", { name: "Sign in", exact: true }).waitFor();
      await expect(original.getByRole("link", { name: "Sign up", exact: true })).toBeVisible();
      await expect(original.getByRole("link", { name: "My bookings", exact: true })).toHaveCount(0);
      await page.goto(inline ? "/" : "/admin/login");
      if (!inline) await page.getByRole("link", { name: "Staff sign up" }).click();
      if (inline) {
        // Wait for the client availability effect before changing controlled fields.
        await page.locator(".date-choice").first().waitFor();
        await page.getByLabel("Guests", { exact: true }).selectOption("22");
        await page.locator("#stay-summary").getByText("Sign in to book").click();
        await expect(page.getByLabel("Guests", { exact: true })).toHaveValue("22");
      }
      if (inline) await page.getByText("Create an account").click();
      const form = inline ? page.getByRole("dialog") : page.locator("form:visible").filter({ hasText: "Staff sign up" });
      await form.getByLabel("Full name").fill("Test Guest");
      await form.getByLabel(inline ? "Email address" : "Work email").fill(email);
      await form.getByLabel("Password", { exact: true }).fill(password);
      await form.getByRole("button", { name: "Sign up", exact: true }).click();
      if (!inline) await page.getByRole("heading", { name: "Staff access" }).waitFor();
      else await original.getByText("Sign out", { exact: true }).waitFor();
      const [created] = await sql<{ id: string }[]>`select id from auth.users where email = ${email}`;
      const id = created.id;
      ids.push(id);
      if (inline) {
        await expect(page.getByText("Account created. You’re signed in.")).toBeVisible();
        await page.getByText("Submit booking request").waitFor();
        await expect(page.getByLabel("Guests", { exact: true })).toHaveValue("22");
        await expect(page.getByLabel("Email address")).toHaveValue(email);
      } else {
        await expect(page.getByText(id, { exact: true })).toBeVisible();
        await page.getByRole("link", { name: "My bookings" }).click();
        await page.waitForURL(origin + "/booking");
      }
      await original.close();
      return { page, email, id, password };
    }
    const a = await account(true);
    await a.page.getByRole("button", { name: "Sign out" }).click();
    await a.page.getByRole("alertdialog").getByText("Go back").click();
    await a.page.getByRole("link", { name: "My bookings", exact: true }).click();
    await a.page.getByText("No bookings yet.", { exact: false }).waitFor();
    await a.page.getByRole("button", { name: "Sign out" }).click();
    await a.page.getByRole("alertdialog").getByText("Go back").click();
    await a.page.context().clearCookies({ name: "villa-sol-account" });
    await a.page.reload();
    await a.page.getByText("No bookings yet.", { exact: false }).waitFor();
    await a.page.goto("/login");
    await a.page.waitForURL(origin + "/account");
    console.log("Guest navigation and renewal after access expiry passed");
    const b = await account();
    await visitor.goto("/signup");
    await visitor.getByLabel("Full name").fill("Test Guest");
    await visitor.getByLabel("Email address").fill(b.email);
    await visitor.getByLabel("Password", { exact: true }).fill(crypto.randomUUID() + "!Aa2");
    await visitor.getByRole("button", { name: "Sign up", exact: true }).click();
    await expect(visitor.getByRole("alert").filter({ hasText: "Email already registered" })).toBeVisible({ timeout: 10000 });
    const date = shiftDate(localDate(new Date()), 400 + Math.floor(Math.random() * 900));
    const draft = { date, packageKey: "day", guestCount: 10, requestId: crypto.randomUUID(), guestName: "Test Guest",
      guestEmail: a.email, paymentMethod: "gcash", detailsConfirmed: true } as const;
    const receipt = new File([new Uint8Array(await sampleReceipt())], "test.webp", { type: "image/webp" });
    const first = await submit(PROPERTY, draft, receipt, a.id);
    const second = await submit(PROPERTY, { ...draft, guestEmail: b.email }, receipt, b.id);
    expect(second.id).not.toBe(first.id);
    expect((await submit(PROPERTY, draft, receipt, a.id)).id).toBe(first.id);
    await expect(cancelUpcomingBooking(first.id, b.id)).rejects.toThrow(/no longer available/);
    const [owned] = await bookings(PROPERTY, first.reference_id, a.id);
    await expect(recordActivity(PROPERTY, { kind: "request", id: first.id, revision: owned.revision,
      date: shiftDate(date, 1) }, b.id)).rejects.toThrow();
    await a.page.goto("/booking");
    await a.page.getByText(first.reference_id, { exact: false }).waitFor();
    expect(await a.page.getByText(second.reference_id, { exact: false }).count()).toBe(0);
    await b.page.goto("/booking/success/" + first.reference_id);
    await b.page.getByText("Booking unavailable for this account.").waitFor();
    await b.page.goto("/admin");
    await b.page.getByText("Staff sign in", { exact: true }).waitFor();
    expect((await b.page.request.get("/api/receipts/" + first.id)).status()).toBe(403);
    console.log("Owner-specific history, references, requests and receipts passed");

    const password = b.password;
    await visitor.goto("/");
    await visitor.locator(".date-choice").first().waitFor();
    await visitor.getByLabel("Guests", { exact: true }).selectOption("23");
    const signInLink = visitor.locator('header a[href="/login"]');
    await signInLink.click();
    const modal = visitor.getByRole("dialog");
    await modal.getByText("Create an account").click();
    await modal.getByLabel("Full name").waitFor();
    await visitor.keyboard.press("Escape");
    await expect(signInLink).toBeFocused();
    await signInLink.click();
    await modal.getByLabel("Email address").fill(b.email);
    await visitor.getByLabel("Password", { exact: true }).fill(password);
    await visitor.getByRole("button", { name: "Sign in", exact: true }).click();
    await expect(modal).toHaveCount(0, { timeout: 15000 });
    await expect(visitor.getByText("Signed in successfully")).toBeVisible();
    await expect(visitor.getByLabel("Guests", { exact: true })).toHaveValue("23");
    await visitor.getByRole("link", { name: "My bookings", exact: true }).click();
    await visitor.waitForURL(origin + "/booking");
    await visitor.getByText(second.reference_id, { exact: false }).waitFor();
    await visitor.goto("/admin");
    await visitor.getByText("Staff sign in", { exact: true }).waitFor();
    console.log("Guest password login and restricted dashboard passed");
    async function signInAsStaff() {
      await b.page.getByLabel("Work email").fill(b.email);
      await b.page.getByLabel("Password", { exact: true }).fill(password);
      await b.page.getByText("Sign in to dashboard").click();
    }
    await signInAsStaff();
    await b.page.getByText("Sign-in failed.", { exact: false }).waitFor();
    await sql`insert into villa_private.team(user_id, role) values (${b.id}, 'staff')`;
    expect(await canResetGuest(b.id)).toBe(false);
    await b.page.context().clearCookies();
    await b.page.goto("/admin/login");
    await signInAsStaff();
    await b.page.getByRole("heading", { name: "Overview" }).waitFor();
    await expect(b.page.getByText("Signed in successfully")).toBeVisible();
    await b.page.context().clearCookies({ name: "villa-sol-account" });
    await b.page.goto("/admin/bookings");
    await b.page.getByText(first.reference_id).waitFor();
    expect(await b.page.getByText("Reset demo").count()).toBe(0);
    await changeStatus(PROPERTY, first.id, "approve");
    await expect(changeStatus(PROPERTY, second.id, "approve")).rejects.toThrow(/already covers this time/);
    const response = await visitor.request.get("/api/availability?month=" + date.slice(0,7) + "&package=day");
    expect(await response.json()).toContainEqual({ date, status: "booked" });
    await a.page.goto("/booking/success/" + first.reference_id);
    await a.page.getByRole("button", { name: "Cancel booking" }).click();
    await a.page.getByRole("button", { name: "Confirm cancellation" }).click();
    await expect(a.page.getByText("Booking cancelled", { exact: true })).toBeVisible();
    await expect(a.page.getByText("cancelled", { exact: true })).toBeVisible({ timeout: 10000 });
    await b.page.goto("/admin/guests?q=" + encodeURIComponent(a.email));
    await b.page.locator("summary").filter({ hasText: a.email }).click();
    await expect(b.page.getByText(first.reference_id, { exact: false })).toBeVisible();
    const temporary = crypto.randomUUID() + "!Aa2";
    await b.page.getByLabel("Temporary password", { exact: true }).fill(temporary);
    await b.page.getByRole("button", { name: "Set temporary password" }).click();
    await b.page.getByText("Temporary password set for the guest").waitFor();
    await a.page.context().clearCookies();
    await a.page.goto("/login?next=/account");
    await a.page.getByLabel("Email address").fill(a.email);
    await a.page.getByLabel("Password", { exact: true }).fill(temporary);
    await a.page.getByRole("button", { name: "Sign in", exact: true }).click();
    await a.page.locator("summary").filter({ hasText: "Change password" }).click();
    await a.page.getByLabel("Current password", { exact: true }).fill(temporary);
    await a.page.getByLabel("New password", { exact: true }).fill(crypto.randomUUID() + "!Aa2");
    await a.page.getByRole("button", { name: "Change password" }).click();
    await a.page.getByRole("alertdialog").getByText("Change and sign out").click();
    await a.page.waitForURL(origin + "/");
    await expect(a.page.getByText("Password changed. Sign in again with your new password.")).toBeVisible();
    console.log("Guest cancellation, staff reset and account password change passed");
    await b.page.goto("/admin");
    await b.page.getByRole("button", { name: "Sign out", exact: true }).click();
    await b.page.getByRole("alertdialog").getByRole("button", { name: "Sign out" }).click();
    await b.page.waitForURL(origin + "/");
    await expect(b.page.getByText("Signed out successfully")).toBeVisible();
    await b.page.goto("/admin");
    await b.page.getByText("Staff sign in").waitFor();
    console.log("Staff access, shared availability, conflict protection and sign out passed");
  } finally {
    await browser.close();
    for (const id of ids) {
      const records = await sql`select id from public.bookings where guest_user_id = ${id}`;
      await removeReceipts(records.map(r => PROPERTY + "/" + r.id + ".webp"));
      await sql`delete from public.bookings where guest_user_id = ${id}`;
      const { error } = await supabaseAdmin.auth.admin.deleteUser(id);
      if (error) throw new Error("Temporary identity cleanup failed");
    }
    await sql.end();
    console.log("Disposable account fixtures removed");
  }
}
run().catch(error => { console.error(error.message); process.exitCode = 1; });
