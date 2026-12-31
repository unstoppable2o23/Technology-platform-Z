import type { Metadata } from "next"
import { PlansView } from "@/components/super-admin/plans-view"

export const metadata: Metadata = {
  title: "Subscription Plans — EduCompass",
  description: "Create, price and manage the commercial subscription plans of the EduCompass platform.",
  robots: { index: false, follow: false },
}

export default function SuperAdminPlansPage() {
  return <PlansView />
}
