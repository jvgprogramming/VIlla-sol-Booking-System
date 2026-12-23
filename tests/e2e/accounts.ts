import { chromium, expect } from "@playwright/test";
import { supabaseAdmin } from "@/lib/supabase";
import { sql } from "@/lib/db";
import { removeReceipts } from "@/services/storage.service";
import { submit, changeStatus } from "@/services/booking.service";
import { recordActivity } from "@/services/activity.service";
import { bookings } from "@/repositories/booking-view.repository";
import { PROPERTY } from "@/lib/booking-scope";
import { localDate, shiftDate } from "@/lib/dates";

const origin = "http://127.0.0.1:3488";
const ids: string[] = [];


async function run() {
  const browser = await chromium.launch({ executablePath: process.env.CHROMIUM_PATH });
  try {
    const visitor = await browser.newPage({ baseURL: origin });
    await visitor.goto("/?code=missing-browser-cookie");
    await visitor.getByText("Open the newest link", { exact: false }).waitFor();
    await visitor.goto("/#error_code=otp_expired");
    await visitor.getByText("This link could not be used", { exact: false }).waitFor();
    await expect(visitor.getByText("Send sign-in link", { exact: true })).toBeVisible();
    await expect(visitor.getByLabel("Email code")).toHaveCount(0);
    console.log("Missing browser cookie and expired link recovery passed");
    await visitor.goto("/admin");
    await visitor.getByText("Staff sign in").waitFor();
    expect((await visitor.request.post("/api/demo/start")).status()).toBe(404);
    console.log("Anonymous access and demo bootstrap blocked");

    async function account(inline = false) {
      // Generate a disposable test code without delivering any email.
      const email = "villa-test-" + crypto.randomUUID() + "@example.com";
      const result = await supabaseAdmin.auth.admin.generateLink({ type: "magiclink", email });
      if (result.error) throw new Error("Temporary account creation failed: " + result.error.code);
      const id = result.data.user.id;
      ids.push(id);
      const context = await browser.newContext({ baseURL: origin });
      const page = await context.newPage();
      const original = await context.newPage();
      await original.goto("/");
      await original.getByRole("link", { name: "Sign in", exact: true }).waitFor();
      await page.goto(inline ? "/" : "/login");
      if (inline) {
        // Wait for the client availability effect before changing controlled fields.
        await page.locator(".date-choice").first().waitFor();
        await page.getByLabel("Guests", { exact: true }).selectOption("22");
        await page.locator("#stay-summary").getByText("Sign in to book").click();
        await expect(page.getByLabel("Guests", { exact: true })).toHaveValue("22");
      }
      await page.getByText("I already have a code").click();
      await page.locator('input[name="email"]').fill(email);
      await page.getByLabel("Email code").fill(result.data.properties.email_otp);
      await page.getByRole("button", { name: "Sign in", exact: true }).click();
      if (inline) {
        await page.getByText("Submit booking request").waitFor();
        await expect(page.getByLabel("Guests", { exact: true })).toHaveValue("22");
        await expect(page.getByLabel("Email address")).toHaveValue(email);
      } else await page.waitForURL(origin + "/booking");
      await original.getByText("Sign out", { exact: true }).waitFor();
      await original.close();
      return { page, email, id };
    }
    const a = await account(true);
    await a.page.getByRole("link", { name: "My bookings", exact: true }).click();
    await a.page.getByText("No bookings yet.", { exact: false }).waitFor();
    await a.page.context().clearCookies({ name: "villa-sol-account" });
    await a.page.reload();
    await a.page.getByText("No bookings yet.", { exact: false }).waitFor();
    await a.page.goto("/login");
    await a.page.waitForURL(origin + "/booking");
    console.log("Guest navigation and renewal after access expiry passed");
    const b = await account();
    const date = shiftDate(localDate(new Date()), 400 + Math.floor(Math.random() * 900));
    const draft = { date, packageKey: "day", guestCount: 10, requestId: crypto.randomUUID(), guestName: "Test Guest",
      guestEmail: a.email, paymentMethod: "gcash", fictionalData: true } as const;
    const first = await submit(PROPERTY, draft, "sample", a.id);
    const second = await submit(PROPERTY, { ...draft, guestEmail: b.email }, "sample", b.id);
    expect(second.id).not.toBe(first.id);
    expect((await submit(PROPERTY, draft, "sample", a.id)).id).toBe(first.id);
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

    const password = crypto.randomUUID() + "!Aa2";
    const setup = await supabaseAdmin.auth.admin.updateUserById(b.id, { password });
    if (setup.error) throw new Error("Test password setup failed");
    await visitor.goto("/login?link=expired");
    await visitor.getByLabel("Email address").fill(b.email);
    await visitor.getByText("Use a password", { exact: true }).click();
    await expect(visitor.getByLabel("Email address")).toHaveValue(b.email);
    await expect(visitor.getByRole("alert").filter({ hasText: "This link" })).toHaveCount(0);
    await visitor.getByLabel("Password", { exact: true }).fill(password);
    await visitor.getByRole("button", { name: "Sign in", exact: true }).click();
    await visitor.waitForURL(origin + "/booking");
    await visitor.getByText(second.reference_id, { exact: false }).waitFor();
    await visitor.goto("/admin");
    await visitor.getByText("Staff sign in", { exact: true }).waitFor();
    console.log("Guest password fallback and restricted dashboard passed");
    async function signInAsStaff() {
      await b.page.getByLabel("Work email").fill(b.email);
      await b.page.getByLabel("Password", { exact: true }).fill(password);
      await b.page.getByText("Sign in to dashboard").click();
    }
    await signInAsStaff();
    await b.page.getByText("Sign-in failed.", { exact: false }).waitFor();
    await sql`insert into villa_private.team(user_id, role) values (${b.id}, 'staff')`;
    await b.page.goto("/admin/bookings");
    await b.page.getByText("Staff sign in", { exact: true }).waitFor();
    await signInAsStaff();
    await b.page.getByRole("heading", { name: "Overview" }).waitFor();
    await b.page.context().clearCookies({ name: "villa-sol-account" });
    await b.page.goto("/admin/bookings");
    await b.page.getByText(first.reference_id).waitFor();
    expect(await b.page.getByText("Reset demo").count()).toBe(0);
    await changeStatus(PROPERTY, first.id, "approve");
    await expect(changeStatus(PROPERTY, second.id, "approve")).rejects.toThrow(/already covers this time/);
    const response = await visitor.request.get("/api/availability?month=" + date.slice(0,7) + "&package=day");
    expect(await response.json()).toContainEqual({ date, status: "booked" });
    await b.page.getByText("Sign out").click();
    await b.page.waitForURL(origin + "/");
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
