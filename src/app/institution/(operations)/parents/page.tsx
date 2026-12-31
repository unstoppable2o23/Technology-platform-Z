import type { Metadata } from "next"
import { guardOperationsPage } from "@/components/institution/operations-guard"
import { ParentsView } from "@/components/institution/crm/parents-view"

export const metadata: Metadata = { title: "Parents — EduCompass", robots: { index: false, follow: false } }

export default async function InstitutionParentsPage() {
  const guard = await guardOperationsPage(["parent_links_manage"])
  if (!guard.ok) return guard.denial
  return <ParentsView />
}
