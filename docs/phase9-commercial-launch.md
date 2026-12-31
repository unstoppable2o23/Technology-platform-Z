# Phase 9 — Commercial Launch (overview & operating manual)

EduCompass remains ONE integrated platform: every Phase 9 feature is an
extension of the existing repository, database, authentication, design system
and navigation. No second login system, no separate frontend, no duplicate
database. This document is the operator-facing map of what exists, where it
appears, who can use it and how to run it.

## What was added, and where it appears

| Area | New functionality | Who | Where |
| --- | --- | --- | --- |
| Super Admin | Commercial operations: plans (5), subscriptions (trials, overrides, dunning), revenue, GST settings | Platform Super Admin | `/super-admin/plans`, `/super-admin/subscriptions`, `/super-admin/revenue` |
| Super Admin | Institution onboarding progress + launch state | Platform Super Admin | `/super-admin/institutions/[id]` (Onboarding card) |
| Super Admin | Data-import oversight (aggregate counts only — never row data) | Platform Super Admin | `/super-admin/data-imports` |
| Super Admin | System health additions: storage adapter status, runtime env validation | Platform Super Admin | `/super-admin/system-health` |
| Institution Admin | Onboarding checklist ("Get started") with launch | Institution Admin (`manage_institution_settings`) | `/institution/settings/get-started` |
| Institution Admin | Bulk imports (students, counsellors, teachers, parents — CSV/XLSX) | Institution Admin (`manage_institution_users`) | `/institution/settings/imports` |
| Institution Admin | Billing: current plan, trial countdown, grace banner, GST-ready invoices | Institution Admin | `/institution/settings/billing` |
| Institution Admin | Communication configuration + honest provider statuses (email/SMS/WhatsApp) | Institution Admin | `/institution/settings/emails`, `/institution/communications` |
| Everyone | Self-service password recovery (when an email provider is configured) | Any user | `POST /api/auth/password-reset/*`, link lands on `/login?reset=…` |
| Platform | Signed document downloads (session-bound, audited) | permissioned staff | `GET /api/files/[token]` |

Everything else (student dashboard, career guidance, assessments, university
exploration, scholarships, learning roadmaps, counsellor dashboard, parent
portal, CRM, admissions, appointments, tasks, workflows, white-label domains)
is the existing Phase 1–6 functionality, unchanged and regression-tested.

## Subscription plans (seeded, `npx tsx scripts/phase5-seed-plans.ts`)

| Plan | Monthly | Annual | Trial | Students | Modules | Domain/White-label |
| --- | --- | --- | --- | --- | --- | --- |
| STARTER | ₹1,499 | ₹14,999 | 14 d | 200 | 10 | no |
| PROFESSIONAL | ₹4,999 | ₹49,999 | 14 d | 1,500 | 20 | yes |
| ENTERPRISE | ₹14,999 | ₹149,999 | 30 d | unlimited | all | yes |
| PARTNER | ₹0 (revenue share) | ₹0 | — | 10,000 | all | yes |
| CUSTOM | ₹0 (quote-based) | ₹0 | — | unlimited | all | yes (self-serve hidden) |

Annual = 10× monthly (~2 months free). PARTNER settlements happen outside the
gateway; CUSTOM is assigned manually by Super Admin with audited price
overrides. Payment gateways stay in SANDBOX mode until the owner approves live
keys — no payment is ever simulated; status comes only from verified provider
responses and signed webhooks.

## Onboarding a new paying institution (click-path)

1. Institution registers itself (public form) → status PENDING, membership inert.
2. Super Admin approves: `/super-admin/institutions` → detail → Approve.
   Checklist steps `registration` + `approval` turn green.
3. Assign a subscription: `/super-admin/subscriptions` → Assign (plan, interval,
   optional audited price override; trial starts automatically when the plan has
   trial days). Checklist `subscription` green.
4. The registered contact is the institution admin (`admin_invite` green).
5. Institution Admin: `/institution/settings/branding` (+ website, emails) →
   `branding` green; `/institution/settings/domains` → verify DNS TXT →
   `domain` green; `/institution/settings/modules` → activate modules →
   `modules` green.
6. `/institution/settings/imports` → import students/counsellors (CSV/XLSX,
   mapping, preview, dry-run) → `users_imported` green.
7. `/institution/settings/get-started` → progress shows 8/9 → **Launch**
   (persisted permanently, audited `ONBOARDING_LAUNCHED`).

## Daily operations

- Background jobs: schedule `POST /api/jobs/tick` with `x-jobs-tick-secret`
  every 5–15 min (Vercel Cron or external scheduler). Handlers: billing_sweep
  (renewals/trials/dunning), communications_dispatch (retries 1h/6h/24h),
  appointment/assessment reminders, p9_maintenance (platform sweep + token
  prune).
- Health: `GET /api/health`, `GET /api/health/ready`, `/super-admin/system-health`
  (honest NOT CONFIGURED entries for anything without credentials).
- Communications: provider credentials are environment variables
  (see docs/phase9-communication-integrations.md); without them nothing claims
  "SENT".

## Honest status of external integrations (as delivered)

| Integration | State |
| --- | --- |
| Razorpay / Stripe | Code + signed webhooks verified in sandbox; NO live keys — payments remain sandbox/manual |
| Email (Resend/SMTP) | Adapter implemented + contract-tested; NOT CONFIGURED until env vars set |
| SMS (Twilio/MSG91) | Adapter implemented + contract-tested; NOT CONFIGURED until env vars set |
| WhatsApp Cloud API | Adapter implemented + contract-tested; NOT CONFIGURED until env vars set |
| Supabase Storage | Adapter implemented + contract-tested; falls back to local private storage until env vars set |
| Supabase backups/PITR | Operator-side configuration; NOT verifiable from this sandbox — must not be claimed active |
| External monitoring | Status flips to CONFIGURED when MONITORING_DSN/SENTRY_DSN set; SDK install is an operator follow-up |
| Shared rate limiting (Upstash) | Interface implemented; in-memory active until Upstash env vars set |

## Environment durability disclosure

During this phase the development sandbox recycled twice and restored its
snapshot, erasing local git state. The branch was reconstructed from verified
on-disk state and every milestone was pushed to GitHub immediately afterwards
(`origin/phase-9-commercial-launch`). The original per-work-package commit
graph from before the first recycle could not be preserved; the pushed branch
is the complete, tested integration result. See docs/phase9-final-report.md.
