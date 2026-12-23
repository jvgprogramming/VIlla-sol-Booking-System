# 5–7 day MVP sprint

Work phase by phase. Three developers: backend owner, guest UI owner, admin UI owner. Coordinate interfaces and integration first. Do not introduce P2 features until MVP passes tests.

## Phase 1 — Setup and demo access (day 1)
Dependencies: none; inspect existing setup before creating or installing.
- [x] Verify Next.js/TypeScript/App Router/Tailwind, repo, lockfile and lint/build scripts.
- [x] Install missing core packages and shadcn components.
- [x] Configure Supabase project, environment placeholders, server-only DB connection and private storage.
- [x] Verify connection locally without printing secrets.
- [x] Build resort config, tokenized colors, guest/admin layouts.
- [x] Implement signed and expiring demo session, scoped checks and frictionless Enter Demo Admin button.
- [x] Run local checks. Preview deployment deferred pending authorization.
Definition of Done: framework runs, DB connects, config controls branding, sessions isolated and verified, demo admin enters own isolated view. If schema needed for session checks, apply Phase 2 migration first as a dependency; do not reapply existing schema.

## Phase 2 — Database and core logic (days 2–3)
Dependencies: Phase 1 foundations; agree DTOs with frontend.
- [x] Store migration; verify table constraints; apply only if fresh and authorized.
- [x] Implement repositories and session seed/reset with ten coherent sample records.
- [x] Implement Manila schedule and centavo pricing validation, including automatic extra guest fee.
- [x] Implement availability service and package-aware calendar API.
- [x] Validate upload size/type, handle sample receipt and private storage preview.
- [x] Implement booking submission: validate inputs, server price, schedule, request ID, unique reference, transaction for booking/add-ons, cleanup on failure.
- [x] Implement conditional approval with database overlap protection and conflict handling; cancellation/completion rules.
- [x] Build KPI and six-month revenue queries; scope every query to session.
- [x] Add unit and integration tests for price, schedule, duplicate request and overlapping approvals.
Definition of Done: booking submits pending, receipt preview works only in own session, approval updates correctly and conflicting approval fails safely; reset restores coherent fixtures; real DB-backed metrics.

## Phase 3 — UI and dashboard (days 3–5)
Dependencies: stable DTOs and Phase 2 services; UI work may run in parallel using typed fixtures.
- [x] Guest header, images, highlights, package cards, capacity.
- [x] Monthly availability calendar; selected package/date, available vs booked vs past/disabled.
- [x] Guest form, add-ons, live price, required deposit, remaining balance, fictional receipt option/upload, validation and success summary.
- [x] Admin sidebar, KPI grid, search/filter table, status badges, details and receipt modal.
- [x] One-click approve, cancel/complete where valid; clear error/loading/toast states; refresh on successful server mutation.
- [x] Master calendar with names, packages and statuses; month navigation and booking details; 6-month revenue chart.
- [x] Guest availability polls every 5 seconds and refreshes on visibility; no private data in public response.
- [x] Responsive desktop/mobile layouts; keyboard and contrast checks; optimize images and camera-ready design.
Definition of Done: complete guest flow on mobile; admin approval on desktop with immediately refreshed KPI/table; public availability updates within five seconds; calendar and chart show actual seeded data and mutations.

## Phase 4 — Test, deployment and showcase (days 6–7)
Dependencies: primary workflows complete.
- [x] Test every package, timezone/modal boundaries, adjacent and overlapping stays, concurrent approval, duplicate submission, manipulated prices and guest limits.
- [x] Test valid/invalid file uploads, storage access, session ID/reference guessing, cross-session data isolation, expiry/reset/cleanup, failed uploads/mutations.
- [x] Verify booked revenue/occupancy against known fixtures including cancelled/pending and month boundaries.
- [x] Test mobile/desktop, refresh on failures, keyboard/modal navigation, performance, skeleton/toast states.
- [x] Run lint, type checks, build, unit/integration/e2e tests; report failures honestly.
- [x] Confirm transaction pooling locally, private variables, deployment limitations, rate limits and cleanup. Hosted deployment and verification remain deferred pending authorization and hosting access.
- [x] Rebranding docs and demo video rehearsal: guest submits -> pending -> receipt preview -> approve -> confirmed status, KPI change, blocked slot. Reset and repeat.
Definition of Done: live authorized demo (or tested local preview if deploy access unavailable), no critical primary-flow/security issues, actual data-driven metrics and polished recording views, reusable config and README.

## Local verification record · 23 December 2026

The local production preview passed the Phase 4 checks. Both Supabase integration suites passed on the session and transaction endpoints. The production build, lint, TypeScript and five unit tests passed. Chromium rehearsals at 390 and 1440 pixels covered sample and uploaded receipts, simulated failures, keyboard interaction, automated accessibility checks, approval, cancellation and reset. The guest date changed to booked 2.34 seconds and 0.83 seconds after the admin table refreshed in the two runs.

The [showcase guide](SHOWCASE.md) includes the recording plan and rebranding steps. See the [operations checklist](../README.md#phase-4-operations) for the dry-run cleanup command and public launch prerequisites. No hosted deployment, scheduled cleanup or platform request limits were configured.

## Risks and mitigations
1. Double bookings: half-open timestamp overlap exclusion constraint and concurrency integration tests.
2. Leakage/abuse: signed isolated sessions, server checks on every record, private storage, rate limits, cleanup/expiry, demo-only data. No public release without these controls.
3. Stale or misleading sales demo: refresh after mutations, uncached scoped availability polling, deterministic fixture/reset, correctly labeled booked revenue, rehearsal in same-browser tabs.

## Priority
P0: booking, pricing, availability, receipt preview, approval, KPIs, session isolation. P1: chart, master calendar, filters, reset, responsive polish, loading/success states (all strongly desired for showcase). P2 deferred: gateway, emails/SMS, users, accounting/refunds, multi-property, coupons, notifications.

## Suggested showcase (30 sec)
0–4s: hook about manual messages/spreadsheets. 4–11s: mobile guest booking and automatic total. 11–20s: admin opens fictional receipt and approves. 20–27s: KPI and blocked availability. 27–30s: Alipato Solutions CTA. Label project fictional/demo; don't imply an actual client or real payments.
