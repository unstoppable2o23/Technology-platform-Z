import type { Metadata } from "next"
import { guardOperationsPage } from "@/components/institution/operations-guard"
import { LifecycleView } from "@/components/institution/crm/lifecycle-view"

export const metadata: Metadata = { title: "Student Lifecycle — EduCompass", robots: { index: false, follow: false } }

export default async function InstitutionLifecyclePage() {
  const guard = await guardOperationsPage(["view_all_students"])
  if (!guard.ok) return guard.denial
  return <LifecycleView />
}
