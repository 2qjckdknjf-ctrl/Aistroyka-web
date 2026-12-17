#!/usr/bin/env bash
# Disposable emulator only. Preserve native PNG bytes; never resize or synthesize UI.
set -euo pipefail

artifact_dir="${GITHUB_WORKSPACE:?}/artifacts/android-native-preview-api36"
mkdir -p "$artifact_dir"
actual_api="$(adb shell getprop ro.build.version.sdk | tr -d '\r')"
if [[ "$actual_api" != "36" ]]; then
  echo "Expected API 36; emulator reported $actual_api" >&2
  exit 1
fi
# Configure the emulator before rendering; captured images are never resized.
adb shell settings put system accelerometer_rotation 0
adb shell settings put system user_rotation 0
adb shell wm size 1080x1920
adb shell wm density 420
printf '%s\n' "$actual_api" > "$artifact_dir/api-level.txt"
adb shell wm size > "$artifact_dir/display-size.txt"
adb shell wm density > "$artifact_dir/display-density.txt"

set +e
(
  cd android
  # Keep the original suite intact. Capture-only classes run below so Gradle's
  # connected-test cleanup cannot remove their PNGs before adb pull.
  ./gradlew :AiStroykaWorker:connectedDebugAndroidTest :AiStroykaManager:connectedDebugAndroidTest :AiStroykaCustomer:connectedDebugAndroidTest \
    -Pandroid.testInstrumentationRunnerArguments.notClass=ai.aistroyka.worker.WorkerPreviewCaptureInstrumentedTest,ai.aistroyka.manager.ManagerPreviewCaptureInstrumentedTest,ai.aistroyka.customer.CustomerPreviewCaptureInstrumentedTest \
    --continue --stacktrace
)
tests_status=$?
set -e

capture_status=0
set +e
(
  cd android
  ./gradlew :AiStroykaWorker:installDebug :AiStroykaWorker:installDebugAndroidTest \
    :AiStroykaManager:installDebug :AiStroykaManager:installDebugAndroidTest \
    :AiStroykaCustomer:installDebug :AiStroykaCustomer:installDebugAndroidTest --continue --stacktrace
)
install_status=$?
set -e
if [[ "$install_status" != "0" ]]; then capture_status=1; fi

for Role in Worker Manager Customer; do
  role="$(printf '%s' "$Role" | tr '[:upper:]' '[:lower:]')"
  mkdir -p "$artifact_dir/$role"
  # The test runner invokes only real Compose fixture code; no credentials or API.
  set +e
  adb shell am instrument -w -e class "ai.aistroyka.$role.${Role}PreviewCaptureInstrumentedTest" \
    "ai.aistroyka.$role.test/androidx.test.runner.AndroidJUnitRunner" > "$artifact_dir/$role/capture-instrumentation.log" 2>&1
  instrumentation_status=$?
  set -e
  cat "$artifact_dir/$role/capture-instrumentation.log"
  if [[ "$instrumentation_status" != "0" ]] || \
     ! tr -d '\r' < "$artifact_dir/$role/capture-instrumentation.log" | grep -Fxq 'OK (1 test)'; then
    capture_status=1
  fi
  adb pull "/sdcard/Android/data/ai.aistroyka.$role/files/release-preview/." "$artifact_dir/$role/" || capture_status=1
done

# Record native dimensions and SHA-256. Missing, malformed or resized captures fail.
set +e
python3 - "$artifact_dir" <<'PY'
import hashlib
import json
import os
from pathlib import Path
import struct
import sys

root = Path(sys.argv[1])
expected = {f'{role}/{role}-{suffix}.png'
            for role in ('worker', 'manager', 'customer')
            for suffix in ('01-login-en', '02-home-en')}
expected |= {f'{role}/{role}-03-home-actions-en.png' for role in ('worker', 'manager')}
found = {p.relative_to(root).as_posix() for p in root.rglob('*.png')}
entries = []
errors = []
if found != expected:
    errors.append({'missing': sorted(expected - found), 'unexpected': sorted(found - expected)})
for relative in sorted(found):
    data = (root / relative).read_bytes()
    if len(data) < 33 or data[:8] != b'\x89PNG\r\n\x1a\n' or data[12:16] != b'IHDR':
        errors.append({'path': relative, 'error': 'invalid PNG header'})
        continue
    width, height = struct.unpack('>II', data[16:24])
    if (width, height) != (1080, 1920):
        errors.append({'path': relative, 'error': f'unexpected native dimensions {width}x{height}'})
    entries.append({'path': relative, 'bytes': len(data), 'width': width, 'height': height,
                    'sha256': hashlib.sha256(data).hexdigest()})
manifest = {
    'source_sha': os.environ.get('GITHUB_SHA'),
    'run_id': os.environ.get('GITHUB_RUN_ID'),
    'run_attempt': os.environ.get('GITHUB_RUN_ATTEMPT'),
    'api_level': 36,
    'locale': 'en',
    'capture_method': 'Android UiAutomation.takeScreenshot; unmodified PNG',
    'scope': 'production composables and production Scaffold/navigation shells with synthetic state; callbacks do not call APIs',
    'limitations': ['not backend E2E', 'fixture data and callbacks, not a real authenticated session',
                    'visual acceptance required', 'not signed store binaries', 'not store-ready by capture success alone'],
    'expected_files': 8,
    'files': entries,
    'errors': errors,
    'complete': not errors,
}
(root / 'manifest.json').write_text(json.dumps(manifest, indent=2) + '\n')
print(json.dumps({'captured': len(entries), 'expected': 8, 'complete': not errors, 'errors': errors}))
sys.exit(1 if errors else 0)
PY
manifest_status=$?
set -e

if [[ "$tests_status" != "0" ]]; then exit "$tests_status"; fi
if [[ "$capture_status" != "0" ]]; then exit "$capture_status"; fi
exit "$manifest_status"
