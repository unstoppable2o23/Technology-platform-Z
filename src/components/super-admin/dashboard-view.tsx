"use client"

import { useQuery } from "@tanstack/react-query"
import { motion } from "framer-motion"
import Link from "next/link"
import {
  Activity,
  ArrowRight,
  BadgeCheck,
  Ban,
  Building2,
  Clock,
  Cog,
  CreditCard,
  GraduationCap,
  Puzzle,
  ShieldCheck,
  UserCheck,
  Users,
} from "lucide-react"

import { apiFetch, formatDate, formatDateTime, auditActionLabel, INSTITUTION_TYPE_LABELS, type StatsResponse } from "@/components/super-admin/api"
import { StatusBadge } from "@/components/super-admin/status-badge"
import { CardsSkeleton, EmptyState, StatCard } from "@/components/super-admin/widgets"
import { formatMoney } from "@/components/super-admin/billing-bits"
import { Button } from "@/components/ui/button"
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from "@/components/ui/card"
import { Skeleton } from "@/components/ui/skeleton"

/**
 * Central dashboard — every figure is a live aggregate from
 * /api/super-admin/stats (no hardcoded numbers, no fake statistics).
 */
export function SuperAdminDashboard() {
  const { data, isLoading, error } = useQuery({
    queryKey: ["super-admin", "stats"],
    queryFn: () => apiFetch<StatsResponse>("/api/super-admin/stats"),
    refetchInterval: 60_000,
  })

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-bold tracking-tight">Platform overview</h1>
        <p className="mt-1 text-sm text-muted-foreground">
          Live statistics across every institution on EduCompass.
        </p>
      </div>

      {error ? (
        <Card className="border-destructive/40">
          <CardContent className="pt-6 text-sm text-destructive">
            Could not load platform statistics. Check your connection and try again.
          </CardContent>
        </Card>
      ) : isLoading ? (
        <CardsSkeleton count={10} />
      ) : data ? (
        <motion.div
          initial={{ opacity: 0, y: 8 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.25 }}
          className="grid grid-cols-2 gap-3 sm:gap-4 xl:grid-cols-5"
        >
          <StatCard
            label="Total institutions"
            value={data.institutions.total}
            hint={`${data.institutions.inactive} inactive`}
            icon={Building2}
          />
          <StatCard
            label="Active institutions"
            value={data.institutions.active}
            hint="Fully operational tenants"
            icon={BadgeCheck}
            iconClassName="bg-emerald-100 text-emerald-700"
          />
          <StatCard
            label="Pending approval"
            value={data.institutions.pending}
            hint="Awaiting Super Admin review"
            icon={Clock}
            iconClassName="bg-amber-100 text-amber-700"
          />
          <StatCard
            label="Suspended"
            value={data.institutions.suspended}
            hint="Access temporarily revoked"
            icon={Ban}
            iconClassName="bg-red-100 text-red-700"
          />
          <StatCard
            label="Active subscriptions"
            value={data.subscriptions ? data.subscriptions.active : null}
            hint={
              data.subscriptions
                ? `${data.subscriptions.trialing} trialing · ${formatMoney(data.subscriptions.collectedRevenueMinor ?? 0)} collected`
                : "No billing data yet — shows once subscriptions exist"
            }
            icon={CreditCard}
            iconClassName="bg-emerald-100 text-emerald-700"
          />
          <StatCard
            label="Registered users"
            value={data.users.total}
            hint={`${data.users.superAdmins} platform super admin${data.users.superAdmins === 1 ? "" : "s"}`}
            icon={Users}
          />
          <StatCard
            label="Students"
            value={data.users.students}
            hint="Platform-wide student accounts"
            icon={GraduationCap}
            iconClassName="bg-sky-100 text-sky-700"
          />
          <StatCard
            label="Counsellors"
            value={data.users.counsellors}
            hint="Active counselling accounts"
            icon={UserCheck}
            iconClassName="bg-violet-100 text-violet-700"
          />
          <StatCard
            label="Institution admins"
            value={data.tenant.activeInstitutionAdmins}
            hint="Active INSTITUTION_ADMIN memberships"
            icon={ShieldCheck}
            iconClassName="bg-primary/10 text-primary"
          />
          <StatCard
            label="Enabled modules"
            value={data.modules.enabledToggles}
            valueSuffix={`/ ${data.modules.catalogueSize} catalogue`}
            hint="Module toggles enabled across institutions"
            icon={Puzzle}
            iconClassName="bg-teal-100 text-teal-700"
          />
        </motion.div>
      ) : null}

      <div className="grid grid-cols-1 gap-6 lg:grid-cols-3">
        {/* Recent institutions */}
        <Card className="lg:col-span-2">
          <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-4">
            <div className="space-y-1">
              <CardTitle className="text-base">Newest institutions</CardTitle>
              <CardDescription>Most recent registrations and creations</CardDescription>
            </div>
            <Button asChild variant="outline" size="sm">
              <Link href="/super-admin/institutions">
                Manage
                <ArrowRight className="ml-1 size-3.5" />
              </Link>
            </Button>
          </CardHeader>
          <CardContent>
            {isLoading ? (
              <div className="space-y-3">
                {Array.from({ length: 4 }).map((_, i) => (
                  <Skeleton key={i} className="h-12 w-full" />
                ))}
              </div>
            ) : !data || data.recentInstitutions.length === 0 ? (
              <EmptyState
                icon={Building2}
                title="No institutions yet"
                description="Institution registrations and Super Admin creations will appear here."
                action={
                  <Button asChild size="sm">
                    <Link href="/super-admin/institutions">Create the first institution</Link>
                  </Button>
                }
              />
            ) : (
              <div className="divide-y divide-border">
                {data.recentInstitutions.map((inst) => (
                  <Link
                    key={inst.id}
                    href={`/super-admin/institutions/${inst.id}`}
                    className="flex items-center gap-4 py-3 transition-colors hover:bg-muted/40 sm:px-2 sm:first:pt-2 sm:last:pb-2"
                  >
                    <div className="min-w-0 flex-1">
                      <p className="truncate text-sm font-medium">{inst.name}</p>
                      <p className="truncate text-xs text-muted-foreground">
                        {inst.code} · {INSTITUTION_TYPE_LABELS[inst.type] ?? inst.type} ·{" "}
                        {inst.counts.students} student{inst.counts.students === 1 ? "" : "s"}
                      </p>
                    </div>
                    <span className="hidden text-xs text-muted-foreground sm:block">
                      {formatDate(inst.createdAt)}
                    </span>
                    <StatusBadge status={inst.status} />
                  </Link>
                ))}
              </div>
            )}
          </CardContent>
        </Card>

        {/* Recent audit activity */}
        <Card>
          <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-4">
            <div className="space-y-1">
              <CardTitle className="text-base">Recent activity</CardTitle>
              <CardDescription>Latest administrative actions</CardDescription>
            </div>
            <Button asChild variant="outline" size="sm">
              <Link href="/super-admin/audit-logs">
                <Activity className="mr-1 size-3.5" />
                All
              </Link>
            </Button>
          </CardHeader>
          <CardContent>
            {isLoading ? (
              <div className="space-y-3">
                {Array.from({ length: 5 }).map((_, i) => (
                  <Skeleton key={i} className="h-10 w-full" />
                ))}
              </div>
            ) : !data || data.recentAudit.length === 0 ? (
              <EmptyState
                icon={Cog}
                title="No administrative activity yet"
                description="Approvals, suspensions, membership grants and setting changes are recorded here."
              />
            ) : (
              <ol className="relative space-y-4 border-l border-border pl-4">
                {data.recentAudit.map((entry) => (
                  <li key={entry.id} className="space-y-1">
                    <span className="absolute -left-[5px] mt-1.5 h-2 w-2 rounded-full bg-primary" />
                    <p className="text-sm font-medium leading-none">
                      {auditActionLabel(entry.action)}
                    </p>
                    <p className="text-xs text-muted-foreground">
                      {entry.institution?.name ?? "Platform"} ·{" "}
                      {entry.actor ? entry.actor.name ?? entry.actor.email : "System"}
                    </p>
                    <p className="text-xs text-muted-foreground/70">
                      {formatDateTime(entry.createdAt)}
                    </p>
                  </li>
                ))}
              </ol>
            )}
          </CardContent>
        </Card>
      </div>
    </div>
  )
}
