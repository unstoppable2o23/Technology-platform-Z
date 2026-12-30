"use client"

import { Badge } from "@/components/ui/badge"
import { cn } from "@/lib/utils"

/**
 * Status badge with the platform-wide colour language:
 *   PENDING  — amber (awaiting approval, inert)
 *   ACTIVE   — emerald (live)
 *   SUSPENDED— red (temporarily blocked)
 *   INACTIVE / REVOKED — neutral (off)
 */

const STATUS_STYLES: Record<string, string> = {
  PENDING: "bg-amber-100 text-amber-800 border-amber-200",
  ACTIVE: "bg-emerald-100 text-emerald-800 border-emerald-200",
  SUSPENDED: "bg-red-100 text-red-800 border-red-200",
  INACTIVE: "bg-slate-100 text-slate-600 border-slate-200",
  REVOKED: "bg-slate-100 text-slate-600 border-slate-200",
}

const STATUS_DOTS: Record<string, string> = {
  PENDING: "bg-amber-500",
  ACTIVE: "bg-emerald-500",
  SUSPENDED: "bg-red-500",
  INACTIVE: "bg-slate-400",
  REVOKED: "bg-slate-400",
}

const STATUS_LABELS: Record<string, string> = {
  PENDING: "Pending",
  ACTIVE: "Active",
  SUSPENDED: "Suspended",
  INACTIVE: "Inactive",
  REVOKED: "Revoked",
}

export function StatusBadge({ status, className }: { status: string; className?: string }) {
  return (
    <Badge
      variant="outline"
      className={cn(
        "inline-flex items-center gap-1.5 whitespace-nowrap font-medium",
        STATUS_STYLES[status] ?? "bg-muted text-muted-foreground border-border",
        className,
      )}
    >
      <span className={cn("h-1.5 w-1.5 rounded-full", STATUS_DOTS[status] ?? "bg-muted-foreground")} />
      {STATUS_LABELS[status] ?? status}
    </Badge>
  )
}
