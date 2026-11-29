# TestFlight rebuild — brand-kit icons — 2026112904

## Goal

Internal TestFlight only (not App Store publish). All three apps with filled brand-kit navy icons.

## Gate

Same-session: `APPROVE_TESTFLIGHT_UPLOAD=YES`, ASC `.p8` + key/issuer, Apple Distribution `43A4KW5BKB`, `ios/ExportOptions-AppStore.plist`.

## Source icons

RGB 1024 AppIcon from brand kit helmet on `#030B16` (no alpha). Verified in archive: `hasAlpha: no`.

## Uploads

| App | Delivery UUID | ASC |
|---|---|---|
| Worker | `5be1faf7-e65a-405d-9b8d-35f339b070d6` | **VALID** / internal **IN_BETA_TESTING** |
| Manager | `a827ed75-0e94-48ff-a0c6-73c1c77e87df` | **VALID** / internal **IN_BETA_TESTING** |
| Customer | `d3cfa9e9-479a-43a9-8af3-f1cb14ab33c7` | **VALID** / internal **IN_BETA_TESTING** |

`CFBundleVersion=2026112904`, `ITSAppUsesNonExemptEncryption=false`.

## Tester

- Worker / Manager internal group «вт»: `a640750320@gmail.com` **INSTALLED**
- Customer internal + public group: `a640750320@gmail.com` **INVITED** (fresh invite resent)
- Public join (external review still pending for prior build): https://testflight.apple.com/join/KJSfUUHj

## Not claimed

- Physical device install confirmation
- External TestFlight review approval (not required for internal testing)
- App Store release
