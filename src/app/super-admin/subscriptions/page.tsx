import type { Metadata } from "next"
import { SubscriptionsView } from "@/components/super-admin/subscriptions-view"

export const metadata: Metadata = {
  title: "Institution Subscriptions — EduCompass",
  description: "Assign plans, manage upgrades, renewals, discounts and lifecycle of institution subscriptions.",
  robots: { index: false, follow: false },
}

export default function SuperAdminSubscriptionsPage() {
  return <SubscriptionsView />
}
