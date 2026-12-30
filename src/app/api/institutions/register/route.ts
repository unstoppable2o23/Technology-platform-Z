import { NextResponse } from "next/server"
import { db } from "@/lib/db"
import { hashPassword } from "@/lib/password"
import { getSessionUser } from "@/lib/session"
import { logTenantAudit, requestMeta } from "@/lib/tenant/audit"
import { generateInstitutionCode, withTenantTransaction } from "@/lib/tenant/client"
import {
  INSTITUTION_TYPES,
  TENANT_AUDIT_ACTIONS,
  isInstitutionType,
} from "@/lib/tenant/constants"

/**
 * POST /api/institutions/register — public institution registration (STEP 4).
 *
 * Creates a NEW institution with status PENDING (never ACTIVE) and a PENDING
 * INSTITUTION_ADMIN TenantMembership for the contact person. No privileged
 * access of any kind is granted at registration time:
 *   - the PENDING membership is inert in every guard (guards only honour
 *     ACTIVE memberships in ACTIVE institutions)
 *   - the user account is a normal STUDENT until the Super Admin approves
 *
 * Approval (PENDING -> ACTIVE) happens only through the Super Admin APIs.
 *
 * Body: {
 *   name, type, email, contactPerson, phone, address?, website?, password?
 * }
 * - If the caller is logged in, their account becomes the contact account.
 * - If not logged in, an account is created for `email` (password required,
 *   min 6 chars). If the email ALREADY exists, registration is refused —
 *   registration never takes over existing accounts by email claim.
 */
export async function POST(req: Request) {
  try {
    const body = await req.json().catch(() => null)
    if (!body || typeof body !== "object") {
      return NextResponse.json({ error: "Invalid request body" }, { status: 400 })
    }
    const { name, type, email, contactPerson, phone, address, website, password } = body as Record<string, unknown>

    // ---- Validation (all fields per STEP 4 requirements) ----------------
    if (typeof name !== "string" || !name.trim() || name.trim().length < 2) {
      return NextResponse.json({ error: "Institution name is required" }, { status: 400 })
    }
    if (!isInstitutionType(type)) {
      return NextResponse.json(
        { error: `Institution type must be one of: ${INSTITUTION_TYPES.join(", ")}` },
        { status: 400 },
      )
    }
    if (typeof email !== "string" || !/^\S+@\S+\.\S+$/.test(email.trim())) {
      return NextResponse.json({ error: "A valid institution email is required" }, { status: 400 })
    }
    if (typeof contactPerson !== "string" || !contactPerson.trim()) {
      return NextResponse.json({ error: "Contact person is required" }, { status: 400 })
    }
    if (typeof phone !== "string" || !phone.trim()) {
      return NextResponse.json({ error: "Phone number is required" }, { status: 400 })
    }
    if (typeof address !== "string" || !address.trim()) {
      return NextResponse.json({ error: "Address is required" }, { status: 400 })
    }
    if (website !== undefined && website !== null && website !== "" && typeof website !== "string") {
      return NextResponse.json({ error: "Website must be a string" }, { status: 400 })
    }

    const institutionEmail = email.trim().toLowerCase()

    // ---- Resolve the contact user account --------------------------------
    const sessionUser = await getSessionUser()
    let contactUserId: string
    let createdAccount = false

    if (sessionUser) {
      // Logged-in user registers their own institution.
      contactUserId = sessionUser.id
    } else {
      if (typeof password !== "string" || password.length < 6) {
        return NextResponse.json(
          { error: "Password is required to create your account (min 6 characters)" },
          { status: 400 },
        )
      }
      const existing = await db.user.findUnique({ where: { email: institutionEmail } })
      if (existing) {
        // Never allow registration to hijack an existing account by email.
        return NextResponse.json(
          {
            error:
              "An account with this email already exists. Log in first, then register your institution.",
          },
          { status: 409 },
        )
      }
      const user = await db.user.create({
        data: {
          name: contactPerson.trim(),
          email: institutionEmail,
          password: hashPassword(password),
          role: "STUDENT", // deliberately NOT an admin role
        },
      })
      contactUserId = user.id
      createdAccount = true
    }

    // ---- Duplicate pending-registration guard ----------------------------
    const pendingForEmail = await db.institution.findFirst({
      where: { email: institutionEmail, status: "PENDING" },
      select: { id: true },
    })
    if (pendingForEmail) {
      return NextResponse.json(
        { error: "A registration for this email is already awaiting review." },
        { status: 409 },
      )
    }

    // ---- Create the PENDING institution + PENDING admin membership ------
    const code = await generateInstitutionCode(type)
    // PHASE 3 (RLS-readiness): the institution row is created first, then the
    // membership + audit entry run inside a TENANT transaction scoped to the
    // brand-new institution (app.current_institution_id = new id). Under the
    // PostgreSQL RLS policies this is the legitimate path for a tenant to
    // write its own rows; on SQLite it is a plain transaction. Behaviour and
    // data are identical to the Phase 2 flow.
    const institution = await db.institution.create({
      data: {
        code,
        name: name.trim(),
        type,
        email: institutionEmail,
        contactPerson: contactPerson.trim(),
        phone: phone.trim(),
        address: address.trim(),
        website: typeof website === "string" && website.trim() ? website.trim() : null,
        status: "PENDING",
        statusNote: "Awaiting platform review",
      },
    })

    await withTenantTransaction(institution.id, async (tx) => {
      await tx.tenantMembership.create({
        data: {
          userId: contactUserId,
          institutionId: institution.id,
          roleKey: "INSTITUTION_ADMIN",
          status: "PENDING", // inert until the institution is approved
          isDefault: true,
        },
      })
      await logTenantAudit(
        {
          institutionId: institution.id,
          actorUserId: contactUserId,
          action: TENANT_AUDIT_ACTIONS.INSTITUTION_REGISTERED,
          entityType: "Institution",
          entityId: institution.id,
          newValue: { name: institution.name, type: institution.type, code: institution.code, status: "PENDING" },
          ...requestMeta(req),
        },
        tx,
      )
    })

    return NextResponse.json(
      {
        ok: true,
        institution: {
          id: institution.id,
          name: institution.name,
          type: institution.type,
          code: institution.code,
          status: institution.status,
        },
        membership: {
          roleKey: "INSTITUTION_ADMIN",
          status: "PENDING",
        },
        accountCreated: createdAccount,
        message:
          "Registration received. Your institution will be reviewed by the EduCompass team; " +
          "you will be able to access institution features once it is approved.",
      },
      { status: 201 },
    )
  } catch (e) {
    console.error("Institution registration error:", e)
    return NextResponse.json({ error: "Server error" }, { status: 500 })
  }
}
