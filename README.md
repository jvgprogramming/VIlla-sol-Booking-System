# Villa Sol Resort Booking System

A fictional Tagaytay private resort booking and management demo by Alipato Solutions. The objective is a camera-ready 5–7 day MVP and a reusable single-property client boilerplate, not a production payment system.

## Documents
- [Project overview](docs/PROJECT_OVERVIEW.md): scope, users, requirements and acceptance criteria.
- [Architecture](docs/ARCHITECTURE.md): stack, routes, security and code structure.
- [Database schema](docs/DATABASE_SCHEMA.md): copy-paste SQL, data rules and seed strategy.
- [Implementation plan](docs/IMPLEMENTATION_PLAN.md): sprint tasks and phase gates.
- [UI requirements](docs/UI_REQUIREMENTS.md): layouts, states and visual design.
- [Showcase and rebranding](docs/SHOWCASE.md) covers the recording sequence, expected totals and property settings.
- [AGENTS.md](AGENTS.md): project-specific coding-agent rules.

This is a [Next.js](https://nextjs.org) project bootstrapped with [`create-next-app`](https://nextjs.org/docs/app/api-reference/cli/create-next-app).

## Getting Started

First, run the development server:

```bash
npm run dev
# or
yarn dev
# or
pnpm dev
# or
bun dev
```

Open [http://localhost:3000](http://localhost:3000) with your browser to see the result.

You can start editing the page by modifying `app/page.tsx`. The page auto-updates as you edit the file.

The layouts use the locally bundled Inter variable font from Fontsource. The cover is an original AI-generated image of the fictional property. Builds need no remote font or image requests.

## Villa Sol setup

### Account-based bookings

This Free project was created after June 3, 2026. [Supabase requires custom SMTP for template editing](https://supabase.com/changelog/46599-changes-to-email-template-customisation-on-free-tier) when using this plan. Configure a sender before running the updater. Renewing a management token will not change this restriction.

To apply the Villa Sol guest email template to the connected hosted project, run `node --env-file=.env.local scripts/update-auth-templates.mjs` from this directory. Enter a short-lived Supabase personal access token only at the hidden terminal prompt. Revoke it after use. The command verifies the two template bodies after updating them. It does not send emails or change SMTP settings. Add `--check` for offline validation only.

The same app and database now support a shared Villa Sol calendar. The default is `BOOKING_MODE=property`. Use this value at build time and runtime. Only the explicit `demo` setting starts disposable sessions with sample data, admin access and reset. Restart and rebuild after switching modes. All payments remain simulated.

1. On fresh installs apply the three SQL files in `supabase/migrations` in filename order. The connected project already has all three. Permanent bookings have a guest account ID and no demo session. Demo cleanup cannot remove them.
2. Enable Supabase Auth email sign-in and new signups. Set the Supabase Site URL to the app's exact origin, including the local port during development. Open email links in the same browser. For both a link and a numeric code, paste [the guest email HTML](supabase/templates/guest-sign-in.html) into the **Magic Link** and **Confirm signup** [email templates](https://supabase.com/docs/guides/auth/auth-email-templates). Set `APP_URL` to the canonical HTTPS origin when hosting and allow it in the Supabase redirect settings. For local testing use the same host, port and browser throughout. Configure [SMTP](https://supabase.com/docs/guides/auth/auth-smtp) before opening registration.
3. Staff and owners need a verified Supabase account with a password. Use the intended account's UUID to run `npm run team -- <uuid> owner` in a trusted terminal. The same command accepts `staff` or `revoke`. No first visitor is automatically promoted. Staff and owners currently share booking operations. Team changes require operator access.
4. Guests sign in at `/login` to view their own stays at `/booking`. Staff sign in with email and password at `/login?next=admin`. Guest links and codes only grant guest access, even for team members. The server rotates HTTP-only cookies on access-token expiry with a seven-day renewal window, subject to the provider's session policy. Sign-out clears both credentials. Use HTTPS for hosted deployments.
5. Test only in a fictional environment. With a property build running at 127.0.0.1:3488 use `npm run test:accounts`. It generates two test identities and codes without email delivery, exercises account separation and conflicts, then removes those fixtures. Use `BOOKING_MODE=demo` for both build and server when running the earlier demo walkthrough and `test:e2e`.

Before public use, configure request throttling and email delivery, designate an owner, verify backups and restore, and replace the sample payment workflow. Keep testing with fictional guests.

Keep the App Router in `app/` and supporting folders alongside it. The `@/*` alias points to the project root. Use npm ci on a fresh checkout. The shadcn configuration already exists.

For a new environment, copy .env.example to .env.local without overwriting existing credentials. Set DATABASE_URL to the Supabase session pooler URL on port 5432, SUPABASE_URL and SUPABASE_SECRET_KEY to the matching project values and DEMO_SESSION_SECRET to at least 32 random bytes encoded as hex. The public [Supabase CA](https://supabase-downloads.s3-ap-southeast-1.amazonaws.com/prod/ssl/prod-ca-2021.crt) in supabase-ca.crt verifies the database connection.

Inspect existing tables first. Only for a fresh database, apply the [schema](docs/DATABASE_SCHEMA.md) once. Use a private booking-receipts bucket limited to 2 MiB and JPEG, PNG and WebP. Never commit local credentials.

While npm run dev is running, open [the local database check](http://localhost:3000/api/health). A successful SELECT 1 returns HTTP 200. Production returns HTTP 404.

Run npm run lint, npx tsc --noEmit and npm run build. Keep the demo local until expired-session cleanup and deployment checks are complete.

## Phase 2 core logic

The [initial migration](supabase/migrations/001_initial_schema.sql) matches the existing Supabase schema. Never run it again on an initialized project.

Follow the initial schema with the [booking activity migration](supabase/migrations/20261223022258_booking_activity.sql) and [account migration](supabase/migrations/20261223071832_property_accounts.sql). The remaining walkthrough describes explicit demo mode.

- Send a same-origin POST to `/api/demo/start` before loading session data. New sessions get ten fictional bookings. Opening an existing empty Phase 1 session also initializes its fixtures.
- GET `/api/availability?month=2027-01&package=overnight` returns an array of dates with status `available`, `booked` or `past`. Package keys are `day`, `overnight` and `full`.
- Use the Server Actions in `actions/booking.actions.ts`. Pass `submitBooking` a `BookingInput` and either a fictional image File or `"sample"`. Reuse the same request UUID for retries. Use fictional names, validly formatted fictional email addresses on any domain, and optional Philippine mobile numbers in `09XX XXX XXXX` format. Set `fictionalData` to true only after confirmation.
- GET `/api/receipts/[bookingId]` verifies ownership. Seeded examples use generated DEMO images. Submitted receipts use private WebP objects and 60-second signed redirects. Reset replaces only the current session’s bookings and removes its uploaded files.
- Use `updateBooking(id, action)` for approve, cancel or complete and `resetDemo()` for a fresh set of fixtures. Server Actions derive the session from the cookie. Call the server-side `dashboard` repository with a verified session ID and Manila month for metrics.

Run `npm test` for offline tests. Run `npm run test:integration` only with a dedicated fictional Supabase project in `.env.local`. The integration test creates two temporary sessions and private receipts and cleans up its own data on completion. An interrupted process may leave test data behind. Scheduled cleanup of expired sessions remains a prerequisite for public deployment.

## Phase 3 walkthrough

Run `npm run dev` and open the [guest view](http://localhost:3000/). Select a stay and available date, use the prefilled fictional guest and sample receipt, confirm fictional data and submit. Save the reference shown on the confirmation page.

Open the [admin overview](http://localhost:3000/admin) in another tab of the same browser. Find the reference, open Details to preview the deposit receipt, and approve the request. The selected month controls the revenue, confirmed count and occupancy cards. Pending approvals and the bookings list cover all dates. Use the [master calendar](http://localhost:3000/admin/calendar) to inspect the stay and six months of booked revenue. On small screens the calendar shows a monthly agenda.

Return to the guest view to see booked dates. Availability refreshes every five seconds while visible and when the tab becomes visible. Cancelling a confirmed booking releases its slot. Reset demo restores the ten sample stays for this session only.

For the browser test, use a dedicated fictional Supabase project. Install Chromium with `npx playwright install chromium` or set `CHROMIUM_PATH` to a compatible executable. Run `npm run build`, then `npm run start -- -H 127.0.0.1 -p 3488`. In a second terminal run `npm run test:e2e`. It uses a new browser context, writes screenshots under `.next/`, checks keyboard interaction and accessibility, and removes the temporary demo session and receipts on completion.

## Phase 4 operations

Run the browser test again with `TEST_RECOVERY=1` to exercise temporary availability and receipt errors, invalid and valid image uploads, session rejection and desktop package selection. The browser test uses only the loopback address. Test screenshots contain fictional booking details and belong outside version control.

### Expired sessions

Run `npm run cleanup` for a read-only count of the next batch. On a dedicated disposable demo project, `npm run cleanup -- --apply` removes **up to 25 expired sessions and their private receipts**. Confirm the intended environment before applying. Each session is locked and checked for expiry again. The job only removes UUID-named WebP files under that session's folder. It leaves unexpected objects for inspection. A failed storage check or deletion keeps the database row so the next run can retry. Shared samples are generated on demand.

No scheduled job is installed. Before public access, configure a trusted scheduled worker with the same private environment, monitor failures and repeat batches until the backlog clears. In a hosted worker that injects environment variables directly, use `node --conditions=react-server --import tsx scripts/cleanup-expired-demos.ts --apply` with the test runner dependency installed. Keep the cleanup command off public HTTP routes.

### Preview checklist

- The local app retains the session pool on port 5432. For a future serverless preview, set a separate server-only transaction connection string from Supabase on port 6543. The app uses one connection per process, disables prepared statements and limits pipelining to one on that port. See [Supabase connection modes](https://supabase.com/docs/guides/database/connecting-to-postgres). Verify TLS, concurrent transactions and connection counts on the actual host.
- Keep the four environment values private and the CA certificate available. Verify that production health checks return 404 and that HTTPS cookies are Secure, HttpOnly and SameSite=Lax. Recheck anonymous access to all tables and the private storage bucket.
- Session creation is capped at 30 per minute across the project. Submission allows ten saved guest bookings per minute per session and 100 alongside the ten samples. The 2 MiB file limit is enforced separately from the 3 MiB multipart request limit. Failed attempts and resets can evade saved-row limits. Set platform rate limits for anonymous requests, starts, uploads and reset before public use.
- A local production build exercises the app and database. Hosted networking, cold starts, scheduling and resource limits require a separate authorized preview. Keep the app local until these checks pass.

## Deployment
Vercel + Supabase is the planned deployment. Review and test the serverless database connection strategy before deploying (do not assume local session pooling or Postgres.js transaction-mode behavior is suitable without testing). Never expose demo credentials, live payment instructions or real client data. Production client deployments require separate authentication, operational policies and security review.

## Learn More

To learn more about Next.js, take a look at the following resources:

- [Next.js Documentation](https://nextjs.org/docs) - learn about Next.js features and API.
- [Learn Next.js](https://nextjs.org/learn) - an interactive Next.js tutorial.

You can check out [the Next.js GitHub repository](https://github.com/vercel/next.js) - your feedback and contributions are welcome!

## Deploy on Vercel

The easiest way to deploy your Next.js app is to use the [Vercel Platform](https://vercel.com/new?utm_medium=default-template&filter=next.js&utm_source=create-next-app&utm_campaign=create-next-app-readme) from the creators of Next.js.

Check out our [Next.js deployment documentation](https://nextjs.org/docs/app/building-your-application/deploying) for more details.
