import type { Metadata } from "next"
import { guardOperationsPage } from "@/components/institution/operations-guard"
import { CrmLeadsView } from "@/components/institution/crm/crm-leads-view"

export const metadata: Metadata = {
  title: "Education CRM — EduCompass",
  robots: { index: false, follow: false },
}

export default async function InstitutionCrmPage() {
  const guard = await guardOperationsPage(["crm_manage_all", "crm_manage_assigned"])
  if (!guard.ok) return guard.denial
  return <CrmLeadsView />
}
