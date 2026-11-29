# Customer TestFlight — 2026112902

## Why only two apps showed

Worker/Manager had internal group testers. Customer group `вт` had **0 testers**, so TestFlight did not surface the app for `a640750320@gmail.com` even after export compliance was cleared (`READY_FOR_BETA_TESTING`).

## Fix

- Added `a640750320@gmail.com` as Customer internal beta tester
- Rebuilt/uploaded Customer `CFBundleVersion=2026112902` with `ITSAppUsesNonExemptEncryption=false`
- ASC: Delivery UUID `9424c10f-9363-4153-9452-5919b843bdf2` → **VALID** → **IN_BETA_TESTING**

## Not claimed

- Physical device install confirmation
