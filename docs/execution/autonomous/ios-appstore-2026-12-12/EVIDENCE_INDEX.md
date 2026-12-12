# Evidence index

Local only. IPAs were not uploaded and are not in git.

| Evidence | Where |
| --- | --- |
| Simulator builds | `/tmp/aistroyka-appstore-manager`, `worker`, `customer` derived data |
| Shared tests | `TEST SUCCEEDED` from `ios/Shared` scheme Shared, 2026-12-12 01:31 |
| Web tests | vitest 31 passed in `apps/web` |
| Manager IPA | `/tmp/aistroyka-appstore-archives/Manager-ipa/AiStroykaManager.ipa` |
| Worker IPA | `/tmp/aistroyka-appstore-archives/worker-ipa/AiStroykaWorker.ipa` |
| Customer IPA | `/tmp/aistroyka-appstore-archives/customer-ipa/AiStroykaCustomer.ipa` |
| Store profiles | `iOS Team Store Provisioning Profile` for `ai.aistroyka.manager`, `.worker`, `.customer`; `get-task-allow` false |
| Privacy manifest in Manager IPA | `Payload/AiStroykaManager.app/PrivacyInfo.xcprivacy` present; Worker and Customer IPAs also contain the file |

Code SHA is the commit on `mobile/ios-appstore-readiness-2026-12-12` after this cycle. Base before the commit is `dab8cd0f`.
