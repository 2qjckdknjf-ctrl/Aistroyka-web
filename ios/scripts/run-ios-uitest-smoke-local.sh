#!/usr/bin/env bash
# Run the same Worker + Manager + Customer UITest smoke targets as CI (login surface), using a picked Simulator.
# Requires macOS + Xcode; use your normal signing setup (Development Team in the project).
# Optional: CI_SIGNING_HACK=1 to pass ad-hoc simulator flags (matches GitHub Actions).
set -euo pipefail

SCRIPT_DIR="$(cd "$(dirname "${BASH_SOURCE[0]}")" && pwd)"
IOS_ROOT="$(cd "$SCRIPT_DIR/.." && pwd)"
UDID="$("$SCRIPT_DIR/ci-pick-iphone-simulator-udid.sh")"
DEST="id=$UDID"
echo "Using destination $DEST"

SIGN=()
if [[ "${CI_SIGNING_HACK:-}" == "1" ]]; then
  SIGN=(CODE_SIGN_IDENTITY=- CODE_SIGNING_REQUIRED=NO)
fi

ensure_simulator_ready() {
  xcrun simctl boot "$UDID" >/dev/null 2>&1 || true
  # Block until SpringBoard is ready (reduces SBMainWorkspace Busy / preflight failures).
  xcrun simctl bootstatus "$UDID" -b >/dev/null 2>&1 || true
  sleep 2
}

run_smoke_test() {
  local project="$1"
  local scheme="$2"
  local test_target="$3"

  # Under `set -u`, empty arrays must expand safely.
  xcodebuild test \
    -project "$project" \
    -scheme "$scheme" \
    -destination "$DEST" \
    -parallel-testing-enabled NO \
    -maximum-parallel-testing-workers 1 \
    -only-testing:"$test_target" \
    ${SIGN[@]+"${SIGN[@]}"}
}

run_smoke_with_retry() {
  local label="$1"
  local project="$2"
  local scheme="$3"
  local test_target="$4"

  ensure_simulator_ready
  if run_smoke_test "$project" "$scheme" "$test_target"; then
    return 0
  fi
  echo "$label smoke failed; rebooting simulator and retrying once..."
  xcrun simctl shutdown "$UDID" >/dev/null 2>&1 || true
  sleep 2
  ensure_simulator_ready
  run_smoke_test "$project" "$scheme" "$test_target"
}

ensure_simulator_ready

run_smoke_with_retry \
  "Worker" \
  "$IOS_ROOT/AiStroykaWorker/AiStroykaWorker.xcodeproj" \
  "AiStroykaWorker" \
  "AiStroykaWorkerUITests/WorkerSmokeUITests/testLoginScreen_reachableWithPilotIdentifiers"

# Cool-down between apps: sequential installs collide with Busy preflight otherwise.
xcrun simctl terminate "$UDID" ai.aistroyka.worker >/dev/null 2>&1 || true
sleep 3
ensure_simulator_ready

run_smoke_with_retry \
  "Manager" \
  "$IOS_ROOT/AiStroykaManager/AiStroykaManager.xcodeproj" \
  "AiStroykaManager" \
  "AiStroykaManagerUITests/ManagerSmokeUITests/testLoginScreen_reachableWithPilotIdentifiers"

xcrun simctl terminate "$UDID" ai.aistroyka.manager >/dev/null 2>&1 || true
sleep 3
ensure_simulator_ready

run_smoke_with_retry \
  "Customer" \
  "$IOS_ROOT/AiStroykaCustomer/AiStroykaCustomer.xcodeproj" \
  "AiStroykaCustomer" \
  "AiStroykaCustomerUITests/CustomerSmokeUITests/testLoginScreen_reachableWithPilotIdentifiers"

echo "OK — Worker, Manager, and Customer UITest smoke passed."
