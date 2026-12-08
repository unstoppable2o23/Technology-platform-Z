"use client"

import { useMemo, useState } from "react"
import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query"
import { motion } from "framer-motion"
import { toast } from "sonner"
import {
  Users,
  GraduationCap,
  SlidersHorizontal,
  ScrollText,
  Plus,
  Copy,
  Search,
  ShieldCheck,
  RotateCcw,
  Loader2,
  UserCog,
} from "lucide-react"

import { Button } from "@/components/ui/button"
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from "@/components/ui/card"
import { Tabs, TabsList, TabsTrigger, TabsContent } from "@/components/ui/tabs"
import { Badge } from "@/components/ui/badge"
import { Skeleton } from "@/components/ui/skeleton"
import { Input } from "@/components/ui/input"
import { Label } from "@/components/ui/label"
import { Textarea } from "@/components/ui/textarea"
import { Switch } from "@/components/ui/switch"
import { Separator } from "@/components/ui/separator"
import { ScrollArea } from "@/components/ui/scroll-area"
import {
  Table,
  TableHeader,
  TableBody,
  TableRow,
  TableHead,
  TableCell,
} from "@/components/ui/table"
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
  DialogDescription,
  DialogFooter,
  DialogClose,
} from "@/components/ui/dialog"
import { cn } from "@/lib/utils"

// ============================================================
// Types — mirror the JSON contracts returned by /api/admin/*
// ============================================================

type Role = "STUDENT" | "COUNSELLOR" | "ADMIN"

type PermissionsMap = Record<string, boolean>

type CatalogueEntry = {
  key: string
  label: string
  description: string
  default: boolean
}

type CounsellorProfileApi = {
  id: string
  urlId: string
  organisation: string | null
  specialisation: string | null
  isActive: boolean
  _count: { students: number }
} | null

type StudentProfileApi = {
  id: string
  onboardingComplete: boolean
  counsellorId: string | null
} | null

type UserRow = {
  id: string
  name: string | null
  email: string
  phone: string | null
  role: Role
  createdAt: string
  permissions: PermissionsMap
  counsellorProfile: CounsellorProfileApi
  studentProfile: StudentProfileApi
}

type UsersResponse = { users: UserRow[] }

type CounsellorRow = {
  id: string
  userId: string
  name: string | null
  email: string
  phone: string | null
  urlId: string
  shareUrl: string
  organisation: string | null
  specialisation: string | null
  bio: string | null
  isActive: boolean
  studentCount: number
  createdAt: string
}

type CounsellorsResponse = { counsellors: CounsellorRow[] }

type PermissionsDetailResponse = {
  user: { id: string; name: string | null; email: string; role: Role }
  permissions: PermissionsMap
  defaults: PermissionsMap
  catalogue: CatalogueEntry[]
}

type BulkCatalogueResponse = {
  studentFeatures: CatalogueEntry[]
  counsellorFeatures: CatalogueEntry[]
  counts: { STUDENT: number; COUNSELLOR: number }
}

type AuditLogEntry = {
  id: string
  action: string
  scope: string
  feature: string | null
  oldValue: string | null
  newValue: string | null
  note: string | null
  createdAt: string
  actor: { name: string | null; email: string } | null
  target: { name: string | null; email: string; role: Role } | null
}

type AuditLogResponse = { logs: AuditLogEntry[] }

// ============================================================
// Helpers
// ============================================================

async function apiFetch<T>(input: string, init?: RequestInit): Promise<T> {
  const res = await fetch(input, {
    ...init,
    headers: {
      "Content-Type": "application/json",
      ...(init?.headers ?? {}),
    },
  })
  const data = (await res.json().catch(() => null)) as T & { error?: string }
  if (!res.ok) {
    const msg = (data && (data as any).error) || `Request failed (${res.status})`
    throw new Error(msg)
  }
  return data as T
}

function prettyJson(raw: string | null | undefined): string {
  if (raw == null || raw === "") return "—"
  if (typeof raw !== "string") {
    try {
      return JSON.stringify(raw, null, 2)
    } catch {
      return String(raw)
    }
  }
  try {
    return JSON.stringify(JSON.parse(raw), null, 2)
  } catch {
    return raw
  }
}

function formatDate(iso: string): string {
  try {
    const d = new Date(iso)
    return d.toLocaleString(undefined, {
      year: "numeric",
      month: "short",
      day: "2-digit",
      hour: "2-digit",
      minute: "2-digit",
    })
  } catch {
    return iso
  }
}

function absoluteShareUrl(shareUrl: string): string {
  // The API now returns a full absolute URL (https://<site>/counsellor/<id>).
  // If it's already absolute, return it as-is. Only prepend the current
  // origin for relative paths (e.g. "/?ref=..." legacy format).
  if (/^https?:\/\//i.test(shareUrl)) return shareUrl
  if (typeof window === "undefined") return shareUrl
  return `${window.location.origin}${shareUrl.startsWith("/") ? shareUrl : `/${shareUrl}`}`
}

// ============================================================
// Status badge helpers
// ============================================================

function EnabledBadge({ enabled }: { enabled: boolean }) {
  return enabled ? (
    <Badge className="border-transparent bg-emerald-500/15 text-emerald-700 dark:bg-emerald-500/20 dark:text-emerald-300">
      Enabled
    </Badge>
  ) : (
    <Badge variant="secondary" className="bg-rose-500/10 text-rose-700 dark:bg-rose-500/15 dark:text-rose-300">
      Disabled
    </Badge>
  )
}

// ============================================================
// Counsellors tab
// ============================================================

function CounsellorsTab() {
  const queryClient = useQueryClient()
  const [q, setQ] = useState("")
  const [createOpen, setCreateOpen] = useState(false)

  const { data, isLoading, isError } = useQuery<CounsellorsResponse>({
    queryKey: ["admin", "counsellors"],
    queryFn: () => apiFetch<CounsellorsResponse>("/api/admin/counsellors"),
    staleTime: 15_000,
  })

  const toggleActive = useMutation({
    mutationFn: ({ id, isActive }: { id: string; isActive: boolean }) =>
      apiFetch<{ ok: boolean; isActive: boolean }>(
        `/api/admin/counsellors/${id}`,
        { method: "PATCH", body: JSON.stringify({ isActive }) },
      ),
    onMutate: async ({ id, isActive }) => {
      await queryClient.cancelQueries({ queryKey: ["admin", "counsellors"] })
      const previous = queryClient.getQueryData<CounsellorsResponse>(["admin", "counsellors"])
      if (previous) {
        queryClient.setQueryData<CounsellorsResponse>(["admin", "counsellors"], {
          ...previous,
          counsellors: previous.counsellors.map((c) =>
            c.id === id ? { ...c, isActive } : c,
          ),
        })
      }
      return { previous }
    },
    onError: (err, _vars, ctx) => {
      if (ctx?.previous) {
        queryClient.setQueryData(["admin", "counsellors"], ctx.previous)
      }
      toast.error("Failed to update status", { description: (err as Error).message })
    },
    onSuccess: (_data, vars) => {
      toast.success(`Counsellor ${vars.isActive ? "activated" : "deactivated"}`)
    },
    onSettled: () => {
      void queryClient.invalidateQueries({ queryKey: ["admin", "counsellors"] })
      void queryClient.invalidateQueries({ queryKey: ["admin", "users"] })
      void queryClient.invalidateQueries({ queryKey: ["admin", "audit-log"] })
    },
  })

  const filtered = useMemo(() => {
    const list = data?.counsellors ?? []
    if (!q.trim()) return list
    const needle = q.trim().toLowerCase()
    return list.filter(
      (c) =>
        (c.name ?? "").toLowerCase().includes(needle) ||
        c.email.toLowerCase().includes(needle) ||
        (c.organisation ?? "").toLowerCase().includes(needle),
    )
  }, [data, q])

  return (
    <div className="space-y-4">
      <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <div className="relative w-full sm:max-w-xs">
          <Search className="text-muted-foreground pointer-events-none absolute left-3 top-1/2 size-4 -translate-y-1/2" />
          <Input
            value={q}
            onChange={(e) => setQ(e.target.value)}
            placeholder="Search by name, email or org…"
            className="pl-9"
            aria-label="Search counsellors"
          />
        </div>
        <Button onClick={() => setCreateOpen(true)} className="w-full sm:w-auto">
          <Plus className="size-4" />
          Create Counsellor
        </Button>
      </div>

      <Card className="py-0">
        <CardContent className="px-0 pb-0">
          {isError ? (
            <div className="px-6 py-10 text-center text-sm text-muted-foreground">
              Failed to load counsellors.
            </div>
          ) : isLoading ? (
            <div className="space-y-2 p-4">
              {Array.from({ length: 4 }).map((_, i) => (
                <Skeleton key={i} className="h-12 w-full" />
              ))}
            </div>
          ) : filtered.length === 0 ? (
            <div className="px-6 py-10 text-center text-sm text-muted-foreground">
              No counsellors found.
            </div>
          ) : (
            <Table>
              <TableHeader>
                <TableRow>
                  <TableHead className="pl-4">Counsellor</TableHead>
                  <TableHead className="hidden md:table-cell">Unique ID</TableHead>
                  <TableHead>Referral URL</TableHead>
                  <TableHead className="hidden sm:table-cell text-center">Students</TableHead>
                  <TableHead className="text-center">Active</TableHead>
                  <TableHead className="text-right pr-4">Permissions</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {filtered.map((c) => (
                  <TableRow key={c.id}>
                    <TableCell className="pl-4">
                      <div className="flex flex-col">
                        <span className="font-medium">{c.name || "Unnamed"}</span>
                        <span className="text-xs text-muted-foreground">{c.email}</span>
                        {c.organisation && (
                          <span className="text-xs text-muted-foreground">
                            {c.organisation}
                            {c.specialisation ? ` · ${c.specialisation}` : ""}
                          </span>
                        )}
                      </div>
                    </TableCell>
                    <TableCell className="hidden md:table-cell">
                      <code className="rounded bg-muted px-1.5 py-0.5 text-xs text-muted-foreground">
                        {c.urlId}
                      </code>
                    </TableCell>
                    <TableCell>
                      <div className="flex items-center gap-2">
                        <span className="hidden max-w-[12rem] truncate font-mono text-xs lg:inline">
                          {c.shareUrl}
                        </span>
                        <Button
                          size="sm"
                          variant="outline"
                          onClick={() => {
                            const url = absoluteShareUrl(c.shareUrl)
                            void navigator.clipboard
                              .writeText(url)
                              .then(() => toast.success("Referral URL copied"))
                              .catch(() => toast.error("Could not copy URL"))
                          }}
                        >
                          <Copy className="size-3.5" />
                          Copy
                        </Button>
                      </div>
                    </TableCell>
                    <TableCell className="hidden sm:table-cell text-center">
                      <Badge variant="secondary" className="font-mono">
                        {c.studentCount}
                      </Badge>
                    </TableCell>
                    <TableCell className="text-center">
                      <div className="flex items-center justify-center gap-2">
                        <Switch
                          checked={c.isActive}
                          disabled={toggleActive.isPending && toggleActive.variables?.id === c.id}
                          onCheckedChange={(checked) =>
                            toggleActive.mutate({ id: c.id, isActive: checked })
                          }
                          aria-label="Toggle active status"
                        />
                        <span
                          className={cn(
                            "text-xs font-medium",
                            c.isActive ? "text-emerald-600 dark:text-emerald-400" : "text-muted-foreground",
                          )}
                        >
                          {c.isActive ? "Active" : "Paused"}
                        </span>
                      </div>
                    </TableCell>
                    <TableCell className="text-right pr-4">
                      <ManagePermissionsButton userId={c.userId} userName={c.name ?? c.email} />
                    </TableCell>
                  </TableRow>
                ))}
              </TableBody>
            </Table>
          )}
        </CardContent>
      </Card>

      <CreateCounsellorDialog open={createOpen} onOpenChange={setCreateOpen} />
    </div>
  )
}

// ============================================================
// Students tab
// ============================================================

function StudentsTab() {
  const [q, setQ] = useState("")

  const usersQ = useQuery<UsersResponse>({
    queryKey: ["admin", "users", { role: "STUDENT" }],
    queryFn: () => apiFetch<UsersResponse>("/api/admin/users?role=STUDENT"),
    staleTime: 15_000,
  })

  // Resolve counsellor names from studentProfile.counsellorId (which points at
  // CounsellorProfile.id, NOT User.id) — fetch the counsellors list separately.
  const counsellorsQ = useQuery<CounsellorsResponse>({
    queryKey: ["admin", "counsellors"],
    queryFn: () => apiFetch<CounsellorsResponse>("/api/admin/counsellors"),
    staleTime: 30_000,
  })

  const counsellorNameById = useMemo(() => {
    const map = new Map<string, string>()
    for (const c of counsellorsQ.data?.counsellors ?? []) {
      map.set(c.id, c.name ?? c.email)
    }
    return map
  }, [counsellorsQ.data])

  const filtered = useMemo(() => {
    const list = usersQ.data?.users ?? []
    if (!q.trim()) return list
    const needle = q.trim().toLowerCase()
    return list.filter(
      (u) =>
        (u.name ?? "").toLowerCase().includes(needle) ||
        u.email.toLowerCase().includes(needle),
    )
  }, [usersQ.data, q])

  return (
    <div className="space-y-4">
      <div className="relative w-full sm:max-w-xs">
        <Search className="text-muted-foreground pointer-events-none absolute left-3 top-1/2 size-4 -translate-y-1/2" />
        <Input
          value={q}
          onChange={(e) => setQ(e.target.value)}
          placeholder="Search by name or email…"
          className="pl-9"
          aria-label="Search students"
        />
      </div>

      <Card className="py-0">
        <CardContent className="px-0 pb-0">
          {usersQ.isError ? (
            <div className="px-6 py-10 text-center text-sm text-muted-foreground">
              Failed to load students.
            </div>
          ) : usersQ.isLoading ? (
            <div className="space-y-2 p-4">
              {Array.from({ length: 4 }).map((_, i) => (
                <Skeleton key={i} className="h-12 w-full" />
              ))}
            </div>
          ) : filtered.length === 0 ? (
            <div className="px-6 py-10 text-center text-sm text-muted-foreground">
              No students found.
            </div>
          ) : (
            <Table>
              <TableHeader>
                <TableRow>
                  <TableHead className="pl-4">Student</TableHead>
                  <TableHead className="hidden md:table-cell">Counsellor</TableHead>
                  <TableHead>Onboarding</TableHead>
                  <TableHead className="text-right pr-4">Permissions</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {filtered.map((u) => {
                  const counsellorName = u.studentProfile?.counsellorId
                    ? (counsellorNameById.get(u.studentProfile.counsellorId) ?? "—")
                    : "—"
                  const onboarded = u.studentProfile?.onboardingComplete === true
                  return (
                    <TableRow key={u.id}>
                      <TableCell className="pl-4">
                        <div className="flex flex-col">
                          <span className="font-medium">{u.name || "Unnamed"}</span>
                          <span className="text-xs text-muted-foreground">{u.email}</span>
                        </div>
                      </TableCell>
                      <TableCell className="hidden md:table-cell text-sm text-muted-foreground">
                        {counsellorName}
                      </TableCell>
                      <TableCell>
                        {onboarded ? (
                          <Badge className="border-transparent bg-emerald-500/15 text-emerald-700 dark:bg-emerald-500/20 dark:text-emerald-300">
                            Complete
                          </Badge>
                        ) : (
                          <Badge className="border-transparent bg-amber-500/15 text-amber-700 dark:bg-amber-500/20 dark:text-amber-300">
                            Pending
                          </Badge>
                        )}
                      </TableCell>
                      <TableCell className="text-right pr-4">
                        <ManagePermissionsButton userId={u.id} userName={u.name ?? u.email} />
                      </TableCell>
                    </TableRow>
                  )
                })}
              </TableBody>
            </Table>
          )}
        </CardContent>
      </Card>
    </div>
  )
}

// ============================================================
// "Manage Permissions" button + dialog
// ============================================================

function ManagePermissionsButton({
  userId,
  userName,
}: {
  userId: string
  userName: string
}) {
  const [open, setOpen] = useState(false)
  return (
    <>
      <Button size="sm" variant="outline" onClick={() => setOpen(true)}>
        <UserCog className="size-3.5" />
        Manage
      </Button>
      <PermissionsDialog
        userId={userId}
        userName={userName}
        open={open}
        onOpenChange={setOpen}
      />
    </>
  )
}

function PermissionsDialog({
  userId,
  userName,
  open,
  onOpenChange,
}: {
  userId: string
  userName: string
  open: boolean
  onOpenChange: (v: boolean) => void
}) {
  const queryClient = useQueryClient()
  const queryKey = useMemo(() => ["admin", "permissions", userId] as const, [userId])

  const { data, isLoading, isError } = useQuery<PermissionsDetailResponse>({
    queryKey,
    queryFn: () => apiFetch<PermissionsDetailResponse>(`/api/admin/permissions/${userId}`),
    enabled: open,
    staleTime: 0,
  })

  const update = useMutation({
    mutationFn: ({ feature, enabled }: { feature: string; enabled: boolean }) =>
      apiFetch<{ ok: boolean; permissions: PermissionsMap }>(
        `/api/admin/permissions/${userId}`,
        { method: "PUT", body: JSON.stringify({ feature, enabled }) },
      ),
    onMutate: async ({ feature, enabled }) => {
      await queryClient.cancelQueries({ queryKey })
      const previous = queryClient.getQueryData<PermissionsDetailResponse>(queryKey)
      if (previous) {
        queryClient.setQueryData<PermissionsDetailResponse>(queryKey, {
          ...previous,
          permissions: { ...previous.permissions, [feature]: enabled },
        })
      }
      return { previous }
    },
    onError: (err, _vars, ctx) => {
      if (ctx?.previous) queryClient.setQueryData(queryKey, ctx.previous)
      toast.error("Failed to update permission", { description: (err as Error).message })
    },
    onSuccess: (res, vars) => {
      // Reconcile server-returned map.
      const current = queryClient.getQueryData<PermissionsDetailResponse>(queryKey)
      if (current) {
        queryClient.setQueryData<PermissionsDetailResponse>(queryKey, {
          ...current,
          permissions: res.permissions,
        })
      }
      toast.success(`"${vars.feature}" ${vars.enabled ? "enabled" : "disabled"}`, {
        description: `Updated for ${userName}`,
      })
    },
    onSettled: () => {
      void queryClient.invalidateQueries({ queryKey })
      void queryClient.invalidateQueries({ queryKey: ["admin", "users"] })
      void queryClient.invalidateQueries({ queryKey: ["admin", "audit-log"] })
    },
  })

  const reset = useMutation({
    mutationFn: () =>
      apiFetch<{ ok: boolean; permissions: PermissionsMap }>(
        `/api/admin/permissions/${userId}`,
        { method: "DELETE" },
      ),
    onMutate: async () => {
      await queryClient.cancelQueries({ queryKey })
      const previous = queryClient.getQueryData<PermissionsDetailResponse>(queryKey)
      if (previous) {
        queryClient.setQueryData<PermissionsDetailResponse>(queryKey, {
          ...previous,
          permissions: { ...previous.defaults },
        })
      }
      return { previous }
    },
    onError: (err, _vars, ctx) => {
      if (ctx?.previous) queryClient.setQueryData(queryKey, ctx.previous)
      toast.error("Failed to reset permissions", { description: (err as Error).message })
    },
    onSuccess: (res) => {
      const current = queryClient.getQueryData<PermissionsDetailResponse>(queryKey)
      if (current) {
        queryClient.setQueryData<PermissionsDetailResponse>(queryKey, {
          ...current,
          permissions: res.permissions,
        })
      }
      toast.success("Permissions reset to defaults", { description: userName })
    },
    onSettled: () => {
      void queryClient.invalidateQueries({ queryKey })
      void queryClient.invalidateQueries({ queryKey: ["admin", "users"] })
      void queryClient.invalidateQueries({ queryKey: ["admin", "audit-log"] })
    },
  })

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="sm:max-w-2xl">
        <DialogHeader>
          <DialogTitle className="flex items-center gap-2">
            <ShieldCheck className="size-5 text-primary" />
            Manage permissions
          </DialogTitle>
          <DialogDescription>
            Fine-tune which features {userName} can access. Changes apply immediately
            and are recorded in the audit log.
          </DialogDescription>
        </DialogHeader>

        {isLoading ? (
          <div className="space-y-2 py-2">
            {Array.from({ length: 4 }).map((_, i) => (
              <Skeleton key={i} className="h-12 w-full" />
            ))}
          </div>
        ) : isError || !data ? (
          <div className="py-6 text-center text-sm text-muted-foreground">
            Failed to load permissions for this user.
          </div>
        ) : (
          <ScrollArea className="max-h-[60vh] pr-2">
            <div className="space-y-3">
              <div className="flex flex-wrap items-center gap-2 text-xs text-muted-foreground">
                <Badge variant="outline" className="font-mono">
                  {data.user.email}
                </Badge>
                <Badge variant="secondary">{data.user.role}</Badge>
              </div>
              <Separator />
              <div className="grid gap-3 sm:grid-cols-2">
                {data.catalogue.map((f) => {
                  const enabled = data.permissions[f.key] === true
                  const isDefault = data.defaults[f.key] === enabled
                  return (
                    <div
                      key={f.key}
                      className="flex flex-col gap-1.5 rounded-lg border border-border/70 bg-card/60 p-3"
                    >
                      <div className="flex items-start justify-between gap-2">
                        <div className="min-w-0">
                          <div className="flex flex-wrap items-center gap-1.5">
                            <span className="text-sm font-medium">{f.label}</span>
                            <EnabledBadge enabled={enabled} />
                          </div>
                          <p className="mt-0.5 text-xs text-muted-foreground">
                            {f.description}
                          </p>
                        </div>
                        <Switch
                          checked={enabled}
                          disabled={
                            (update.isPending &&
                              update.variables?.feature === f.key) ||
                            reset.isPending
                          }
                          onCheckedChange={(checked) =>
                            update.mutate({ feature: f.key, enabled: checked })
                          }
                          aria-label={`Toggle ${f.label}`}
                        />
                      </div>
                      <div className="text-[10px] uppercase tracking-wide text-muted-foreground">
                        {isDefault ? "Matches default" : "Customised"}
                      </div>
                    </div>
                  )
                })}
              </div>
            </div>
          </ScrollArea>
        )}

        <DialogFooter className="gap-2">
          <Button
            variant="outline"
            onClick={() => reset.mutate()}
            disabled={reset.isPending || isLoading || !data}
          >
            {reset.isPending ? (
              <Loader2 className="size-4 animate-spin" />
            ) : (
              <RotateCcw className="size-4" />
            )}
            Reset to defaults
          </Button>
          <DialogClose asChild>
            <Button variant="secondary">Close</Button>
          </DialogClose>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  )
}

// ============================================================
// Create Counsellor dialog
// ============================================================

type CreateForm = {
  name: string
  email: string
  phone: string
  password: string
  organisation: string
  specialisation: string
  bio: string
}

const EMPTY_FORM: CreateForm = {
  name: "",
  email: "",
  phone: "",
  password: "",
  organisation: "",
  specialisation: "",
  bio: "",
}

function CreateCounsellorDialog({
  open,
  onOpenChange,
}: {
  open: boolean
  onOpenChange: (v: boolean) => void
}) {
  const queryClient = useQueryClient()
  const [form, setForm] = useState<CreateForm>(EMPTY_FORM)

  const create = useMutation({
    mutationFn: (payload: CreateForm) =>
      apiFetch<{
        ok: boolean
        userId: string
        urlId: string
        counsellorId: string
        shareUrl: string
        name: string
        email: string
      }>("/api/admin/counsellors", {
        method: "POST",
        body: JSON.stringify(payload),
      }),
    onSuccess: (res) => {
      const full = absoluteShareUrl(res.shareUrl)
      toast.success("Counsellor created", {
        description: (
          <span className="flex flex-col gap-1">
            <span>{res.name} can now log in. Share this referral URL:</span>
            <code className="rounded bg-muted px-1.5 py-0.5 text-xs">{full}</code>
          </span>
        ),
        duration: 10000,
        action: {
          label: "Copy",
          onClick: () => {
            void navigator.clipboard
              .writeText(full)
              .then(() => toast.success("Referral URL copied"))
              .catch(() => toast.error("Could not copy URL"))
          },
        },
      })
      setForm(EMPTY_FORM)
      onOpenChange(false)
      void queryClient.invalidateQueries({ queryKey: ["admin", "counsellors"] })
      void queryClient.invalidateQueries({ queryKey: ["admin", "users"] })
      void queryClient.invalidateQueries({ queryKey: ["admin", "bulk"] })
      void queryClient.invalidateQueries({ queryKey: ["admin", "audit-log"] })
    },
    onError: (err) => {
      toast.error("Failed to create counsellor", {
        description: (err as Error).message,
        duration: 8000,
      })
    },
    // Safety net: guarantees isPending resets to false even if both onSuccess
    // and onError somehow fail to fire (e.g. a component error mid-callback).
    onSettled: () => {
      void queryClient.invalidateQueries({ queryKey: ["admin", "counsellors"] })
    },
  })

  // Called by the Dialog whenever open changes. We block closing while a
  // request is in-flight (prevents orphan submissions) and reset the form +
  // mutation state when the dialog closes so the next open starts fresh.
  const handleOpenChange = (v: boolean) => {
    if (!v && create.isPending) return // don't close mid-request
    if (!v) {
      setForm(EMPTY_FORM)
      create.reset()
    }
    onOpenChange(v)
  }

  const submit = () => {
    if (!form.name.trim() || !form.email.trim() || !form.password.trim()) {
      toast.error("Name, email and password are required")
      return
    }
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(form.email.trim())) {
      toast.error("Please enter a valid email address")
      return
    }
    if (form.password.length < 6) {
      toast.error("Password must be at least 6 characters")
      return
    }
    create.mutate(form)
  }

  const set = <K extends keyof CreateForm>(key: K, value: CreateForm[K]) =>
    setForm((prev) => ({ ...prev, [key]: value }))

  return (
    <Dialog open={open} onOpenChange={handleOpenChange}>
      <DialogContent className="sm:max-w-xl">
        <DialogHeader>
          <DialogTitle className="flex items-center gap-2">
            <Plus className="size-5 text-primary" />
            Create counsellor
          </DialogTitle>
          <DialogDescription>
            Provision a new counsellor account. A unique referral URL is generated
            automatically — share it with the counsellor so their students get linked.
          </DialogDescription>
        </DialogHeader>

        <div className="grid gap-4 py-2 sm:grid-cols-2">
          <div className="grid gap-1.5">
            <Label htmlFor="cc-name">Name *</Label>
            <Input
              id="cc-name"
              value={form.name}
              onChange={(e) => set("name", e.target.value)}
              placeholder="Dr. Anjali Rao"
              autoComplete="name"
            />
          </div>
          <div className="grid gap-1.5">
            <Label htmlFor="cc-email">Email *</Label>
            <Input
              id="cc-email"
              type="email"
              value={form.email}
              onChange={(e) => set("email", e.target.value)}
              placeholder="anjali@educompass.in"
              autoComplete="email"
            />
          </div>
          <div className="grid gap-1.5">
            <Label htmlFor="cc-phone">Phone</Label>
            <Input
              id="cc-phone"
              type="tel"
              value={form.phone}
              onChange={(e) => set("phone", e.target.value)}
              placeholder="+91 90000 12345"
              autoComplete="tel"
            />
          </div>
          <div className="grid gap-1.5 sm:col-span-2">
            <Label htmlFor="cc-password">Password *</Label>
            <Input
              id="cc-password"
              type="password"
              value={form.password}
              onChange={(e) => set("password", e.target.value)}
              placeholder="Minimum 6 characters"
              autoComplete="new-password"
            />
          </div>
          <div className="grid gap-1.5">
            <Label htmlFor="cc-org">Organisation</Label>
            <Input
              id="cc-org"
              value={form.organisation}
              onChange={(e) => set("organisation", e.target.value)}
              placeholder="EduCompass Counselling"
            />
          </div>
          <div className="grid gap-1.5">
            <Label htmlFor="cc-spec">Specialisation</Label>
            <Input
              id="cc-spec"
              value={form.specialisation}
              onChange={(e) => set("specialisation", e.target.value)}
              placeholder="Career guidance"
            />
          </div>
          <div className="grid gap-1.5 sm:col-span-2">
            <Label htmlFor="cc-bio">Bio</Label>
            <Textarea
              id="cc-bio"
              value={form.bio}
              onChange={(e) => set("bio", e.target.value)}
              placeholder="A short professional bio shown on the counsellor's public profile."
              rows={3}
            />
          </div>
        </div>

        <DialogFooter className="gap-2">
          <DialogClose asChild>
            <Button variant="outline" disabled={create.isPending}>
              Cancel
            </Button>
          </DialogClose>
          <Button onClick={submit} disabled={create.isPending}>
            {create.isPending ? (
              <>
                <Loader2 className="size-4 animate-spin" />
                Creating…
              </>
            ) : (
              <>
                <Plus className="size-4" />
                Create counsellor
              </>
            )}
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  )
}

// ============================================================
// Bulk Controls tab
// ============================================================

function BulkRow({
  role,
  feature,
  count,
}: {
  role: "STUDENT" | "COUNSELLOR"
  feature: CatalogueEntry
  count: number
}) {
  const queryClient = useQueryClient()
  const [value, setValue] = useState<boolean>(feature.default)
  const [busy, setBusy] = useState(false)

  const bulk = useMutation({
    mutationFn: ({ enabled }: { enabled: boolean }) =>
      apiFetch<{ ok: boolean; affected: number }>(
        "/api/admin/permissions/bulk",
        { method: "PUT", body: JSON.stringify({ role, feature: feature.key, enabled }) },
      ),
    onMutate: async ({ enabled }) => {
      setBusy(true)
      setValue(enabled)
    },
    onError: (err, vars, _ctx) => {
      // Roll back to the previous value.
      setValue(!vars.enabled)
      toast.error("Bulk update failed", { description: (err as Error).message })
    },
    onSuccess: (res, vars) => {
      toast.success(
        `${vars.enabled ? "Enabled" : "Disabled"} "${feature.label}"`,
        {
          description: `${res.affected} ${role.toLowerCase()}(s) affected`,
        },
      )
      void queryClient.invalidateQueries({ queryKey: ["admin", "users"] })
      void queryClient.invalidateQueries({ queryKey: ["admin", "audit-log"] })
    },
    onSettled: () => {
      setBusy(false)
    },
  })

  return (
    <div className="flex flex-col gap-2 rounded-lg border border-border/70 bg-card/60 p-3 sm:flex-row sm:items-center sm:justify-between">
      <div className="min-w-0 space-y-1">
        <div className="flex flex-wrap items-center gap-1.5">
          <span className="text-sm font-medium">{feature.label}</span>
          <EnabledBadge enabled={value} />
        </div>
        <p className="text-xs text-muted-foreground">{feature.description}</p>
        <p className="text-[10px] uppercase tracking-wide text-muted-foreground">
          Affects{" "}
          <span className="font-mono text-muted-foreground">{count}</span>{" "}
          {role === "STUDENT" ? "students" : "counsellors"}
        </p>
      </div>
      <div className="flex items-center gap-2 self-start sm:self-center">
        <span className={cn(
          "text-xs font-medium",
          value ? "text-emerald-600 dark:text-emerald-400" : "text-muted-foreground",
        )}>
          {value ? "ON" : "OFF"}
        </span>
        <Switch
          checked={value}
          disabled={busy}
          onCheckedChange={(checked) => bulk.mutate({ enabled: checked })}
          aria-label={`Bulk toggle ${feature.label}`}
        />
        {busy && <Loader2 className="size-4 animate-spin text-muted-foreground" />}
      </div>
    </div>
  )
}

function BulkControlsTab() {
  const { data, isLoading, isError } = useQuery<BulkCatalogueResponse>({
    queryKey: ["admin", "bulk"],
    queryFn: () => apiFetch<BulkCatalogueResponse>("/api/admin/permissions/bulk"),
    staleTime: 30_000,
  })

  if (isError) {
    return (
      <Card>
        <CardContent className="py-10 text-center text-sm text-muted-foreground">
          Failed to load bulk controls.
        </CardContent>
      </Card>
    )
  }

  if (isLoading || !data) {
    return (
      <div className="space-y-6">
        <Skeleton className="h-24 w-full" />
        <Skeleton className="h-24 w-full" />
      </div>
    )
  }

  return (
    <div className="space-y-6">
      <Card className="border-amber-500/20 bg-amber-500/5">
        <CardContent className="flex items-start gap-3 py-4">
          <SlidersHorizontal className="mt-0.5 size-5 text-amber-600 dark:text-amber-400" />
          <div className="space-y-1">
            <p className="text-sm font-medium">Bulk feature controls</p>
            <p className="text-xs text-muted-foreground">
              Each toggle instantly applies to <strong>every</strong> user of that role.
              Use with care — changes are audit-logged and may disrupt in-progress
              student work.
            </p>
          </div>
        </CardContent>
      </Card>

      <div className="grid gap-6 lg:grid-cols-2">
        <Card className="py-0">
          <CardHeader className="border-b">
            <CardTitle className="flex items-center gap-2 text-base">
              <GraduationCap className="size-4 text-primary" />
              Student features
            </CardTitle>
            <CardDescription>
              Applies to{" "}
              <span className="font-mono text-foreground">
                {data.counts.STUDENT}
              </span>{" "}
              student accounts.
            </CardDescription>
          </CardHeader>
          <CardContent className="space-y-3 pt-4">
            {data.studentFeatures.map((f) => (
              <BulkRow
                key={`STUDENT-${f.key}`}
                role="STUDENT"
                feature={f}
                count={data.counts.STUDENT}
              />
            ))}
          </CardContent>
        </Card>

        <Card className="py-0">
          <CardHeader className="border-b">
            <CardTitle className="flex items-center gap-2 text-base">
              <Users className="size-4 text-primary" />
              Counsellor features
            </CardTitle>
            <CardDescription>
              Applies to{" "}
              <span className="font-mono text-foreground">
                {data.counts.COUNSELLOR}
              </span>{" "}
              counsellor accounts.
            </CardDescription>
          </CardHeader>
          <CardContent className="space-y-3 pt-4">
            {data.counsellorFeatures.map((f) => (
              <BulkRow
                key={`COUNSELLOR-${f.key}`}
                role="COUNSELLOR"
                feature={f}
                count={data.counts.COUNSELLOR}
              />
            ))}
          </CardContent>
        </Card>
      </div>
    </div>
  )
}

// ============================================================
// Audit Log tab
// ============================================================

function actionColor(action: string): string {
  if (action.includes("CREATE")) return "bg-emerald-500/15 text-emerald-700 dark:bg-emerald-500/20 dark:text-emerald-300"
  if (action.includes("RESET")) return "bg-amber-500/15 text-amber-700 dark:bg-amber-500/20 dark:text-amber-300"
  if (action.includes("BULK")) return "bg-violet-500/15 text-violet-700 dark:bg-violet-500/20 dark:text-violet-300"
  if (action.includes("STATUS")) return "bg-rose-500/15 text-rose-700 dark:bg-rose-500/20 dark:text-rose-300"
  return "bg-muted text-muted-foreground"
}

function AuditLogTab() {
  const { data, isLoading, isError } = useQuery<AuditLogResponse>({
    queryKey: ["admin", "audit-log"],
    queryFn: () => apiFetch<AuditLogResponse>("/api/admin/audit-log?limit=100"),
    staleTime: 10_000,
  })

  const logs = data?.logs ?? []

  if (isError) {
    return (
      <Card>
        <CardContent className="py-10 text-center text-sm text-muted-foreground">
          Failed to load audit log.
        </CardContent>
      </Card>
    )
  }

  if (isLoading) {
    return (
      <div className="space-y-2">
        {Array.from({ length: 5 }).map((_, i) => (
          <Skeleton key={i} className="h-20 w-full" />
        ))}
      </div>
    )
  }

  if (logs.length === 0) {
    return (
      <Card>
        <CardContent className="py-10 text-center text-sm text-muted-foreground">
          No audit entries yet.
        </CardContent>
      </Card>
    )
  }

  return (
    <Card className="py-0">
      <CardHeader className="border-b">
        <CardTitle className="flex items-center gap-2 text-base">
          <ScrollText className="size-4 text-primary" />
          Permission audit trail
        </CardTitle>
        <CardDescription>
          Most recent {logs.length} entr{logs.length === 1 ? "y" : "ies"} · reverse chronological.
        </CardDescription>
      </CardHeader>
      <CardContent className="px-0 py-0">
        <ScrollArea className="max-h-[70vh]">
          <ol className="divide-y">
            {logs.map((entry) => (
              <li key={entry.id} className="px-4 py-3 sm:px-6">
                <div className="flex flex-wrap items-center gap-2">
                  <Badge className={cn("border-transparent", actionColor(entry.action))}>
                    {entry.action}
                  </Badge>
                  {entry.scope && entry.scope !== "INDIVIDUAL" && (
                    <Badge variant="outline" className="font-mono text-[10px]">
                      {entry.scope}
                    </Badge>
                  )}
                  {entry.feature && (
                    <Badge variant="secondary" className="font-mono text-[10px]">
                      {entry.feature}
                    </Badge>
                  )}
                  <span className="ml-auto text-xs text-muted-foreground">
                    {formatDate(entry.createdAt)}
                  </span>
                </div>

                <div className="mt-2 flex flex-col gap-1 text-sm">
                  <div className="flex flex-wrap items-center gap-x-1.5 gap-y-1 text-xs text-muted-foreground">
                    <span>
                      Actor:{" "}
                      <span className="font-medium text-foreground">
                        {entry.actor?.name ?? "Unknown"}
                      </span>
                      <span className="ml-1 font-mono">({entry.actor?.email ?? "—"})</span>
                    </span>
                  </div>
                  <div className="flex flex-wrap items-center gap-x-1.5 gap-y-1 text-xs text-muted-foreground">
                    <span>
                      Target:{" "}
                      <span className="font-medium text-foreground">
                        {entry.target?.name ?? "—"}
                      </span>
                      {entry.target && (
                        <span className="ml-1 font-mono">
                          ({entry.target.email}
                          {entry.target.role ? ` · ${entry.target.role}` : ""})
                        </span>
                      )}
                    </span>
                  </div>
                  {entry.note && (
                    <p className="text-xs text-muted-foreground">{entry.note}</p>
                  )}
                </div>

                {(entry.oldValue || entry.newValue) && (
                  <div className="mt-2 grid gap-2 sm:grid-cols-2">
                    <div>
                      <div className="mb-1 text-[10px] font-semibold uppercase tracking-wide text-muted-foreground">
                        Old value
                      </div>
                      <pre className="overflow-x-auto rounded bg-muted p-2 text-xs">
                        {prettyJson(entry.oldValue)}
                      </pre>
                    </div>
                    <div>
                      <div className="mb-1 text-[10px] font-semibold uppercase tracking-wide text-muted-foreground">
                        New value
                      </div>
                      <pre className="overflow-x-auto rounded bg-muted p-2 text-xs">
                        {prettyJson(entry.newValue)}
                      </pre>
                    </div>
                  </div>
                )}
              </li>
            ))}
          </ol>
        </ScrollArea>
      </CardContent>
    </Card>
  )
}

// ============================================================
// Main view
// ============================================================

export function UserManagementView() {
  const [tab, setTab] = useState<string>("counsellors")

  return (
    <motion.div
      initial={{ opacity: 0, y: 6 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ duration: 0.25, ease: "easeOut" }}
      className="mx-auto w-full max-w-6xl px-4 py-6 sm:px-6 lg:px-8"
    >
      <div className="mb-6 flex flex-col gap-1">
        <h1 className="text-2xl font-bold tracking-tight sm:text-3xl">
          User &amp; Permission Management
        </h1>
        <p className="text-sm text-muted-foreground">
          Provision counsellors, manage student permissions, and audit every change.
        </p>
      </div>

      <Tabs value={tab} onValueChange={setTab} className="w-full">
        <TabsList className="w-full justify-start overflow-x-auto sm:w-auto">
          <TabsTrigger value="counsellors">
            <Users className="size-4" />
            Counsellors
          </TabsTrigger>
          <TabsTrigger value="students">
            <GraduationCap className="size-4" />
            Students
          </TabsTrigger>
          <TabsTrigger value="bulk">
            <SlidersHorizontal className="size-4" />
            Bulk Controls
          </TabsTrigger>
          <TabsTrigger value="audit">
            <ScrollText className="size-4" />
            Audit Log
          </TabsTrigger>
        </TabsList>

        <TabsContent value="counsellors" className="mt-4">
          <CounsellorsTab />
        </TabsContent>
        <TabsContent value="students" className="mt-4">
          <StudentsTab />
        </TabsContent>
        <TabsContent value="bulk" className="mt-4">
          <BulkControlsTab />
        </TabsContent>
        <TabsContent value="audit" className="mt-4">
          <AuditLogTab />
        </TabsContent>
      </Tabs>
    </motion.div>
  )
}
