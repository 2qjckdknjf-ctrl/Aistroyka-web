# Android Customer app — 2026-11-29

## Gap

iOS triad: Manager / Worker / Customer.  
Android previously: Manager / Worker only (`settings.gradle.kts`).

## Added

- Module `:AiStroykaCustomer` — `applicationId ai.aistroyka.customer`, `x-client: android_customer`
- Shared `CustomerApi` + portal DTOs + `CustomerAuthGate` (stakeholder-only)
- Screens: login, project list, project detail (progress, notifications, requests, estimates, change-orders)
- Change-order detail approve/reject
- Brand kit navy `#030B16` + yellow `#FFC400`
- en/ru/es/it strings + `pilot_customer_*` instrumented login tags
- README triad update

## Verification

- `./gradlew :AiStroykaCustomer:assembleDebug` — SUCCESS

## Deferred (same as thin Android Manager/Worker)

- Social Apple/Google login (email password first)
- Intake drafts UI
- Google Play listing / Mode B upload for Customer (OWNER_GATE)
