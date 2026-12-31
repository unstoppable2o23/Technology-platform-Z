/**
 * Super Admin dashboard — shared client types + fetch helper (PHASE 3).
 *
 * Mirrors the JSON contracts of /api/super-admin/* (Phase 2 APIs plus the
 * Phase 3 additions). All data shown in the dashboard comes from these
 * endpoints — the endpoints enforce Super Admin access server-side, so the
 * client never needs to (and never can) gate itself.
 */

export class ApiError extends Error {
  status: number
  code?: string
  constructor(status: number, message: string, code?: string) {
    super(message)
    this.status = status
    this.code = code
  }
}

export async function apiFetch<T>(input: string, init?: RequestInit): Promise<T> {
  const res = await fetch(input, {
    ...init,
    headers: { "Content-Type": "application/json", ...(init?.headers ?? {}) },
  })
  const data = (await res.json().catch(() => null)) as (T & { error?: string; message?: string }) | null
  if (!res.ok) {
    const msg = data?.message || data?.error || `Request failed (${res.status})`
    throw new ApiError(res.status, msg, data?.error)
  }
  return data as T
}

// ---- shared value types -----------------------------------------------------

export const INSTITUTION_TYPE_LABELS: Record<string, string> = {
  SCHOOL: "School",
  COLLEGE: "College",
  UNIVERSITY: "University",
  EDUCATION_CONSULTANT: "Education Consultant",
  CAREER_COUNSELLING_ORG: "Career Counselling Organisation",
}

export const TENANT_ROLE_LABELS: Record<string, string> = {
  INSTITUTION_ADMIN: "Institution Admin",
  PRINCIPAL_DIRECTOR: "Principal / Director",
  ACADEMIC_COORDINATOR: "Academic Coordinator",
  COUNSELLOR: "Counsellor",
  TEACHER: "Teacher",
  STUDENT: "Student",
  PARENT: "Parent",
  EXTERNAL_CONSULTANT: "External Consultant",
}

export const TENANT_ROLES = Object.keys(TENANT_ROLE_LABELS)
export const INSTITUTION_TYPES = Object.keys(INSTITUTION_TYPE_LABELS)

export const AUDIT_ACTION_LABELS: Record<string, string> = {
  INSTITUTION_REGISTERED: "Institution registered",
  INSTITUTION_CREATED: "Institution created",
  INSTITUTION_UPDATED: "Institution updated",
  INSTITUTION_STATUS_CHANGED: "Institution status changed",
  MEMBERSHIP_GRANTED: "User associated with institution",
  MEMBERSHIP_STATUS_CHANGED: "Membership status changed",
  MEMBERSHIP_ROLE_CHANGED: "Membership role changed",
  INSTITUTION_SETTINGS_UPDATED: "Institution settings updated",
  INSTITUTION_MODULE_TOGGLED: "Institution modules changed",
  TENANT_ACCESS_DENIED: "Cross-tenant access denied",
  INSTITUTION_BACKFILLED: "Institution backfilled (system)",
}

export function auditActionLabel(action: string): string {
  return AUDIT_ACTION_LABELS[action] ?? action
}

export function formatDate(iso: string | Date | null | undefined): string {
  if (!iso) return "—"
  try {
    return new Date(iso).toLocaleDateString(undefined, {
      year: "numeric",
      month: "short",
      day: "2-digit",
    })
  } catch {
    return String(iso)
  }
}

export function formatDateTime(iso: string | Date | null | undefined): string {
  if (!iso) return "—"
  try {
    return new Date(iso).toLocaleString(undefined, {
      year: "numeric",
      month: "short",
      day: "2-digit",
      hour: "2-digit",
      minute: "2-digit",
    })
  } catch {
    return String(iso)
  }
}

// ---- API contracts ----------------------------------------------------------

export type InstitutionRow = {
  id: string
  code: string
  name: string
  type: string
  email: string | null
  contactPerson: string | null
  phone: string | null
  website: string | null
  status: string
  createdAt: string
  updatedAt: string
  counts: { members: number; students: number; counsellors: number }
}

export type InstitutionsResponse = {
  page: number
  pageSize: number
  total: number
  institutions: InstitutionRow[]
}

export type InstitutionDetail = {
  id: string
  code: string
  name: string
  type: string
  email: string | null
  contactPerson: string | null
  phone: string | null
  address: string | null
  website: string | null
  logoUrl: string | null
  status: string
  statusNote: string | null
  createdAt: string
  updatedAt: string
  _count: { memberships: number; students: number; counsellors: number; tenantAuditLogs: number }
}

export type StatsResponse = {
  institutions: { total: number; active: number; pending: number; suspended: number; inactive: number }
  users: { total: number; students: number; counsellors: number; admins: number; superAdmins: number }
  tenant: { activeInstitutionAdmins: number; activeMemberships: number }
  modules: { enabledToggles: number; totalToggles: number; catalogueSize: number }
  subscriptions: null | {
    active: number
    trialing: number
    pastDue: number
    suspended: number
    cancelled: number
    expired: number
    collectedRevenueMinor: number
  }
  recentInstitutions: Array<{
    id: string
    code: string
    name: string
    type: string
    status: string
    createdAt: string
    counts: { members: number; students: number }
  }>
  recentAudit: Array<{
    id: string
    action: string
    createdAt: string
    institution: { id: string; name: string } | null
    actor: { name: string; email: string } | null
  }>
}

export type MembershipView = {
  membershipId: string
  institutionId: string
  institutionName: string
  institutionCode: string
  institutionType: string
  institutionStatus: string
  roleKey: string
  status: string
  isDefault: boolean
  grantedAt: string
}

export type UsersResponse = {
  page: number
  pageSize: number
  total: number
  users: Array<{
    id: string
    name: string
    email: string
    phone: string | null
    platformRole: string
    isSuperAdmin: boolean
    createdAt: string
    memberships: MembershipView[]
  }>
  tenantRoles: string[]
}

export type InstitutionUsersResponse = {
  users: Array<{
    membershipId: string
    userId: string
    name: string
    email: string
    platformRole: string
    tenantRole: string
    tenantRoleLabel: string
    status: string
    isDefault: boolean
    createdAt: string
  }>
}

export type ModulesResponse = {
  institutionCount: number
  institutions: Array<{ id: string; name: string; code: string; type: string; status: string }>
  modules: Array<{
    moduleKey: string
    label: string
    platformDefault: boolean
    enabledCount: number
    disabledCount: number
    unconfiguredCount: number
  }>
  scopeNote: string
}

export type InstitutionModulesResponse = {
  modules: Array<{
    moduleKey: string
    label: string
    platformDefault: boolean
    enabled: boolean
    configured: boolean
    /** Phase 4: platform-level policy — false = withdrawn by the platform. */
    platformAllowed: boolean
  }>
}

export type AuditLogRow = {
  id: string
  action: string
  entityType: string | null
  entityId: string | null
  oldValue: unknown
  newValue: unknown
  createdAt: string
  institution: { id: string; name: string; code: string } | null
  actor: { id: string; name: string; email: string } | null
}

export type AuditLogsResponse = {
  page: number
  pageSize: number
  total: number
  logs: AuditLogRow[]
  availableActions: Array<{ action: string; count: number }>
}

export type InstitutionSettingsResponse = {
  settings: Array<{ key: string; value: string; updatedAt: string }>
}
