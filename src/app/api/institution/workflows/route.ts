// ============================================================================
// PHASE 6 — Workflow automation management
// GET  /api/institution/workflows — the FIXED catalogue + per-institution state
// PUT  /api/institution/workflows — enable/disable + validated config
// ============================================================================

import { NextResponse } from "next/server"
import { db } from "@/lib/db"
import { crmErrorResponse, paginationParams } from "@/lib/crm/api"
import { requireWorkflowsAccess } from "@/lib/crm/access"
import { listWorkflowDefinitions, saveWorkflowDefinition } from "@/lib/crm/workflows"
import { isWorkflowTrigger, type WorkflowTriggerKey } from "@/lib/crm/constants"
import { z } from "zod"

export const dynamic = "force-dynamic"

export async function GET(req: Request) {
  try {
    const access = await requireWorkflowsAccess()
    const url = new URL(req.url)
    const { skip, take } = paginationParams(url)

    const catalog = await listWorkflowDefinitions(access.institution.id)

    const [executions, total] = await Promise.all([
      db.workflowExecution.findMany({
        where: { institutionId: access.institution.id },
        orderBy: { executedAt: "desc" },
        skip,
        take,
      }),
      db.workflowExecution.count({ where: { institutionId: access.institution.id } }),
    ])

    return NextResponse.json({ catalog, executions })
  } catch (e) {
    return crmErrorResponse(e)
  }
}

const schema = z.object({
  trigger: z.string().min(1),
  name: z.string().min(1).max(120),
  enabled: z.boolean(),
  config: z.record(z.string(), z.unknown()).default({}),
})

export async function PUT(req: Request) {
  try {
    const access = await requireWorkflowsAccess()

    const body = schema.parse(await req.json())
    if (!isWorkflowTrigger(body.trigger)) {
      return NextResponse.json({ error: "VALIDATION", message: "Unknown trigger — the catalogue is fixed by the platform" }, { status: 400 })
    }

    const result = await saveWorkflowDefinition(
      access.institution.id,
      body.trigger as WorkflowTriggerKey,
      { name: body.name, enabled: body.enabled, config: body.config },
      access.user.id,
    )
    if (!result.ok) {
      return NextResponse.json({ error: "VALIDATION", message: result.error }, { status: 400 })
    }

    return NextResponse.json({ saved: true, trigger: body.trigger })
  } catch (e) {
    return crmErrorResponse(e)
  }
}
