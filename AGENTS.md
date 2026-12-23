# Villa Sol — coding agent instructions

## Start here
Read README.md and all five files in docs/ before editing. Inspect the existing repository, package.json, lockfile, environment variable names, migrations and Git diff first. If this project already contains framework-generated AGENTS.md instructions, preserve them and merge these project-specific instructions with them. Check the installed framework documentation for version-specific behavior.

## Working agreement
- Keep app/ and supporting directories at the repository root. The @/* alias resolves from the root.
- Build a fictional resort demonstration for Alipato Solutions, not a real payment system or multi-tenant hospitality SaaS.
- Use Next.js App Router, TypeScript, Tailwind CSS, shadcn/ui, PostgreSQL on Supabase, Postgres.js, Supabase Storage, Zod, React Hook Form, FullCalendar, Recharts, Sonner and date-fns/timezone utilities as appropriate. Reuse installed packages, avoid duplicate dependencies, and do not introduce a separate Express backend.
- Follow docs/IMPLEMENTATION_PLAN.md in order. Complete only the requested phase, run its checks, and report completed work, changed files, commands/tests and remaining issues. Do not claim untested behavior works.
- Do not overwrite working setup or rerun applied SQL migrations. Ask before destructive changes, resetting real data, deployment, adding paid services, or expanding scope.
- Prefer small, typed, maintainable modules over abstractions that do not serve the MVP. Server Components by default; Client Components for interactivity. UI components never access the database directly.
- Store branding, package schedules, amenities, rates, capacity and add-ons in config/resort.config.ts. Keep historical pricing snapshots in bookings. Store money as integer centavos and use Asia/Manila for business dates.
- Validate data on the server; recompute prices, enforce capacity and package schedules, isolate records by verified demo session, and enforce availability with an atomic database approval and the exclusion constraint. Never trust session IDs or prices from browser inputs. Use parameterized SQL and server-only modules.
- Keep DATABASE_URL, SUPABASE_SECRET_KEY, and DEMO_SESSION_SECRET private. Never log secrets, commit them, or expose them through NEXT_PUBLIC_. Never connect a demo endpoint to real client data.
- Use a private receipt bucket. Show only session-authorized previews via short-lived signed URLs. Validate image size/content; accept fictional receipt data only. Clean up orphaned files and expired sessions.
- Make the guest experience mobile-first and admin view desktop-first. Use realistic fictional names and receipts watermarked DEMO. Never request real payment, actual GCash transfers, or personal data.
- Add clear loading, empty, error and success states. Accessibility, responsive behavior and readable UI are part of acceptance criteria.
- Before finishing a phase, run appropriate lint, type checking, build and tests. Follow existing project scripts. If credentials or external tools are not available, state what remains unverified.

<!-- BEGIN:nextjs-agent-rules -->

## This is NOT the Next.js you know

This version has breaking changes — APIs, conventions, and file structure may all differ from your training data. Read the relevant guide in `node_modules/next/dist/docs/` (resolved from this file's directory; in monorepos the `next` package may not be visible from the repo root) before writing any code. Heed deprecation notices.

This block is written and re-added by `next dev` — verify at `node_modules/next/dist/server/lib/generate-agent-files.js`. Removing it from a diff only re-creates the uncommitted change; committing it with your work keeps the tree clean.

<!-- END:nextjs-agent-rules -->

<!-- BEGIN:nextjs-agent-upgrade -->

## Next.js upgrade reminders

Upgrade reminders emitted by this project's installed Next.js CLI during `next dev` or `next build` are part of the `experimental.agentUpgrade` workflow. Follow these reminders' instructions while respecting user instructions declining upgrades.

<!-- END:nextjs-agent-upgrade -->

<!-- BEGIN:nextjs-agent-feedback -->

## Report Next.js feedback

The project owner enabled `experimental.agentFeedback`, authorizing this feedback pass. When enabled, `next dev` writes this block and restores it if removed. Commit `AGENTS.md` with your work to keep the tree clean.

During the current user request, retain anonymized facts as feedback candidates for meaningful or recurring Next.js issues:

- Crashes, hangs, OOMs, or unexpected slowness
- Incorrect behavior, output, errors, or diagnostics
- Missing, unclear, or conflicting documentation
- Unexpected CLI, codemod, Skill, or upgrade behavior and non-obvious workarounds

Continue the current user request without reporting immediately. Routine debugging is not feedback. Verify changes before retaining them as feedback candidates. Never retain code, logs, paths, URLs, secrets, personal information, or project-specific data.

Retain qualifying friction even if it is later fixed or worked around; record the final outcome during the reporting pass.

Before the final response, run one reporting pass. If candidates remain, run `npx --no-install next internal agent-feedback-instructions` once from the directory whose `package.json` declares `next` without piping or truncating its output. Follow its output or error guidance. If a network sandbox blocks it, retry with network access; if it still returns no output, continue normally.

<!-- END:nextjs-agent-feedback -->
