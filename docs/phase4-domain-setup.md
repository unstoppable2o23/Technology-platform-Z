# Phase 4 — Domain Routing & DNS Configuration Guide

This document explains how EduCompass white-label domain routing works, and
exactly what DNS / hosting configuration is required in each deployment
environment. **No production DNS or hosting change has been made** — applying
these steps requires explicit approval, per the Phase 4 rules.

---

## 1. How routing works (application layer)

```
Request → hostname (server-side, from x-forwarded-host / host)
        → normalize (lowercase, strip port)
        → platform host?            → standard EduCompass experience
        → InstitutionDomain lookup:
            row exists AND verifiedAt != null AND active = true
            AND institution.status = ACTIVE
                                     → tenant experience (branding + theme)
            anything else            → standard EduCompass experience
```

Key properties:

- **Trusted resolution only.** The institution is resolved exclusively from
  the server-visible hostname. A client can never present an institution id.
- **Only verified + active domains of ACTIVE institutions resolve.**
  Unverified, deactivated, or suspended → the visitor gets the platform
  experience (or the neutral "portal unavailable" page for verified domains of
  suspended institutions — no branding, no tenant data).
- **Global uniqueness.** `InstitutionDomain.domain` has a global unique
  index — one hostname can never point at two institutions (anti-takeover).
  Attempts to register an existing hostname are rejected with `409`.
- **Reserved words.** Subdomains under the platform root domain are screened
  against `RESERVED_SUBDOMAINS` (www, api, admin, auth, …).
- **Verification.** Custom domains prove ownership via a DNS TXT record:
  `_educompass-verify.<domain>  TXT  educompass-verify-<uuid>`
  The Verify button performs a **real DNS TXT lookup** (`dns/promises`).
  Platform-managed subdomains (`<label>.<root>`) are auto-verified — the
  platform owns the namespace.
- **Membership, not hostname, grants data.** A hostname only selects the
  *branding/portal*. All tenant data access still requires an ACTIVE
  membership, enforced by the Phase 2/3 guards on every API.

## 2. Environment variables

| Variable | Required | Default | Purpose |
| --- | --- | --- | --- |
| `TENANT_ROOT_DOMAIN` | no | `educompass.com` | Root domain for platform-managed institution subdomains. Set per environment (e.g. `TENANT_ROOT_DOMAIN=testroot.local` in dev/tests). |
| `PLATFORM_HOSTS` | no | (built-in list) | Extra hostnames treated as the platform (comma-separated). |
| `NEXT_PUBLIC_APP_URL` | recommended | — | Canonical app URL; its host is a platform host. |
| `VERCEL_URL` | auto | — | Set by Vercel; its host is a platform host. |

`localhost`, `127.0.0.1`, `::1`, the root domain itself, `www.<root>` and all
`*.vercel.app` deployment/preview hosts are always platform hosts.

## 3. Local development & testing

`*.localhost` hostnames (e.g. `schoola.localhost:3000`) resolve to the local
machine in modern browsers and curl. For dev-server tests:

1. Set `TENANT_ROOT_DOMAIN=localhost` (subdomains like `schoola.localhost`
   are then platform-managed, auto-verified).
2. Or register explicit custom hostnames (e.g. `insta.localhost`) as CUSTOM
   domains and mark them verified via the test suite (DNS TXT is impossible
   for `.localhost`).

The automated test suite (`scripts/test-phase4-whitelabel.ts`) uses
`Host:` header overrides against the dev server, so no real DNS is needed.

## 4. Production (Vercel) configuration — REQUIRED BEFORE DOMAINS RESOLVE

The current deployment (`technology-platform-z.vercel.app`) does **not** have
a custom domain attached. For institution subdomains/custom domains to work,
a platform operator with Vercel + DNS access must (in order):

### Step A — attach the platform root domain
1. Purchase/own the root domain (e.g. `educompass.com`).
2. In Vercel → Project → Settings → Domains → add `educompass.com` and
   `www.educompass.com`; point the domain's nameservers or A/CNAME records
   to Vercel as instructed by the dashboard.

### Step B — enable wildcard subdomain routing
Vercel serves `*.educompass.com` only when a wildcard domain is added:
1. Add `*.educompass.com` in Vercel → Settings → Domains.
2. At the DNS provider, create a wildcard record:
   `*.educompass.com  CNAME  cname.vercel-dns.com` (or the A-record
   equivalent Vercel shows for the wildcard).
3. Vercel issues certificates for wildcard hostnames when the domain uses
   Vercel DNS; otherwise a `*.educompass.com` certificate must be provisioned
   (Vercel Domains handle this automatically; external DNS requires the
   documented ACME steps).

> Without Step B, `schoolA.educompass.com` will not reach the deployment at
> all — the application-level domain records exist but the platform edge does
> not listen on those hostnames. This is a hosting configuration, not code.

### Step C — custom institution domains
For each verified institution-owned domain (e.g. `portal.collegeB.edu`):
1. The institution sets a CNAME/A record pointing to the Vercel deployment
   (Vercel dashboard shows the exact target for the project).
2. The platform operator adds the hostname in Vercel → Settings → Domains
   (or grants it via a Vercel wildcard domain if available on the team plan).
3. Verification (`_educompass-verify.<domain>` TXT) is enforced by the
   application BEFORE the domain can be activated — Vercel-side attachment
   alone does not activate routing inside EduCompass.

### Step D — proxy header trust
On Vercel, `x-forwarded-host` is set by the platform edge and is trustworthy.
If the app is ever self-hosted behind a reverse proxy, the proxy must be
configured to overwrite (not append) the incoming `Host`/`X-Forwarded-Host`
values, and `PLATFORM_HOSTS` must list the canonical hostnames. Never expose
the app directly to the internet behind a proxy that forwards
client-supplied forwarded headers.

## 5. What is intentionally NOT done

- No production DNS records created or changed.
- No Vercel domain configuration changed (project still serves only
  `technology-platform-z.vercel.app` + preview URLs).
- No production database migration applied (reversible SQL provided in
  `db/sql/phase4-postgres-up.sql` / `-down.sql`).
- RLS remains disabled — unchanged from Phase 3 (documented in the report).

## 6. Rollback

- Application: revert the Phase 4 branch; no data migration needed for
  unknown hosts (they fall back to the platform experience).
- Database: `db/sql/phase4-postgres-down.sql` (drops `institution_domains`
  and prunes Phase 4 settings keys).
