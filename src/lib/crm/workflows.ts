// ============================================================================
// PHASE 6 — Workflow automation executor (NON-DECISIONAL by construction)
// ============================================================================
// The action catalogue is FIXED (src/lib/crm/constants.ts WORKFLOW_TRIGGERS):
// assignment, task creation, in-platform notifications and lead-stage sync.
// The executor can NEVER approve/reject an admission, edit sensitive student
// records, or take any other high-impact decision — those always require an
// authorised human. Every run leaves a WorkflowExecution audit row.
// ============================================================================

import { db } from "@/lib/db"
import type { Prisma } from "@prisma/client"
import { logTenantAudit } from "@/lib/tenant/audit"
import {
  isWorkflowTrigger,
  workflowTriggerSpec,
  WORKFLOW_TRIGGERS,
  type WorkflowTriggerKey,
} from "@/lib/crm/constants"

type AnyRecord = Record<string, unknown>

function validateConfig(
  spec: NonNullable<ReturnType<typeof workflowTriggerSpec>>,
  raw: string,
): { ok: true; config: AnyRecord } | { ok: false; error: string } {
  let config: AnyRecord = {}
  try {
    config = raw ? (JSON.parse(raw) as AnyRecord) : {}
  } catch {
    return { ok: false, error: "config is not valid JSON" }
  }
  const out: AnyRecord = { ...spec.configDefaults }
  for (const [key, type] of Object.entries(spec.configSchema)) {
    const v = config[key]
    if (v === undefined || v === null) continue
    if (type === "boolean" && typeof v !== "boolean") return { ok: false, error: `config.${key} must be boolean` }
    if (type === "string" && typeof v !== "string") return { ok: false, error: `config.${key} must be string` }
    if (type === "number") {
      const n = typeof v === "number" ? v : Number(v)
      if (!Number.isFinite(n) || n < 0) return { ok: false, error: `config.${key} must be a non-negative number` }
      out[key] = n
      continue
    }
    out[key] = v
  }
  // unknown keys are dropped (fail-safe: no arbitrary behaviour)
  return { ok: true, config: out }
}

/** The active counsellors of an institution (ACTIVE memberships, role COUNSELLOR). */
async function activeCounsellorIds(institutionId: string, dbc: Prisma.TransactionClient): Promise<string[]> {
  const rows = await dbc.tenantMembership.findMany({
    where: { institutionId, status: "ACTIVE", roleKey: "COUNSELLOR" },
    select: { userId: true },
  })
  return rows.map((r) => r.userId)
}

/** Least-loaded open-lead counsellor (round-robin by workload). */
async function pickRoundRobinCounsellor(institutionId: string, dbc: Prisma.TransactionClient): Promise<string | null> {
  const counsellors = await activeCounsellorIds(institutionId, dbc)
  if (counsellors.length === 0) return null
  const counts = await dbc.cRMLead.groupBy({
    by: ["assignedToUserId"],
    where: {
      institutionId,
      assignedToUserId: { in: counsellors },
      stage: { notIn: ["ENROLLED", "LOST"] },
    },
    _count: { _all: true },
  })
  const byId = new Map(counts.map((c) => [c.assignedToUserId, c._count._all]))
  let best: string | null = null
  let bestCount = Number.POSITIVE_INFINITY
  for (const id of counsellors) {
    const c = byId.get(id) ?? 0
    if (c < bestCount) {
      best = id
      bestCount = c
    }
  }
  return best
}

async function createAutomationTask(
  institutionId: string,
  input: {
    title: string
    description: string
    assignedToUserId: string | null
    dueInDays: number
    priority: string
    relatedLeadId?: string | null
    relatedStudentUserId?: string | null
    relatedApplicationId?: string | null
  },
  dbc: Prisma.TransactionClient,
): Promise<string> {
  const dueAt = new Date()
  dueAt.setDate(dueAt.getDate() + Math.max(0, Math.min(60, Math.round(input.dueInDays))))
  const task = await dbc.institutionTask.create({
    data: {
      institutionId,
      title: input.title.slice(0, 160),
      description: input.description.slice(0, 2000),
      priority: input.priority,
      status: "OPEN",
      assignedToUserId: input.assignedToUserId,
      // createdByUserId is NOT NULL — system automations use a sentinel null
      // is impossible, so automations attribute to the institution's admin
      // context via the special value below is avoided: instead the creating
      // workflow run is referenced in the description and the actor audit.
      createdByUserId: input.assignedToUserId ?? (await firstAdminId(institutionId, dbc)),
      dueAt,
      relatedLeadId: input.relatedLeadId ?? null,
      relatedStudentUserId: input.relatedStudentUserId ?? null,
      relatedApplicationId: input.relatedApplicationId ?? null,
    },
    select: { id: true },
  })
  return task.id
}

async function firstAdminId(institutionId: string, dbc: Prisma.TransactionClient): Promise<string> {
  const admin = await dbc.tenantMembership.findFirst({
    where: { institutionId, status: "ACTIVE", roleKey: "INSTITUTION_ADMIN" },
    select: { userId: true },
  })
  if (!admin) {
    const any = await dbc.tenantMembership.findFirst({
      where: { institutionId, status: "ACTIVE" },
      select: { userId: true },
    })
    if (!any) throw new Error("No active member to attribute the automation task to")
    return any.userId
  }
  return admin.userId
}

/**
 * Record an in-platform notification. Channel IN_PLATFORM records ARE the
 * delivery mechanism (the row is the notification feed) — hence SENT with
 * provider=IN_PLATFORM. Email/SMS would require a configured provider and
 * are never faked (see communications.ts).
 */
async function recordInPlatformNotification(
  institutionId: string,
  input: { subject: string; body: string; recipientUserId: string | null; recipientEmail?: string | null },
  dbc: Prisma.TransactionClient,
): Promise<string> {
  const rec = await dbc.communicationRecord.create({
    data: {
      institutionId,
      channel: "IN_PLATFORM",
      audienceType: "STAFF",
      subject: input.subject.slice(0, 200),
      body: input.body.slice(0, 4000),
      status: "SENT",
      recipients: JSON.stringify([{ userId: input.recipientUserId, email: input.recipientEmail ?? null }]),
      recipientCount: 1,
      provider: "IN_PLATFORM",
      providerMessageId: null,
      sentAt: new Date(),
    },
    select: { id: true },
  })
  return rec.id
}

export type WorkflowRunResult = {
  trigger: WorkflowTriggerKey
  runs: Array<{
    workflowId: string
    status: "EXECUTED" | "SKIPPED" | "FAILED"
    actions: string[]
    error?: string
  }>
}

/**
 * Fire a business trigger. Loads every ENABLED WorkflowDefinition for the
 * trigger in this institution, validates the stored config, performs the
 * allowed actions and writes a WorkflowExecution row per workflow.
 *
 * PHASE 9 (WP-3b) — RLS rewiring: `dbc` (additive, optional last parameter)
 * propagates the transaction-scoped tenant GUC; callers inside a
 * withUserTransaction pass their transaction client, all other call sites
 * keep the shared-client default (behaviour identical).
 */
export async function fireWorkflowTrigger(
  institutionId: string,
  trigger: WorkflowTriggerKey,
  entityType: string,
  entityId: string,
  snapshot: AnyRecord,
  dbc: Prisma.TransactionClient = db,
): Promise<WorkflowRunResult> {
  const result: WorkflowRunResult = { trigger, runs: [] }
  if (!isWorkflowTrigger(trigger)) return result

  const definitions = await dbc.workflowDefinition.findMany({
    where: { institutionId, trigger, enabled: true },
  })
  if (definitions.length === 0) return result

  for (const def of definitions) {
    const spec = workflowTriggerSpec(def.trigger)
    const actions: string[] = []
    let failed: string | null = null

    if (!spec) {
      failed = "unknown trigger spec"
    }
    const validation = spec ? validateConfig(spec, def.config) : null
    if (spec && validation && !validation.ok) failed = validation.error
    const config = validation?.ok ? validation.config : {}

    if (!failed) {
      try {
        const cfg = config as AnyRecord
        if (trigger === "LEAD_CREATED") {
          if (cfg.assignRoundRobin === true) {
            const counsellorId = await pickRoundRobinCounsellor(institutionId, dbc)
            if (counsellorId) {
              await dbc.cRMLead.update({
                where: { id: entityId },
                data: { assignedToUserId: counsellorId, assignedAt: new Date() },
              })
              await dbc.leadActivity.create({
                data: {
                  institutionId,
                  leadId: entityId,
                  type: "ASSIGNMENT",
                  content: `Auto-assigned by workflow (round-robin)`,
                },
              })
              actions.push("assign_lead_round_robin")
            } else {
              actions.push("assign_lead_round_robin:skipped(no active counsellors)")
            }
          }
          if (cfg.createFollowUpTask === true) {
            const lead = await dbc.cRMLead.findUnique({
              where: { id: entityId },
              select: { assignedToUserId: true, fullName: true },
            })
            const taskId = await createAutomationTask(institutionId, {
              title: `Follow up with ${lead?.fullName ?? "new enquiry"}`,
              description: `Automation (workflow ${def.id}) — first contact with new enquiry.`,
              assignedToUserId: lead?.assignedToUserId ?? null,
              dueInDays: Number(cfg.followUpDueInDays ?? 2),
              priority: "HIGH",
              relatedLeadId: entityId,
            }, dbc)
            actions.push(`create_follow_up_task:${taskId}`)
          }
        } else if (trigger === "APPLICATION_SUBMITTED") {
          const app = await dbc.admissionApplication.findUnique({
            where: { id: entityId },
            select: { applicationNumber: true, counsellorUserId: true, studentUserId: true },
          })
          if (cfg.notifyCounsellor === true && app?.counsellorUserId) {
            const nid = await recordInPlatformNotification(institutionId, {
              subject: `Application ${app.applicationNumber} submitted`,
              body: `Admission application ${app.applicationNumber} was submitted and awaits review.`,
              recipientUserId: app.counsellorUserId,
            }, dbc)
            actions.push(`notify_counsellor:${nid}`)
          }
          if (cfg.createReviewTask === true) {
            const taskId = await createAutomationTask(institutionId, {
              title: `Review application ${app?.applicationNumber ?? entityId}`,
              description: `Automation (workflow ${def.id}) — review the submitted application.`,
              assignedToUserId: app?.counsellorUserId ?? null,
              dueInDays: Number(cfg.reviewDueInDays ?? 3),
              priority: "HIGH",
              relatedApplicationId: entityId,
              relatedStudentUserId: app?.studentUserId ?? null,
            }, dbc)
            actions.push(`create_review_task:${taskId}`)
          }
        } else if (trigger === "DOCUMENT_MISSING") {
          const app = await dbc.admissionApplication.findUnique({
            where: { id: entityId },
            select: { applicationNumber: true, counsellorUserId: true, studentUserId: true },
          })
          if (cfg.createReminderTask === true) {
            const taskId = await createAutomationTask(institutionId, {
              title: `Collect missing documents — ${app?.applicationNumber ?? entityId}`,
              description: `Automation (workflow ${def.id}) — application flagged DOCUMENTS_REQUIRED.`,
              assignedToUserId: app?.counsellorUserId ?? null,
              dueInDays: Number(cfg.reminderDueInDays ?? 2),
              priority: "URGENT",
              relatedApplicationId: entityId,
              relatedStudentUserId: app?.studentUserId ?? null,
            }, dbc)
            actions.push(`create_reminder_task:${taskId}`)
          }
        } else if (trigger === "ADMISSION_OFFERED") {
          const app = await dbc.admissionApplication.findUnique({
            where: { id: entityId },
            select: { applicationNumber: true, leadId: true, counsellorUserId: true, studentUserId: true },
          })
          if (cfg.syncLeadStage === true && app?.leadId) {
            const lead = await dbc.cRMLead.findUnique({
              where: { id: app.leadId },
              select: { stage: true },
            })
            if (lead && lead.stage !== "ADMISSION_OFFERED" && lead.stage !== "ENROLLED") {
              await dbc.cRMLead.update({ where: { id: app.leadId }, data: { stage: "ADMISSION_OFFERED" } })
              await dbc.leadActivity.create({
                data: {
                  institutionId,
                  leadId: app.leadId,
                  type: "STATUS_CHANGE",
                  content: `Stage: ${lead.stage} → ADMISSION_OFFERED (workflow sync after offer for ${app.applicationNumber})`,
                },
              })
              actions.push(`sync_lead_stage:${app.leadId}`)
            }
          }
          if (cfg.createEnrolmentTask === true) {
            const taskId = await createAutomationTask(institutionId, {
              title: `Complete enrolment — ${app?.applicationNumber ?? entityId}`,
              description: `Automation (workflow ${def.id}) — offer recorded; guide the student to enrolment.`,
              assignedToUserId: app?.counsellorUserId ?? null,
              dueInDays: Number(cfg.enrolmentDueInDays ?? 5),
              priority: "MEDIUM",
              relatedApplicationId: entityId,
              relatedStudentUserId: app?.studentUserId ?? null,
            }, dbc)
            actions.push(`create_enrolment_task:${taskId}`)
          }
        } else if (trigger === "APPOINTMENT_APPROACHING") {
          // Executed only via runAppointmentSweeps — direct firing is a no-op.
          actions.push("appointment_approaching:handled_by_sweep")
        }
      } catch (e) {
        failed = e instanceof Error ? e.message : "action failed"
      }
    }

    await dbc.workflowExecution.create({
      data: {
        institutionId,
        workflowId: def.id,
        trigger,
        status: failed ? "FAILED" : actions.length === 0 ? "SKIPPED" : "EXECUTED",
        entityType,
        entityId,
        inputSnapshot: JSON.stringify(snapshot).slice(0, 8000),
        outputActions: JSON.stringify({ actions }).slice(0, 8000),
        error: failed,
        actorUserId: null,
      },
    })
    await dbc.workflowDefinition.update({
      where: { id: def.id },
      data: { lastTriggeredAt: new Date() },
    })

    result.runs.push({
      workflowId: def.id,
      status: failed ? "FAILED" : actions.length === 0 ? "SKIPPED" : "EXECUTED",
      actions,
      error: failed ?? undefined,
    })
  }

  await logTenantAudit({
    institutionId,
    actorUserId: null,
    action: "WORKFLOW_TRIGGERED",
    entityType: "WorkflowDefinition",
    newValue: { trigger, runs: result.runs.length },
  }, dbc).catch(() => null)

  return result
}

/**
 * Sweep: find CONFIRMED appointments starting within each enabled
 * APPOINTMENT_APPROACHING workflow's reminder window and record counsellor
 * (+ optional student) reminders. Dedup via WorkflowExecution rows — an
 * appointment is reminded at most once per 20 hours.
 */
export async function runAppointmentSweeps(institutionId: string, dbc: Prisma.TransactionClient = db) {
  const definitions = await dbc.workflowDefinition.findMany({
    where: { institutionId, trigger: "APPOINTMENT_APPROACHING", enabled: true },
  })
  const results: Array<{ appointmentId: string; reminded: boolean; note: string }> = []

  for (const def of definitions) {
    const spec = workflowTriggerSpec("APPOINTMENT_APPROACHING")
    if (!spec) continue
    const validation = validateConfig(spec, def.config)
    if (!validation.ok) continue
    const cfg = validation.config as { reminderHoursBefore?: number; notifyStudent?: boolean }
    const hours = Math.max(1, Math.min(168, Number(cfg.reminderHoursBefore ?? 24)))
    const now = new Date()
    const until = new Date(now.getTime() + hours * 3600_000)

    const appointments = await dbc.counsellingAppointment.findMany({
      where: {
        institutionId,
        status: "CONFIRMED",
        scheduledStart: { gte: now, lte: until },
      },
      select: {
        id: true,
        title: true,
        scheduledStart: true,
        counsellorUserId: true,
        studentUserId: true,
      },
      take: 100,
    })

    for (const appt of appointments) {
      // dedup: reminded within the last 20h?
      const recent = await dbc.workflowExecution.findFirst({
        where: {
          workflowId: def.id,
          entityId: appt.id,
          trigger: "APPOINTMENT_APPROACHING",
          status: "EXECUTED",
          executedAt: { gte: new Date(now.getTime() - 20 * 3600_000) },
        },
        select: { id: true },
      })
      if (recent) {
        results.push({ appointmentId: appt.id, reminded: false, note: "already reminded within 20h" })
        continue
      }

      const actions: string[] = []
      let error: string | null = null
      try {
        const nid = await recordInPlatformNotification(institutionId, {
          subject: `Upcoming appointment: ${appt.title}`,
          body: `Appointment "${appt.title}" starts at ${appt.scheduledStart.toISOString()} (${hours}h window reminder).`,
          recipientUserId: appt.counsellorUserId,
        }, dbc)
        actions.push(`notify_counsellor:${nid}`)
        if (cfg.notifyStudent === true && appt.studentUserId) {
          const student = await dbc.user.findUnique({
            where: { id: appt.studentUserId },
            select: { email: true },
          })
          const sid = await recordInPlatformNotification(institutionId, {
            subject: `Upcoming appointment: ${appt.title}`,
            body: `Your counselling appointment "${appt.title}" starts at ${appt.scheduledStart.toISOString()}.`,
            recipientUserId: appt.studentUserId,
            recipientEmail: student?.email ?? null,
          }, dbc)
          actions.push(`notify_student:${sid}`)
        }
        await dbc.workflowDefinition.update({
          where: { id: def.id },
          data: { lastTriggeredAt: new Date() },
        })
      } catch (e) {
        error = e instanceof Error ? e.message : "sweep action failed"
      }

      await dbc.workflowExecution.create({
        data: {
          institutionId,
          workflowId: def.id,
          trigger: "APPOINTMENT_APPROACHING",
          status: error ? "FAILED" : "EXECUTED",
          entityType: "CounsellingAppointment",
          entityId: appt.id,
          inputSnapshot: JSON.stringify({ appointmentId: appt.id, windowHours: hours }),
          outputActions: JSON.stringify({ actions }),
          error,
          actorUserId: null,
        },
      })
      results.push({ appointmentId: appt.id, reminded: !error, note: error ?? "reminder recorded" })
    }
  }

  return results
}

// ---- Definition management (guarded callers only) ----------------------------------

export async function listWorkflowDefinitions(institutionId: string, dbc: Prisma.TransactionClient = db) {
  const rows = await dbc.workflowDefinition.findMany({
    where: { institutionId },
    orderBy: [{ trigger: "asc" }],
  })
  const byTrigger = new Map(rows.map((r) => [r.trigger, r]))
  return WORKFLOW_TRIGGERS.map((spec) => {
    const row = byTrigger.get(spec.key)
    let config: AnyRecord = { ...spec.configDefaults }
    if (row) {
      const v = validateConfig(spec, row.config)
      if (v.ok) config = v.config
    }
    return {
      spec,
      definition: row
        ? {
            id: row.id,
            trigger: row.trigger,
            name: row.name,
            enabled: row.enabled,
            config,
            lastTriggeredAt: row.lastTriggeredAt,
            updatedAt: row.updatedAt,
          }
        : null,
    }
  })
}

/** Validate + persist one workflow definition (upsert by trigger). */
export async function saveWorkflowDefinition(
  institutionId: string,
  trigger: WorkflowTriggerKey,
  input: { name: string; enabled: boolean; config: AnyRecord },
  actorUserId: string,
  dbc: Prisma.TransactionClient = db,
): Promise<{ ok: true } | { ok: false; error: string }> {
  const spec = workflowTriggerSpec(trigger)
  if (!spec) return { ok: false, error: "Unknown trigger" }

  // validate config against the FIXED schema (unknown keys dropped)
  const synthetic = validateConfig(spec, JSON.stringify(input.config ?? {}))
  if (!synthetic.ok) return { ok: false, error: synthetic.error }
  const mergedConfig = { ...spec.configDefaults, ...synthetic.config }

  const existing = await dbc.workflowDefinition.findUnique({
    where: { institutionId_trigger: { institutionId, trigger } },
  })

  if (existing) {
    await dbc.workflowDefinition.update({
      where: { id: existing.id },
      data: {
        name: input.name.slice(0, 120),
        enabled: input.enabled === true,
        config: JSON.stringify(mergedConfig),
      },
    })
  } else {
    await dbc.workflowDefinition.create({
      data: {
        institutionId,
        trigger,
        name: input.name.slice(0, 120),
        enabled: input.enabled === true,
        config: JSON.stringify(mergedConfig),
      },
    })
  }

  await logTenantAudit({
    institutionId,
    actorUserId,
    action: "WORKFLOW_CONFIGURED",
    entityType: "WorkflowDefinition",
    entityId: trigger,
    oldValue: existing ? { enabled: existing.enabled, config: existing.config } : null,
    newValue: { trigger, enabled: input.enabled === true, config: JSON.stringify(mergedConfig) },
  }, dbc)

  return { ok: true }
}
