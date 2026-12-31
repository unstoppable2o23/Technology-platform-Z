"use client"

// ============================================================================
// PHASE 6 — Student lifecycle dashboard
// Enquiry → Registration → Assessment → Counselling → Career planning →
// University exploration → Application → Admission → Enrolment → Progression
// → Graduation. REAL counts from live platform tables; honest empties.
// ============================================================================

import * as React from "react"
import { useQuery } from "@tanstack/react-query"
import { LifeBuoy } from "lucide-react"

import { Badge } from "@/components/ui/badge"
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card"
import { Skeleton } from "@/components/ui/skeleton"

async function fetchJson<T>(url: string): Promise<T> {
  const res = await fetch(url)
  if (!res.ok) {
    const body = await res.json().catch(() => ({}))
    throw new Error(body.message || body.error || `Request failed (${res.status})`)
  }
  return res.json()
}

type Lifecycle = {
  stages: Record<string, number>
  linkedAccounts: number
  note: string
}

const STAGE_ORDER = [
  { key: "enquiry", label: "Enquiry" },
  { key: "registration", label: "Registration" },
  { key: "profileCompletion", label: "Profile completed" },
  { key: "assessment", label: "Assessment" },
  { key: "counselling", label: "Counselling" },
  { key: "careerPlanning", label: "Career planning" },
  { key: "universityExploration", label: "University exploration" },
  { key: "application", label: "Application" },
  { key: "admission", label: "Admission" },
  { key: "enrolment", label: "Enrolment" },
  { key: "academicProgression", label: "Academic progression" },
  { key: "graduation", label: "Graduation" },
]

export function LifecycleView() {
  const dataQ = useQuery({ queryKey: ["lifecycle"], queryFn: () => fetchJson<Lifecycle>("/api/institution/lifecycle") })

  const max = Math.max(1, ...Object.values(dataQ.data?.stages ?? { x: 1 }))

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-bold tracking-tight">Student Lifecycle</h1>
        <p className="text-sm text-muted-foreground">
          One journey per student, connected to their EXISTING EduCompass account — no duplicate identities.
        </p>
      </div>

      <Card>
        <CardHeader className="pb-2">
          <CardTitle className="flex items-center gap-2 text-base"><LifeBuoy className="h-4 w-4 text-emerald-600" /> Journey funnel</CardTitle>
          <CardDescription>
            Live counts across platform tables. {dataQ.data ? `${dataQ.data.linkedAccounts} student account(s) are explicitly linked to CRM records.` : ""}
          </CardDescription>
        </CardHeader>
        <CardContent>
          {dataQ.isLoading ? (
            <div className="space-y-2">{Array.from({ length: 6 }).map((_, i) => <Skeleton key={i} className="h-8 w-full" />)}</div>
          ) : dataQ.isError ? (
            <p className="py-6 text-center text-sm text-rose-600">{String(dataQ.error.message)}</p>
          ) : (
            <div className="space-y-2">
              {STAGE_ORDER.map((stage, idx) => {
                const value = dataQ.data?.stages[stage.key] ?? 0
                return (
                  <div key={stage.key} className="flex items-center gap-3">
                    <span className="w-44 shrink-0 text-xs font-medium">{idx + 1}. {stage.label}</span>
                    <div className="h-6 flex-1 overflow-hidden rounded-md bg-muted">
                      <div
                        className="h-full rounded-md bg-emerald-600/80 transition-all"
                        style={{ width: `${Math.round((value / max) * 100)}%`, minWidth: value > 0 ? "8px" : "0" }}
                      />
                    </div>
                    <Badge variant={value === 0 ? "outline" : "secondary"} className="w-14 justify-center text-xs">{value}</Badge>
                  </div>
                )
              })}
            </div>
          )}
        </CardContent>
      </Card>

      {dataQ.data?.note ? (
        <p className="text-xs text-muted-foreground">{dataQ.data.note}</p>
      ) : null}
    </div>
  )
}
