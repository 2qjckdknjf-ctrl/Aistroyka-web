# Android V4.3 design align — 2026-11-29

## Problem

Android Manager/Worker still used legacy black/gold (`#0B0F19` / `#F5C518`). Customer had V4.3 hex colors but default Material 3 chrome (pill buttons, 4dp fields, 12dp cards, Approve=Reject yellow).

## Fix

All three apps now share V4.3 tokens matching iOS (`#030B16` navy, `#FFC400` yellow, `#09182A` cards, `#203650` border, 14dp controls, 16dp cards, 56dp CTAs):

- `V43Tokens.kt` chrome helpers per app (Primary / Danger / Success / Secondary / fields / cards)
- Themes + `colors.xml` retokened for Manager/Worker/Customer
- Customer login card + Approve yellow / Reject danger
- Manager review: Approve success, Reject danger, Request changes outline
- Worker login/shift/report CTAs + TopAppBar elevated navy

## Evidence

```text
./gradlew :AiStroykaCustomer:assembleDebug :AiStroykaManager:assembleDebug :AiStroykaWorker:assembleDebug
BUILD SUCCESSFUL
```

Verdict: **CODE_PRESENT** (assemble PASS). Visual device smoke not run this slice.
