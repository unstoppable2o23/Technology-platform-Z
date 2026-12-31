"use client"

// ============================================================================
// PHASE 6 — Student document registry view (institution-wide)
// Metadata-only list with filters; upload against applications; verify/reject
// with reasons; secure download links (permission-checked + logged).
// ============================================================================

import * as React from "react"
import { useQuery, useQueryClient } from "@tanstack/react-query"
import { toast } from "sonner"
import { FolderLock, FileCheck, FileX, ShieldCheck, Search } from "lucide-react"

import { Badge } from "@/components/ui/badge"
import { Button } from "@/components/ui/button"
import { Card, CardContent } from "@/components/ui/card"
import { Input } from "@/components/ui/input"
import { Skeleton } from "@/components/ui/skeleton"
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select"
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table"

const CATEGORIES = ["IDENTITY", "ACADEMIC_CERTIFICATE", "TRANSCRIPT", "ASSESSMENT_REPORT", "APPLICATION", "ADMISSION_LETTER", "OTHER"]
const CATEGORY_LABELS: Record<string, string> = {
  IDENTITY: "Identity", ACADEMIC_CERTIFICATE: "Certificate", TRANSCRIPT: "Transcript",
  ASSESSMENT_REPORT: "Assessment", APPLICATION: "Application", ADMISSION_LETTER: "Admission letter", OTHER: "Other",
}
const VERIFICATIONS = ["PENDING", "VERIFIED", "REJECTED"]

async function fetchJson<T>(url: string): Promise<T> {
  const res = await fetch(url)
  if (!res.ok) {
    const body = await res.json().catch(() => ({}))
    throw new Error(body.message || body.error || `Request failed (${res.status})`)
  }
  return res.json()
}

type Doc = {
  id: string
  category: string
  title: string
  fileName: string
  sizeKb: number
  version: number
  verificationStatus: string
  rejectionReason: string | null
  expiresAt: string | null
  createdAt: string
  application?: { applicationNumber: string; applicantName: string } | null
}

export function DocumentsView() {
  const qc = useQueryClient()
  const [category, setCategory] = React.useState("all")
  const [verificationStatus, setVerificationStatus] = React.useState("all")
  const [q, setQ] = React.useState("")
  const [page, setPage] = React.useState(1)
  const [rejectFor, setRejectFor] = React.useState<string | null>(null)
  const [reason, setReason] = React.useState("")

  const listQ = useQuery({
    queryKey: ["documents", category, verificationStatus, q, page],
    queryFn: () =>
      fetchJson<{ documents: Doc[]; pagination: { page: number; total: number; totalPages: number } }>(
        `/api/institution/documents?page=${page}&pageSize=15&category=${category}&verificationStatus=${verificationStatus}&q=${encodeURIComponent(q)}`,
      ),
  })

  const verify = async (id: string, verdict: "VERIFIED" | "REJECTED") => {
    try {
      const res = await fetch(`/api/institution/documents/${id}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ verificationStatus: verdict, rejectionReason: verdict === "REJECTED" ? reason || "Rejected" : undefined }),
      })
      const body = await res.json()
      if (!res.ok) throw new Error(body.message || body.error || "Failed")
      toast.success(verdict === "VERIFIED" ? "Document verified" : "Document rejected")
      setRejectFor(null); setReason("")
      void qc.invalidateQueries({ queryKey: ["documents"] })
    } catch (e) {
      toast.error(e instanceof Error ? e.message : "Failed")
    }
  }

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-bold tracking-tight">Student Documents</h1>
        <p className="text-sm text-muted-foreground">Private, permission-checked document storage — metadata here, bytes only via secure download.</p>
      </div>

      <Card>
        <CardContent className="flex flex-wrap gap-2 pt-4">
          <div className="relative min-w-48 flex-1">
            <Search className="absolute left-2.5 top-2.5 h-4 w-4 text-muted-foreground" />
            <Input placeholder="Search title or file…" className="pl-8" value={q} onChange={(e) => { setQ(e.target.value); setPage(1) }} />
          </div>
          <Select value={category} onValueChange={(v) => { setCategory(v); setPage(1) }}>
            <SelectTrigger className="w-44"><SelectValue /></SelectTrigger>
            <SelectContent>
              <SelectItem value="all">All categories</SelectItem>
              {CATEGORIES.map((c) => <SelectItem key={c} value={c}>{CATEGORY_LABELS[c]}</SelectItem>)}
            </SelectContent>
          </Select>
          <Select value={verificationStatus} onValueChange={(v) => { setVerificationStatus(v); setPage(1) }}>
            <SelectTrigger className="w-36"><SelectValue /></SelectTrigger>
            <SelectContent>
              <SelectItem value="all">All states</SelectItem>
              {VERIFICATIONS.map((v) => <SelectItem key={v} value={v}>{v}</SelectItem>)}
            </SelectContent>
          </Select>
        </CardContent>
      </Card>

      <Card>
        <CardContent className="pt-2">
          {listQ.isLoading ? (
            <div className="space-y-2 py-3">{Array.from({ length: 4 }).map((_, i) => <Skeleton key={i} className="h-10 w-full" />)}</div>
          ) : !listQ.data || (listQ.data?.documents.length ?? 0) === 0 ? (
            <div className="py-10 text-center">
              <FolderLock className="mx-auto h-10 w-10 text-muted-foreground/40" />
              <p className="mt-3 text-sm font-medium">No documents found</p>
              <p className="mt-1 text-xs text-muted-foreground">Documents upload against admission applications.</p>
            </div>
          ) : (
            <Table>
              <TableHeader>
                <TableRow>
                  <TableHead>Document</TableHead>
                  <TableHead className="hidden md:table-cell">Application</TableHead>
                  <TableHead>State</TableHead>
                  <TableHead className="hidden lg:table-cell">Uploaded</TableHead>
                  <TableHead>Actions</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {listQ.data.documents.map((d) => (
                  <TableRow key={d.id}>
                    <TableCell>
                      <div className="font-medium">{d.title}</div>
                      <div className="text-xs text-muted-foreground">{CATEGORY_LABELS[d.category] ?? d.category} · v{d.version} · {(d.sizeKb / 1024).toFixed(2)} MB</div>
                      {d.rejectionReason ? <div className="text-xs text-rose-600">Rejected: {d.rejectionReason}</div> : null}
                    </TableCell>
                    <TableCell className="hidden md:table-cell text-xs">{d.application ? `${d.application.applicationNumber} · ${d.application.applicantName}` : "—"}</TableCell>
                    <TableCell>
                      <Badge variant="secondary" className="gap-1 text-[10px]">
                        {d.verificationStatus === "VERIFIED" ? <FileCheck className="h-3 w-3 text-emerald-600" /> : d.verificationStatus === "REJECTED" ? <FileX className="h-3 w-3 text-rose-600" /> : <ShieldCheck className="h-3 w-3" />}
                        {d.verificationStatus}
                      </Badge>
                    </TableCell>
                    <TableCell className="hidden lg:table-cell text-xs">{new Date(d.createdAt).toLocaleDateString()}</TableCell>
                    <TableCell>
                      <div className="flex flex-wrap items-center gap-1.5">
                        <a href={`/api/institution/documents/${d.id}/download`} target="_blank" rel="noreferrer" className="text-[11px] text-emerald-700 hover:underline dark:text-emerald-400">Download</a>
                        {d.verificationStatus === "PENDING" ? (
                          <>
                            <Button size="sm" variant="outline" onClick={() => verify(d.id, "VERIFIED")}>Verify</Button>
                            <Button size="sm" variant="outline" className="text-rose-600" onClick={() => setRejectFor(d.id)}>Reject</Button>
                          </>
                        ) : null}
                      </div>
                      {rejectFor === d.id ? (
                        <div className="mt-1.5 flex gap-1.5">
                          <Input className="h-7 w-40 text-[11px]" placeholder="Rejection reason" value={reason} onChange={(e) => setReason(e.target.value)} />
                          <Button size="sm" variant="outline" onClick={() => verify(d.id, "REJECTED")} disabled={!reason}>Confirm</Button>
                          <Button size="sm" variant="ghost" onClick={() => setRejectFor(null)}>×</Button>
                        </div>
                      ) : null}
                    </TableCell>
                  </TableRow>
                ))}
              </TableBody>
            </Table>
          )}
          {listQ.data && listQ.data.pagination.totalPages > 1 ? (
            <div className="flex items-center justify-between border-t pt-3">
              <span className="text-xs text-muted-foreground">Page {listQ.data.pagination.page} of {listQ.data.pagination.totalPages}</span>
              <div className="flex gap-2">
                <Button variant="outline" size="sm" disabled={page <= 1} onClick={() => setPage((p) => p - 1)}>Previous</Button>
                <Button variant="outline" size="sm" disabled={page >= listQ.data.pagination.totalPages} onClick={() => setPage((p) => p + 1)}>Next</Button>
              </div>
            </div>
          ) : null}
        </CardContent>
      </Card>
    </div>
  )
}
