# Phase 8 — Privacy & Compliance Readiness (DPDP Act 2023 / GDPR)

**This document describes TECHNICAL CONTROLS ONLY. Implementing controls does not make the platform legally compliant — legal review, contracts (DPAs), notices, and operational processes are outstanding and listed below. No compliance claim is made.**

## Implemented technical controls (Phase 8)

| Requirement area | Control | Where |
| --- | --- | --- |
| Data minimisation | Super Admin health surfaces show aggregates only — never student records or counselling notes | `/api/super-admin/system-health`, `/tenant-health` |
| Consent management | Parent engagement requires explicit, verified, per-scope links (Phase 6 `ParentStudentLink`); consent counts visible | `/institution/settings/privacy` |
| Data export | Institution-admin JSON export of THEIR OWN administrative data; excludes document bytes, counselling note contents, raw gateway payloads | `POST /api/institution/privacy` (rate-limited, audited) |
| Data retention | Configurable per-institution audit-log retention (90–3650 days); unset = retain (nothing deleted silently); enforced by `audit_retention_prune` job | InstitutionSetting `privacy.audit_retention_days` + jobs |
| Access logging | `TenantAuditLog` on all administrative actions; `DocumentAccessLog` for every document read | existing (P2/P6) + audited export/retention events |
| Deletion | Membership revocation lifecycle exists; institution cascade deletes its tenant data | existing |
| Parent/guardian permissions | One-time invitation tokens, consent + verification before any access | Phase 6 |

## Outstanding legal / contractual / operational items (owner checklist)

1. Privacy notice + terms per tenant (DPDP: notice & consent purpose limitation; GDPR: Art. 13/14 transparency).
2. Data processing agreements with the platform operator and each institution; child-data handling rules (DPDP verifiable parental consent for minors — requires an operational flow).
3. Consent **collection** UX for students/minors (the link model exists; the notice/consent capture flow needs product work).
4. Account erasure workflow with FK-safe anonymisation (current deletion is institution-scoped; user-level erasure needs a designed path).
5. Grievance redressal officer / DPO designation and response SLAs.
6. Cross-border transfer review for international customers.
7. Security operations: incident response plan, breach-notification process (DPDP 72h-style duty; GDPR 72h).
8. Periodic access reviews + retention policy reviews with institutions.
