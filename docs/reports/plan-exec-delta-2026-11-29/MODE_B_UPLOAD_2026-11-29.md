# Mobile Mode B upload evidence — 2026-11-29

Source SHA: `221f3888` (`origin/main` after #581 Android Customer + V4.3 design).  
Worktree: `/Users/alex/Projects/AISTROYKA-mode-b-2026-11-29` (`release/mobile-mode-b-2026-11-29`).

## Gate verification (same shell/session)

`APPROVE_TESTFLIGHT_UPLOAD=YES`, `APPROVE_GOOGLE_PLAY_UPLOAD=YES`, ASC `.p8` + key/issuer, Play service-account JSON, Apple Distribution `43A4KW5BKB`, `ios/ExportOptions-AppStore.plist`, Android `keystore.properties` + upload keystore, JBR-17, `ANDROID_HOME`.

Build number / versionCode: **`2026112901`** (env defaults were stale `2026112201` / `2026063001`; overridden for this run).

## App smoke

| Check | Result |
|---|---|
| iOS UITest login smoke W/M/C | **PASSED** (`run-ios-uitest-smoke-local.sh`; fixed empty `SIGN[@]` under `set -u`) |
| Android `bundleRelease` W/M/C | **BUILD SUCCESSFUL** (`versionCode=2026112901`, `targetSdk=35`) |

## iOS TestFlight

| App | Archive | Export | Signing | Upload | ASC processing |
|---|---|---|---|---|---|
| Worker | SUCCEEDED | SUCCEEDED | Apple Distribution | **UPLOAD SUCCEEDED** Delivery UUID `c8ffaa77-ecaa-4e61-95d0-304d0e1f836e` | **VALID** `2026112901` |
| Manager | SUCCEEDED | SUCCEEDED | Apple Distribution | **UPLOAD SUCCEEDED** Delivery UUID `236d71fd-a219-4260-a778-1e502d614958` | **VALID** `2026112901` |
| Customer | SUCCEEDED | SUCCEEDED | Apple Distribution | **UPLOAD SUCCEEDED** Delivery UUID `a32ed7e5-8ea2-4793-9945-e0ccd479d9d5` | **VALID** `2026112901` |

Local artifacts (gitignored): `build/mode-b-20261129/*.{xcarchive,ipa,log,json}`.

## Android Google Play (internal)

| App | Bundle | Track | Commit |
|---|---|---|---|
| Worker | upload OK `2026112901` | `internal` **draft** | **DRAFT_COMMITTED** edit `18077827395342972679` |
| Manager | upload OK `2026112901` | `internal` **draft** | **DRAFT_COMMITTED** edit `16579647357409440474` |
| Customer | AAB built | — | **BLOCKED**: Play Console package `ai.aistroyka.customer` **NOT_FOUND** (create app listing) |

JSON: `build/mode-b-20261129/MODE_B_ANDROID_UPLOAD.json` (copied into this report tree as sanitized summary above).

## Not claimed

- Physical device smoke (`DEVICE_SMOKE_PARTIAL` without connected device)
- Play `completed` / production track (same residual Console policy as prior Mode B)
- Android Customer Play listing (owner must create package in Play Console)
- Physical tester assignment in ASC / Play Console UI (owner)
