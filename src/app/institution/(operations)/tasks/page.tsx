import type { Metadata } from "next"
import { guardOperationsPage } from "@/components/institution/operations-guard"
import { TasksView } from "@/components/institution/crm/tasks-view"

export const metadata: Metadata = { title: "Tasks — EduCompass", robots: { index: false, follow: false } }

export default async function InstitutionTasksPage() {
  const guard = await guardOperationsPage(["tasks_manage", "crm_manage_all", "crm_manage_assigned", "self_profile"])
  if (!guard.ok) return guard.denial
  return <TasksView />
}
