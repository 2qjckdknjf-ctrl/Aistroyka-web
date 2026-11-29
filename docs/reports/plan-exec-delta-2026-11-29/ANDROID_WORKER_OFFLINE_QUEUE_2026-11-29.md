# Android Worker durable offline queue — 2026-11-29

## Slice

Persist report create → photo upload chain → submit as a durable local queue (files under `filesDir/worker-offline-queue/`), drain on login/start/connectivity/enqueue. Mirrors iOS Worker operation chain without Room/WorkManager.

## Behavior

- `startNewReport` opens local draft immediately and enqueues `CREATE_REPORT`
- Photos write JPEG to disk + enqueue session/upload/finalize/attach
- Submit enqueues `SUBMIT_REPORT` depending on create + attach ops
- Resubmit path remains live online-only
- Empty inventory / offline: UI shows “Saved locally — will sync when online”

## Verification

- `./gradlew :AiStroykaWorker:assembleDebug :AiStroykaWorker:testDebugUnitTest` — SUCCESS
