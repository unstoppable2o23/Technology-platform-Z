"use client"

/**
 * Certifications View — Student-submitted certifications CRUD
 * ===========================================================
 * Students log certifications they have completed. EduCompass never
 * issues certificates and never auto-marks them as verified — students
 * must only mark a certification as "Verified" after actual verification
 * (e.g. the issuing org confirms it). Four explicit verification states
 * are supported.
 */

import { useState } from "react"
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query"
import { toast } from "sonner"
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card"
import { Button } from "@/components/ui/button"
import { Badge } from "@/components/ui/badge"
import { Input } from "@/components/ui/input"
import { Skeleton } from "@/components/ui/skeleton"
import { Separator } from "@/components/ui/separator"
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
  DialogTrigger,
} from "@/components/ui/dialog"
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select"
import {
  ShieldCheck,
  Plus,
  Trash2,
  Loader2,
  Calendar,
  Building2,
  Link2,
  CheckCircle2,
  XCircle,
  ShieldAlert,
  Hash,
  Info,
} from "lucide-react"
import { cn } from "@/lib/utils"

type Certification = {
  id: string
  name: string
  issuingOrganization: string | null
  subject: string | null
  issueDate: string | null
  expirationDate: string | null
  credentialId: string | null
  verificationUrl: string | null
  verificationStatus: string
  createdAt: string
  updatedAt: string
}

type VerificationStatus = "not-verified" | "link-provided" | "verified" | "unsuccessful"

const VERIFICATION_STATUSES: VerificationStatus[] = [
  "not-verified",
  "link-provided",
  "verified",
  "unsuccessful",
]

const VERIFICATION_LABELS: Record<VerificationStatus, string> = {
  "not-verified": "Not verified",
  "link-provided": "Link provided",
  verified: "Verified",
  unsuccessful: "Unsuccessful",
}

function VerificationStatusBadge({ status }: { status: string }) {
  switch (status as VerificationStatus) {
    case "verified":
      return (
        <Badge className="gap-1 bg-emerald-600 text-emerald-50 hover:bg-emerald-600">
          <CheckCircle2 className="h-3 w-3" /> Verified
        </Badge>
      )
    case "link-provided":
      return (
        <Badge variant="secondary" className="gap-1 border border-sky-200 bg-sky-50 text-sky-700 dark:border-sky-900 dark:bg-sky-950 dark:text-sky-300">
          <Link2 className="h-3 w-3" /> Link provided
        </Badge>
      )
    case "unsuccessful":
      return (
        <Badge className="gap-1 bg-red-600 text-red-50 hover:bg-red-600">
          <XCircle className="h-3 w-3" /> Unsuccessful
        </Badge>
      )
    default:
      return (
        <Badge variant="outline" className="gap-1 text-muted-foreground">
          <ShieldAlert className="h-3 w-3" /> Not verified
        </Badge>
      )
  }
}

function SkeletonGrid() {
  return (
    <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-3">
      {Array.from({ length: 6 }).map((_, i) => (
        <Card key={i} className="rounded-2xl">
          <CardHeader>
            <Skeleton className="h-4 w-24" />
            <Skeleton className="mt-2 h-5 w-3/4" />
          </CardHeader>
          <CardContent className="space-y-2">
            <Skeleton className="h-3 w-full" />
            <Skeleton className="h-3 w-2/3" />
            <div className="flex gap-2 pt-2">
              <Skeleton className="h-6 w-28" />
            </div>
          </CardContent>
        </Card>
      ))}
    </div>
  )
}

const EMPTY_FORM = {
  name: "",
  issuingOrganization: "",
  subject: "",
  issueDate: "",
  expirationDate: "",
  credentialId: "",
  verificationUrl: "",
  verificationStatus: "not-verified" as VerificationStatus,
}

export function CertificationsView() {
  const qc = useQueryClient()
  const [dialogOpen, setDialogOpen] = useState(false)
  const [form, setForm] = useState({ ...EMPTY_FORM })

  const { data, isLoading, isError } = useQuery<{ certifications: Certification[] }>({
    queryKey: ["certifications"],
    queryFn: async () => {
      const r = await fetch("/api/certifications")
      if (r.status === 401) return { certifications: [] }
      if (!r.ok) throw new Error("Failed to load certifications")
      return r.json()
    },
    retry: 1,
  })

  const certifications = data?.certifications ?? []

  const createMutation = useMutation({
    mutationFn: async (payload: Record<string, unknown>) => {
      const r = await fetch("/api/certifications", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(payload),
      })
      if (!r.ok) {
        const e = await r.json().catch(() => ({}))
        throw new Error(e?.error || "Failed to add certification")
      }
      return r.json()
    },
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ["certifications"] })
      toast.success("Certification added")
      setDialogOpen(false)
      setForm({ ...EMPTY_FORM })
    },
    onError: (e: Error) => toast.error(e.message),
  })

  const deleteMutation = useMutation({
    mutationFn: async (id: string) => {
      const r = await fetch(`/api/certifications/${id}`, { method: "DELETE" })
      if (!r.ok) throw new Error("Failed to delete certification")
      return r.json()
    },
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ["certifications"] })
      toast.success("Certification removed")
    },
    onError: () => toast.error("Failed to delete certification"),
  })

  const handleAdd = () => {
    if (!form.name.trim()) {
      toast.error("Certification name is required")
      return
    }
    createMutation.mutate({
      name: form.name.trim(),
      issuingOrganization: form.issuingOrganization.trim() || undefined,
      subject: form.subject.trim() || undefined,
      issueDate: form.issueDate.trim() || undefined,
      expirationDate: form.expirationDate.trim() || undefined,
      credentialId: form.credentialId.trim() || undefined,
      verificationUrl: form.verificationUrl.trim() || undefined,
      verificationStatus: form.verificationStatus,
    })
  }

  return (
    <div className="mx-auto max-w-6xl px-4 py-8 sm:px-6 lg:px-8">
      {/* Header */}
      <header className="mb-6 flex flex-col gap-4 sm:flex-row sm:items-end sm:justify-between">
        <div>
          <div className="flex items-center gap-2 text-xs font-semibold uppercase tracking-wider text-emerald-600">
            <ShieldCheck className="h-3.5 w-3.5" />
            My Certifications
          </div>
          <h1 className="mt-2 text-3xl font-bold tracking-tight">
            <span className="gradient-text">My Certifications</span>
          </h1>
          <p className="mt-2 text-sm text-muted-foreground">
            Track professional and academic certifications you have completed.
          </p>
        </div>

        <Dialog open={dialogOpen} onOpenChange={setDialogOpen}>
          <DialogTrigger asChild>
            <Button className="gap-2 bg-emerald-600 hover:bg-emerald-700">
              <Plus className="h-4 w-4" /> Add Certification
            </Button>
          </DialogTrigger>
          <DialogContent className="max-h-[90vh] overflow-y-auto sm:max-w-lg">
            <DialogHeader>
              <DialogTitle className="flex items-center gap-2">
                <ShieldCheck className="h-5 w-5 text-emerald-600" /> Add Certification
              </DialogTitle>
              <DialogDescription>
                Log a certification you have completed. Fields marked with * are required.
              </DialogDescription>
            </DialogHeader>

            <div className="space-y-4 py-2">
              <div>
                <label className="mb-1.5 block text-xs font-semibold uppercase tracking-wide text-muted-foreground">
                  Certification Name <span className="text-destructive">*</span>
                </label>
                <Input
                  value={form.name}
                  onChange={(e) => setForm((f) => ({ ...f, name: e.target.value }))}
                  placeholder="e.g. AWS Certified Solutions Architect"
                />
              </div>

              <div className="grid gap-4 sm:grid-cols-2">
                <div>
                  <label className="mb-1.5 block text-xs font-semibold uppercase tracking-wide text-muted-foreground">
                    Issuing Organization
                  </label>
                  <Input
                    value={form.issuingOrganization}
                    onChange={(e) => setForm((f) => ({ ...f, issuingOrganization: e.target.value }))}
                    placeholder="e.g. Amazon Web Services"
                  />
                </div>
                <div>
                  <label className="mb-1.5 block text-xs font-semibold uppercase tracking-wide text-muted-foreground">
                    Subject
                  </label>
                  <Input
                    value={form.subject}
                    onChange={(e) => setForm((f) => ({ ...f, subject: e.target.value }))}
                    placeholder="e.g. Cloud Architecture"
                  />
                </div>
              </div>

              <div className="grid gap-4 sm:grid-cols-2">
                <div>
                  <label className="mb-1.5 block text-xs font-semibold uppercase tracking-wide text-muted-foreground">
                    Issue Date
                  </label>
                  <Input
                    value={form.issueDate}
                    onChange={(e) => setForm((f) => ({ ...f, issueDate: e.target.value }))}
                    placeholder="e.g. 2024-03"
                  />
                </div>
                <div>
                  <label className="mb-1.5 block text-xs font-semibold uppercase tracking-wide text-muted-foreground">
                    Expiration Date
                  </label>
                  <Input
                    value={form.expirationDate}
                    onChange={(e) => setForm((f) => ({ ...f, expirationDate: e.target.value }))}
                    placeholder="e.g. 2027-03 or N/A"
                  />
                </div>
              </div>

              <div className="grid gap-4 sm:grid-cols-2">
                <div>
                  <label className="mb-1.5 block text-xs font-semibold uppercase tracking-wide text-muted-foreground">
                    Credential ID
                  </label>
                  <Input
                    value={form.credentialId}
                    onChange={(e) => setForm((f) => ({ ...f, credentialId: e.target.value }))}
                    placeholder="e.g. AWS-PSO-2024-1234"
                  />
                </div>
                <div>
                  <label className="mb-1.5 block text-xs font-semibold uppercase tracking-wide text-muted-foreground">
                    Verification Status
                  </label>
                  <Select
                    value={form.verificationStatus}
                    onValueChange={(v) =>
                      setForm((f) => ({ ...f, verificationStatus: v as VerificationStatus }))
                    }
                  >
                    <SelectTrigger className="w-full">
                      <SelectValue />
                    </SelectTrigger>
                    <SelectContent>
                      {VERIFICATION_STATUSES.map((s) => (
                        <SelectItem key={s} value={s}>
                          {VERIFICATION_LABELS[s]}
                        </SelectItem>
                      ))}
                    </SelectContent>
                  </Select>
                </div>
              </div>

              <div>
                <label className="mb-1.5 block text-xs font-semibold uppercase tracking-wide text-muted-foreground">
                  Verification URL
                </label>
                <Input
                  value={form.verificationUrl}
                  onChange={(e) => setForm((f) => ({ ...f, verificationUrl: e.target.value }))}
                  placeholder="https://..."
                />
              </div>

              <div className="flex items-start gap-2 rounded-lg border border-amber-200 bg-amber-50 p-3 text-xs text-amber-800 dark:border-amber-900 dark:bg-amber-950 dark:text-amber-200">
                <Info className="mt-0.5 h-3.5 w-3.5 shrink-0" />
                <span>
                  Only mark as <strong>Verified</strong> after actual verification.
                  EduCompass does not issue certificates.
                </span>
              </div>
            </div>

            <DialogFooter>
              <Button variant="ghost" onClick={() => setDialogOpen(false)}>
                Cancel
              </Button>
              <Button
                onClick={handleAdd}
                disabled={createMutation.isPending}
                className="gap-2 bg-emerald-600 hover:bg-emerald-700"
              >
                {createMutation.isPending ? (
                  <Loader2 className="h-4 w-4 animate-spin" />
                ) : (
                  <Plus className="h-4 w-4" />
                )}
                Add Certification
              </Button>
            </DialogFooter>
          </DialogContent>
        </Dialog>
      </header>

      {/* Persistent notice */}
      <Card className="mb-6 rounded-2xl border-emerald-200 bg-emerald-50/60 dark:border-emerald-900 dark:bg-emerald-950/40">
        <CardContent className="flex items-start gap-2 p-4 text-xs text-emerald-800 dark:text-emerald-200">
          <Info className="mt-0.5 h-4 w-4 shrink-0" />
          <span>
            Only mark as <strong>Verified</strong> after actual verification. EduCompass does not issue certificates.
          </span>
        </CardContent>
      </Card>

      {/* Loading */}
      {isLoading && <SkeletonGrid />}

      {/* Error */}
      {isError && !isLoading && (
        <Card className="rounded-2xl border-destructive/40">
          <CardContent className="flex items-center gap-3 p-6 text-sm text-destructive">
            <ShieldAlert className="h-5 w-5" />
            Something went wrong while loading your certifications. Please try again.
          </CardContent>
        </Card>
      )}

      {/* Empty state */}
      {!isLoading && !isError && certifications.length === 0 && (
        <Card className="rounded-2xl border-dashed">
          <CardContent className="flex flex-col items-center justify-center gap-4 px-6 py-16 text-center">
            <div className="flex h-16 w-16 items-center justify-center rounded-full bg-emerald-50 text-emerald-600 dark:bg-emerald-950">
              <ShieldCheck className="h-8 w-8" />
            </div>
            <div>
              <h3 className="text-lg font-semibold">No certifications yet</h3>
              <p className="mt-1 text-sm text-muted-foreground">
                Add professional and academic certifications to showcase your verified skills.
              </p>
            </div>
            <Button
              className="gap-2 bg-emerald-600 hover:bg-emerald-700"
              onClick={() => setDialogOpen(true)}
            >
              <Plus className="h-4 w-4" /> Add your first certification
            </Button>
          </CardContent>
        </Card>
      )}

      {/* Grid */}
      {!isLoading && !isError && certifications.length > 0 && (
        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-3">
          {certifications.map((c) => (
            <Card key={c.id} className="flex flex-col rounded-2xl transition-shadow hover:shadow-md">
              <CardHeader className="pb-3">
                <div className="flex items-center justify-between gap-2">
                  <VerificationStatusBadge status={c.verificationStatus} />
                  {c.subject && (
                    <Badge variant="outline" className="text-muted-foreground">
                      {c.subject}
                    </Badge>
                  )}
                </div>
                <CardTitle className="mt-2 line-clamp-2 text-base leading-snug">
                  {c.name}
                </CardTitle>
              </CardHeader>
              <CardContent className="flex flex-1 flex-col gap-3">
                <div className="mt-auto space-y-1.5 text-xs text-muted-foreground">
                  {c.issuingOrganization && (
                    <div className="flex items-center gap-1.5">
                      <Building2 className="h-3.5 w-3.5 shrink-0" />
                      <span className="truncate">{c.issuingOrganization}</span>
                    </div>
                  )}
                  {c.issueDate && (
                    <div className="flex items-center gap-1.5">
                      <Calendar className="h-3.5 w-3.5 shrink-0" />
                      <span>
                        Issued {c.issueDate}
                        {c.expirationDate ? ` · Expires ${c.expirationDate}` : ""}
                      </span>
                    </div>
                  )}
                  {c.credentialId && (
                    <div className="flex items-center gap-1.5">
                      <Hash className="h-3.5 w-3.5 shrink-0" />
                      <span className="truncate">{c.credentialId}</span>
                    </div>
                  )}
                  {c.verificationUrl && (
                    <a
                      href={c.verificationUrl}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="flex items-center gap-1.5 text-emerald-700 hover:underline dark:text-emerald-400"
                    >
                      <Link2 className="h-3.5 w-3.5 shrink-0" />
                      <span className="truncate">Verification link</span>
                    </a>
                  )}
                </div>

                <Separator />

                <div className="flex items-center justify-end">
                  <Button
                    variant="ghost"
                    size="sm"
                    className="h-8 gap-1.5 px-2 text-muted-foreground hover:bg-destructive/10 hover:text-destructive"
                    disabled={deleteMutation.isPending}
                    onClick={() => deleteMutation.mutate(c.id)}
                  >
                    <Trash2 className="h-3.5 w-3.5" /> Delete
                  </Button>
                </div>
              </CardContent>
            </Card>
          ))}
        </div>
      )}
    </div>
  )
}
