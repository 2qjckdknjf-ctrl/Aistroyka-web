# Test results — 2026-12-12

Environment: Xcode 27.2, simulator `iPhone 17` UDID `759CBACB-557F-461D-82A0-9C8C60E1F8A7` (was shutdown; booted simulators were not reused).

| Check | Result |
| --- | --- |
| `vitest` account route, deletion service, lite allow-list | PASS, 31 tests |
| Simulator build AiStroykaManager | SIMULATOR_PASS |
| Simulator build AiStroykaWorker | SIMULATOR_PASS |
| Simulator build AiStroykaCustomer | SIMULATOR_PASS |
| Shared package tests, including `ProductLegalLinksTests` | SIMULATOR_PASS, `TEST SUCCEEDED` |
| App icon alpha (all three) | PASS, PNG color type 2, no alpha |
| Strings and privacy manifests `plutil -lint` | PASS |
| Aikido SAST on new account-deletion files | no issues |
| Manager archive with automatic signing, then App Store export | EXPORT SUCCEEDED. IPA uses `iOS Team Store Provisioning Profile: ai.aistroyka.manager`, `get-task-allow` false |
| Worker App Store export | EXPORT SUCCEEDED. Store profile `ai.aistroyka.worker`, `get-task-allow` false |
| Customer App Store export | EXPORT SUCCEEDED. Store profile `ai.aistroyka.customer`, `get-task-allow` false |
| Manual `CODE_SIGN_IDENTITY=Apple Distribution` archive | FAIL. Xcode-managed store profiles cannot be selected as manual profiles. Export from the automatic archive is the path that produced the IPAs |
| Physical iPhone 17 Pro | REAL_DEVICE launch only. Development-signed Manager, Worker, and Customer installed and `devicectl` reported launch. Login, camera, and account deletion were not exercised on the device |
| TestFlight / App Store upload | NOT_RUN |
| Migration applied on production | NOT_RUN |
