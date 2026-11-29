# Apps smoke QA — 2026-11-29

Runtime tip: staging/prod `GET /api/v1/health` → `ok`, `db=ok`, `buildStamp.sha7=e107190`.

## iOS (Simulator `iPhone 16e`)

| App | Suite | Result |
|---|---|---|
| Worker | login smoke | **PASS** |
| Manager | login smoke | **PASS** (1st attempt simulator Busy; retry PASS) |
| Customer | login smoke | **PASS** |
| Worker | `WorkerV43UITests` (11) | **PASS** |
| Manager | `ManagerV43UITests` preview subset (5) | **PASS** |

Script: `CI_SIGNING_HACK=1 bash ios/scripts/run-ios-uitest-smoke-local.sh`

## Android (`Pilot_ARM64_API34` emulator)

| Check | Result |
|---|---|
| `:AiStroykaWorker:assembleDebug` + `:AiStroykaManager:assembleDebug` + shared unit tests | **PASS** |
| Worker/Manager `connectedDebugAndroidTest` login tags | **PASS** after clearing persisted session in `@BeforeClass` |

Fix: instrumented tests now clear `SessionStore` + first-launch prefs before launch so a leftover session cannot hide login `pilot_*` tags. No Android Customer product app on main.

## Store readback (not device smoke)

| Contour | Status |
|---|---|
| ASC Worker `2026112801` / Manager `2026112801` / Customer `2026112802` | **VALID** |
| Play internal Worker+Manager `2026112801` | **draft** (completed still Console-gated) |

## Not claimed

- Physical device smoke
- Live Layer B E2E with credentials
- Android Play `completed` promote
