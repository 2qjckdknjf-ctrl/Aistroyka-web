# Customer native cabinet — hard audit — 2026-11-29

## Symptom (owner)

TestFlight Customer «opens a browser and shows the website»; заказчик functions are not obvious.

## Root cause (code truth)

AiStroykaCustomer is **already a native SwiftUI portal app**, not a WebView shell:

- Login → `CustomerTabShell` (Projects / Actions / Profile)
- Portal APIs: projects, decisions, estimates, change orders, published photos, intake, notifications
- Finance isolation: only customer-facing commercial fields (`CustomerAuthGate` = `stakeholder`)

The browser window is **Google Sign-In** via `ASWebAuthenticationSession`. If Supabase Auth redirect allow-list is missing `ai.aistroyka.customer://auth-callback`, OAuth lands on `https://aistroyka.ai` and the secure browser sheet looks like «the app is just the site».

Apple Sign-In stays in-process (no browser). Email/password stays native.

## Roadmap / TZ mapping

| Source | Customer promise | Status |
|---|---|---|
| Mega-roadmap Phase 2 | Progress, photos, shared docs, decisions, estimates; no internal costs | CODE_PRESENT on iOS portal projection |
| V2-IOS-24 | Full allowed lists + project context; optional Projects/Actions/Profile | PARTIAL → this slice adds tab shell + Actions inbox; list truncations removed |
| V2-IOS-26 | Published gallery completeness | CODE_PRESENT (gallery + tests); device evidence separate |
| V2-IOS-27 | Intake without forced path | CODE_PRESENT |
| TZ §6.13 / docs/tz/07 | Full MVP acceptance inventory | Still OPEN as formal product acceptance; not a missing app target |
| Android Customer | First-class triad | Scaffold parity thinner than iOS (login/home/project/change-order); iOS remains primary contour |

## This slice (implementation)

1. Native `CustomerTabShell`: Projects / Actions / Profile
2. Actions inbox across projects (open requests, sent estimates, change orders needing decision)
3. Profile explains native cabinet + finance-safe visibility
4. Login copy: native app, not marketing site; Google browser hint
5. Google OAuth uses **ephemeral** ASWebAuthenticationSession so Safari does not stick on the public site
6. Workflow `Supabase Auth redirect URLs` to merge Customer callback into live allow-list (needs valid `SUPABASE_ACCESS_TOKEN` secret)

## OWNER_GATE

- Run Actions → **Supabase Auth redirect URLs** (or refresh `SUPABASE_ACCESS_TOKEN` and `node apps/web/scripts/set-supabase-auth-urls.mjs`) so Customer Google callback is live.
- Stakeholder portal invite for the test account (role must be `stakeholder` via `/api/v1/me`).
- TestFlight rebuild of Customer after this PR merges.
- Android Customer depth parity remains a later slice (iOS primary).

## Not claimed

- Full TZ §6.13 formal acceptance pack
- Inventing customer finance / Gantt / drawing inspector
- Physical device smoke PASS without fixture
