import type { Metadata } from "next"
import { RevenueView } from "@/components/super-admin/revenue-view"

export const metadata: Metadata = {
  title: "Revenue — EduCompass",
  description: "Subscription revenue, recurring revenue projections, plan distribution and the renewal pipeline.",
  robots: { index: false, follow: false },
}

export default function SuperAdminRevenuePage() {
  return <RevenueView />
}
