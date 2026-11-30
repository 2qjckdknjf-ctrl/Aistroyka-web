# Worker TestFlight — shift on Today — 2026112905

## Change

- Shift start/end moved to Today dashboard
- End shift requires on-site checkout photo
- More tab no longer shows shift controls

## Source

- Branch `feature/worker-shift-on-today` @ `13659509`
- PR https://github.com/2qjckdknjf-ctrl/Aistroyka-web/pull/588

## Gate (same session)

`APPROVE_TESTFLIGHT_UPLOAD=YES`, ASC `.p8` + key/issuer, Apple Distribution `43A4KW5BKB`, `ios/ExportOptions-AppStore.plist`.

## Upload

| App | Archive | Export | Upload | Delivery UUID |
|---|---|---|---|---|
| Worker | SUCCEEDED | SUCCEEDED | **UPLOAD SUCCEEDED** | `94d697eb-558c-4204-b374-2a1183819988` |

`CFBundleVersion=2026112905`, internal TestFlight only (not App Store publish).

## Validation

- WorkerV43UITests `testPreviewCatalogOpensTodayWithoutAuth` PASS (shift on Today; absent from More)

## Not claimed

- ASC processing VALID until polled green (may lag minutes after upload)
- Physical device install confirmation
