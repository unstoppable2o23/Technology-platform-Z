"use client"

import * as React from "react"
import Link from "next/link"
import { usePathname } from "next/navigation"
import { signOut } from "next-auth/react"
import {
  CreditCard,
  Building2,
  ExternalLink,
  FileSpreadsheet,
  Globe,
  LayoutDashboard,
  LogOut,
  Mail,
  Palette,
  Puzzle,
  Rocket,
  Monitor,
  Settings,
  Users,
  ClipboardList,
  CalendarDays,
  MessageSquare,
  CheckSquare,
  FolderLock,
  UserRound,
  BarChart3,
  Workflow,
  LifeBuoy,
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
import { StatusBadge } from "@/components/super-admin/status-badge"

/**
 * The institution white-label settings shell — mirrors the Super Admin shell
 * design language (sidebar + top bar, responsive via the shadcn sidebar
 * primitives). Access itself is enforced server-side by the layout (and again
 * by every /api/institution/* endpoint).
 */

const NAV = [
  {
    group: "Operations (Phase 6)",
    items: [
      { title: "Education CRM", href: "/institution/crm", icon: Users, exact: true, permission: "crm_any" },
      { title: "Admissions", href: "/institution/admissions", icon: ClipboardList, exact: true, permission: "admissions_any" },
      { title: "Student Lifecycle", href: "/institution/lifecycle", icon: LifeBuoy, exact: true, permission: "view_all_students" },
      { title: "Appointments", href: "/institution/appointments", icon: CalendarDays, exact: true },
      { title: "Communications", href: "/institution/communications", icon: MessageSquare, exact: true, permission: "communications_send" },
      { title: "Tasks", href: "/institution/tasks", icon: CheckSquare, exact: true },
      { title: "Documents", href: "/institution/documents", icon: FolderLock, exact: true, permission: "documents_any" },
      { title: "Parents", href: "/institution/parents", icon: UserRound, exact: true, permission: "parent_links_manage" },
      { title: "Analytics", href: "/institution/analytics", icon: BarChart3, exact: true, permission: "view_institution_analytics" },
      { title: "Workflows", href: "/institution/workflows", icon: Workflow, exact: true, permission: "workflow_manage" },
    ],
  },
  {
    group: "White-label",
    items: [
      { title: "Branding", href: "/institution/settings/branding", icon: Palette, exact: true },
      { title: "Domains", href: "/institution/settings/domains", icon: Globe, exact: true },
      { title: "Modules", href: "/institution/settings/modules", icon: Puzzle, exact: true },
    ],
  },
  {
    group: "Commercialisation",
    items: [
      { title: "Billing & Plan", href: "/institution/settings/billing", icon: CreditCard, exact: true },
    ],
  },
  {
    group: "Communication",
    items: [
      { title: "Email Templates", href: "/institution/settings/emails", icon: Mail, exact: true },
      { title: "Public Website", href: "/institution/settings/website", icon: Monitor, exact: true },
    ],
  },
  {
    group: "Administration",
    items: [
      { title: "Get started", href: "/institution/settings/get-started", icon: Rocket, exact: true },
      { title: "Data imports", href: "/institution/settings/imports", icon: FileSpreadsheet, exact: true },
    ],
  },
]

export function InstitutionShell({
  adminName,
  adminEmail,
  institution,
  roleLabel,
  children,
  permissions,
}: {
  adminName: string
  adminEmail: string
  institution: { id: string; name: string; code: string; status: string } | null
  roleLabel: string
  children: React.ReactNode
  /** Effective tenant permissions — filters the nav as a CONVENIENCE only.
   *  Every page and API re-enforces permissions server-side. */
  permissions?: Record<string, boolean>
}) {
  const pathname = usePathname()

  const navVisible = NAV.map((group) => ({
    ...group,
    items: group.items.filter((item) => {
      if (!item.permission || !permissions) return true
      if (item.permission.endsWith("_any")) {
        const base = item.permission.replace(/_any$/, "")
        return permissions[base] === true || permissions[`${base}_assigned`] === true || permissions[base] === undefined
      }
      return permissions[item.permission] === true
    }),
  })).filter((group) => group.items.length > 0)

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
              <SidebarMenuButton size="lg" asChild>
                <Link href="/institution/settings/branding">
                  <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-lg bg-primary text-primary-foreground">
                    <Building2 className="h-4.5 w-4.5" />
                  </div>
                  <div className="ml-1 min-w-0">
                    <div className="truncate text-sm font-semibold leading-tight">
                      {institution?.name ?? "Institution"}
                    </div>
                    <div className="truncate text-xs text-muted-foreground">
                      {institution ? `Code: ${institution.code}` : "—"}
                    </div>
                  </div>
                </Link>
              </SidebarMenuButton>
            </SidebarMenuItem>
          </SidebarMenu>
        </SidebarHeader>

        <SidebarContent>
          <SidebarGroup>
            <SidebarGroupLabel>Platform</SidebarGroupLabel>
            <SidebarGroupContent>
              <SidebarMenu>
                <SidebarMenuItem>
                  <SidebarMenuButton asChild tooltip="Main app">
                    <Link href="/">
                      <LayoutDashboard />
                      <span>Main App</span>
                    </Link>
                  </SidebarMenuButton>
                </SidebarMenuItem>
              </SidebarMenu>
            </SidebarGroupContent>
          </SidebarGroup>

          {navVisible.map((group) => (
            <SidebarGroup key={group.group}>
              <SidebarGroupLabel>{group.group}</SidebarGroupLabel>
              <SidebarGroupContent>
                <SidebarMenu>
                  {group.items.map((item) => (
                    <SidebarMenuItem key={item.href}>
                      <SidebarMenuButton
                        asChild
                        isActive={pathname === item.href}
                        tooltip={item.title}
                      >
                        <Link href={item.href}>
                          <item.icon />
                          <span>{item.title}</span>
                        </Link>
                      </SidebarMenuButton>
                    </SidebarMenuItem>
                  ))}
                </SidebarMenu>
              </SidebarGroupContent>
            </SidebarGroup>
          ))}

          <SidebarGroup>
            <SidebarGroupContent>
              <SidebarMenu>
                <SidebarMenuItem>
                  <SidebarMenuButton asChild tooltip="Super Admin (platform staff)">
                    <Link href="/super-admin" className="text-muted-foreground">
                      <ExternalLink />
                      <span>Super Admin</span>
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
              <div className="flex flex-col gap-1 px-2 py-1.5">
                <div className="flex items-center gap-2">
                  <div className="flex h-7 w-7 items-center justify-center rounded-full bg-primary text-xs font-bold text-primary-foreground">
                    {adminName.charAt(0).toUpperCase()}
                  </div>
                  <div className="min-w-0">
                    <div className="truncate text-xs font-semibold">{adminName}</div>
                    <div className="truncate text-[10px] text-muted-foreground">{adminEmail}</div>
                  </div>
                </div>
                <div className="flex items-center gap-1.5">
                  {institution ? <StatusBadge status={institution.status} /> : null}
                  <span className="text-[10px] text-muted-foreground">{roleLabel}</span>
                </div>
              </div>
            </SidebarMenuItem>
            <SidebarMenuItem>
              <SidebarMenuButton asChild tooltip="Log out">
                <button onClick={() => void signOut({ callbackUrl: "/" })}>
                  <LogOut />
                  <span>Log out</span>
                </button>
              </SidebarMenuButton>
            </SidebarMenuItem>
          </SidebarMenu>
        </SidebarFooter>
      </Sidebar>

      <SidebarInset>
        <header className="flex h-14 items-center gap-3 border-b border-border/60 bg-background/85 px-4 backdrop-blur sm:px-6">
          <SidebarTrigger />
          <Separator orientation="vertical" className="h-5" />
          <div className="flex items-center gap-2 text-sm font-medium text-muted-foreground">
            <Settings className="h-4 w-4" />
            Institution Workspace
          </div>
          <div className="ml-auto flex items-center gap-2">
            <span className="hidden text-xs text-muted-foreground sm:inline">
              {institution?.name}
            </span>
          </div>
        </header>
        <main id="main-content" className="flex-1 overflow-x-hidden p-4 sm:p-6">{children}</main>
      </SidebarInset>
    </SidebarProvider>
  )
}
