// Phase 8 — Super Admin Production Health page (§16).
// The super-admin layout performs the server-side Super Admin check; this page
// renders the client view that consumes /api/super-admin/system-health.
import { SystemHealthView } from "@/components/super-admin/p8-views"

export const metadata = { title: "Production Health — EduCompass Platform Admin" }

export default function SystemHealthPage() {
  return <SystemHealthView />
}
