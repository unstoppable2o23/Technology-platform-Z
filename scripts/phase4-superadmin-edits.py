#!/usr/bin/env python3
"""
Phase 4 — Super Admin central interface extensions (v2, regex-based).
NOTE: the Bash display layer eats "[m" sequences — patterns must come from
file-verified content or use regex. This script uses regex everywhere.
"""
import re
import sys
from pathlib import Path

ROOT = Path(__file__).resolve().parent.parent
MISSING = []


def must_sub(src: str, pattern: str, repl: str, name: str, count=1, flags=0) -> str:
    new, n = re.subn(pattern, repl, src, count=count, flags=flags)
    if n == 0:
        MISSING.append(f"{name}: regex did not match")
    return new


# ============================================================================
# 1. api.ts — platformAllowed in InstitutionModulesResponse
# ============================================================================
p = ROOT / "src/components/super-admin/api.ts"
src = p.read_text(encoding="utf-8")
if "platformAllowed" not in src:
    src = must_sub(
        src,
        r"(export type InstitutionModulesResponse = \{\n  modules: Array<\{\n    moduleKey: string\n    label: string\n    platformDefault: boolean\n    enabled: boolean\n    configured: boolean)(\n  \}>\n\})",
        r"\1\n    /** Phase 4: platform-level policy — false = withdrawn by the platform. */\n    platformAllowed: boolean\2",
        "api.ts platformAllowed",
    )
    p.write_text(src, encoding="utf-8")
    print("  ok api.ts")
else:
    print("  = api.ts already patched")

# ============================================================================
# 2. institution-detail-view.tsx
# ============================================================================
p = ROOT / "src/components/super-admin/institution-detail-view.tsx"
src = p.read_text(encoding="utf-8")

if "BrandingSection" not in src:
    # 2a. import the branding tab after the tabs import
    src = must_sub(
        src,
        r'(import \{ Tabs, TabsContent, TabsList, TabsTrigger \} from "@/components/ui/tabs")',
        r'\1\nimport { BrandingSection } from "@/components/super-admin/branding-tab"',
        "import BrandingSection",
    )
    # 2b. add Lock to the lucide import list (it ends with a } from "lucide-react")
    src = must_sub(
        src,
        r"(\n\}\s*from \"lucide-react\"\n)",
        r"\n  Lock,\1",
        "lucide Lock import",
    )
    # 2c. tab trigger
    src = must_sub(
        src,
        r'(<TabsTrigger value="modules">Modules</TabsTrigger>)',
        r'\1\n          <TabsTrigger value="branding">Branding</TabsTrigger>',
        "branding trigger",
    )
    # 2d. tab content after the modules panel content
    src = must_sub(
        src,
        r'(<TabsContent value="modules" className="space-y-4">\s*<InstitutionModulesPanel id=\{id\} />\s*</TabsContent>)',
        r'\1\n\n        <TabsContent value="branding" className="space-y-4">\n          <BrandingSection id={id} />\n        </TabsContent>',
        "branding content",
    )
    # 2e. updated scope note (module enforcement now live)
    src = must_sub(
        src,
        r'<div className="rounded-lg border border-amber-200 bg-amber-50 p-3 text-sm text-amber-900">\s*<strong>Scope note:</strong>.*?</div>',
        '''<div className="rounded-lg border border-emerald-200 bg-emerald-50 p-3 text-sm text-emerald-900">
        <strong>Phase 4 — enforcement is live:</strong> disabled modules are hidden from
        navigation and dashboards, and the mapped API routes reject requests from this
        institution&apos;s members (403 MODULE_DISABLED). Platform-level users and guests keep
        full access. The lock button withdraws a module at PLATFORM level — the institution
        admin then cannot enable it.
      </div>''',
        "scope note",
        flags=re.DOTALL,
    )
    # 2f. module row: platform-aware description + lock button + disabled switch
    src = must_sub(
        src,
        r'<p className="text-xs text-muted-foreground">\s*\{m\.configured \? \(enabled \? "Enabled for this institution" : "Disabled for this institution"\) : "Not configured — platform default \(enabled\)"\}\s*</p>',
        '''<p className="text-xs text-muted-foreground">
                      {m.platformAllowed
                        ? m.configured
                          ? enabled
                            ? "Enabled for this institution"
                            : "Disabled for this institution"
                          : "Not configured — platform default (enabled)"
                        : "Withdrawn by the platform — the institution cannot enable it"}
                    </p>''',
        "module row description",
    )
    src = must_sub(
        src,
        r'<Switch\s*\n\s*checked=\{enabled\}\s*\n\s*onCheckedChange=\{\(v\) => setDraft\(\(d\) => \(\{ \.\.\.d, \[m\.moduleKey\]: v \}\)\)\}\s*\n\s*aria-label=\{`Toggle \$\{m\.label\}`\}\s*\n\s*/>',
        '''<div className="flex items-center gap-3">
                    <LockPolicyButton id={id} moduleKey={m.moduleKey} moduleLabel={m.label} platformAllowed={m.platformAllowed} />
                    <Switch
                      checked={enabled}
                      disabled={!m.platformAllowed}
                      onCheckedChange={(v) => setDraft((d) => ({ ...d, [m.moduleKey]: v }))}
                      aria-label={`Toggle ${m.label}`}
                    />
                  </div>''',
        "module row switch",
    )

    if MISSING:
        print("\nFAILED:")
        for m in MISSING:
            print("  x " + m)
        sys.exit(1)

    # 2g. append LockPolicyButton component
    lock_component = '''

// ---- Phase 4: platform-level module policy lock ------------------------------

function LockPolicyButton({
  id,
  moduleKey,
  moduleLabel,
  platformAllowed,
}: {
  id: string
  moduleKey: string
  moduleLabel: string
  platformAllowed: boolean
}) {
  const qc = useQueryClient()
  const mutation = useMutation({
    mutationFn: async () => {
      await apiFetch(`/api/super-admin/institutions/${id}/modules`, {
        method: "PUT",
        body: JSON.stringify({ moduleKey, platformEnabled: !platformAllowed }),
      })
    },
    onSuccess: () => {
      toast.success(
        platformAllowed
          ? `${moduleLabel} withdrawn at platform level`
          : `${moduleLabel} restored at platform level`,
      )
      void qc.invalidateQueries({ queryKey: ["super-admin", "institution-modules", id] })
      void qc.invalidateQueries({ queryKey: ["super-admin", "stats"] })
    },
    onError: (e: Error) => toast.error(e.message),
  })

  return (
    <Button
      size="sm"
      variant={platformAllowed ? "ghost" : "destructive"}
      className="h-8 gap-1 px-2 text-xs"
      disabled={mutation.isPending}
      title={
        platformAllowed
          ? "Withdraw this module at PLATFORM level (institution admins cannot re-enable it)"
          : "Restore platform-level availability"
      }
      onClick={() => {
        if (
          confirm(
            platformAllowed
              ? `Withdraw ${moduleLabel} at platform level? The institution will not be able to use or enable it.`
              : `Restore ${moduleLabel} at platform level?`,
          )
        )
          mutation.mutate()
      }}
    >
      <Lock className="size-3.5" />
      {mutation.isPending ? "…" : platformAllowed ? "Platform lock" : "Locked"}
    </Button>
  )
}
'''
    src = src.rstrip() + "\n" + lock_component
    p.write_text(src, encoding="utf-8")
    print("  ok institution-detail-view.tsx")
else:
    print("  = institution-detail-view.tsx already patched")

print("Super Admin extensions applied.")
