"use client"

import * as React from "react"
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query"
import { toast } from "sonner"
import {
  Activity,
  Building2,
  CalendarDays,
  Cog,
  Globe,
  GraduationCap,
  Info,
  Mail,
  MapPin,
  Phone,
  Save,
  Settings2,
  ShieldCheck,
  Trash2,
  UserCog,
  UserPlus,
  Users,
  Lock,
} from "lucide-react"

import {
  TENANT_ROLE_LABELS,
  TENANT_ROLES,
  apiFetch,
  auditActionLabel,
  formatDate,
  formatDateTime,
  type AuditLogsResponse,
  type InstitutionDetail,
  type InstitutionModulesResponse,
  type InstitutionSettingsResponse,
  type InstitutionUsersResponse,
} from "@/components/super-admin/api"
import { InstitutionForm, STATUS_ACTIONS, submitStatusChange, submitInstitutionEdit, type InstitutionFormValues } from "@/components/super-admin/institution-form"
import { StatusBadge } from "@/components/super-admin/status-badge"
import { CardsSkeleton, ConfirmDialog, EmptyState, StatCard, TableSkeleton } from "@/components/super-admin/widgets"
import { Button } from "@/components/ui/button"
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card"
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog"
import { Input } from "@/components/ui/input"
import { Label } from "@/components/ui/label"
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select"
import { Switch } from "@/components/ui/switch"
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table"
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs"
import { BrandingSection } from "@/components/super-admin/branding-tab"

const MEMBERSHIP_TRANSITIONS: Record<string, Array<{ to: string; label: string; destructive?: boolean }>> = {
  PENDING: [
    { to: "ACTIVE", label: "Activate membership" },
    { to: "REVOKED", label: "Revoke membership", destructive: true },
  ],
  ACTIVE: [
    { to: "SUSPENDED", label: "Suspend membership", destructive: true },
    { to: "REVOKED", label: "Revoke membership", destructive: true },
  ],
  SUSPENDED: [
    { to: "ACTIVE", label: "Reactivate membership" },
    { to: "REVOKED", label: "Revoke membership", destructive: true },
  ],
  REVOKED: [{ to: "ACTIVE", label: "Re-grant membership" }],
}

type InstitutionUser = InstitutionUsersResponse["users"][number]

export function InstitutionDetailView({ id }: { id: string }) {
  const qc = useQueryClient()
  const [statusAction, setStatusAction] = React.useState<{ to: string; label: string; destructive?: boolean } | null>(null)
  const [membershipAction, setMembershipAction] = React.useState<{ user: InstitutionUser; to: string; label: string; destructive?: boolean } | null>(null)
  const [addUserOpen, setAddUserOpen] = React.useState(false)
  const [roleChangeTarget, setRoleChangeTarget] = React.useState<InstitutionUser | null>(null)
  const [newRole, setNewRole] = React.useState("STUDENT")

  const detailQuery = useQuery({
    queryKey: ["super-admin", "institution", id],
    queryFn: () => apiFetch<{ institution: InstitutionDetail }>(`/api/super-admin/institutions/${id}`),
  })

  const invalidateDetail = () => {
    void qc.invalidateQueries({ queryKey: ["super-admin", "institution", id] })
    void qc.invalidateQueries({ queryKey: ["super-admin", "institutions"] })
    void qc.invalidateQueries({ queryKey: ["super-admin", "stats"] })
  }

  const statusMutation = useMutation({
    mutationFn: ({ to, note }: { to: string; note?: string }) => submitStatusChange(id, to, note),
    onSuccess: (message) => {
      toast.success(message)
      setStatusAction(null)
      invalidateDetail()
    },
    onError: (e: Error) => toast.error(e.message),
  })

  const membershipMutation = useMutation({
    mutationFn: async ({ user, to }: { user: InstitutionUser; to: string }) => {
      // Reuses the existing Phase 2 endpoint: email + current role + new status.
      await apiFetch(`/api/super-admin/institutions/${id}/users`, {
        method: "POST",
        body: JSON.stringify({ email: user.email, roleKey: user.tenantRole, status: to }),
      })
    },
    onSuccess: () => {
      toast.success("Membership updated")
      setMembershipAction(null)
      invalidateDetail()
      void qc.invalidateQueries({ queryKey: ["super-admin", "institution-users", id] })
    },
    onError: (e: Error) => toast.error(e.message),
  })

  const roleChangeMutation = useMutation({
    mutationFn: async (user: InstitutionUser) => {
      await apiFetch(`/api/super-admin/institutions/${id}/users`, {
        method: "POST",
        body: JSON.stringify({ email: user.email, roleKey: newRole }),
      })
    },
    onSuccess: () => {
      toast.success("Institution role updated")
      setRoleChangeTarget(null)
      invalidateDetail()
      void qc.invalidateQueries({ queryKey: ["super-admin", "institution-users", id] })
    },
    onError: (e: Error) => toast.error(e.message),
  })

  const inst = detailQuery.data?.institution

  if (detailQuery.isLoading) {
    return (
      <div className="space-y-6">
        <CardsSkeleton count={4} />
        <TableSkeleton rows={5} cols={4} />
      </div>
    )
  }

  if (detailQuery.isError || !inst) {
    return (
      <EmptyState
        icon={Building2}
        title="Institution not found"
        description="This institution may have been removed, or the identifier is invalid."
        action={
          <Button variant="outline" size="sm" onClick={() => detailQuery.refetch()}>
            Retry
          </Button>
        }
      />
    )
  }

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex flex-col gap-3 md:flex-row md:items-start md:justify-between">
        <div className="min-w-0">
          <div className="flex flex-wrap items-center gap-2">
            <h1 className="truncate text-2xl font-bold tracking-tight">{inst.name}</h1>
            <StatusBadge status={inst.status} />
          </div>
          <p className="mt-1 text-sm text-muted-foreground">
            {inst.code} · {typeLabel(inst.type)} · registered {formatDate(inst.createdAt)}
            {inst.statusNote ? ` · note: ${inst.statusNote}` : ""}
          </p>
        </div>
        <div className="flex flex-wrap gap-2">
          {(STATUS_ACTIONS[inst.status] ?? []).map((a) => (
            <Button
              key={a.to}
              size="sm"
              variant={a.destructive ? "destructive" : "default"}
              onClick={() => setStatusAction({ to: a.to, label: a.label, destructive: a.destructive })}
            >
              {a.label}
            </Button>
          ))}
        </div>
      </div>

      <Tabs defaultValue="overview" className="space-y-4">
        <TabsList className="flex h-auto w-full flex-wrap justify-start gap-1">
          <TabsTrigger value="overview">Overview</TabsTrigger>
          <TabsTrigger value="users">Users</TabsTrigger>
          <TabsTrigger value="modules">Modules</TabsTrigger>
          <TabsTrigger value="branding">Branding</TabsTrigger>
          <TabsTrigger value="settings">Settings</TabsTrigger>
          <TabsTrigger value="activity">Activity</TabsTrigger>
          <TabsTrigger value="management">Management</TabsTrigger>
        </TabsList>

        <TabsContent value="overview" className="space-y-6">
          <OverviewSection inst={inst} />
        </TabsContent>

        <TabsContent value="users" className="space-y-4">
          <UsersSection
            id={id}
            onAddUser={() => setAddUserOpen(true)}
            onRoleChange={(user) => {
              setRoleChangeTarget(user)
              setNewRole(user.tenantRole)
            }}
            onMembershipAction={(user, to, label, destructive) => setMembershipAction({ user, to, label, destructive })}
          />
        </TabsContent>

        <TabsContent value="modules" className="space-y-4">
          <InstitutionModulesPanel id={id} />
        </TabsContent>

        <TabsContent value="branding" className="space-y-4">
          <BrandingSection id={id} />
        </TabsContent>

        <TabsContent value="settings" className="space-y-4">
          <SettingsSection id={id} />
        </TabsContent>

        <TabsContent value="activity" className="space-y-4">
          <ActivitySection id={id} />
        </TabsContent>

        <TabsContent value="management" className="space-y-4">
          <ManagementSection
            inst={inst}
            onStatusAction={(to, label, destructive) => setStatusAction({ to, label, destructive })}
          />
        </TabsContent>
      </Tabs>

      {/* Lifecycle confirm */}
      <ConfirmDialog
        open={!!statusAction}
        onOpenChange={(open) => !open && setStatusAction(null)}
        title={statusAction?.label ?? ""}
        description={`${inst.name} (${inst.code}) will move from ${inst.status} to ${statusAction?.to ?? ""}. ${
          statusAction?.to === "ACTIVE" && inst.status === "PENDING"
            ? "Approval also activates the institution's pending administrator memberships."
            : ""
        }`}
        confirmLabel={statusAction?.label ?? "Confirm"}
        destructive={statusAction?.destructive}
        noteOptional
        onConfirm={async (note) => {
          if (!statusAction) return
          await statusMutation.mutateAsync({ to: statusAction.to, note })
        }}
      />

      {/* Membership confirm */}
      <ConfirmDialog
        open={!!membershipAction}
        onOpenChange={(open) => !open && setMembershipAction(null)}
        title={membershipAction?.label ?? ""}
        description={
          membershipAction
            ? `${membershipAction.user.name} (${membershipAction.user.email}) — membership will move from ${membershipAction.user.status} to ${membershipAction.to}. The member's platform account is untouched; only this institution membership changes.`
            : ""
        }
        confirmLabel={membershipAction?.label ?? "Confirm"}
        destructive={membershipAction?.destructive}
        onConfirm={async () => {
          if (!membershipAction) return
          await membershipMutation.mutateAsync(membershipAction)
        }}
      />

      {/* Add user dialog */}
      <AddUserDialog
        open={addUserOpen}
        onOpenChange={setAddUserOpen}
        institutionId={id}
        onDone={invalidateDetail}
      />

      {/* Role change dialog */}
      <Dialog open={!!roleChangeTarget} onOpenChange={(open) => !open && setRoleChangeTarget(null)}>
        <DialogContent className="sm:max-w-md">
          <DialogHeader>
            <DialogTitle>Change institution role</DialogTitle>
            <DialogDescription>
              {roleChangeTarget?.name} ({roleChangeTarget?.email}) — currently{" "}
              {roleChangeTarget ? TENANT_ROLE_LABELS[roleChangeTarget.tenantRole] : ""}.
            </DialogDescription>
          </DialogHeader>
          <div className="space-y-1.5">
            <Label htmlFor="new-role">New role</Label>
            <Select value={newRole} onValueChange={setNewRole}>
              <SelectTrigger id="new-role">
                <SelectValue />
              </SelectTrigger>
              <SelectContent>
                {TENANT_ROLES.map((r) => (
                  <SelectItem key={r} value={r}>
                    {TENANT_ROLE_LABELS[r]}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
            <p className="text-xs text-muted-foreground">
              Granting the COUNSELLOR role also provisions the full counsellor setup (platform role
              promotion + counsellor profile attached to this institution).
            </p>
          </div>
          <DialogFooter>
            <Button variant="outline" onClick={() => setRoleChangeTarget(null)}>
              Cancel
            </Button>
            <Button disabled={roleChangeMutation.isPending} onClick={() => roleChangeTarget && roleChangeMutation.mutate(roleChangeTarget)}>
              {roleChangeMutation.isPending ? "Saving…" : "Change role"}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  )
}

// ---- A. Overview ------------------------------------------------------------

function typeLabel(t: string) {
  const labels: Record<string, string> = {
    SCHOOL: "School",
    COLLEGE: "College",
    UNIVERSITY: "University",
    EDUCATION_CONSULTANT: "Education Consultant",
    CAREER_COUNSELLING_ORG: "Career Counselling Organisation",
  }
  return labels[t] ?? t
}

function InfoRow({ icon: Icon, label, value }: { icon: React.ComponentType<{ className?: string }>; label: string; value: React.ReactNode }) {
  return (
    <div className="flex items-start gap-3 py-2">
      <Icon className="mt-0.5 size-4 shrink-0 text-muted-foreground" />
      <div className="min-w-0">
        <p className="text-xs text-muted-foreground">{label}</p>
        <div className="truncate text-sm font-medium">{value || "—"}</div>
      </div>
    </div>
  )
}

function OverviewSection({ inst }: { inst: InstitutionDetail }) {
  return (
    <div className="space-y-6">
      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-4">
        <StatCard label="Members (all statuses)" value={inst._count.memberships} icon={Users} iconClassName="bg-primary/10 text-primary" />
        <StatCard label="Students" value={inst._count.students} icon={GraduationCap} iconClassName="bg-sky-100 text-sky-700" />
        <StatCard label="Counsellors" value={inst._count.counsellors} icon={UserCog} iconClassName="bg-violet-100 text-violet-700" />
        <StatCard label="Audit entries" value={inst._count.tenantAuditLogs} icon={Activity} iconClassName="bg-muted text-muted-foreground" />
      </div>

      <div className="grid grid-cols-1 gap-6 lg:grid-cols-2">
        <Card>
          <CardHeader className="pb-2">
            <CardTitle className="text-base">Institution information</CardTitle>
          </CardHeader>
          <CardContent className="divide-y divide-border/70">
            <InfoRow icon={Building2} label="Institution code" value={<span className="font-mono">{inst.code}</span>} />
            <InfoRow icon={Info} label="Type" value={typeLabel(inst.type)} />
            <InfoRow icon={UserCog} label="Contact person" value={inst.contactPerson} />
            <InfoRow icon={Mail} label="Email" value={inst.email} />
            <InfoRow icon={Phone} label="Phone" value={inst.phone} />
            <InfoRow icon={Globe} label="Website" value={
              inst.website ? (
                <a className="text-primary hover:underline" href={inst.website} target="_blank" rel="noreferrer">
                  {inst.website}
                </a>
              ) : null
            } />
            <InfoRow icon={MapPin} label="Address" value={inst.address} />
          </CardContent>
        </Card>

        <Card>
          <CardHeader className="pb-2">
            <CardTitle className="text-base">Registration details</CardTitle>
          </CardHeader>
          <CardContent className="divide-y divide-border/70">
            <InfoRow icon={CalendarDays} label="Registered" value={`${formatDate(inst.createdAt)}`} />
            <InfoRow icon={CalendarDays} label="Last updated" value={`${formatDate(inst.updatedAt)}`} />
            <InfoRow icon={ShieldCheck} label="Current status" value={<StatusBadge status={inst.status} />} />
            <InfoRow icon={Info} label="Status note" value={inst.statusNote ?? "—"} />
            <InfoRow icon={Globe} label="Logo" value={inst.logoUrl ? "Configured (URL)" : "Not configured"} />
          </CardContent>
        </Card>
      </div>
    </div>
  )
}

// ---- B. Users ---------------------------------------------------------------

function UsersSection({
  id,
  onAddUser,
  onRoleChange,
  onMembershipAction,
}: {
  id: string
  onAddUser: () => void
  onRoleChange: (user: InstitutionUser) => void
  onMembershipAction: (user: InstitutionUser, to: string, label: string, destructive?: boolean) => void
}) {
  const { data, isLoading } = useQuery({
    queryKey: ["super-admin", "institution-users", id],
    queryFn: () => apiFetch<InstitutionUsersResponse>(`/api/super-admin/institutions/${id}/users`),
  })

  const grouped = React.useMemo(() => {
    const byRole: Record<string, InstitutionUser[]> = {}
    for (const u of data?.users ?? []) {
      ;(byRole[u.tenantRole] ??= []).push(u)
    }
    return byRole
  }, [data])

  return (
    <div className="space-y-4">
      <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <h2 className="text-base font-semibold">Institution users</h2>
          <p className="text-sm text-muted-foreground">
            {Object.entries(grouped)
              .map(([role, users]) => `${users.length} ${TENANT_ROLE_LABELS[role] ?? role.toLowerCase()}`)
              .join(" · ") || "No members yet"}
          </p>
        </div>
        <Button size="sm" onClick={onAddUser}>
          <UserPlus className="size-4" />
          Associate user
        </Button>
      </div>

      {isLoading ? (
        <TableSkeleton rows={5} cols={5} />
      ) : !data || data.users.length === 0 ? (
        <EmptyState
          icon={Users}
          title="No institution users"
          description="Associate existing EduCompass accounts with this institution to grant them a role here."
          action={
            <Button size="sm" onClick={onAddUser}>
              <UserPlus className="size-4" /> Associate user
            </Button>
          }
        />
      ) : (
        <Card className="overflow-hidden">
          <CardContent className="p-0">
            <div className="overflow-x-auto">
              <Table className="min-w-[900px]">
                <TableHeader>
                  <TableRow>
                    <TableHead className="pl-4">Member</TableHead>
                    <TableHead>Platform role</TableHead>
                    <TableHead>Institution role</TableHead>
                    <TableHead>Membership</TableHead>
                    <TableHead>Since</TableHead>
                    <TableHead className="w-10 pr-4" aria-label="Actions" />
                  </TableRow>
                </TableHeader>
                <TableBody>
                  {data.users.map((u) => (
                    <TableRow key={u.membershipId}>
                      <TableCell className="pl-4">
                        <p className="text-sm font-medium">{u.name}</p>
                        <p className="text-xs text-muted-foreground">{u.email}</p>
                      </TableCell>
                      <TableCell className="text-sm text-muted-foreground">{u.platformRole}</TableCell>
                      <TableCell className="text-sm">{u.tenantRoleLabel}</TableCell>
                      <TableCell>
                        <StatusBadge status={u.status} />
                      </TableCell>
                      <TableCell className="text-sm text-muted-foreground">{formatDate(u.createdAt)}</TableCell>
                      <TableCell className="pr-4">
                        <select
                          className="h-8 rounded-md border border-input bg-background px-2 text-xs"
                          defaultValue=""
                          aria-label={`Manage membership for ${u.email}`}
                          onChange={(e) => {
                            const value = e.target.value
                            e.target.value = ""
                            if (value === "__role") onRoleChange(u)
                            else if (value) {
                              const t = (MEMBERSHIP_TRANSITIONS[u.status] ?? []).find((x) => x.to === value)
                              if (t) onMembershipAction(u, t.to, t.label, t.destructive)
                            }
                          }}
                        >
                          <option value="">Manage…</option>
                          <option value="__role">Change role…</option>
                          {(MEMBERSHIP_TRANSITIONS[u.status] ?? []).map((t) => (
                            <option key={t.to} value={t.to}>
                              {t.label}
                            </option>
                          ))}
                        </select>
                      </TableCell>
                    </TableRow>
                  ))}
                </TableBody>
              </Table>
            </div>
          </CardContent>
        </Card>
      )}
    </div>
  )
}

function AddUserDialog({
  open,
  onOpenChange,
  institutionId,
  onDone,
}: {
  open: boolean
  onOpenChange: (open: boolean) => void
  institutionId: string
  onDone: () => void
}) {
  const [email, setEmail] = React.useState("")
  const [roleKey, setRoleKey] = React.useState("STUDENT")
  const [status, setStatus] = React.useState("ACTIVE")

  const mutation = useMutation({
    mutationFn: async () => {
      await apiFetch(`/api/super-admin/institutions/${institutionId}/users`, {
        method: "POST",
        body: JSON.stringify({ email, roleKey, status }),
      })
    },
    onSuccess: () => {
      toast.success("Membership saved")
      onOpenChange(false)
      setEmail("")
      onDone()
    },
    onError: (e: Error) => toast.error(e.message),
  })

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="sm:max-w-md">
        <DialogHeader>
          <DialogTitle>Associate an existing user</DialogTitle>
          <DialogDescription>
            Grants an institution role to an existing EduCompass account. Accounts are never created
            here — ask the person to sign up first if they do not have an account yet.
          </DialogDescription>
        </DialogHeader>
        <div className="space-y-4">
          <div className="space-y-1.5">
            <Label htmlFor="assoc-email">Account email *</Label>
            <Input
              id="assoc-email"
              type="email"
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              placeholder="person@example.com"
            />
          </div>
          <div className="grid grid-cols-2 gap-3">
            <div className="space-y-1.5">
              <Label htmlFor="assoc-role">Institution role</Label>
              <Select value={roleKey} onValueChange={setRoleKey}>
                <SelectTrigger id="assoc-role">
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  {TENANT_ROLES.map((r) => (
                    <SelectItem key={r} value={r}>
                      {TENANT_ROLE_LABELS[r]}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>
            <div className="space-y-1.5">
              <Label htmlFor="assoc-status">Membership status</Label>
              <Select value={status} onValueChange={setStatus}>
                <SelectTrigger id="assoc-status">
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="ACTIVE">Active</SelectItem>
                  <SelectItem value="PENDING">Pending</SelectItem>
                </SelectContent>
              </Select>
            </div>
          </div>
          <p className="text-xs text-muted-foreground">
            Granting the COUNSELLOR role provisions the full counsellor setup for this institution.
          </p>
        </div>
        <DialogFooter>
          <Button variant="outline" onClick={() => onOpenChange(false)} disabled={mutation.isPending}>
            Cancel
          </Button>
          <Button
            disabled={mutation.isPending || !email.trim()}
            onClick={() => mutation.mutate()}
          >
            {mutation.isPending ? "Saving…" : "Associate user"}
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  )
}

// ---- C. Modules --------------------------------------------------------------

/** Exported for reuse on /super-admin/modules (per-institution configuration). */
export function InstitutionModulesPanel({ id }: { id: string }) {
  const qc = useQueryClient()
  const { data, isLoading } = useQuery({
    queryKey: ["super-admin", "institution-modules", id],
    queryFn: () => apiFetch<InstitutionModulesResponse>(`/api/super-admin/institutions/${id}/modules`),
  })
  const [draft, setDraft] = React.useState<Record<string, boolean>>({})
  const dirty = data ? data.modules.some((m) => (draft[m.moduleKey] ?? m.enabled) !== m.enabled) : false

  React.useEffect(() => setDraft({}), [data])

  const mutation = useMutation({
    mutationFn: async () => {
      const modules = data!.modules
        .map((m) => ({ moduleKey: m.moduleKey, enabled: draft[m.moduleKey] ?? m.enabled }))
        .filter((m, i) => m.enabled !== data!.modules[i].enabled)
      await apiFetch(`/api/super-admin/institutions/${id}/modules`, {
        method: "PUT",
        body: JSON.stringify({ modules }),
      })
    },
    onSuccess: () => {
      toast.success("Module availability saved")
      setDraft({})
      void qc.invalidateQueries({ queryKey: ["super-admin", "institution-modules", id] })
      void qc.invalidateQueries({ queryKey: ["super-admin", "stats"] })
    },
    onError: (e: Error) => toast.error(e.message),
  })

  if (isLoading) return <TableSkeleton rows={8} cols={3} />
  if (!data) return <EmptyState icon={Cog} title="Modules unavailable" description="Could not load the module catalogue for this institution." />

  return (
    <div className="space-y-4">
      <div className="rounded-lg border border-emerald-200 bg-emerald-50 p-3 text-sm text-emerald-900">
        <strong>Phase 4 — enforcement is live:</strong> disabled modules are hidden from
        navigation and dashboards, and the mapped API routes reject requests from this
        institution&apos;s members (403 MODULE_DISABLED). Platform-level users and guests keep
        full access. The lock button withdraws a module at PLATFORM level — the institution
        admin then cannot enable it.
      </div>
      <div className="flex items-center justify-between">
        <div>
          <h2 className="text-base font-semibold">Module availability</h2>
          <p className="text-sm text-muted-foreground">
            {data.modules.filter((m) => draft[m.moduleKey] ?? m.enabled).length} of {data.modules.length} modules
            enabled · unconfigured modules follow platform defaults
          </p>
        </div>
        <Button size="sm" disabled={!dirty || mutation.isPending} onClick={() => mutation.mutate()}>
          <Save className="size-4" />
          {mutation.isPending ? "Saving…" : "Save changes"}
        </Button>
      </div>
      <Card className="overflow-hidden">
        <CardContent className="p-0">
          <div className="divide-y divide-border">
            {data.modules.map((m) => {
              const enabled = draft[m.moduleKey] ?? m.enabled
              return (
                <div key={m.moduleKey} className="flex items-center justify-between gap-4 px-4 py-3">
                  <div className="min-w-0">
                    <p className="text-sm font-medium">{m.label}</p>
                    <p className="text-xs text-muted-foreground">
                      {m.platformAllowed
                        ? m.configured
                          ? enabled
                            ? "Enabled for this institution"
                            : "Disabled for this institution"
                          : "Not configured — platform default (enabled)"
                        : "Withdrawn by the platform — the institution cannot enable it"}
                    </p>
                  </div>
                  <div className="flex items-center gap-3">
                    <LockPolicyButton id={id} moduleKey={m.moduleKey} moduleLabel={m.label} platformAllowed={m.platformAllowed} />
                    <Switch
                      checked={enabled}
                      disabled={!m.platformAllowed}
                      onCheckedChange={(v) => setDraft((d) => ({ ...d, [m.moduleKey]: v }))}
                      aria-label={`Toggle ${m.label}`}
                    />
                  </div>
                </div>
              )
            })}
          </div>
        </CardContent>
      </Card>
    </div>
  )
}

// ---- D. Settings -------------------------------------------------------------

function SettingsSection({ id }: { id: string }) {
  const qc = useQueryClient()
  const { data, isLoading } = useQuery({
    queryKey: ["super-admin", "institution-settings", id],
    queryFn: () => apiFetch<InstitutionSettingsResponse>(`/api/super-admin/institutions/${id}/settings`),
  })
  const [entries, setEntries] = React.useState<Array<{ key: string; value: string; isNew?: boolean }>>([])
  const [newKey, setNewKey] = React.useState("")
  const [newValue, setNewValue] = React.useState("")

  React.useEffect(() => {
    if (data) setEntries(data.settings.map((s) => ({ key: s.key, value: s.value })))
  }, [data])

  const dirty =
    data != null &&
    (entries.length !== data.settings.length ||
      entries.some((e, i) => e.key !== data.settings[i]?.key || e.value !== data.settings[i]?.value))

  const mutation = useMutation({
    mutationFn: async () => {
      const settings: Record<string, string> = {}
      for (const e of entries) if (e.key.trim()) settings[e.key.trim()] = e.value
      await apiFetch(`/api/super-admin/institutions/${id}/settings`, {
        method: "PUT",
        body: JSON.stringify({ settings }),
      })
    },
    onSuccess: () => {
      toast.success("Settings saved")
      void qc.invalidateQueries({ queryKey: ["super-admin", "institution-settings", id] })
    },
    onError: (e: Error) => toast.error(e.message),
  })

  if (isLoading) return <TableSkeleton rows={4} cols={3} />

  return (
    <div className="space-y-4">
      <div>
        <h2 className="text-base font-semibold">Institution configuration</h2>
        <p className="text-sm text-muted-foreground">
          Key-value configuration for this institution (keys: lowercase letters, digits, dots,
          dashes, underscores). White-label branding keys arrive with the white-label phase.
        </p>
      </div>
      <Card>
        <CardHeader className="pb-3">
          <CardTitle className="text-sm">Setting entries</CardTitle>
          <CardDescription className="text-xs">
            Editing or removing an entry here updates it on save (removal clears the key).
          </CardDescription>
        </CardHeader>
        <CardContent className="space-y-3">
          {entries.length === 0 ? (
            <p className="rounded-lg border border-dashed border-border p-4 text-center text-sm text-muted-foreground">
              No institution settings configured yet.
            </p>
          ) : (
            entries.map((e, i) => (
              <div key={i} className="flex flex-col gap-2 rounded-lg border border-border p-3 sm:flex-row sm:items-center">
                <Input
                  className="sm:w-56"
                  value={e.key}
                  readOnly
                  aria-label={`Setting key ${e.key}`}
                />
                <Input
                  className="flex-1"
                  value={e.value}
                  onChange={(ev) =>
                    setEntries((list) => list.map((x, xi) => (xi === i ? { ...x, value: ev.target.value } : x)))
                  }
                  aria-label={`Value for ${e.key}`}
                />
                <Button
                  variant="ghost"
                  size="icon"
                  aria-label={`Remove ${e.key}`}
                  onClick={() => setEntries((list) => list.filter((_, xi) => xi !== i))}
                  className="text-muted-foreground hover:text-destructive"
                >
                  <Trash2 className="size-4" />
                </Button>
              </div>
            ))
          )}
          <div className="flex flex-col gap-2 rounded-lg border border-dashed border-border bg-muted/30 p-3 sm:flex-row sm:items-center">
            <Input
              className="sm:w-56"
              placeholder="new_setting_key"
              value={newKey}
              onChange={(e) => setNewKey(e.target.value)}
              aria-label="New setting key"
            />
            <Input
              className="flex-1"
              placeholder="value"
              value={newValue}
              onChange={(e) => setNewValue(e.target.value)}
              aria-label="New setting value"
            />
            <Button
              variant="outline"
              disabled={!newKey.trim()}
              onClick={() => {
                if (!/^[a-z0-9_.\-]+$/i.test(newKey.trim())) {
                  toast.error("Invalid key — use letters, digits, dots, dashes, underscores")
                  return
                }
                setEntries((list) => [...list, { key: newKey.trim(), value: newValue }])
                setNewKey("")
                setNewValue("")
              }}
            >
              Add
            </Button>
          </div>
          <div className="flex justify-end">
            <Button disabled={!dirty || mutation.isPending} onClick={() => mutation.mutate()}>
              <Save className="size-4" />
              {mutation.isPending ? "Saving…" : "Save settings"}
            </Button>
          </div>
        </CardContent>
      </Card>
    </div>
  )
}

// ---- E. Activity ---------------------------------------------------------------

function ActivitySection({ id }: { id: string }) {
  const { data, isLoading } = useQuery({
    queryKey: ["super-admin", "institution-activity", id],
    queryFn: () =>
      apiFetch<AuditLogsResponse>(`/api/super-admin/audit-logs?institutionId=${id}&pageSize=25`),
  })

  if (isLoading) return <TableSkeleton rows={6} cols={4} />
  if (!data || data.logs.length === 0) {
    return (
      <EmptyState
        icon={Activity}
        title="No recorded activity yet"
        description="Administrative actions on this institution are audited automatically and will appear here."
      />
    )
  }

  return (
    <div className="space-y-4">
      <div>
        <h2 className="text-base font-semibold">Institution activity</h2>
        <p className="text-sm text-muted-foreground">
          {data.total} audit entries · administrative actions and their history
        </p>
      </div>
      <Card className="overflow-hidden">
        <CardContent className="p-0">
          <div className="overflow-x-auto">
            <Table className="min-w-[900px]">
              <TableHeader>
                <TableRow>
                  <TableHead className="pl-4">Date &amp; time</TableHead>
                  <TableHead>Action</TableHead>
                  <TableHead>Administrator</TableHead>
                  <TableHead>Details</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {data.logs.map((log) => (
                  <TableRow key={log.id}>
                    <TableCell className="whitespace-nowrap pl-4 text-sm text-muted-foreground">
                      {formatDateTime(log.createdAt)}
                    </TableCell>
                    <TableCell className="text-sm font-medium">{auditActionLabel(log.action)}</TableCell>
                    <TableCell className="text-sm">
                      {log.actor ? (
                        <>
                          <p className="font-medium">{log.actor.name ?? log.actor.email}</p>
                          <p className="text-xs text-muted-foreground">{log.actor.email}</p>
                        </>
                      ) : (
                        <span className="text-muted-foreground">System</span>
                      )}
                    </TableCell>
                    <TableCell className="max-w-[320px]">
                      <details>
                        <summary className="cursor-pointer truncate text-xs text-muted-foreground">
                          {log.entityType ?? "—"}
                          {log.newValue ? ` · ${JSON.stringify(log.newValue).slice(0, 80)}` : ""}
                        </summary>
                        <pre className="mt-2 max-h-48 overflow-auto whitespace-pre-wrap rounded-md bg-muted p-2 text-[11px]">
                          {JSON.stringify({ oldValue: log.oldValue, newValue: log.newValue }, null, 2)}
                        </pre>
                      </details>
                    </TableCell>
                  </TableRow>
                ))}
              </TableBody>
            </Table>
          </div>
        </CardContent>
      </Card>
    </div>
  )
}

// ---- F. Management --------------------------------------------------------------

function ManagementSection({
  inst,
  onStatusAction,
}: {
  inst: InstitutionDetail
  onStatusAction: (to: string, label: string, destructive?: boolean) => void
}) {
  const qc = useQueryClient()
  const [values, setValues] = React.useState<InstitutionFormValues>({
    name: inst.name,
    type: inst.type,
    email: inst.email ?? "",
    contactPerson: inst.contactPerson ?? "",
    phone: inst.phone ?? "",
    address: inst.address ?? "",
    website: inst.website ?? "",
    logoUrl: inst.logoUrl ?? "",
    bornActive: false,
  })

  React.useEffect(() => {
    setValues({
      name: inst.name,
      type: inst.type,
      email: inst.email ?? "",
      contactPerson: inst.contactPerson ?? "",
      phone: inst.phone ?? "",
      address: inst.address ?? "",
      website: inst.website ?? "",
      logoUrl: inst.logoUrl ?? "",
      bornActive: false,
    })
  }, [inst])

  const mutation = useMutation({
    mutationFn: () => submitInstitutionEdit(inst.id, values),
    onSuccess: () => {
      toast.success("Institution updated")
      void qc.invalidateQueries({ queryKey: ["super-admin", "institution", inst.id] })
      void qc.invalidateQueries({ queryKey: ["super-admin", "institutions"] })
    },
    onError: (e: Error) => toast.error(e.message),
  })

  return (
    <div className="space-y-6">
      <Card>
        <CardHeader className="pb-3">
          <CardTitle className="text-base">Edit institution</CardTitle>
          <CardDescription>
            Update the institution record. Status changes are separate, audited lifecycle actions.
          </CardDescription>
        </CardHeader>
        <CardContent>
          <form
            onSubmit={(e) => {
              e.preventDefault()
              if (!values.name.trim()) {
                toast.error("Institution name is required")
                return
              }
              mutation.mutate()
            }}
          >
            <InstitutionForm values={values} onChange={(patch) => setValues((v) => ({ ...v, ...patch }))} isEdit />
            <div className="mt-4 flex justify-end">
              <Button type="submit" disabled={mutation.isPending}>
                <Save className="size-4" />
                {mutation.isPending ? "Saving…" : "Save changes"}
              </Button>
            </div>
          </form>
        </CardContent>
      </Card>

      <Card className="border-destructive/30">
        <CardHeader className="pb-3">
          <CardTitle className="flex items-center gap-2 text-base">
            <Settings2 className="size-4 text-destructive" />
            Lifecycle management
          </CardTitle>
          <CardDescription>
            Current status: <StatusBadge status={inst.status} className="ml-1" /> — only validated
            transitions are offered; every change is audited.
          </CardDescription>
        </CardHeader>
        <CardContent className="flex flex-wrap gap-2">
          {(STATUS_ACTIONS[inst.status] ?? []).map((a) => (
            <Button
              key={a.to}
              variant={a.destructive ? "destructive" : "default"}
              size="sm"
              onClick={() => onStatusAction(a.to, a.label, a.destructive)}
            >
              {a.label}
            </Button>
          ))}
          {inst.status !== "PENDING" ? (
            <p className="w-full text-xs text-muted-foreground">
              Suspension takes effect immediately for every user of the institution, even with a live
              login session. Reactivation restores access without data loss.
            </p>
          ) : null}
        </CardContent>
      </Card>
    </div>
  )
}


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
