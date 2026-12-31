// ============================================================================
// Phase 8 — job runner CLI: process due jobs once, print a JSON summary.
// Schedule with a real scheduler, e.g. every 5 minutes:
//   */5 * * * *  cd /app && npx tsx scripts/jobs-tick.ts >> /var/log/jobs.log 2>&1
// (On Vercel, prefer POST /api/jobs/tick from Vercel Cron or an external
// scheduler with the JOBS_TICK_SECRET header.)
// ============================================================================
import { runDueJobs, listRegisteredHandlers } from "../src/lib/jobs/runner"
import "../src/lib/jobs/handlers"

async function main() {
  const limit = Number(process.argv[2] || 10)
  const summary = await runDueJobs({ limit: Number.isFinite(limit) ? limit : 10 })
  console.log(JSON.stringify({ registered: listRegisteredHandlers(), summary }, null, 2))
  process.exit(0)
}

main().catch((e) => {
  console.error(JSON.stringify({ event: "jobs_tick_error", error: e instanceof Error ? e.message : String(e) }))
  process.exit(1)
})
