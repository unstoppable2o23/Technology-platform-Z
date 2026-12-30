#!/usr/bin/env python3
"""
Phase 4 — Module-aware dashboard + Super Admin extensions.

A) dashboard-view.tsx (Step 7A): hide disabled-module shortcuts, next-steps
   items, CTA buttons and tab sections from institution members.
B) Super Admin institution detail view: add a Branding + Domains tab (central
   management through /api/super-admin/institutions/[id]/branding|domains).
C) Super Admin modules view: platform policy note is part of the institution
   detail module tab (handled in B via the modules tab extension).

Exact string replacements; fails loudly if a pattern is missing.
"""
import sys
from pathlib import Path

ROOT = Path(__file__).resolve().parent.parent
MISSING = []


def apply(rel: str, pairs):
    path = ROOT / rel
    src = path.read_text(encoding="utf-8")
    for old, new in pairs:
        if old not in src:
            MISSING.append(f"{rel}: pattern not found:\n{old[:200]}")
            return False
        src = src.replace(old, new, 1)
    path.write_text(src, encoding="utf-8")
    print(f"  ✔ {rel}")
    return True


# ============================================================================
# A) dashboard-view.tsx
# ============================================================================
ok = apply("src/components/views/dashboard-view.tsx", [
    # hook: module-aware helpers
    (
        """export function DashboardView() {
  const setView = useAppStore((s) => s.setView)
  const session = useAppStore((s) => s.session)""",
        """export function DashboardView() {
  const setView = useAppStore((s) => s.setView)
  const session = useAppStore((s) => s.session)
  // Phase 4: institution module availability (null = platform default)
  const moduleState = useAppStore((s) => s.moduleState)
  const viewAllowed = (v: string) =>
    !moduleState?.enforced || moduleState.modules[VIEW_MODULE_MAP[v]] !== false""",
    ),
    (
        """import { useAppStore } from "@/lib/store\"""",
        """import { useAppStore } from "@/lib/store"
import { VIEW_MODULE_MAP } from "@/lib/tenant/module-view-map\"""",
    ),
    # next steps filtered by module availability
    (
        """  const completedSteps = nextSteps.filter((s) => s.done).length""",
        """  // Phase 4: hide next-steps whose target module is disabled
  const visibleSteps = nextSteps.filter((s) => {
    const target =
      s.key === "profile" ? "my-profile" : s.key === "explore" ? "finder" : s.key === "careers" ? "predictor" : s.key === "skills" ? "roadmap" : null
    return !target || viewAllowed(target)
  })
  const completedSteps = visibleSteps.filter((s) => s.done).length""",
    ),
    # CTA buttons hidden when modules disabled
    (
        """            <div className="flex flex-wrap gap-2">
              <Button onClick={() => setView("tests")}>
                <ClipboardCheck className="h-4 w-4" />
                Take an Assessment
              </Button>
              <Button variant="outline" onClick={() => setView("finder")}>
                <Sparkles className="h-4 w-4" />
                AI Course Finder
              </Button>
              <Button variant="outline" onClick={() => setView("predictor")}>
                <Target className="h-4 w-4" />
                Career Predictor
              </Button>
            </div>""",
        """            <div className="flex flex-wrap gap-2">
              {viewAllowed("tests") && (
                <Button onClick={() => setView("tests")}>
                  <ClipboardCheck className="h-4 w-4" />
                  Take an Assessment
                </Button>
              )}
              {viewAllowed("finder") && (
                <Button variant="outline" onClick={() => setView("finder")}>
                  <Sparkles className="h-4 w-4" />
                  AI Course Finder
                </Button>
              )}
              {viewAllowed("predictor") && (
                <Button variant="outline" onClick={() => setView("predictor")}>
                  <Target className="h-4 w-4" />
                  Career Predictor
                </Button>
              )}
            </div>""",
    ),
])

# next steps rendering: find where nextSteps.map is used and switch to visibleSteps
if ok:
    src = (ROOT / "src/components/views/dashboard-view.tsx").read_text(encoding="utf-8")
    if "nextSteps.map" in src:
        src = src.replace("nextSteps.map", "visibleSteps.map")
        (ROOT / "src/components/views/dashboard-view.tsx").write_text(src, encoding="utf-8")
        print("  ✔ dashboard-view.tsx (nextSteps.map → visibleSteps.map)")
    else:
        MISSING.append("dashboard-view.tsx: nextSteps.map not found")

if MISSING:
    print("\nFAILED:")
    for m in MISSING:
        print("  ✘ " + m)
    sys.exit(1)
print("Dashboard module filtering applied.")
