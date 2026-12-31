import type { Metadata } from "next"
import { BillingView } from "@/components/institution/billing-view"

export const metadata: Metadata = {
  title: "Billing & Plan — EduCompass",
  description: "Your institution's subscription, usage against plan limits, invoices and payment history.",
  robots: { index: false, follow: false },
}

export default function InstitutionBillingPage() {
  return <BillingView />
}
