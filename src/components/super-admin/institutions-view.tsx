"use client"

import * as React from "react"
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query"
import { toast } from "sonner"
import {
  ArrowDownAZ,
  ArrowUpAZ,
  Building2,
  CheckCircle2,
  ChevronDown,
  MoreHorizontal,
  Pencil,
  Plus,
  RefreshCcw,
  Search,
} from "lucide-react"

import {
  INSTITUTION_TYPES,
  INSTITUTION_TYPE_LABELS,
  apiFetch,
  formatDate,
  type InstitutionsResponse,
} from "@/components/super-admin/api"
import {
  EMPTY_INSTITUTION_FORM,
  FormActions,
  InstitutionForm,
  STATUS_ACTIONS,
  submitInstitutionCreate,
  submitInstitutionEdit,
  submitStatusChange,
  type InstitutionFormValues,
} from "@/components/super-admin/institution-form"
import { StatusBadge } from "@/components/super-admin/status-badge"
import { ConfirmDialog, EmptyState, TablePagination, TableSkeleton } from "@/components/super-admin/widgets"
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
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuLabel,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu"
import { Input } from "@/components/ui/input"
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
import type { InstitutionRow } from "@/components/super-admin/api"
import { InstitutionDetailLink } from "@/components/super-admin/links"

const SORT_LABELS: Record<string, string> = {
  createdAt: "Registered",
  name: "Name",
  status: "Status",
  type: "Type",
}

export function InstitutionsView() {
  const qc = useQueryClient()
  const [q, setQ] = React.useState("")
  const [debouncedQ, setDebouncedQ] = React.useState("")
  const [status, setStatus] = React.useState("ALL")
  const [type, setType] = React.useState("ALL")
  const [sort, setSort] = React.useState("createdAt")
  const [order, setOrder] = React.useState<"asc" | "desc">("desc")
  const [page, setPage] = React.useState(1)
  const [pageSize, setPageSize] = React.useState(10)

  const [createOpen, setCreateOpen] = React.useState(false)
  const [createValues, setCreateValues] = React.useState<InstitutionFormValues>(EMPTY_INSTITUTION_FORM)
  const [editTarget, setEditTarget] = React.useState<InstitutionRow | null>(null)
  const [editValues, setEditValues] = React.useState<InstitutionFormValues>(EMPTY_INSTITUTION_FORM)
  const [statusAction, setStatusAction] = React.useState<{ inst: InstitutionRow; to: string; label: string; destructive?: boolean } | null>(null)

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
    sort,
    order,
    ...(status !== "ALL" ? { status } : {}),
    ...(type !== "ALL" ? { type } : {}),
    ...(debouncedQ ? { q: debouncedQ } : {}),
  })

  const { data, isLoading, isError, refetch, isFetching } = useQuery({
    queryKey: ["super-admin", "institutions", params.toString()],
    queryFn: () => apiFetch<InstitutionsResponse>(`/api/super-admin/institutions?${params.toString()}`),
  })

  const invalidate = () => {
    void qc.invalidateQueries({ queryKey: ["super-admin", "institutions"] })
    void qc.invalidateQueries({ queryKey: ["super-admin", "stats"] })
  }

  const createMutation = useMutation({
    mutationFn: () => submitInstitutionCreate(createValues),
    onSuccess: () => {
      setCreateOpen(false)
      setCreateValues(EMPTY_INSTITUTION_FORM)
      invalidate()
    },
    onError: (e: Error) => toast.error(e.message),
  })

  const editMutation = useMutation({
    mutationFn: () => submitInstitutionEdit(editTarget!.id, editValues),
    onSuccess: () => {
      toast.success("Institution updated")
      setEditTarget(null)
      invalidate()
    },
    onError: (e: Error) => toast.error(e.message),
  })

  const statusMutation = useMutation({
    mutationFn: ({ id, to, note }: { id: string; to: string; note?: string }) =>
      submitStatusChange(id, to, note),
    onSuccess: (message) => {
      toast.success(message)
      setStatusAction(null)
      invalidate()
    },
    onError: (e: Error) => toast.error(e.message),
  })

  const openEdit = (inst: InstitutionRow) => {
    setEditTarget(inst)
    setEditValues({
      name: inst.name,
      type: inst.type,
      email: inst.email ?? "",
      contactPerson: inst.contactPerson ?? "",
      phone: inst.phone ?? "",
      address: "",
      website: inst.website ?? "",
      logoUrl: "",
      bornActive: false,
    })
  }

  return (
    <div className="space-y-4">
      <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <h1 className="text-2xl font-bold tracking-tight">Institutions</h1>
          <p className="mt-1 text-sm text-muted-foreground">
            Create, review, approve and manage every institution on the platform.
          </p>
        </div>
        <Button onClick={() => setCreateOpen(true)}>
          <Plus className="size-4" />
          New institution
        </Button>
      </div>

      {/* Filters */}
      <Card>
        <CardContent className="flex flex-col gap-3 p-4 lg:flex-row lg:items-center">
          <div className="relative flex-1">
            <Search className="absolute left-2.5 top-1/2 size-4 -translate-y-1/2 text-muted-foreground" />
            <Input
              className="pl-9"
              placeholder="Search name, code, email or contact…"
              value={q}
              onChange={(e) => setQ(e.target.value)}
              aria-label="Search institutions"
            />
          </div>
          <div className="grid grid-cols-2 gap-2 sm:grid-cols-4 lg:w-auto">
            <Select
              value={status}
              onValueChange={(v) => {
                setStatus(v)
                setPage(1)
              }}
            >
              <SelectTrigger className="w-full lg:w-[150px]" aria-label="Filter by status">
                <SelectValue placeholder="Status" />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="ALL">All statuses</SelectItem>
                <SelectItem value="PENDING">Pending</SelectItem>
                <SelectItem value="ACTIVE">Active</SelectItem>
                <SelectItem value="SUSPENDED">Suspended</SelectItem>
                <SelectItem value="INACTIVE">Inactive</SelectItem>
              </SelectContent>
            </Select>
            <Select
              value={type}
              onValueChange={(v) => {
                setType(v)
                setPage(1)
              }}
            >
              <SelectTrigger className="w-full lg:w-[185px]" aria-label="Filter by type">
                <SelectValue placeholder="Type" />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="ALL">All types</SelectItem>
                {INSTITUTION_TYPES.map((t) => (
                  <SelectItem key={t} value={t}>
                    {INSTITUTION_TYPE_LABELS[t]}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
            <Select
              value={sort}
              onValueChange={(v) => {
                setSort(v)
                setPage(1)
              }}
            >
              <SelectTrigger className="w-full lg:w-[165px]" aria-label="Sort by">
                <SelectValue placeholder="Sort" />
              </SelectTrigger>
              <SelectContent>
                {Object.entries(SORT_LABELS).map(([value, label]) => (
                  <SelectItem key={value} value={value}>
                    {label}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
            <Button
              variant="outline"
              onClick={() => setOrder(order === "asc" ? "desc" : "asc")}
              aria-label="Toggle sort direction"
              className="justify-start"
            >
              {order === "asc" ? <ArrowUpAZ className="size-4" /> : <ArrowDownAZ className="size-4" />}
              <span className="hidden lg:inline">{order === "asc" ? "Asc" : "Desc"}</span>
            </Button>
          </div>
        </CardContent>
      </Card>

      {/* Table */}
      {isError ? (
        <Card>
          <CardContent className="flex flex-col items-center gap-3 pt-6">
            <p className="text-sm text-destructive">Failed to load institutions.</p>
            <Button variant="outline" size="sm" onClick={() => refetch()}>
              <RefreshCcw className="size-4" /> Retry
            </Button>
          </CardContent>
        </Card>
      ) : isLoading ? (
        <TableSkeleton rows={6} cols={6} />
      ) : !data || data.institutions.length === 0 ? (
        <EmptyState
          icon={Building2}
          title={debouncedQ || status !== "ALL" || type !== "ALL" ? "No institutions match your filters" : "No institutions yet"}
          description={
            debouncedQ || status !== "ALL" || type !== "ALL"
              ? "Try a different search, status or type filter."
              : "Create the first institution, or share the public registration link so institutions can request access."
          }
          action={
            debouncedQ || status !== "ALL" || type !== "ALL" ? (
              <Button
                variant="outline"
                size="sm"
                onClick={() => {
                  setQ("")
                  setStatus("ALL")
                  setType("ALL")
                  setPage(1)
                }}
              >
                Clear filters
              </Button>
            ) : (
              <Button size="sm" onClick={() => setCreateOpen(true)}>
                <Plus className="size-4" /> Create institution
              </Button>
            )
          }
        />
      ) : (
        <Card className="overflow-hidden">
          <CardContent className="p-0">
            <div className="overflow-x-auto">
              <Table className="table-fixed min-w-[980px]">
                <TableHeader>
                  <TableRow>
                    <TableHead className="w-[24%] pl-4">Institution</TableHead>
                    <TableHead className="w-[15%]">Type</TableHead>
                    <TableHead className="w-[18%]">Contact</TableHead>
                    <TableHead className="w-[7%] px-3 text-right">Students</TableHead>
                    <TableHead className="w-[8%] px-3 text-right">Counsellors</TableHead>
                    <TableHead className="w-[7%] px-3 text-right">Users</TableHead>
                    <TableHead className="w-[10%]">Registered</TableHead>
                    <TableHead className="w-[12%]">Status</TableHead>
                    <TableHead className="w-12 pr-4" aria-label="Actions" />
                  </TableRow>
                </TableHeader>
                <TableBody>
                  {data.institutions.map((inst) => (
                    <TableRow key={inst.id} className={isFetching ? "opacity-60 transition-opacity" : undefined}>
                      <TableCell className="pl-4">
                        <InstitutionDetailLink id={inst.id} name={inst.name} code={inst.code} />
                      </TableCell>
                      <TableCell className="text-sm text-muted-foreground">
                        <span className="line-clamp-2">{INSTITUTION_TYPE_LABELS[inst.type] ?? inst.type}</span>
                      </TableCell>
                      <TableCell className="pr-4">
                        <p className="truncate text-sm">{inst.contactPerson ?? "—"}</p>
                        <p className="truncate text-xs text-muted-foreground">{inst.email ?? "no email"}</p>
                      </TableCell>
                      <TableCell className="text-right tabular-nums">{inst.counts.students}</TableCell>
                      <TableCell className="text-right tabular-nums">{inst.counts.counsellors}</TableCell>
                      <TableCell className="text-right tabular-nums">{inst.counts.members}</TableCell>
                      <TableCell className="text-sm text-muted-foreground">{formatDate(inst.createdAt)}</TableCell>
                      <TableCell>
                        <StatusBadge status={inst.status} />
                      </TableCell>
                      <TableCell className="pr-4">
                        <InstitutionRowActions
                          inst={inst}
                          onEdit={() => openEdit(inst)}
                          onStatus={(to, label, destructive) => setStatusAction({ inst, to, label, destructive })}
                        />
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

      {/* Create dialog */}
      <Dialog open={createOpen} onOpenChange={setCreateOpen}>
        <DialogContent className="max-h-[90vh] overflow-y-auto sm:max-w-2xl">
          <DialogHeader>
            <DialogTitle>Create institution</DialogTitle>
            <DialogDescription>
              Creates the institution with a unique auto-generated code. Default module availability
              (19 modules, platform defaults) is seeded automatically. Every action is audited.
            </DialogDescription>
          </DialogHeader>
          <form
            onSubmit={(e) => {
              e.preventDefault()
              if (!createValues.name.trim()) {
                toast.error("Institution name is required")
                return
              }
              createMutation.mutate()
            }}
          >
            <InstitutionForm values={createValues} onChange={(patch) => setCreateValues((v) => ({ ...v, ...patch }))} />
            <FormActions onCancel={() => setCreateOpen(false)} busy={createMutation.isPending} submitLabel="Create institution" />
          </form>
        </DialogContent>
      </Dialog>

      {/* Edit dialog */}
      <Dialog open={!!editTarget} onOpenChange={(open) => !open && setEditTarget(null)}>
        <DialogContent className="max-h-[90vh] overflow-y-auto sm:max-w-2xl">
          <DialogHeader>
            <DialogTitle>Edit institution</DialogTitle>
            <DialogDescription>
              {editTarget ? `${editTarget.name} (${editTarget.code}) — status changes use the lifecycle actions, not this form.` : ""}
            </DialogDescription>
          </DialogHeader>
          <form
            onSubmit={(e) => {
              e.preventDefault()
              if (!editValues.name.trim()) {
                toast.error("Institution name is required")
                return
              }
              editMutation.mutate()
            }}
          >
            <InstitutionForm values={editValues} onChange={(patch) => setEditValues((v) => ({ ...v, ...patch }))} isEdit />
            <FormActions onCancel={() => setEditTarget(null)} busy={editMutation.isPending} />
          </form>
        </DialogContent>
      </Dialog>

      {/* Status transition confirm */}
      <ConfirmDialog
        open={!!statusAction}
        onOpenChange={(open) => !open && setStatusAction(null)}
        title={statusAction?.label ?? ""}
        description={
          statusAction
            ? `${statusAction.inst.name} (${statusAction.inst.code}) will move from ${statusAction.inst.status} to ${statusAction.to}. ${
                statusAction.to === "ACTIVE" && statusAction.inst.status === "PENDING"
                  ? "Approval also activates the institution's pending administrator memberships."
                  : statusAction.to === "SUSPENDED"
                    ? "Users of a suspended institution lose tenant-scoped access immediately."
                    : ""
              }`
            : ""
        }
        confirmLabel={statusAction?.label ?? "Confirm"}
        destructive={statusAction?.destructive}
        noteOptional
        onConfirm={async (note) => {
          if (!statusAction) return
          await statusMutation.mutateAsync({ id: statusAction.inst.id, to: statusAction.to, note })
        }}
      />
    </div>
  )
}

function InstitutionRowActions({
  inst,
  onEdit,
  onStatus,
}: {
  inst: InstitutionRow
  onEdit: () => void
  onStatus: (to: string, label: string, destructive?: boolean) => void
}) {
  const transitions = STATUS_ACTIONS[inst.status] ?? []
  return (
    <DropdownMenu>
      <DropdownMenuTrigger asChild>
        <Button variant="ghost" size="icon" aria-label={`Actions for ${inst.name}`}>
          <MoreHorizontal className="size-4" />
        </Button>
      </DropdownMenuTrigger>
      <DropdownMenuContent align="end" className="w-56">
        <DropdownMenuLabel className="text-xs text-muted-foreground">
          {inst.code} · {inst.status}
        </DropdownMenuLabel>
        <DropdownMenuItem asChild>
          <a href={`/super-admin/institutions/${inst.id}`}>
            <CheckCircle2 className="size-4" /> View details
          </a>
        </DropdownMenuItem>
        <DropdownMenuItem onClick={onEdit}>
          <Pencil className="size-4" /> Edit information
        </DropdownMenuItem>
        {transitions.length > 0 ? (
          <>
            <DropdownMenuSeparator />
            {transitions.map((t) => (
              <DropdownMenuItem
                key={t.to}
                onClick={() => onStatus(t.to, t.label, t.destructive)}
                className={t.destructive ? "text-destructive focus:text-destructive" : undefined}
              >
                <ChevronDown className="size-4" /> {t.label}
              </DropdownMenuItem>
            ))}
          </>
        ) : null}
      </DropdownMenuContent>
    </DropdownMenu>
  )
}
