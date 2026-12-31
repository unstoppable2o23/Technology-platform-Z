"use client"

import * as React from "react"
import Link from "next/link"
import { usePathname } from "next/navigation"
import { signOut } from "next-auth/react"
import {
  BadgeIndianRupee,
  Building2,
  Compass,
  CreditCard,
  ExternalLink,
  FileSpreadsheet,
  LayoutDashboard,
  ListChecks,
  LogOut,
  Puzzle,
  ScrollText,
  TrendingUp,
  Users,
  GraduationCap,
  Activity,
  HeartPulse,
} from "lucide-react"

import { Button } from "@/components/ui/button"
import { Separator } from "@/components/ui/separator"
import {
  Sidebar,
  SidebarContent,
  SidebarFooter,
  SidebarGroup,
  SidebarGroupContent,
  SidebarGroupLabel,
  SidebarHeader,
  SidebarInset,
  SidebarMenu,
  SidebarMenuButton,
  SidebarMenuItem,
  SidebarProvider,
  SidebarTrigger,
} from "@/components/ui/sidebar"
import { cn } from "@/lib/utils"

/**
 * The Super Admin dashboard shell — professional sidebar + top navigation,
 * responsive (the shadcn sidebar primitives handle the mobile sheet).
 * Every page under /super-admin renders inside this shell; access itself is
 * enforced server-side by the layout (and again by every API).
 */

const NAV = [
  {
    group: "Overview",
    items: [{ title: "Dashboard", href: "/super-admin", icon: LayoutDashboard, exact: true }],
  },
  {
    group: "Management",
    items: [
      { title: "Institutions", href: "/super-admin/institutions", icon: Building2, exact: false },
      { title: "Users", href: "/super-admin/users", icon: Users, exact: false },
      { title: "Modules", href: "/super-admin/modules", icon: Puzzle, exact: false },
      { title: "Data imports", href: "/super-admin/data-imports", icon: FileSpreadsheet, exact: false },
    ],
  },
  {
    group: "Commercialisation",
    items: [
      { title: "Plans", href: "/super-admin/plans", icon: BadgeIndianRupee, exact: false },
      { title: "Subscriptions", href: "/super-admin/subscriptions", icon: CreditCard, exact: false },
      { title: "Revenue", href: "/super-admin/revenue", icon: TrendingUp, exact: false },
      { title: "CRM Adoption", href: "/super-admin/crm-metrics", icon: GraduationCap, exact: false },
    ],
  },
  {
    group: "Compliance",
    items: [{ title: "Audit Logs", href: "/super-admin/audit-logs", icon: ScrollText, exact: false }],
  },
  {
    group: "Production",
    items: [
      { title: "System Health", href: "/super-admin/system-health", icon: HeartPulse, exact: false },
      { title: "Tenant Health", href: "/super-admin/tenant-health", icon: Activity, exact: false },
    ],
  },
]

export function SuperAdminShell({
  adminName,
  adminEmail,
  children,
}: {
  adminName: string
  adminEmail: string
  children: React.ReactNode
}) {
  const pathname = usePathname()

  return (
    <SidebarProvider>
      <a
        href="#main-content"
        className="sr-only focus:not-sr-only focus:absolute focus:left-2 focus:top-2 focus:z-50 focus:rounded focus:bg-white focus:px-3 focus:py-2 focus:text-sm focus:font-medium focus:text-emerald-700 focus:shadow"
      >
        Skip to main content
      </a>
      <Sidebar collapsible="icon">
        <SidebarHeader>
          <SidebarMenu>
            <SidebarMenuItem>
              <SidebarMenuButton size="lg" asChild className="cursor-default">
                <div>
                  <div className="flex aspect-square size-8 items-center justify-center rounded-lg bg-primary text-primary-foreground">
                    <Compass className="size-4" />
                  </div>
                  <div className="grid flex-1 text-left leading-tight">
                    <span className="truncate font-semibold">EduCompass</span>
                    <span className="truncate text-xs text-muted-foreground">Platform Administration</span>
                  </div>
                </div>
              </SidebarMenuButton>
            </SidebarMenuItem>
          </SidebarMenu>
        </SidebarHeader>
        <SidebarContent>
          {NAV.map((group) => (
            <SidebarGroup key={group.group}>
              <SidebarGroupLabel>{group.group}</SidebarGroupLabel>
              <SidebarGroupContent>
                <SidebarMenu>
                  {group.items.map((item) => {
                    const active = item.exact
                      ? pathname === item.href
                      : pathname === item.href || pathname.startsWith(item.href + "/")
                    return (
                      <SidebarMenuItem key={item.href}>
                        <SidebarMenuButton asChild isActive={active} tooltip={item.title}>
                          <Link href={item.href}>
                            <item.icon />
                            <span>{item.title}</span>
                          </Link>
                        </SidebarMenuButton>
                      </SidebarMenuItem>
                    )
                  })}
                </SidebarMenu>
              </SidebarGroupContent>
            </SidebarGroup>
          ))}
          <SidebarGroup className="mt-auto">
            <SidebarGroupContent>
              <SidebarMenu>
                <SidebarMenuItem>
                  <SidebarMenuButton asChild tooltip="Back to EduCompass">
                    <Link href="/">
                      <ExternalLink />
                      <span>Back to EduCompass</span>
                    </Link>
                  </SidebarMenuButton>
                </SidebarMenuItem>
              </SidebarMenu>
            </SidebarGroupContent>
          </SidebarGroup>
        </SidebarContent>
        <SidebarFooter>
          <SidebarMenu>
            <SidebarMenuItem>
              <SidebarMenuButton size="lg" asChild tooltip={adminEmail}>
                <div className="min-w-0">
                  <div className="grid min-w-0 flex-1 text-left leading-tight">
                    <span className="truncate font-semibold">{adminName}</span>
                    <span className="truncate text-xs text-muted-foreground">{adminEmail}</span>
                  </div>
                </div>
              </SidebarMenuButton>
            </SidebarMenuItem>
            <SidebarMenuItem>
              <SidebarMenuButton asChild tooltip="Sign out">
                <button
                  type="button"
                  onClick={() => signOut({ callbackUrl: "/" })}
                  className="w-full"
                >
                  <LogOut />
                  <span>Sign out</span>
                </button>
              </SidebarMenuButton>
            </SidebarMenuItem>
          </SidebarMenu>
        </SidebarFooter>
      </Sidebar>

      {/* min-w-0 lets this flex child shrink below its content's min-content
          width so wide data tables scroll INSIDE their cards instead of
          stretching the whole page horizontally. */}
      <SidebarInset className="min-w-0">
        <header className="sticky top-0 z-20 flex h-14 shrink-0 items-center gap-2 border-b border-border bg-background/95 px-4 backdrop-blur supports-[backdrop-filter]:bg-background/80">
          <SidebarTrigger className="-ml-1" />
          <Separator orientation="vertical" className="!h-4" />
          <div className="flex items-center gap-2 text-sm text-muted-foreground">
            <ListChecks className="size-4 text-primary" />
            <span className="hidden sm:inline">
              Super Admin — platform operations are audited
            </span>
            <span className="sm:hidden">Super Admin</span>
          </div>
          <div className="ml-auto flex items-center gap-2">
            <Button asChild variant="ghost" size="sm" className="text-muted-foreground">
              <a href="/" target="_blank" rel="noreferrer">
                <ExternalLink className="size-4" />
                <span className="hidden sm:inline">View live site</span>
              </a>
            </Button>
          </div>
        </header>
        <main id="main-content" className="flex-1 p-4 md:p-6">
          <div className={cn("mx-auto w-full max-w-7xl")}>{children}</div>
        </main>
      </SidebarInset>
    </SidebarProvider>
  )
}
