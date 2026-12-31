import type { Metadata } from "next"
import { guardOperationsPage } from "@/components/institution/operations-guard"
import { AnalyticsView } from "@/components/institution/crm/analytics-view"

export const metadata: Metadata = { title: "Analytics — EduCompass", robots: { index: false, follow: false } }

export default async function InstitutionAnalyticsPage() {
  const guard = await guardOperationsPage(["view_institution_analytics"])
  if (!guard.ok) return guard.denial
  return <AnalyticsView />
}
