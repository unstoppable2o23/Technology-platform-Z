import { InstitutionDetailView } from "@/components/super-admin/institution-detail-view"

export default async function SuperAdminInstitutionDetailPage({
  params,
}: {
  params: Promise<{ id: string }>
}) {
  const { id } = await params
  return <InstitutionDetailView id={id} />
}
