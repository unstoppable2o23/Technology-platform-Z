import type { Metadata } from "next"
import { guardOperationsPage } from "@/components/institution/operations-guard"
import { DocumentsView } from "@/components/institution/crm/documents-view"

export const metadata: Metadata = { title: "Documents — EduCompass", robots: { index: false, follow: false } }

export default async function InstitutionDocumentsPage() {
  const guard = await guardOperationsPage(["documents_verify", "admissions_manage_all", "crm_manage_all", "crm_manage_assigned"])
  if (!guard.ok) return guard.denial
  return <DocumentsView />
}
