"use client"

import * as React from "react"
import { useQuery } from "@tanstack/react-query"
import { Building2, Info, Puzzle } from "lucide-react"

import { apiFetch, type ModulesResponse } from "@/components/super-admin/api"
import { InstitutionModulesPanel } from "@/components/super-admin/institution-detail-view"
import { EmptyState, TableSkeleton } from "@/components/super-admin/widgets"
import { Badge } from "@/components/ui/badge"
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card"
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select"
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table"

/**
 * Platform module management (PHASE 3).
 *
 * Shows the 19-module EduCompass catalogue with platform-wide adoption
 * statistics, and lets the Super Admin configure availability per institution
 * using the EXISTING InstitutionModule APIs
 * (GET/PUT /api/super-admin/institutions/[id]/modules).
 */
export function ModulesView() {
  const { data, isLoading, isError } = useQuery({
    queryKey: ["super-admin", "modules"],
    queryFn: () => apiFetch<ModulesResponse>("/api/super-admin/modules"),
  })
  const [selectedInstitution, setSelectedInstitution] = React.useState("")

  const institutions = data?.institutions ?? []

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-bold tracking-tight">Modules</h1>
        <p className="mt-1 text-sm text-muted-foreground">
          The {data?.modules.length ?? 19} EduCompass modules and their availability across{" "}
          {data?.institutionCount ?? "…"} institution{data?.institutionCount === 1 ? "" : "s"}.
        </p>
      </div>

      <div className="rounded-lg border border-amber-200 bg-amber-50 p-4 text-sm text-amber-900">
        <div className="flex items-start gap-2">
          <Info className="mt-0.5 size-4 shrink-0" />
          <p>
            <strong>Scope note:</strong> module availability configuration is <strong>not yet
            equivalent</strong> to enforcing module visibility in every existing student workflow.
            Toggles are stored per institution and take effect as hard gating only when the
            white-label engine ships (later phase). This page is the configuration foundation.
          </p>
        </div>
      </div>

      {isLoading ? (
        <TableSkeleton rows={8} cols={4} />
      ) : isError || !data ? (
        <EmptyState
          icon={Puzzle}
          title="Could not load the module catalogue"
          description="Check your connection and try again."
        />
      ) : (
        <>
          {/* Catalogue overview */}
          <Card className="overflow-hidden">
            <CardHeader className="pb-3">
              <CardTitle className="text-base">Module catalogue &amp; adoption</CardTitle>
              <CardDescription>
                Enabled = institutions that explicitly enabled the module · Disabled = explicitly
                disabled · Default = no explicit configuration (follows platform defaults)
              </CardDescription>
            </CardHeader>
            <CardContent className="p-0">
              <div className="overflow-x-auto">
                <Table>
                  <TableHeader>
                    <TableRow>
                      <TableHead className="pl-4">Module</TableHead>
                      <TableHead className="text-right">Enabled</TableHead>
                      <TableHead className="text-right">Disabled</TableHead>
                      <TableHead className="text-right">Platform default</TableHead>
                      <TableHead className="pr-4">Status</TableHead>
                    </TableRow>
                  </TableHeader>
                  <TableBody>
                    {data.modules.map((m) => {
                      const configured = m.enabledCount + m.disabledCount
                      return (
                        <TableRow key={m.moduleKey}>
                          <TableCell className="pl-4 text-sm font-medium">{m.label}</TableCell>
                          <TableCell className="text-right tabular-nums text-sm">{m.enabledCount}</TableCell>
                          <TableCell className="text-right tabular-nums text-sm">{m.disabledCount}</TableCell>
                          <TableCell className="text-right tabular-nums text-sm text-muted-foreground">
                            {m.unconfiguredCount}
                          </TableCell>
                          <TableCell className="pr-4">
                            {configured === 0 ? (
                              <Badge variant="outline" className="text-xs text-muted-foreground">
                                Not configured anywhere
                              </Badge>
                            ) : m.disabledCount === 0 ? (
                              <Badge variant="outline" className="border-emerald-200 bg-emerald-50 text-xs text-emerald-700">
                                Enabled everywhere configured
                              </Badge>
                            ) : (
                              <Badge variant="outline" className="border-amber-200 bg-amber-50 text-xs text-amber-700">
                                Mixed across institutions
                              </Badge>
                            )}
                          </TableCell>
                        </TableRow>
                      )
                    })}
                  </TableBody>
                </Table>
              </div>
            </CardContent>
          </Card>

          {/* Per-institution configuration */}
          <div className="space-y-4">
            <div className="flex flex-col gap-3 sm:flex-row sm:items-end sm:justify-between">
              <div className="min-w-0">
                <h2 className="text-base font-semibold">Configure availability for an institution</h2>
                <p className="text-sm text-muted-foreground">
                  Pick an institution to view and toggle its 19-module availability.
                </p>
              </div>
              <div className="w-full sm:w-80">
                <Select value={selectedInstitution} onValueChange={setSelectedInstitution}>
                  <SelectTrigger aria-label="Select institution to configure">
                    <SelectValue placeholder="Select institution…" />
                  </SelectTrigger>
                  <SelectContent>
                    {institutions.map((i) => (
                      <SelectItem key={i.id} value={i.id}>
                        <span className="flex items-center gap-2">
                          <Building2 className="size-3.5 text-muted-foreground" />
                          {i.name}
                          <span className="text-xs text-muted-foreground">{i.code}</span>
                        </span>
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              </div>
            </div>
            {selectedInstitution ? (
              <InstitutionModulesPanel id={selectedInstitution} />
            ) : (
              <EmptyState
                icon={Building2}
                title="Select an institution above"
                description="Its module availability catalogue loads here, backed by the existing InstitutionModule APIs."
              />
            )}
          </div>
        </>
      )}
    </div>
  )
}
