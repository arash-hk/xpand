@AGENTS.md

# XPand coworking management app

Custom build for XPand Corp (Tehran coworking, formerly Servcorp). Goal right now: a working demo to show the owner, then a contract.
Solo developer (also the PM). The user writes in Persian; reply in Persian.

Feature list and decisions (source of truth, tick items as they ship): https://claude.ai/artifact/U8ExhnQpDE2vYWZzp98Gf8

## Stack
Next.js 16 App Router (Cache Components ON — read `node_modules/next/dist/docs/` before using routing/caching APIs; no `export const dynamic`, use `await connection()` inside a `<Suspense>` for live data) · TypeScript · Prisma 6 + PostgreSQL · Tailwind 4 · Vazirmatn font bundled locally (no Google Fonts: they can fail from Iran).

## Conventions
- UI is Persian, RTL (`<html dir="rtl">`). Brand color `#563a35` → Tailwind `brand-*` scale in `globals.css`.
- Money: stored in rial as `BigInt`; UI shows toman by default (`formatMoney`). Never use floats for money.
- Dates: stored UTC; show Jalali (`formatJalali`), invoices also Gregorian. Timezone Asia/Tehran.
- Billing rules live in `src/lib/billing.ts` as pure functions — keep DB access out of it.
- External services (SMS, payment gateway, USD free-market rate) go behind an interface with a `mock` implementation selected by env (`SMS_PROVIDER`, `PAYMENT_GATEWAY`, `RATE_PROVIDER`). Real providers come later.
- Every change to invoices, payments or late fees writes an `AuditLog` row.

## Business decisions (from the XPand manager)
- Invoice drafts are created on the 1st of each month for that same month (decision 2026-11-29, replaces "last day of the month for the next month"); due in 7 days; VAT 10%; billed to a person (no Moadian e-invoice); invoice PDF in ENGLISH only with XPand branding (decision 2026-11-30, replaces bilingual FA/EN).
- Late fee 1% per day on the same invoice, charged on the unpaid subtotal WITHOUT tax, no grace days, no cap (manager, 2026-11-30). NOT in members' contracts yet → `Branch.lateFeeEnabled` defaults to false (seed turns it on for the demo).
- ~50 people on shared/dedicated desks + ~50 people in 20 private offices. Meeting room: 900,000 toman/hour, no free quota; outside guests can request too.
- Payments: mostly bank transfer today → manual entry + member-reported receipts with admin confirmation first; gateway later. Snapshot the free-market USD rate on every payment.
- Roles: MEMBER, COMPANY_ADMIN (brand manager), BRANCH_ADMIN, SUPER_ADMIN (all branches).

## Multi-branch (2026-11-29, pulled forward from phase 3)
Super admin picks a branch in the sidebar switcher (cookie `xp_branch`, empty = all branches); `getCurrentUser().viewBranchId` carries it and `branchScope()` / `resolveBranchId()` honour it, so every admin page and action is branch-aware with no extra code. `/admin/branches` (super admin only): branch cards, new branch (billing defaults copied from the first branch, late fee off), branch admins (add / cut access). Seed has two branches: THR and VNK (admin 09120000002).

## Deployment (2026-11-30)
Docker: `Dockerfile` + `docker-compose.prod.yml` (app, postgres, caddy for HTTPS, ops = crond for `/api/cron/hourly` + `/api/cron/daily` + nightly `deploy/ops/backup.sh`). Restore: `deploy/restore.sh`. Health: `/api/health`. Mirrors for Iran (Blueserver has none): Docker Hub mirrors in daemon.json + optional build args `NPM_REGISTRY` / `APT_MIRROR` / `PRISMA_ENGINES_MIRROR`. Test domain `app.xpandcorp.xyz`. Guide (Persian): `docs/deploy.md`; owner demo walkthrough: `docs/demo-script.md`. Public marketing landing at `/` (hero, features, how-it-works, CTA; `src/app/page.tsx`), removed from the auth proxy matcher so it is public; scrollbars hidden app-wide via a `.no-scrollbar` utility on the sidebar nav, dropdowns and table scroll areas. Demo master login code `00000` logs any member in (`src/lib/otp.ts`, mock + `DEMO_SHOW_OTP=true` only; dead with a real SMS panel). `DEMO_SHOW_OTP=true` shows the mock login code on screen (only while SMS_PROVIDER=mock). Logs: one JSON line per event (`src/lib/log.ts`: `auth.otp`, `auth.login`, `sms` with masked mobile); the mock SMS also prints the full text with the code (`sms.mock`), real providers never log the body. Claude deploys via the Dokploy MCP `application-deploy` (allowed in `.claude/settings.local.json`); Dokploy "Rebuild" does NOT pull new code, "Deploy" does. Live on Dokploy (2026-11-30, server 2.28.71.171, outside Iran): project `xpand` = Postgres 16 service `xpand-db-dpdb4p` + app built from the Dockerfile off public GitHub `arash-hk/xpand` branch `main` (redeploy by hand in Dokploy after pushing; no webhook yet), volume `xpand-storage` → `/app/storage`. Dokploy schedules replace the compose `ops` container: `cron-hourly` (5 * * * *), `cron-daily` (30 0 * * *, Asia/Tehran) and `seed-demo (manual only)` (disabled; run manually, wipes the DB). Domains: `app.xpandcorp.xyz` (needs the Cloudflare A record → 2.28.71.171) and fallback `xpand-app-y8qjdm-5d0706-2-28-71-171.sslip.io`. No DB backups yet (no Dokploy backup destination configured). Caddy / ops from `docker-compose.prod.yml` are unused on Dokploy.

## UI kit (redesign 2026-11-29)
Visual source: Figma "XPand — UI direction" (https://www.figma.com/design/svoQQTRmCopZVk4ae6uotc). Tokens live in `globals.css` (`canvas`, `surface`, `line`, `ink`/`ink-2`/`ink-3`, `copper`, `side-*`, status colors) with the same names as the Figma variables; never use raw hex in components.
Build pages from `src/components/ui.tsx` (PageHeader with crumbs, Card/flush, StatCard, Table, Badge, Code, Avatar, EmptyState, Toolbar), `tabs.tsx` (LinkTabs), `pager.tsx`, `search-box.tsx` and `skeleton.tsx` fallbacks. Icons: `lucide-react`. Figma only for screens with a new pattern (invoice PDF, booking calendar); everything else straight in code.

## Workflow (user rule)
After every feature: tick it in the feature list and make a git commit. If the build differs from the feature list, add a note under that item. Never add or remove feature-list items or change its structure.

## Commands
`npm run db:up` (docker Postgres) · `npm run jobs:daily` (nightly) · `npm run jobs:hourly` (rate + booking reminders) · `npm run db:migrate` · `npm run db:seed` (wipes + recreates demo data relative to today) · `npm run dev` · `npm run build` · `npm run lint`

## Done: phase 1A (2026-11-29)
OTP login (mock SMS, `src/lib/otp.ts`) + signed-cookie session (`src/lib/session.ts`), DAL in `src/lib/auth.ts` (`requireAdmin`/`requireMember`, `branchScope`), `/admin` (dashboard, occupancy, members, companies, spaces, contracts, SMS log) and `/panel`. Contracts check seat capacity per date range (`src/lib/occupancy.ts`).
Patterns: every page = sync shell + async content inside `<Suspense>`; forms use `ActionForm` + Server Actions returning `FormState` (`src/lib/forms.ts`); Jalali date inputs via `src/lib/jalali.ts`.
Branch settings at `/admin/settings` (also covers the 1C late-fee rules UI). Member documents: admin-only upload/view at the member page, files under STORAGE_DIR (`src/lib/storage.ts`), served by `/admin/documents/[id]`. Phase 1A is closed. Excel import dropped (user decision 2026-11-29); members are entered by hand.

## Phase 1B (2026-11-30): invoices
`src/lib/invoicing.ts` (DB) + `billing.ts` (pure). Periods are JALALI months; drafts for a month are built from contracts (one invoice per billed member, prorated rent lines) by `generateDrafts` (button on `/admin/invoices`, safe to rerun). Drafts have no number; `approveInvoice` assigns `CODE-JYEAR-00001` under a branch row lock, sets issue/due/previous balance, and sends the INVOICE_ISSUED SMS. Issued invoices never change: new charges go to the member's next-month draft (`addCharge`), fixes are `voidInvoice` / `reissueInvoice` with a reason. Ledger: `src/app/admin/members/ledger.tsx` (member and brand pages). Invoice PDF: `/invoice/[id]`, an English A4 print page ("Download PDF" = browser save as PDF), open to branch admins, the billed member and their brand manager; drafts admin-only.
## Phase 1C (2026-11-30): reminders and late fees
`src/lib/jobs.ts` runs nightly (`/api/cron/daily` with `Authorization: Bearer $CRON_SECRET`, or `npm run jobs:daily`; admin "run now" on `/admin/overdue`): day-1 drafts, mark OVERDUE, keep one LATE_FEE line per overdue invoice (skips waived, fee-off branches, pending payments), reminder SMS on `Branch.reminderDays`. SMS texts in `src/lib/sms-templates.ts`; automatic SMS are de-duplicated by `SmsLog.tag`. Waive = `waiveLateFee` (reason logged). A server crontab is still needed in production.
## Phase 1D (2026-11-30): payments and USD rate
`src/lib/payments.ts`: `recordPayment` (admin, confirmed at once), `reportPayment` (member, PENDING with receipt), `confirmPayment` / `rejectPayment`; allocation oldest-open-first (`planAllocation`), leftover = account credit; every confirmed payment snapshots the USD rate at `paidAt` (`src/lib/rates.ts`, RATE_PROVIDER, hourly `/api/cron/rate` or `npm run jobs:rate`). Gateway: `src/lib/gateway.ts` (PAYMENT_GATEWAY=mock → `/pay/mock/<authority>`, callback `/api/pay/callback`, idempotent on `gatewayAuthority`, per-transaction cap PAYMENT_MAX_RIAL). Receipts served by `/receipts/[id]`. Admin: `/admin/payments` (+ form on invoice page); member: `/panel/invoices`.
Forms keep their submit button disabled until hydration (`useHydrated`): a pre-hydration submit falls back to a full-page POST whose response breaks with Cache Components.
## Phase 2 (2026-11-30): bookings, announcements, member panel
`src/lib/bookings.ts`: 30-minute slots inside `Branch.openHour..closeHour` (Tehran, +03:30), overlap check under a room row lock, approve → MEETING_ROOM line on the member's draft (next month's if this month is issued), guests pay on site, member cancel until `Branch.cancelHours`, 1-hour reminder in `runHourlyJobs` (`/api/cron/hourly`, `npm run jobs:hourly`). Calendar UI: `src/components/booking-calendar.tsx` + `src/lib/week.ts`; pages `/panel/bookings`, `/admin/bookings`, public `/book`. Announcements `/admin/announcements` (optional one-time SMS to all active members). Member panel: dashboard, profile (email only), CSV exports `/panel/export/{payments|bookings}`, brand manager teammate requests (`User.approvalPending`, approved on the admin member page).
Not built: ParadiseHub benchmark, guest online payment, announcement → invoice notice, PDF export of history.
