import type { Metadata } from "next"
import { guardOperationsPage } from "@/components/institution/operations-guard"
import { AppointmentsView } from "@/components/institution/crm/appointments-view"

export const metadata: Metadata = { title: "Appointments — EduCompass", robots: { index: false, follow: false } }

export default async function InstitutionAppointmentsPage() {
  const guard = await guardOperationsPage(["crm_manage_all", "crm_manage_assigned", "view_all_students", "view_assigned_students", "self_profile"])
  if (!guard.ok) return guard.denial
  return <AppointmentsView />
}
