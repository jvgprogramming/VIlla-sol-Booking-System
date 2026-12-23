# Technical architecture

## Stack and boundaries
Next.js App Router + TypeScript is both frontend and backend. Tailwind + shadcn/ui; Postgres.js for parameterized SQL against Supabase PostgreSQL; Supabase Storage for receipts; Zod + React Hook Form; FullCalendar; Recharts; Sonner; Motion only when useful; date-fns and date-fns-tz; Vercel/GitHub.

Browser -> Next.js Server Components, Client Components or Route Handlers -> Server Actions/services -> repositories -> database/private storage. No separate Express server, direct browser database access, ORM or realtime infrastructure required.

Use Server Components for initial page data, metadata and layout; Client Components for forms, selectors, interactive calendars, charts, modals and filters. Server Actions handle submit/approve/cancel/complete/reset; Route Handlers handle session start, package availability polling and scoped receipt previews. Revalidate/refresh dashboard after successful mutation and poll guest availability every five seconds with fresh server data (avoid shared cache; stop polling when hidden if practical). Same-browser guest/admin tabs share a demo session.

## Routes
- / — guest booking
- /booking/success/[referenceId] — scoped booking summary
- /admin — KPI and recent bookings
- /admin/bookings — booking list/filters if separate view is helpful
- /admin/calendar — master calendar and revenue chart
- /api/availability — package, date/month and anonymous availability only
- /api/receipts/[bookingId] — authorized preview
- /api/demo/start — initialize once, no-store; prefer POST/server action for mutation; prevent repeated creation and rate-limit
- /api/health — development-only database check, returns 404 in production

## Folder layout relative to the repository root
```text
app/
  page.tsx
  booking/success/[referenceId]/page.tsx
  admin/layout.tsx
  admin/page.tsx
  admin/bookings/page.tsx
  admin/calendar/page.tsx
  api/availability/route.ts
  api/receipts/[bookingId]/route.ts
  api/demo/start/route.ts
  api/health/route.ts
  layout.tsx
  globals.css
components/
  ui/
  guest/
  admin/
  shared/
actions/
  booking.actions.ts
  admin.actions.ts
  demo.actions.ts
services/
  booking.service.ts
  availability.service.ts
  approval.service.ts
  pricing.service.ts
  analytics.service.ts
  storage.service.ts
  demo.service.ts
repositories/
  booking.repository.ts
  analytics.repository.ts
  demo.repository.ts
config/
  resort.config.ts
  env.ts
lib/
  db.ts
  supabase.ts
  session.ts
  currency.ts
  dates.ts
  reference.ts
  utils.ts
validations/
  booking.schema.ts
  receipt.schema.ts
  admin.schema.ts
hooks/
  use-booking-price.ts
  use-availability.ts
types/
  booking.ts
  resort.ts
  dashboard.ts
data/demo-bookings.ts
public/images/
public/demo/sample-receipt.webp
supabase/migrations/
scripts/cleanup-expired-demos.ts
tests/unit/
tests/integration/
tests/e2e/
docs/
```

Create modules when needed; do not make empty placeholders for every listed file. Keep config serializable for safe client display; payment instructions are fictional. Repositories own SQL, services own transactions/business rules, actions parse/authorize inputs, UI owns presentation. Use Next.js server-only guard for DB/storage/session modules.

## Security and reliability
- Session: server-issued opaque UUID in signed HttpOnly cookie (jose or equivalent), Secure in HTTPS, SameSite=Lax, 24-hour expiry; verify signature, expiration and DB session before every request. Never accept session ID from a form or URL as authority. Every visitor can enter admin for their own fictional environment only. No hardcoded login or unrestricted global admin.
- Seed new session once in a transaction; avoid concurrent duplicate seeds; cap/rate-limit demo creation, submissions and uploads at server/platform boundary. If persistent rate limiting or cleanup is not ready, keep deployment restricted.
- Scoped queries include verified session ID; add-on reads join scoped booking; signed URLs derived from scoped booking, never arbitrary paths. API availability returns intervals only, not guest names/receipts.
- Private booking-receipts bucket; accept JPEG/PNG/WebP up to 2 MB with actual type validation, server UUID filename, short-lived signed previews. Public fixture is visibly fictional and contains no real financial identifiers; per-session private objects for submissions. On DB failure remove newly uploaded orphan; reset/cleanup removes relevant storage objects as well as database records.
- All pricing and quantities recalculated on server from config; integer centavos; snapshots and add-on rows inserted atomically. Check idempotency key and conflicts using a transaction. Do not log credentials or receipt data.
- Pending/confirmed transitions use conditional updates and the DB exclusion constraint. Catch PostgreSQL exclusion violations, show conflict, do not update KPIs optimistically before success.
- Maintain local pooled connection at module scope, with SSL and a small pool. Before Vercel deployment, validate a serverless-compatible pooling/driver strategy; Postgres.js can have query pipelining limitations with shared transaction pooling. Test actual deployed transactions before public release.
- No real payment instructions. Demo-only receipts and fictional contact data. For real client: separate database/tenant, real admin authorization, disable demo endpoints/seeding/reset, privacy and payment review, backup/retention policies.
