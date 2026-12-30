#!/usr/bin/env python3
"""
Phase 4 — Module enforcement injection (Step 7B).

Inserts the central module-access guard into the API route handlers mapped in
src/lib/tenant/module-guard.ts (MODULE_API_ROUTES). The transform is:

  1. add  import { guardModuleApi } from "@/lib/tenant/module-guard"
  2. as the FIRST statement of every exported HTTP handler
     (GET/POST/PUT/PATCH/DELETE), insert:
         const denied = await guardModuleApi("<moduleKey>")
         if (denied) return denied

Idempotent: files already containing guardModuleApi are skipped.
Usage: python3 scripts/phase4-apply-module-guards.py [--dry]
"""

import re
import sys
from pathlib import Path

ROOT = Path(__file__).resolve().parent.parent

# API route file -> module key (mirrors MODULE_API_ROUTES in module-guard.ts)
ROUTE_MAP = {
    "src/app/api/dashboard/route.ts": "student_dashboard",
    "src/app/api/counsellor/profile/route.ts": "counsellor_dashboard",
    "src/app/api/counsellor/students/route.ts": "counsellor_dashboard",
    "src/app/api/counsellor/students/[id]/route.ts": "counsellor_dashboard",
    "src/app/api/counsellor/students/[id]/documents/route.ts": "counsellor_dashboard",
    "src/app/api/counsellor/students/[id]/notes/route.ts": "counsellor_dashboard",
    "src/app/api/counsellor/followups/route.ts": "counsellor_dashboard",
    "src/app/api/counsellor/notes/[id]/route.ts": "counsellor_dashboard",
    "src/app/api/study-abroad/recommend/route.ts": "study_abroad",
    "src/app/api/countries/route.ts": "country_explorer",
    "src/app/api/countries/list/route.ts": "country_explorer",
    "src/app/api/universities/route.ts": "university_explorer",
    "src/app/api/courses/route.ts": "course_explorer",
    "src/app/api/courses/search/route.ts": "course_explorer",
    "src/app/api/courses/compare/route.ts": "course_explorer",
    "src/app/api/courses/finder/route.ts": "ai_course_finder",
    "src/app/api/mapping/courses/route.ts": "course_explorer",
    "src/app/api/mapping/careers/route.ts": "career_match",
    "src/app/api/recommendations/route.ts": "career_match",
    "src/app/api/smart-recommendations/route.ts": "career_match",
    "src/app/api/careers/predict/route.ts": "career_predictor",
    "src/app/api/careers/route.ts": "career_library",
    "src/app/api/tests/route.ts": "psychometric_assessments",
    "src/app/api/tests/my/route.ts": "psychometric_assessments",
    "src/app/api/tests/[id]/route.ts": "psychometric_assessments",
    "src/app/api/tests/[id]/purchase/route.ts": "psychometric_assessments",
    "src/app/api/tests/[id]/submit/route.ts": "psychometric_assessments",
    "src/app/api/tests/attempts/[id]/route.ts": "psychometric_assessments",
    "src/app/api/scholarships/route.ts": "scholarships",
    "src/app/api/exams/route.ts": "mock_tests",
    "src/app/api/interview-practice/route.ts": "interview_preparation",
    "src/app/api/interview-questions/route.ts": "interview_preparation",
    "src/app/api/projects/route.ts": "student_portfolio",
    "src/app/api/projects/[id]/route.ts": "student_portfolio",
    "src/app/api/achievements/route.ts": "achievements",
    "src/app/api/achievements/[id]/route.ts": "achievements",
    "src/app/api/certifications/route.ts": "achievements",
    "src/app/api/certifications/[id]/route.ts": "achievements",
    "src/app/api/external-resources/route.ts": "opportunities",
    "src/app/api/profile/route.ts": "unified_profile",
    "src/app/api/profile/skills/route.ts": "unified_profile",
    "src/app/api/profile/skills/[skillName]/route.ts": "unified_profile",
    "src/app/api/profile/activity/route.ts": "unified_profile",
    "src/app/api/profile/documents/route.ts": "unified_profile",
    "src/app/api/profile/link-counsellor/route.ts": "unified_profile",
    "src/app/api/profile/share-consent/route.ts": "unified_profile",
}

HANDLER_RE = re.compile(
    r"^(export async function (GET|POST|PUT|PATCH|DELETE)\s*\([^)]*\)\s*\{)\s*$"
)
HANDLER_START_RE = re.compile(r"^export async function (GET|POST|PUT|PATCH|DELETE)\s*\(")
IMPORT_LINE = 'import { guardModuleApi } from "@/lib/tenant/module-guard"\n'

DRY = "--dry" in sys.argv

changed, skipped, missing, warned = [], [], [], []

for rel, module_key in ROUTE_MAP.items():
    path = ROOT / rel
    if not path.exists():
        missing.append(rel)
        continue
    src = path.read_text(encoding="utf-8")
    if "guardModuleApi" in src:
        skipped.append(rel)
        continue

    lines = src.split("\n")
    out = []
    injected = 0
    in_sig = False  # inside a multi-line exported handler signature
    for line in lines:
        m = HANDLER_RE.match(line)
        if m:
            out.append(line)
            out.append(f'  const denied = await guardModuleApi("{module_key}")')
            out.append("  if (denied) return denied")
            injected += 1
            continue
        if HANDLER_START_RE.match(line) and not line.rstrip().endswith("{"):
            in_sig = True
            out.append(line)
            continue
        if in_sig:
            out.append(line)
            if line.rstrip().endswith("{"):
                out.append(f'  const denied = await guardModuleApi("{module_key}")')
                out.append("  if (denied) return denied")
                injected += 1
                in_sig = False
            continue
        out.append(line)
    if injected == 0:
        warned.append(rel)
        continue
    src = "\n".join(out)

    # insert import after the LAST COMPLETE import statement — a complete
    # import either is a single line ending in `"..."' or `';`, or is the
    # closing `} from "..."` line of a multi-line import.
    lines = src.split("\n")
    import_idx = 0
    for i, line in enumerate(lines[:80]):
        if line.startswith("import ") and line.rstrip().endswith('"'):
            import_idx = i + 1
        elif re.match(r'^\} from "[^"]+"$', line.rstrip()):
            import_idx = i + 1
        elif line.startswith("import type ") and ";" in line:
            import_idx = i + 1
    lines.insert(import_idx, IMPORT_LINE.rstrip("\n"))
    src = "\n".join(lines)

    if not DRY:
        path.write_text(src, encoding="utf-8")
    changed.append((rel, module_key, injected))

print(f"CHANGED: {len(changed)} files")
for rel, key, n in changed:
    print(f"  + {rel}  [{key}] handlers={n}")
if skipped:
    print(f"SKIPPED (already guarded): {len(skipped)}")
    for rel in skipped:
        print(f"  = {rel}")
if missing:
    print(f"MISSING FILES: {len(missing)}")
    for rel in missing:
        print(f"  ! {rel}")
if warned:
    print(f"NO HANDLER MATCHED (review manually): {len(warned)}")
    for rel in warned:
        print(f"  ? {rel}")
sys.exit(1 if (missing or warned) else 0)
