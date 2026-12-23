// Run from this project's root. Never print Auth configuration or credentials.
import { readFile } from "node:fs/promises";
import { createInterface } from "node:readline";
import { Writable } from "node:stream";

const project = "ryecuuhltnjsafugbklf";
const endpoint = "https://api.supabase.com/v1/projects/" + project + "/config/auth";
const normalize = value => String(value).replaceAll("\r\n", "\n").trim();

// Only display locally defined messages. Auth responses can contain private settings.
class SetupError extends Error {}
async function explainFailure(method, res) {
  const status = method + " failed with HTTP " + res.status + ". ";
  if (res.status === 401 || res.status === 403)
    return status + "Check token expiry, project access and Auth config and Project settings permissions.";
  if (method === "PATCH" && res.status === 400) {
    const detail = await res.text().catch(() => "");
    if (/smtp|free plan|free tier|default (email|mail) provider|template customi[sz]ation/i.test(detail))
      return status + "Supabase restricts template editing. Configure custom SMTP in Authentication > Emails before retrying.";
    const fields = ["mailer_templates_magic_link_content", "mailer_templates_confirmation_content"]
      .filter(field => detail.includes(field));
    if (fields.length) return status + "Check the template fields " + fields.join(", ") + ".";
    return status + "Supabase rejected the template update. New Free projects need custom SMTP to edit templates.";
  }
  return status + "No update verified.";
}

async function getToken() {
  if (process.env.SUPABASE_ACCESS_TOKEN) return process.env.SUPABASE_ACCESS_TOKEN.trim();
  if (!process.stdin.isTTY || !process.stdout.isTTY) return "";
  console.log("Villa Sol | Supabase project " + project);
  console.log("Update only Magic Link and Confirm signup email content.");
  console.log("Use a short-lived personal access token from https://supabase.com/dashboard/account/tokens");
  console.log("No token is saved. Press Enter to cancel.");
  process.stdout.write("Personal access token (hidden): ");
  const silent = new Writable({ write(_chunk, _encoding, done) { done(); } });
  const rl = createInterface({ input: process.stdin, output: silent, terminal: true, historySize: 0 });
  try {
    return await new Promise(resolve => rl.question("", value => resolve(value.trim())));
  } finally {
    rl.close();
    console.log();
  }
}

async function run() {
  if (new URL(process.env.SUPABASE_URL).hostname !== project + ".supabase.co") {
    throw new Error("Project mismatch. No update attempted.");
  }
  const html = normalize(await readFile(new URL("../supabase/templates/guest-sign-in.html", import.meta.url), "utf8"));
  if (!html.includes("{{ .Token }}") || !html.includes("{{ .ConfirmationURL }}")) {
    throw new Error("Missing template placeholders.");
  }
  const patch = {
    mailer_templates_magic_link_content: html,
    mailer_templates_confirmation_content: html,
  };
  if (process.argv.includes("--check")) {
    console.log("Local template and project validated. No network requests made.");
    return;
  }
  const token = await getToken();
  if (!token) { process.exitCode = 2; return; }
  async function request(method) {
    const res = await fetch(endpoint, {
      method, redirect: "error", signal: AbortSignal.timeout(20000),
      headers: { Authorization: "Bearer " + token, "Content-Type": "application/json" },
      body: method === "PATCH" ? JSON.stringify(patch) : undefined,
    });
    if (!res.ok) throw new SetupError(await explainFailure(method, res));
    if (method === "GET") return res.json();
    await res.body?.cancel();
  }
  const matches = settings => Object.entries(patch).every(([key, value]) => normalize(settings[key]) === value);
  const current = await request("GET");
  if (!matches(current)) {
    await request("PATCH");
    if (!matches(await request("GET"))) throw new Error("Verification failed.");
  }
  console.log("Verified both live email templates. No emails sent.");
}
run().catch(error => {
  const message = error instanceof SetupError ? error.message : "Could not verify both templates.";
  console.error(message);
  process.exitCode = 1;
});
