import type { Metadata } from "next"
import { CrmMetricsView } from "@/components/super-admin/crm-metrics-view"

export const metadata: Metadata = {
  title: "CRM Adoption — EduCompass",
  description: "Platform-level education CRM adoption metrics (aggregates only).",
  robots: { index: false, follow: false },
}

export default function SuperAdminCrmMetricsPage() {
  return <CrmMetricsView />
}
