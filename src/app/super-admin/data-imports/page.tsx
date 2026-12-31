import { DataImportsOverviewView } from "./overview-view"

export const metadata = { title: "Data Imports — Platform Admin" }

/**
 * Super Admin > Data imports — read-only platform aggregates (counts only).
 * Access is enforced by the /super-admin layout (platform Super Admin check
 * on every request) AND independently by the overview API (requireSuperAdmin).
 */
export default function SuperAdminDataImportsPage() {
  return <DataImportsOverviewView />
}
