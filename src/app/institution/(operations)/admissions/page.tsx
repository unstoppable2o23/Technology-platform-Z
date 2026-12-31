import type { Metadata } from "next"
import { guardOperationsPage } from "@/components/institution/operations-guard"
import { AdmissionsView } from "@/components/institution/crm/admissions-view"

export const metadata: Metadata = {
  title: "Admissions — EduCompass",
  robots: { index: false, follow: false },
}

export default async function InstitutionAdmissionsPage() {
  const guard = await guardOperationsPage(["admissions_manage_all", "admissions_view_assigned"])
  if (!guard.ok) return guard.denial
  return <AdmissionsView />
}
