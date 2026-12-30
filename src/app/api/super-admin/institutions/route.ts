import { NextResponse } from "next/server"
import { db } from "@/lib/db"
import { requireSuperAdmin, tenantErrorResponse } from "@/lib/tenant/guard"
import { logTenantAudit, requestMeta } from "@/lib/tenant/audit"
import { generateInstitutionCode, withPlatformTransaction } from "@/lib/tenant/client"
import { defaultModuleRows, isInstitutionType, INSTITUTION_TYPES, INSTITUTION_STATUSES, TENANT_AUDIT_ACTIONS } from "@/lib/tenant/constants"

/**
 * GET /api/super-admin/institutions — list all institutions (STEP 6).
 * Query params: ?status=&type=&q=&page=&pageSize=&sort=&order=
 *   q    — searches name, code, email and contact person
 *   sort — name | createdAt | status | type (default createdAt)
 *   order— asc | desc (default desc; asc for name)
 * Returns each institution with member + student counts.
 */
export async function GET(req: Request) {
  try {
    await requireSuperAdmin()
    const url = new URL(req.url)
    const status = url.searchParams.get("status")
    const type = url.searchParams.get("type")
    const q = url.searchParams.get("q")?.trim()
    const sortParam = url.searchParams.get("sort")
    const orderParam = url.searchParams.get("order")
    const page = Math.max(1, parseInt(url.searchParams.get("page") || "1", 10) || 1)
    const pageSize = Math.min(100, Math.max(1, parseInt(url.searchParams.get("pageSize") || "50", 10) || 50))

    const where: Record<string, unknown> = {}
    if (status && INSTITUTION_STATUSES.includes(status as never)) where.status = status
    if (type && INSTITUTION_TYPES.includes(type as never)) where.type = type
    if (q) {
      // PHASE 3: search across name, code, email and contact person
      // (previously name only). Plain `contains` keeps SQLite/Postgres parity.
      where.OR = [
        { name: { contains: q } },
        { code: { contains: q } },
        { email: { contains: q } },
        { contactPerson: { contains: q } },
      ]
    }

    // PHASE 3: column sorting with an allowlist (never raw user input in
    // orderBy). Default preserves the original createdAt-desc behaviour.
    const SORTABLE = ["name", "createdAt", "status", "type"] as const
    const sortColumn = (SORTABLE as readonly string[]).includes(sortParam || "")
      ? (sortParam as (typeof SORTABLE)[number])
      : "createdAt"
    const order = orderParam === "asc" ? "asc" : orderParam === "desc" ? "desc" : sortColumn === "name" ? "asc" : "desc"

    const [institutions, total] = await Promise.all([
      // PHASE 3: withPlatformTransaction sets app.platform_role='super_admin'
      // for the whole read (incl. the _count sub-queries on TenantMembership /
      // StudentProfile / CounsellorProfile), so this listing keeps working
      // unchanged once PostgreSQL RLS is enabled.
      withPlatformTransaction((tx) =>
        tx.institution.findMany({
          where,
          orderBy: [{ [sortColumn]: order }, { createdAt: "desc" }],
          skip: (page - 1) * pageSize,
          take: pageSize,
          select: {
            id: true, code: true, name: true, type: true, email: true, contactPerson: true,
            phone: true, website: true, status: true, createdAt: true, updatedAt: true,
            _count: { select: { memberships: true, students: true, counsellors: true } },
          },
        }),
      ),
      db.institution.count({ where }),
    ])

    return NextResponse.json({
      page, pageSize, total,
      institutions: institutions.map((i) => ({
        id: i.id, code: i.code, name: i.name, type: i.type, email: i.email,
        contactPerson: i.contactPerson, phone: i.phone, website: i.website,
        status: i.status, createdAt: i.createdAt, updatedAt: i.updatedAt,
        counts: {
          members: i._count.memberships,
          students: i._count.students,
          counsellors: i._count.counsellors,
        },
      })),
    })
  } catch (e) {
    return tenantErrorResponse(e)
  }
}

/**
 * POST /api/super-admin/institutions — create an institution directly.
 * Body: { name, type, email?, contactPerson?, phone?, address?, website?, status? }
 * `status` may be "PENDING" (default) or "ACTIVE" — Super Admin created
 * institutions can be born active (e.g. after offline onboarding).
 */
export async function POST(req: Request) {
  try {
    const admin = await requireSuperAdmin()
    const body = await req.json().catch(() => null)
    if (!body) return NextResponse.json({ error: "Invalid body" }, { status: 400 })
    const { name, type, email, contactPerson, phone, address, website, status } = body as Record<string, unknown>

    if (typeof name !== "string" || !name.trim()) {
      return NextResponse.json({ error: "Institution name is required" }, { status: 400 })
    }
    if (!isInstitutionType(type)) {
      return NextResponse.json({ error: `type must be one of: ${INSTITUTION_TYPES.join(", ")}` }, { status: 400 })
    }
    const initialStatus = status === "ACTIVE" ? "ACTIVE" : "PENDING"

    const code = await generateInstitutionCode(type)
    // PHASE 3: creation + module seeding + audit entry all inside one
    // platform transaction — the audit write must inherit the platform GUC
    // once TenantAuditLog is RLS-protected.
    const institution = await withPlatformTransaction(async (tx) => {
      const created = await tx.institution.create({
        data: {
          code,
          name: name.trim(),
          type,
          email: typeof email === "string" ? email.trim().toLowerCase() : null,
          contactPerson: typeof contactPerson === "string" && contactPerson.trim() ? contactPerson.trim() : null,
          phone: typeof phone === "string" && phone.trim() ? phone.trim() : null,
          address: typeof address === "string" && address.trim() ? address.trim() : null,
          website: typeof website === "string" && website.trim() ? website.trim() : null,
          status: initialStatus,
          statusNote: initialStatus === "ACTIVE" ? "Created active by Super Admin" : "Awaiting review",
          // Seed module availability rows with platform defaults (idempotent
          // starting point for per-institution toggles).
          modules: { create: defaultModuleRows() },
        },
      })
      await logTenantAudit(
        {
          institutionId: created.id,
          actorUserId: admin.id,
          action: TENANT_AUDIT_ACTIONS.INSTITUTION_CREATED,
          entityType: "Institution",
          entityId: created.id,
          newValue: { name: created.name, type: created.type, code: created.code, status: created.status },
          ...requestMeta(req),
        },
        tx,
      )
      return created
    })

    return NextResponse.json(
      { ok: true, institution: { id: institution.id, code: institution.code, name: institution.name, status: institution.status } },
      { status: 201 },
    )
  } catch (e) {
    return tenantErrorResponse(e)
  }
}
