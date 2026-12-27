import { spawn } from "node:child_process";
import { existsSync, readdirSync } from "node:fs";
import { join } from "node:path";
import { chromium, expect } from "@playwright/test";
import { supabaseAdmin } from "@/lib/supabase";
import { sql } from "@/lib/db";

const origin = "http://127.0.0.1:3497";
const automatic = process.argv.includes("--check");

function browserPath() {
  if (process.env.CHROMIUM_PATH) return process.env.CHROMIUM_PATH;
  if (existsSync(chromium.executablePath()) || !process.env.LOCALAPPDATA) return undefined;
  const cache = join(process.env.LOCALAPPDATA, "ms-playwright");
  if (!existsSync(cache)) return undefined;
  return readdirSync(cache).filter(name => /^chromium-\d+$/.test(name))
    .sort((a,b) => b.localeCompare(a, "en", { numeric: true }))
    .map(name => join(cache, name, "chrome-win64", "chrome.exe")).find(path => existsSync(path));
}

async function run() {
  if (!existsSync(".next/BUILD_ID")) throw new Error("Build the app in property mode first.");
  const server = spawn(process.execPath, [require.resolve("next/dist/bin/next"), "start", "-H", "127.0.0.1", "-p", "3497"],
    { stdio: ["ignore", "pipe", "inherit"], windowsHide: true });
  let id: string | undefined;
  let browser: Awaited<ReturnType<typeof chromium.launch>> | undefined;
  try {
    await new Promise<void>((resolve, reject) => {
      const timer = setTimeout(() => reject(new Error("Local server did not start.")), 20000);
      server.stdout.on("data", chunk => {
        if (String(chunk).includes("Ready in")) { clearTimeout(timer); resolve(); }
      });
      server.once("exit", () => { clearTimeout(timer); reject(new Error("Local server exited.")); });
    });
    browser = await chromium.launch({ headless: automatic, executablePath: browserPath(), handleSIGINT: false });
    process.once("SIGINT", () => { void browser?.close(); });
    const page = await browser.newPage();
    await page.goto(origin + "/admin/login");
    const emailField = page.getByLabel("Work email");
    await expect(emailField).toBeVisible();
    if (new URL(page.url()).origin !== origin) throw new Error("Expected the local staff login.");

    // Create only a disposable identity. The app still verifies its password, session and team role.
    const email = "villa-test-" + crypto.randomUUID() + "@example.com";
    const password = crypto.randomUUID() + "!Aa2";
    const { data, error } = await supabaseAdmin.auth.admin.createUser({ email, password, email_confirm: true });
    if (error || !data.user) throw new Error("Could not create the temporary staff identity.");
    id = data.user.id;
    await sql`insert into villa_private.team (user_id, role) values (${id}, 'staff')`;
    await emailField.fill(email);
    await page.getByLabel("Password", { exact: true }).fill(password);
    if (automatic) {
      await page.getByText("Sign in to dashboard").click();
      await expect(page.getByRole("heading", { name: "Overview" })).toBeVisible({ timeout: 20000 });
      const revenue = page.getByRole("heading", { name: "Booked revenue", exact: true });
      await expect(revenue).toBeVisible();
      const period = page.getByText(/Six months through/);
      const original = await period.innerText();
      await page.getByLabel("Previous month").click();
      await expect(period).not.toHaveText(original, { timeout: 15000 });
      await page.goto(origin + "/admin/team");
      await expect(page).toHaveURL(origin + "/admin", {timeout:20000});
      await page.setViewportSize({ width: 390, height: 844 });
      await page.goto(origin + "/admin/new");
      await page.getByLabel("Guest name").fill("Test Guest");
      expect(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth)).toBeTruthy();
      await page.getByLabel("Mobile number").fill("09170000000");
      await page.getByLabel("Arrival date").fill("2099-03-11");
      await page.getByRole("button",{name:"Review booking"}).click();
      await expect(page.getByRole("alertdialog")).toContainText("Unpaid");
      await page.getByRole("alertdialog").getByRole("button",{name:"Confirm booking"}).click();
      await expect(page).toHaveURL(/admin\/bookings\?q=VS-/, {timeout:20000});
      await page.getByRole("button",{name:"Details",exact:true}).first().click();
      await expect(page.getByRole("dialog")).toContainText("Test Guest");
      await expect(page.getByRole("dialog")).toContainText("Cash");
      await page.keyboard.press("Escape");
      await page.goto(origin + "/admin/maintenance");
      await page.getByLabel("First day").fill("2099-03-15");
      await page.getByLabel("Last day").fill("2099-03-16");
      await page.getByLabel(/Reason/).fill("Pool service");
      await page.getByRole("button",{name:"Review block"}).click();
      await expect(page.getByRole("alertdialog")).toContainText("Pool service");
      await page.getByRole("alertdialog").getByRole("button",{name:"Block dates"}).click();
      await expect(page.getByText("2099-03-15 through 2099-03-16",{exact:true})).toBeVisible({timeout:15000});
      const [fixture] = await sql`select id from villa_private.closures where created_by=${id} and released_at is null`;
      expect(fixture).toBeTruthy();
      await page.setViewportSize({width:1280,height:800});
      await page.goto(origin + "/admin/calendar?month=2099-03");
      await expect(page.getByRole("link",{name:/Closed.*2099-03-15/})).toBeVisible({timeout:15000});
      await expect(page.getByRole("heading",{name:"Master calendar"})).toBeVisible({timeout:15000});
      await expect(revenue).toHaveCount(0);
      await page.getByRole("link",{name:/Closed.*2099-03-15/}).click();
      const block = page.getByText("2099-03-15 through 2099-03-16",{exact:true}).locator("../..");
      await block.getByRole("button",{name:"Reopen dates"}).click();
      await page.getByRole("alertdialog").getByRole("button",{name:"Reopen dates"}).click();
      await expect(block).toHaveCount(0,{timeout:15000});
      await page.goto(origin + "/admin");
      console.log("Staff permissions, mobile booking, maintenance block, calendar and reopening passed.");
      await page.getByRole("button",{name:"Sign out",exact:true}).click();
      await page.getByRole("alertdialog").getByRole("button", { name: "Sign out" }).click();
      await page.waitForURL(origin + "/");
      await page.goto(origin + "/admin");
      await expect(emailField).toBeVisible();
      console.log("Staff password login and logout passed.");
    } else {
      console.log("Click Sign in to dashboard. This is the shared test property. Close the window when finished.");
      await page.waitForEvent("close", { timeout: 15 * 60 * 1000 }).catch(error => {
        if (error.name !== "TimeoutError" && !page.isClosed()) throw error;
      });
    }
  } finally {
    server.kill();
    await browser?.close().catch(() => {});
    if (id) {
      await sql`delete from villa_private.team where user_id = ${id}`;
      if (automatic) {
        await sql`delete from public.bookings where entered_by=${id}`;
        await sql`delete from villa_private.closures where created_by=${id}`;
      }
      const { error } = await supabaseAdmin.auth.admin.deleteUser(id);
      if (error) throw new Error("Access revoked but test user cleanup failed.");
      console.log("Temporary staff identity removed.");
    }
  }
}

run().catch(error => {
  console.error(error.message);
  process.exitCode = 1;
}).finally(() => sql.end());
