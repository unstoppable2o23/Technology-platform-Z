import type { Metadata } from "next"
import { guardOperationsPage } from "@/components/institution/operations-guard"
import { WorkflowsView } from "@/components/institution/crm/workflows-view"

export const metadata: Metadata = { title: "Workflows — EduCompass", robots: { index: false, follow: false } }

export default async function InstitutionWorkflowsPage() {
  const guard = await guardOperationsPage(["workflow_manage"])
  if (!guard.ok) return guard.denial
  return <WorkflowsView />
}
