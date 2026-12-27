# Villa Sol Resort Booking System

Villa Sol manages private resort reservations, guest accounts and staff operations in Tagaytay.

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

### Try the staff login locally

Use a fictional Supabase test property with a current property-mode production build and Playwright Chromium installed. Run `npm run test:staff` from the project directory. The launcher starts a local preview on port 3497 and fills in the normal staff login form. Click **Sign in to dashboard** to exercise password authentication, session cookies and team permissions. The launcher confirms the disposable user's email at creation, so this test skips email delivery.

This gives staff access to the shared test calendar. Booking changes persist. Close the test browser when done. The launcher revokes the role and deletes the temporary user when the window closes or after 15 minutes. Keep the terminal running for cleanup. If the process is forcibly terminated, check Supabase for the leftover test account and revoke its staff role. Run `npm run test:staff -- --check` for an automated mobile booking and calendar check with temporary records in March 2099. Cleanup removes those records when the test exits.

### Account-based bookings

The application uses a shared property calendar. Guests sign in to request bookings. Staff need an approved team role to access the dashboard. Guests attach a deposit receipt for manual review. The application does not process transfers.

1. On fresh installs apply the SQL files in `supabase/migrations` in filename order. The connected property already has the operations migration. Each permanent booking belongs to a guest account or was entered directly by a staff member.
2. Enable the Supabase email/password provider. The server creates a confirmed guest account and signs in with the supplied password. No email verification or recovery messages are requested. An address is a login identifier, not proof of mailbox ownership.
3. Staff register at /admin/signup. Existing guests sign in and request access on that page. Owners verify the person and their account ID independently, then use /admin/team to approve, decline or revoke access. The initial owner must be assigned by a trusted operator using `npm run team -- <verified-uuid> owner`. No browser action grants ownership.
4. Guests can register at /signup or inside the booking dialog, then manage stays and change passwords at /account. The inline flow preserves the form and selected file. Staff sign in at /admin/login and can search Guests, review booking history and set a temporary password after independently checking identity. Guests should change it immediately. Staff and owner passwords cannot be reset here. Use HTTPS when hosted.
5. Test only in a fictional environment. With a property build running at 127.0.0.1:3488 use `npm run test:accounts`. It generates two password-based test identities without email delivery, exercises account separation and conflicts, then removes those fixtures.

Before public use, configure registration and login throttling, designate an owner, verify backups and restore, and replace the sample payment workflow. Keep testing with fictional guests.

Keep the App Router in `app/` and supporting folders alongside it. The `@/*` alias points to the project root. Use npm ci on a fresh checkout. The shadcn configuration already exists.

For a new environment, copy .env.example to .env.local without overwriting existing credentials. Set DATABASE_URL to the Supabase session pooler URL on port 5432, SUPABASE_URL and SUPABASE_SECRET_KEY to the matching project values. The public [Supabase CA](https://supabase-downloads.s3-ap-southeast-1.amazonaws.com/prod/ssl/prod-ca-2021.crt) in supabase-ca.crt verifies the database connection.

Inspect existing tables first. Only for a fresh database, apply the [schema](docs/DATABASE_SCHEMA.md) once. Use a private booking-receipts bucket limited to 2 MiB and JPEG, PNG and WebP. Never commit local credentials.

While npm run dev is running, open [the local database check](http://localhost:3000/api/health). A successful SELECT 1 returns HTTP 200. Production returns HTTP 404.

Run npm run lint, npx tsc --noEmit and npm run build.

## Daily operations

- **New booking** handles walk-ins, phone calls and messages. Enter at least one contact method, select the package and extras, then review. Confirmation reserves the slot immediately without creating a guest account. Record the deposit and balance in Details after verifying receipt of funds. No transfer is processed.
- **Overview** shows arrivals, departures and guests in house. Open a stay to check in during the booked interval, check out after arrival, or record a no-show after the scheduled arrival. Early checkout retains the original calendar slot. A no-show cancels the stay without issuing a refund.
- **Maintenance** closes whole Manila dates, inclusive of both days. Overnight stays cannot cross closures. Confirmed stays prevent a block. Reopening restores availability. Pending requests still require review.
- **Staff access** is owner-only. A password reset is disabled during staff review and after approval. Revocation removes dashboard access and retains guest access.

## Phase 2 core logic

The [initial migration](supabase/migrations/001_initial_schema.sql) matches the existing Supabase schema. Never run it again on an initialized project.

Follow the initial schema with the [booking activity migration](supabase/migrations/20261223022258_booking_activity.sql) and [account migration](supabase/migrations/20261223071832_property_accounts.sql).

- GET `/api/availability?month=2027-01&package=overnight` returns an array of dates with status `available`, `booked` or `past`. Package keys are `day`, `overnight` and `full`.
- Submit a booking with a signed-in guest account, confirmed details and a receipt file. Reuse the request UUID on retries.
- Only staff and owners can review uploaded receipts through short-lived signed URLs and approve bookings.

Run `npm test` for offline tests. Run `npm run test:integration` only with a dedicated fictional Supabase project in `.env.local`. The integration test creates two temporary sessions and private receipts and cleans up its own data on completion. An interrupted process may leave test data behind. Scheduled cleanup of expired sessions remains a prerequisite for public deployment.

## Phase 3 walkthrough

Run `npm run dev` and open the [guest view](http://localhost:3000/). Sign in, choose a stay and available date, attach a deposit receipt and confirm the details. Save the booking reference.

Open the [admin overview](http://localhost:3000/admin) in a separate browser profile signed in as staff. Find the reference, open Details to preview the deposit receipt, and approve the request. The selected month controls the revenue, confirmed count and occupancy cards. Pending approvals and the bookings list cover all dates. Use the [master calendar](http://localhost:3000/admin/calendar) to inspect the stay. Overview shows six months of booked revenue through the selected month. On small screens the calendar shows a monthly agenda.

Return to the guest view to see booked dates. Availability refreshes every five seconds while visible and when the tab becomes visible. Cancelling a confirmed booking releases its slot.

For the browser test, use a dedicated fictional Supabase project. Install Chromium with `npx playwright install chromium` or set `CHROMIUM_PATH` to a compatible executable. Run `npm run build`, then `npm run start -- -H 127.0.0.1 -p 3488`. In a second terminal run `npm run test:e2e`. It checks sign-in, registration and protected routes without creating bookings.

## Phase 4 operations

### Expired sessions

Run `npm run cleanup` for a read-only count of the next batch. On a dedicated disposable demo project, `npm run cleanup -- --apply` removes **up to 25 expired sessions and their private receipts**. Confirm the intended environment before applying. Each session is locked and checked for expiry again. The job only removes UUID-named WebP files under that session's folder. It leaves unexpected objects for inspection. A failed storage check or deletion keeps the database row so the next run can retry.

No scheduled job is installed. Before public access, configure a trusted scheduled worker with the same private environment, monitor failures and repeat batches until the backlog clears. In a hosted worker that injects environment variables directly, use `node --conditions=react-server --import tsx scripts/cleanup-expired-demos.ts --apply` with the test runner dependency installed. Keep the cleanup command off public HTTP routes.

### Preview checklist

- The local app retains the session pool on port 5432. For a future serverless preview, set a separate server-only transaction connection string from Supabase on port 6543. The app uses one connection per process, disables prepared statements and limits pipelining to one on that port. See [Supabase connection modes](https://supabase.com/docs/guides/database/connecting-to-postgres). Verify TLS, concurrent transactions and connection counts on the actual host.
- Keep the server credentials private and the CA certificate available. Verify that production health checks return 404 and that HTTPS cookies are Secure, HttpOnly and SameSite=Lax. Recheck anonymous access to all tables and the private storage bucket.
- Uploads are limited to 2 MiB within a 3 MiB multipart request. Set platform rate limits for sign-in, registration and uploads before public use.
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
