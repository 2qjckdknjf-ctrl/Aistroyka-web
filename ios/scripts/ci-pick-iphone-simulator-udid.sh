#!/usr/bin/env bash
# Prints one available Simulator UDID to stdout (for xcodebuild -destination "id=...").
# UITests cannot use generic/platform=iOS Simulator. Prefer newer runtimes when listed first.
#
# Only rows whose *simulator name* starts with "iPhone" (after simctl indent). Skips renamed devices
# like "HiAir Fresh iPhone 15" — they still work, but the xcodebuild log then looks like a different app
# is under test; the bundle is always the scheme target (AiStroykaManager / AiStroyka Worker).
set -euo pipefail

# Store media requires an exact native size; substring matching also selects 16e.
# Keep the general iPhone smoke default below. The iPad model was observed on the
# macos-latest runner and produces native 2064x2752 portrait captures.
if [[ "${1:-}" == "--app-store-medium" || "${1:-}" == "--app-store-ipad13" ]]; then
  xcrun simctl list devices available --json | python3 -c '
import json, re, sys, uuid

profile = sys.argv[1]
names = ("iPad Pro 13-inch (M5)",) if profile == "--app-store-ipad13" else ("iPhone 17 Pro", "iPhone 16 Pro", "iPhone 15 Pro")
devices = json.load(sys.stdin).get("devices", {})
runtimes = sorted((value for value in devices if re.fullmatch(r"com\.apple\.CoreSimulator\.SimRuntime\.iOS-\d+(?:-\d+)*", value)),
                  key=lambda value: tuple(int(part) for part in re.findall(r"\d+", value)), reverse=True)
for name in names:
    for runtime in runtimes:
        for device in devices[runtime]:
            if device.get("name") == name and device.get("isAvailable") is True:
                identifier = device["udid"]
                uuid.UUID(identifier)  # Validate without rewriting xcodebuild destination case.
                print("Selected " + name + " (" + runtime + ") for " + profile, file=sys.stderr)
                print(identifier)
                sys.exit(0)
print("ci-pick-iphone-simulator-udid: no available capture model: " + ", ".join(names), file=sys.stderr)
sys.exit(1)
' "$1"
  exit $?
fi

UDID=""
for needle in "iPhone 16" "iPhone 15" "iPhone 14" "iPhone SE"; do
  line="$(xcrun simctl list devices available | grep "$needle" | grep "(" | grep -E "^[[:space:]]+iPhone" | head -1 || true)"
  if [[ -n "$line" ]]; then
    UDID="$(echo "$line" | sed -nE 's/.*\(([A-F0-9-]+)\).*/\1/p')"
    break
  fi
done
if [[ -z "$UDID" ]]; then
  line="$(xcrun simctl list devices available | grep -E "^[[:space:]]+iPhone" | grep -m1 "(" || true)"
  UDID="$(echo "$line" | sed -nE 's/.*\(([A-F0-9-]+)\).*/\1/p')"
fi
if [[ -z "$UDID" ]]; then
  echo "ci-pick-iphone-simulator-udid: no available iPhone simulator" >&2
  exit 1
fi
echo "$UDID"
