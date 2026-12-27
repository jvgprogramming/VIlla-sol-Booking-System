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
      await page.getByText("Sign out").click();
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
