#!/usr/bin/env bash
# Disposable emulator only. Preserve native PNG/MP4 bytes; never synthesize UI.
set -euo pipefail

artifact_dir="${GITHUB_WORKSPACE:?}/artifacts/android-native-preview-api36"
mkdir -p "$artifact_dir"
# Ubuntu runner tools; the workflow installs them only if absent.
command -v ffmpeg >/dev/null
command -v ffprobe >/dev/null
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

# Track only our disposable-emulator recorder process. SIGINT allows screenrecord
# to finalize MP4; killing adb alone could leave an invalid or ongoing recording.
recorder_host_pid=""
recorder_pid_path=""
stop_recording() {
  if [[ -z "$recorder_host_pid" ]]; then return; fi
  local device_pid device_command
  device_pid="$(adb shell cat "$recorder_pid_path" 2>/dev/null | tr -d '\r' || true)"
  if [[ "$device_pid" =~ ^[1-9][0-9]*$ ]]; then
    device_command="$(adb shell cat "/proc/$device_pid/cmdline" 2>/dev/null | tr '\0' ' ' || true)"
    # Do not signal a different process if the recorder exited and its PID was reused.
    if [[ "$device_command" == *screenrecord*"$remote_video"* ]]; then
      adb shell kill -2 "$device_pid" >/dev/null 2>&1 || true
    fi
  fi
  # --time-limit bounds the recorder even if the device disconnects. Exit 130
  # after SIGINT is normal; ffprobe and full decode below decide media validity.
  wait "$recorder_host_pid" || true
  recorder_host_pid=""
}
trap 'stop_recording || true' EXIT

for Role in Worker Manager Customer; do
  role="$(printf '%s' "$Role" | tr '[:upper:]' '[:lower:]')"
  mkdir -p "$artifact_dir/$role"
  remote_video="/sdcard/aistroyka-preview-$role.mp4"
  recorder_pid_path="/data/local/tmp/aistroyka-preview-$role.pid"
  adb shell rm -f "$remote_video" "$recorder_pid_path"
  # The remote shell writes its PID then execs screenrecord, preserving that PID.
  adb shell "echo \$\$ > '$recorder_pid_path'; exec screenrecord --bit-rate 8000000 --time-limit 90 '$remote_video'" \
    > "$artifact_dir/$role/screenrecord.log" 2>&1 &
  recorder_host_pid=$!
  recorder_ready=0
  for attempt in {1..50}; do
    device_pid="$(adb shell cat "$recorder_pid_path" 2>/dev/null | tr -d '\r' || true)"
    if [[ "$device_pid" =~ ^[1-9][0-9]*$ ]]; then recorder_ready=1; break; fi
    sleep 0.1
  done
  if [[ "$recorder_ready" != "1" ]]; then capture_status=1; fi
  # The test runner invokes only real Compose fixture code; no credentials or API.
  # Hold each real UI state for eight seconds; no images are repeated or generated.
  set +e
  adb shell am instrument -w -e previewVideoHoldMs 8000 \
    -e class "ai.aistroyka.$role.${Role}PreviewCaptureInstrumentedTest" \
    "ai.aistroyka.$role.test/androidx.test.runner.AndroidJUnitRunner" > "$artifact_dir/$role/capture-instrumentation.log" 2>&1
  instrumentation_status=$?
  set -e
  stop_recording
  adb pull "$remote_video" "$artifact_dir/$role/$role-preview-en-raw.mp4" || capture_status=1
  cat "$artifact_dir/$role/capture-instrumentation.log"
  if [[ "$instrumentation_status" != "0" ]] || \
     ! tr -d '\r' < "$artifact_dir/$role/capture-instrumentation.log" | grep -Fxq 'OK (1 test)'; then
    capture_status=1
  fi
  adb pull "/sdcard/Android/data/ai.aistroyka.$role/files/release-preview/." "$artifact_dir/$role/" || capture_status=1
done

# Record native dimensions and SHA-256. Missing/malformed images or videos fail.
# Raw screenrecord files may include brief instrumentation startup/teardown;
# human visual acceptance and editing of actual footage are still required.
set +e
python3 - "$artifact_dir" <<'PY'
import hashlib
import json
import os
from pathlib import Path
import struct
import subprocess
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
    # Compare decoded app pixels, ignoring status/navigation clocks and icons.
    # Distinct filenames or changing status-bar times must not hide a stale frame.
    content_sha = None
    try:
        decoded = subprocess.run(['ffmpeg', '-v', 'error', '-xerror', '-i', str(root / relative),
                                  '-vf', 'crop=iw:ih-240:0:120', '-frames:v', '1',
                                  '-f', 'rawvideo', '-pix_fmt', 'rgba', '-'],
                                 capture_output=True, timeout=30, check=True)
        if len(decoded.stdout) != 1080 * 1680 * 4:
            raise ValueError('Incomplete native screenshot decode')
        content_sha = hashlib.sha256(decoded.stdout).hexdigest()
    except (OSError, ValueError, subprocess.SubprocessError) as error:
        errors.append({'path': relative, 'error': str(error)})
    entries.append({'path': relative, 'bytes': len(data), 'width': width, 'height': height,
                    'sha256': hashlib.sha256(data).hexdigest(), 'app_content_sha256': content_sha})
for role in ('worker', 'manager', 'customer'):
    seen_content = {}
    for entry in (entry for entry in entries if entry['path'].startswith(role + '/')):
        digest = entry['app_content_sha256']
        if digest is not None and digest in seen_content:
            errors.append({'path': entry['path'], 'error': 'stale duplicate app content',
                           'duplicates': seen_content[digest]})
        seen_content[digest] = entry['path']
video_entries = []
expected_videos = {f'{role}/{role}-preview-en-raw.mp4' for role in ('worker', 'manager', 'customer')}
found_videos = {p.relative_to(root).as_posix() for p in root.rglob('*.mp4')}
if found_videos != expected_videos:
    errors.append({'missing_videos': sorted(expected_videos - found_videos),
                   'unexpected_videos': sorted(found_videos - expected_videos)})
for relative in sorted(found_videos):
    video_path = root / relative
    try:
        probe = subprocess.run(['ffprobe', '-v', 'error', '-count_frames', '-show_streams',
                                '-show_format', '-of', 'json', str(video_path)],
                               capture_output=True, text=True, timeout=120, check=True)
        metadata = json.loads(probe.stdout)
        video_path.with_suffix('.ffprobe.json').write_text(json.dumps(metadata, indent=2) + '\n')
        streams = metadata.get('streams', [])
        video_streams = [stream for stream in streams if stream.get('codec_type') == 'video']
        audio_streams = [stream for stream in streams if stream.get('codec_type') == 'audio']
        if len(video_streams) != 1 or audio_streams:
            raise ValueError('Expected exactly one silent video stream')
        stream = video_streams[0]
        if stream.get('codec_name') != 'h264' or (stream.get('width'), stream.get('height')) != (1080, 1920):
            raise ValueError('Expected native 1080x1920 H.264 recording')
        duration = float(metadata['format']['duration'])
        frames = int(stream.get('nb_read_frames', '0'))
        if not (15 <= duration <= 90) or frames < 2:
            raise ValueError(f'Incomplete video: duration={duration}, frames={frames}')
        decode = subprocess.run(['ffmpeg', '-v', 'error', '-xerror', '-i', str(video_path),
                                 '-map', '0:v:0', '-f', 'null', '-'],
                                capture_output=True, text=True, timeout=120)
        video_path.with_suffix('.decode.log').write_text(decode.stdout + decode.stderr)
        if decode.returncode != 0:
            raise ValueError('Full software video decode failed')
        data = video_path.read_bytes()
        video_entries.append({'path': relative, 'bytes': len(data), 'width': 1080, 'height': 1920,
                              'codec': 'h264', 'duration_seconds': duration, 'decoded_frames': frames,
                              'audio_streams': 0, 'full_decode': 'PASS',
                              'sha256': hashlib.sha256(data).hexdigest()})
    except (OSError, ValueError, KeyError, subprocess.SubprocessError) as error:
        errors.append({'path': relative, 'error': str(error)})
manifest = {
    'source_sha': os.environ.get('GITHUB_SHA'),
    'run_id': os.environ.get('GITHUB_RUN_ID'),
    'run_attempt': os.environ.get('GITHUB_RUN_ATTEMPT'),
    'api_level': 36,
    'locale': 'en',
    'capture_method': 'Android frame-commit barrier then UiAutomation.takeScreenshot; unmodified PNG',
    'screenshot_uniqueness': 'decoded app pixels y=120..1799; excludes status/navigation bars',
    'video_capture_method': 'Android shell screenrecord; unmodified silent MP4; opt-in 8-second native frame holds',
    'scope': 'production composables and production Scaffold/navigation shells with synthetic state; callbacks do not call APIs',
    'limitations': ['not backend E2E', 'fixture data and callbacks, not a real authenticated session',
                    'visual acceptance required; raw video includes startup/teardown', 'not signed store binaries', 'not store-ready by capture success alone'],
    'expected_files': 8,
    'files': entries,
    'expected_video_files': 3,
    'video_files': video_entries,
    'errors': errors,
    'complete': not errors,
}
(root / 'manifest.json').write_text(json.dumps(manifest, indent=2) + '\n')
print(json.dumps({'captured': len(entries), 'expected': 8, 'videos': len(video_entries), 'expected_videos': 3, 'complete': not errors, 'errors': errors}))
sys.exit(1 if errors else 0)
PY
manifest_status=$?
set -e

if [[ "$tests_status" != "0" ]]; then exit "$tests_status"; fi
if [[ "$capture_status" != "0" ]]; then exit "$capture_status"; fi
exit "$manifest_status"
