#!/usr/bin/env python3
"""
PHASE 6 — tenant constants patcher.

Extends src/lib/tenant/constants.ts (Phase 2 single source of truth) with:
  - 10 new CRM permission keys (added to TENANT_PERMISSION_KEYS)
  - role default grants for the new keys (TENANT_ROLE_DEFAULT_PERMISSIONS)
  - 7 new CRM module keys in INSTITUTION_MODULE_CATALOGUE (entitlement engine
    picks them up automatically — same plan.enabledModules JSON mechanism)
  - VIEW_MODULE_MAP / MODULE_LABELS entries (module-view-map.ts)
Idempotent. Run from repo root on the phase-6-education-crm branch.
"""
import sys
from pathlib import Path

TENANT = Path("src/lib/tenant/constants.ts")
VIEWMAP = Path("src/lib/tenant/module-view-map.ts")


def patch() -> None:
    c = TENANT.read_text()

    if "crm_manage_all" in c:
        print("tenant constants already patched — nothing to do")
        return

    # ---- 1. permission keys ------------------------------------------------
    old_keys = '''  "external_student_grants", // external consultant: access only explicitly granted students
  // ---- Phase 5: commercialisation ----
  "manage_institution_billing", // billing dashboard, invoices, billing profile (institution admins)
] as const'''
    new_keys = '''  "external_student_grants", // external consultant: access only explicitly granted students
  // ---- Phase 5: commercialisation ----
  "manage_institution_billing", // billing dashboard, invoices, billing profile (institution admins)
  // ---- Phase 6: Education CRM & institutional operations ----
  "crm_manage_all", // full lead pipeline control: create/edit/delete/bulk/import/export/assign
  "crm_manage_assigned", // work only the leads explicitly assigned to the caller (counsellors)
  "admissions_manage_all", // full admissions control INCLUDING approve/reject/offer decisions
  "admissions_view_assigned", // counsellor: view + progress only their assigned applications
  "documents_verify", // verify/reject student & admission documents
  "communications_send", // prepare/schedule/cancel institution communications
  "tasks_manage", // create/assign tasks to anyone + team workload view
  "appointments_manage_any", // manage any appointment in the institution (counsellors always manage their own)
  "parent_links_manage", // manage parent-student links, invitations and verification
  "workflow_manage", // enable/disable/configure institution workflow automations
] as const'''
    if old_keys not in c:
        sys.exit("TENANT_PERMISSION_KEYS anchor not found")
    c = c.replace(old_keys, new_keys, 1)

    # ---- 2. role defaults ----------------------------------------------------
    def extend_role(role: str, keys: list[str]) -> None:
        nonlocal c
        marker = f"  {role}: ["
        idx = c.index(marker)
        end = c.index("]", idx)
        existing = c[idx + len(marker):end].strip()
        addition = ", ".join(keys)
        if existing:
            c = c[:idx + len(marker)] + existing + ", " + addition + c[end:]
        else:
            c = c[:idx + len(marker)] + addition + c[end:]

    extend_role("INSTITUTION_ADMIN", [
        '"crm_manage_all"',
        '"admissions_manage_all"',
        '"admissions_view_assigned"',
        '"documents_verify"',
        '"communications_send"',
        '"tasks_manage"',
        '"appointments_manage_any"',
        '"parent_links_manage"',
        '"workflow_manage"',
    ])
    extend_role("PRINCIPAL_DIRECTOR", [
        '"crm_manage_all"',
        '"admissions_manage_all"',
        '"admissions_view_assigned"',
        '"documents_verify"',
        '"communications_send"',
        '"tasks_manage"',
        '"appointments_manage_any"',
    ])
    extend_role("ACADEMIC_COORDINATOR", [
        '"crm_manage_all"',
        '"admissions_manage_all"',
        '"admissions_view_assigned"',
        '"documents_verify"',
        '"communications_send"',
        '"tasks_manage"',
        '"appointments_manage_any"',
    ])
    extend_role("COUNSELLOR", ['"crm_manage_assigned"', '"admissions_view_assigned"'])
    # STUDENT / PARENT / TEACHER / EXTERNAL_CONSULTANT intentionally receive
    # NO new permissions: students request appointments + consent to parent
    # links via membership+role checks, parents are gated by ACTIVE links,
    # teachers keep their Phase 2 surface.

    TENANT.write_text(c)

    # ---- 3. module catalogue -------------------------------------------------
    c2 = TENANT.read_text()
    old_cat = '''  { key: "unified_profile", label: "Unified Student Profile", defaultEnabled: true },
] as const'''
    new_cat = '''  { key: "unified_profile", label: "Unified Student Profile", defaultEnabled: true },
  // ---- Phase 6: institutional operations modules ----
  // Entitled per subscription plan via the SAME plan.enabledModules JSON as
  // the student modules above (Phase 5 engine — no duplicate logic). The
  // three seeded example plans do NOT include these keys, so Super Admins
  // must explicitly add them to a plan before subscribed institutions see
  // the CRM surfaces (deny-by-default for paid plans is intentional).
  { key: "education_crm", label: "Education CRM", defaultEnabled: true },
  { key: "admission_management", label: "Admission Management", defaultEnabled: true },
  { key: "advanced_analytics", label: "Advanced Analytics", defaultEnabled: true },
  { key: "communication_centre", label: "Communication Centre", defaultEnabled: true },
  { key: "workflow_automation", label: "Workflow Automation", defaultEnabled: true },
  { key: "parent_engagement", label: "Parent Engagement", defaultEnabled: true },
  { key: "advanced_documents", label: "Advanced Document Management", defaultEnabled: true },
] as const'''
    if old_cat not in c2:
        sys.exit("INSTITUTION_MODULE_CATALOGUE anchor not found")
    c2 = c2.replace(old_cat, new_cat, 1)
    TENANT.write_text(c2)

    # ---- 4. view map ----------------------------------------------------------
    v = VIEWMAP.read_text()
    old_vm = '''  portfolio: "student_portfolio",
}'''
    new_vm = '''  portfolio: "student_portfolio",
  // ---- Phase 6: institutional operations (institution dashboard routes) ----
  "institution-crm": "education_crm",
  "institution-admissions": "admission_management",
  "institution-analytics": "advanced_analytics",
  "institution-communications": "communication_centre",
  "institution-workflows": "workflow_automation",
  "institution-parents": "parent_engagement",
  "institution-documents": "advanced_documents",
}'''
    if old_vm not in v:
        sys.exit("VIEW_MODULE_MAP anchor not found")
    v = v.replace(old_vm, new_vm, 1)
    old_labels = '''  unified_profile: "Unified Student Profile",
}'''
    new_labels = '''  unified_profile: "Unified Student Profile",
  education_crm: "Education CRM",
  admission_management: "Admission Management",
  advanced_analytics: "Advanced Analytics",
  communication_centre: "Communication Centre",
  workflow_automation: "Workflow Automation",
  parent_engagement: "Parent Engagement",
  advanced_documents: "Advanced Document Management",
}'''
    if old_labels not in v:
        sys.exit("MODULE_LABELS anchor not found")
    v = v.replace(old_labels, new_labels, 1)
    VIEWMAP.write_text(v)

    print("tenant constants patched: 10 permission keys, role defaults, 7 CRM modules, view map")


if __name__ == "__main__":
    patch()
