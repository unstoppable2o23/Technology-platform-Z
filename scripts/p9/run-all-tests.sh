#!/usr/bin/env bash
# ============================================================================
# Phase 9 — Production QA runner (Step 9)
# ============================================================================
# Executes EVERY automated suite shipped with EduCompass against the pinned
# Phase 9 dev database, then (optionally) the embedded-postgres RLS suite and
# the live-server HTTP suites. Prints one summary table with REAL executed
# counts — nothing is simulated.
#
# Usage:
#   DATABASE_URL=file:$PWD/db/dev-p9.db npx tsx scripts/p9/run-all-tests.sh        # DB-level battery
#   WITH_RLS=1 DATABASE_URL=... scripts/p9/run-all-tests.sh                        # + embedded-postgres RLS suite
#   WITH_HTTP=1 BASE_URL=http://localhost:3000 DATABASE_URL=... scripts/p9/run-all-tests.sh   # + HTTP suites against a LIVE server
# ============================================================================
set -u

cd "$(dirname "$0")/../.." || exit 1
ROOT="$PWD"

# --- pin the database (the sandbox shell may export a conflicting URL) -------
if [ -z "${DATABASE_URL:-}" ]; then
  if [ -f "$ROOT/db/dev-p9.db" ]; then
    export DATABASE_URL="file:$ROOT/db/dev-p9.db"
  else
    export DATABASE_URL="file:$ROOT/db/dev-wp.db"
  fi
fi
echo "Phase 9 QA battery — DATABASE_URL=$DATABASE_URL"
echo

declare -a NAMES=() RESULTS=() TIMES=()

run_suite() {
  local name="$1" script="$2"
  local start end
  start=$(date +%s)
  local out
  out=$(npx tsx "$script" 2>&1)
  local status
  status=$(echo "$out" | grep -Eo "[0-9]+ passed[^0-9]*[0-9]* failed|PASS [0-9]+ / FAIL [0-9]+|RESULT: [0-9]+ passed, [0-9]+ failed" | tail -1)
  if echo "$out" | grep -qiE "SUITE ERROR|crashed"; then status="$status (SUITE ERROR — see below)"; fi
  end=$(date +%s)
  NAMES+=("$name"); RESULTS+=("${status:-NO RESULT PARSED}"); TIMES+=("$((end-start))s")
  echo "--- $name ($script) -> $status"
  if echo "$out" | grep -qiE "SUITE ERROR"; then echo "$out" | tail -5; fi
}

# ---- Phase 2–8 regression suites -------------------------------------------
run_suite "Phase 2 tenancy attack matrix"   "scripts/test-phase2-tenancy.ts"
run_suite "Phase 5 billing lifecycle"       "scripts/test-phase5-billing.ts"
run_suite "Phase 8 job queue"               "scripts/p8/test-phase8-jobs.ts"
run_suite "Phase 8 security"                "scripts/p8/test-phase8-security.ts"

# ---- Phase 9 suites ----------------------------------------------------------
run_suite "Phase 9 storage + env"           "scripts/p9/test-phase9-storage.ts"
run_suite "Phase 9 communications"          "scripts/p9/test-phase9-communications.ts"
run_suite "Phase 9 security completion"     "scripts/p9/test-phase9-security.ts"
run_suite "Phase 9 subscriptions"           "scripts/p9/test-phase9-subscriptions.ts"
run_suite "Phase 9 onboarding"              "scripts/p9/test-phase9-onboarding.ts"
run_suite "Phase 9 bulk imports"            "scripts/p9/test-phase9-imports.ts"

# ---- Optional: embedded-postgres RLS suite -----------------------------------
if [ "${WITH_RLS:-0}" = "1" ]; then
  run_suite "Phase 9 RLS (embedded postgres)" "scripts/p9/test-phase9-rls.ts"
fi

# ---- Optional: HTTP suites against a live server ------------------------------
if [ "${WITH_HTTP:-0}" = "1" ] && [ -n "${BASE_URL:-}" ]; then
  run_suite "Phase 9 security headers (HTTP)" "scripts/p9/test-phase9-security-headers.ts"
fi

# ---- TypeScript gate ----------------------------------------------------------
echo "--- TypeScript gate"
TSC_OUT=$(npx tsc --noEmit 2>&1)
TSC_COUNT=$(echo "$TSC_OUT" | grep -cE "error TS" || true)
NAMES+=("tsc --noEmit"); RESULTS+=("$TSC_COUNT errors"); TIMES+=("-")

# ---- Summary -------------------------------------------------------------------
echo
echo "==================================================================="
echo " PHASE 9 QA BATTERY — REAL RESULTS"
echo "==================================================================="
total_pass=0; total_fail=0
for i in "${!NAMES[@]}"; do
  printf "%-42s %10s   %8s\n" "${NAMES[$i]}" "${RESULTS[$i]}" "${TIMES[$i]}"
done
echo "==================================================================="
echo "TypeScript errors: $TSC_COUNT (target 0)"
echo "Suites executed: ${#NAMES[@]}"
