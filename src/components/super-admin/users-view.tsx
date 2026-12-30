"use client"

import * as React from "react"
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query"
import { toast } from "sonner"
import { Building2, Plus, RefreshCcw, Search, ShieldCheck, Users as UsersIcon, UserPlus } from "lucide-react"

import {
  TENANT_ROLE_LABELS,
  TENANT_ROLES,
  apiFetch,
  formatDate,
  type ModulesResponse,
  type UsersResponse,
} from "@/components/super-admin/api"
import { StatusBadge } from "@/components/super-admin/status-badge"
import { EmptyState, TablePagination, TableSkeleton } from "@/components/super-admin/widgets"
import { Badge } from "@/components/ui/badge"
import { Button } from "@/components/ui/button"
import { Card, CardContent } from "@/components/ui/card"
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
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table"

type DirectoryUser = UsersResponse["users"][number]

/**
 * Platform-wide user management (PHASE 3). All data comes from
 * /api/super-admin/users (safe projection — no passwords or auth secrets are
 * ever returned by the API). Membership grants / role assignment reuse the
 * existing Phase 2 endpoint POST /api/super-admin/institutions/[id]/users.
 */
export function UsersView() {
  const qc = useQueryClient()
  const [q, setQ] = React.useState("")
  const [debouncedQ, setDebouncedQ] = React.useState("")
  const [institutionId, setInstitutionId] = React.useState("ALL")
  const [role, setRole] = React.useState("ALL")
  const [membershipRole, setMembershipRole] = React.useState("ALL")
  const [page, setPage] = React.useState(1)
  const [pageSize, setPageSize] = React.useState(10)
  const [detail, setDetail] = React.useState<DirectoryUser | null>(null)
  const [associate, setAssociate] = React.useState<DirectoryUser | null>(null)

  React.useEffect(() => {
    const t = setTimeout(() => {
      setDebouncedQ(q)
      setPage(1)
    }, 350)
    return () => clearTimeout(t)
  }, [q])

  const params = new URLSearchParams({
    page: String(page),
    pageSize: String(pageSize),
    ...(institutionId !== "ALL" ? { institutionId } : {}),
    ...(role !== "ALL" ? { role } : {}),
    ...(membershipRole !== "ALL" ? { membershipRole } : {}),
    ...(debouncedQ ? { q: debouncedQ } : {}),
  })

  const { data, isLoading, isError, refetch, isFetching } = useQuery({
    queryKey: ["super-admin", "users", params.toString()],
    queryFn: () => apiFetch<UsersResponse>(`/api/super-admin/users?${params.toString()}`),
  })

  // Lightweight institution list for filters/pickers (reuses the modules
  // overview API which returns every institution unpaginated).
  const { data: institutionsData } = useQuery({
    queryKey: ["super-admin", "modules"],
    queryFn: () => apiFetch<ModulesResponse>("/api/super-admin/modules"),
    staleTime: 60_000,
  })

  const invalidate = () => {
    void qc.invalidateQueries({ queryKey: ["super-admin", "users"] })
    void qc.invalidateQueries({ queryKey: ["super-admin", "stats"] })
  }

  return (
    <div className="space-y-4">
      <div>
        <h1 className="text-2xl font-bold tracking-tight">Users</h1>
        <p className="mt-1 text-sm text-muted-foreground">
          Platform-wide user directory. Associate accounts with institutions and manage institution
          roles — account credentials and permissions stay where they are.
        </p>
      </div>

      {/* Filters */}
      <Card>
        <CardContent className="flex flex-col gap-3 p-4 lg:flex-row lg:items-center">
          <div className="relative flex-1">
            <Search className="absolute left-2.5 top-1/2 size-4 -translate-y-1/2 text-muted-foreground" />
            <Input
              className="pl-9"
              placeholder="Search by name, email or phone…"
              value={q}
              onChange={(e) => setQ(e.target.value)}
              aria-label="Search users"
            />
          </div>
          <div className="grid grid-cols-1 gap-2 sm:grid-cols-3">
            <Select
              value={institutionId}
              onValueChange={(v) => {
                setInstitutionId(v)
                setPage(1)
              }}
            >
              <SelectTrigger className="w-full lg:w-[200px]" aria-label="Filter by institution">
                <SelectValue placeholder="Institution" />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="ALL">All institutions</SelectItem>
                {(institutionsData?.institutions ?? []).map((i) => (
                  <SelectItem key={i.id} value={i.id}>
                    {i.name}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
            <Select
              value={role}
              onValueChange={(v) => {
                setRole(v)
                setPage(1)
              }}
            >
              <SelectTrigger className="w-full lg:w-[170px]" aria-label="Filter by platform role">
                <SelectValue placeholder="Platform role" />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="ALL">All platform roles</SelectItem>
                <SelectItem value="STUDENT">Student</SelectItem>
                <SelectItem value="COUNSELLOR">Counsellor</SelectItem>
                <SelectItem value="ADMIN">Admin (legacy)</SelectItem>
              </SelectContent>
            </Select>
            <Select
              value={membershipRole}
              onValueChange={(v) => {
                setMembershipRole(v)
                setPage(1)
              }}
            >
              <SelectTrigger className="w-full lg:w-[190px]" aria-label="Filter by institution role">
                <SelectValue placeholder="Institution role" />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="ALL">All institution roles</SelectItem>
                {TENANT_ROLES.map((r) => (
                  <SelectItem key={r} value={r}>
                    {TENANT_ROLE_LABELS[r]}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
          </div>
        </CardContent>
      </Card>

      {isError ? (
        <Card>
          <CardContent className="flex flex-col items-center gap-3 pt-6">
            <p className="text-sm text-destructive">Failed to load users.</p>
            <Button variant="outline" size="sm" onClick={() => refetch()}>
              <RefreshCcw className="size-4" /> Retry
            </Button>
          </CardContent>
        </Card>
      ) : isLoading ? (
        <TableSkeleton rows={8} cols={5} />
      ) : !data || data.users.length === 0 ? (
        <EmptyState
          icon={UsersIcon}
          title="No users match your filters"
          description="Try a different search or filter combination."
          action={
            <Button
              variant="outline"
              size="sm"
              onClick={() => {
                setQ("")
                setInstitutionId("ALL")
                setRole("ALL")
                setMembershipRole("ALL")
                setPage(1)
              }}
            >
              Clear filters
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
                    <TableHead className="min-w-[220px] pl-4">User</TableHead>
                    <TableHead className="min-w-[110px]">Platform role</TableHead>
                    <TableHead className="min-w-[110px]">Institution memberships</TableHead>
                    <TableHead className="min-w-[110px]">Registered</TableHead>
                    <TableHead className="w-10 pr-4" aria-label="Actions" />
                  </TableRow>
                </TableHeader>
                <TableBody>
                  {data.users.map((u) => (
                    <TableRow key={u.id} className={isFetching ? "opacity-60 transition-opacity" : undefined}>
                      <TableCell className="pl-4">
                        <p className="text-sm font-medium">{u.name}</p>
                        <p className="text-xs text-muted-foreground">{u.email}</p>
                      </TableCell>
                      <TableCell>
                        <div className="flex flex-wrap items-center gap-1">
                          <Badge variant="secondary" className="text-xs font-medium">
                            {u.platformRole}
                          </Badge>
                          {u.isSuperAdmin ? (
                            <Badge className="border-primary/40 bg-primary/10 text-primary text-xs font-medium">
                              <ShieldCheck className="mr-1 size-3" />
                              Super Admin
                            </Badge>
                          ) : null}
                        </div>
                      </TableCell>
                      <TableCell>
                        {u.memberships.length === 0 ? (
                          <span className="text-xs text-muted-foreground">No institution</span>
                        ) : (
                          <div className="flex max-w-[300px] flex-wrap gap-1">
                            {u.memberships.slice(0, 2).map((m) => (
                              <Badge key={m.membershipId} variant="outline" className="max-w-[150px] truncate text-xs font-normal">
                                {m.institutionName}
                              </Badge>
                            ))}
                            {u.memberships.length > 2 ? (
                              <Badge variant="outline" className="text-xs">
                                +{u.memberships.length - 2}
                              </Badge>
                            ) : null}
                          </div>
                        )}
                      </TableCell>
                      <TableCell className="text-sm text-muted-foreground">{formatDate(u.createdAt)}</TableCell>
                      <TableCell className="pr-4">
                        <div className="flex justify-end gap-1">
                          <Button variant="ghost" size="sm" onClick={() => setDetail(u)}>
                            View
                          </Button>
                          <Button variant="ghost" size="sm" onClick={() => setAssociate(u)}>
                            <Plus className="size-4" />
                            <span className="hidden sm:inline">Associate</span>
                          </Button>
                        </div>
                      </TableCell>
                    </TableRow>
                  ))}
                </TableBody>
              </Table>
            </div>
          </CardContent>
        </Card>
      )}

      {data && data.total > 0 ? (
        <TablePagination
          page={page}
          pageSize={pageSize}
          total={data.total}
          onPageChange={setPage}
          onPageSizeChange={(s) => {
            setPageSize(s)
            setPage(1)
          }}
        />
      ) : null}

      {/* User detail dialog */}
      <UserDetailDialog user={detail} onClose={() => setDetail(null)} onChanged={invalidate} onAssociate={() => { setDetail(null); setAssociate(detail) }} />

      {/* Associate dialog */}
      <AssociateUserDialog
        user={associate}
        institutions={institutionsData?.institutions ?? []}
        onClose={() => setAssociate(null)}
        onDone={invalidate}
      />
    </div>
  )
}

function UserDetailDialog({
  user,
  onClose,
  onChanged,
  onAssociate,
}: {
  user: DirectoryUser | null
  onClose: () => void
  onChanged: () => void
  onAssociate: () => void
}) {
  const qc = useQueryClient()
  const [roleChange, setRoleChange] = React.useState<{ membershipId: string; institutionId: string; email: string; currentRole: string; institutionName: string } | null>(null)
  const [newRole, setNewRole] = React.useState("STUDENT")

  const membershipMutation = useMutation({
    mutationFn: async ({ email, roleKey, status, institutionId }: { email: string; roleKey: string; status?: string; institutionId: string }) => {
      await apiFetch(`/api/super-admin/institutions/${institutionId}/users`, {
        method: "POST",
        body: JSON.stringify({ email, roleKey, ...(status ? { status } : {}) }),
      })
    },
    onSuccess: () => {
      toast.success("Membership updated")
      setRoleChange(null)
      onChanged()
      void qc.invalidateQueries({ queryKey: ["super-admin", "users"] })
    },
    onError: (e: Error) => toast.error(e.message),
  })

  if (!user) return null

  return (
    <>
      <Dialog open onOpenChange={(open) => !open && onClose()}>
        <DialogContent className="max-h-[90vh] overflow-y-auto sm:max-w-lg">
          <DialogHeader>
            <DialogTitle>{user.name}</DialogTitle>
            <DialogDescription>
              {user.email}
              {user.phone ? ` · ${user.phone}` : ""} · registered {formatDate(user.createdAt)}
            </DialogDescription>
          </DialogHeader>
          <div className="space-y-4">
            <div className="flex flex-wrap items-center gap-2">
              <Badge variant="secondary">Platform role: {user.platformRole}</Badge>
              {user.isSuperAdmin ? (
                <Badge className="border-primary/40 bg-primary/10 text-primary">
                  <ShieldCheck className="mr-1 size-3" /> Platform Super Admin
                </Badge>
              ) : null}
            </div>
            <div>
              <p className="mb-2 text-sm font-semibold">Institution memberships</p>
              {user.memberships.length === 0 ? (
                <p className="rounded-lg border border-dashed border-border p-3 text-sm text-muted-foreground">
                  This account is not a member of any institution.
                </p>
              ) : (
                <div className="space-y-2">
                  {user.memberships.map((m) => (
                    <div key={m.membershipId} className="rounded-lg border border-border p-3">
                      <div className="flex flex-wrap items-center justify-between gap-2">
                        <div className="min-w-0">
                          <p className="truncate text-sm font-medium">{m.institutionName}</p>
                          <p className="text-xs text-muted-foreground">
                            {m.institutionCode} · {TENANT_ROLE_LABELS[m.roleKey] ?? m.roleKey}
                            {m.isDefault ? " · default" : ""}
                          </p>
                        </div>
                        <StatusBadge status={m.status} />
                      </div>
                      <div className="mt-2 flex flex-wrap gap-1.5">
                        <Button
                          variant="outline"
                          size="sm"
                          className="h-7 text-xs"
                          onClick={() => {
                            setRoleChange({
                              membershipId: m.membershipId,
                              institutionId: m.institutionId,
                              email: user.email,
                              currentRole: m.roleKey,
                              institutionName: m.institutionName,
                            })
                            setNewRole(m.roleKey)
                          }}
                        >
                          Change role
                        </Button>
                        {m.status !== "ACTIVE" && m.status !== "REVOKED" ? (
                          <Button
                            variant="outline"
                            size="sm"
                            className="h-7 text-xs"
                            onClick={() => membershipMutation.mutate({ email: user.email, roleKey: m.roleKey, status: "ACTIVE", institutionId: m.institutionId })}
                          >
                            Activate
                          </Button>
                        ) : null}
                        {m.status === "ACTIVE" ? (
                          <Button
                            variant="outline"
                            size="sm"
                            className="h-7 text-xs text-destructive"
                            onClick={() => membershipMutation.mutate({ email: user.email, roleKey: m.roleKey, status: "SUSPENDED", institutionId: m.institutionId })}
                          >
                            Suspend membership
                          </Button>
                        ) : null}
                        {m.status !== "REVOKED" ? (
                          <Button
                            variant="outline"
                            size="sm"
                            className="h-7 text-xs text-destructive"
                            onClick={() => membershipMutation.mutate({ email: user.email, roleKey: m.roleKey, status: "REVOKED", institutionId: m.institutionId })}
                          >
                            Revoke
                          </Button>
                        ) : null}
                        {m.status === "REVOKED" ? (
                          <Button
                            variant="outline"
                            size="sm"
                            className="h-7 text-xs"
                            onClick={() => membershipMutation.mutate({ email: user.email, roleKey: m.roleKey, status: "ACTIVE", institutionId: m.institutionId })}
                          >
                            Re-grant
                          </Button>
                        ) : null}
                      </div>
                    </div>
                  ))}
                </div>
              )}
            </div>
            <p className="text-xs text-muted-foreground">
              Passwords, credentials and confidential authentication data are never exposed here.
            </p>
          </div>
          <DialogFooter>
            <Button variant="outline" onClick={onClose}>
              Close
            </Button>
            <Button onClick={onAssociate}>
              <UserPlus className="size-4" /> Associate with institution
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      {/* Role change dialog */}
      <Dialog open={!!roleChange} onOpenChange={(open) => !open && setRoleChange(null)}>
        <DialogContent className="sm:max-w-md">
          <DialogHeader>
            <DialogTitle>Change institution role</DialogTitle>
            <DialogDescription>
              {user.name} in {roleChange?.institutionName ?? ""} — currently{" "}
              {roleChange ? TENANT_ROLE_LABELS[roleChange.currentRole] : ""}.
            </DialogDescription>
          </DialogHeader>
          <div className="space-y-1.5">
            <Label htmlFor="user-new-role">New role</Label>
            <Select value={newRole} onValueChange={setNewRole}>
              <SelectTrigger id="user-new-role">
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
              Granting the COUNSELLOR role also provisions the full counsellor setup for that institution.
            </p>
          </div>
          <DialogFooter>
            <Button variant="outline" onClick={() => setRoleChange(null)}>
              Cancel
            </Button>
            <Button
              disabled={membershipMutation.isPending}
              onClick={() =>
                roleChange &&
                membershipMutation.mutate({
                  email: roleChange.email,
                  roleKey: newRole,
                  institutionId: roleChange.institutionId,
                })
              }
            >
              {membershipMutation.isPending ? "Saving…" : "Change role"}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </>
  )
}

function AssociateUserDialog({
  user,
  institutions,
  onClose,
  onDone,
}: {
  user: DirectoryUser | null
  institutions: ModulesResponse["institutions"]
  onClose: () => void
  onDone: () => void
}) {
  const [institutionId, setInstitutionId] = React.useState("")
  const [roleKey, setRoleKey] = React.useState("STUDENT")

  const mutation = useMutation({
    mutationFn: async () => {
      await apiFetch(`/api/super-admin/institutions/${institutionId}/users`, {
        method: "POST",
        body: JSON.stringify({ email: user!.email, roleKey }),
      })
    },
    onSuccess: () => {
      toast.success("User associated with institution")
      onDone()
      onClose()
    },
    onError: (e: Error) => toast.error(e.message),
  })

  if (!user) return null

  return (
    <Dialog open onOpenChange={(open) => !open && onClose()}>
      <DialogContent className="sm:max-w-md">
        <DialogHeader>
          <DialogTitle>Associate {user.name} with an institution</DialogTitle>
          <DialogDescription>
            Grants an institution role to {user.email}. Only existing accounts can be associated.
          </DialogDescription>
        </DialogHeader>
        <div className="space-y-4">
          <div className="space-y-1.5">
            <Label htmlFor="assoc-inst">Institution</Label>
            <Select value={institutionId} onValueChange={setInstitutionId}>
              <SelectTrigger id="assoc-inst">
                <SelectValue placeholder="Select institution" />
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
          <div className="space-y-1.5">
            <Label htmlFor="assoc-inst-role">Institution role</Label>
            <Select value={roleKey} onValueChange={setRoleKey}>
              <SelectTrigger id="assoc-inst-role">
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
        </div>
        <DialogFooter>
          <Button variant="outline" onClick={onClose} disabled={mutation.isPending}>
            Cancel
          </Button>
          <Button disabled={!institutionId || mutation.isPending} onClick={() => mutation.mutate()}>
            {mutation.isPending ? "Saving…" : "Associate"}
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  )
}
