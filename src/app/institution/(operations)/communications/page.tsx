import type { Metadata } from "next"
import { guardOperationsPage } from "@/components/institution/operations-guard"
import { CommunicationsView } from "@/components/institution/crm/communications-view"

export const metadata: Metadata = { title: "Communications — EduCompass", robots: { index: false, follow: false } }

export default async function InstitutionCommunicationsPage() {
  const guard = await guardOperationsPage(["communications_send"])
  if (!guard.ok) return guard.denial
  return <CommunicationsView />
}
