# Fix-all-errors triage — 2026-11-29

## Verdict

Product runtime on `main` @ `b8c63de` is green (staging + production health `ok`, deploy/pilot gates SUCCESS). Remaining open FAIL checks are Dependabot majors / archive deps and stale September validation PRs — not live app regressions.

## Fixed in this slice

1. **CI Dependabot false FAIL** — `release:check` / `cf:build` used `secrets.NEXT_PUBLIC_SUPABASE_ANON_KEY_STAGING`, which is empty for Dependabot. Added fallback `|| 'ci-placeholder-anon-key'` (presence-only; same pattern as service-role placeholder).
2. **iOS Manager Busy flakiness** — local smoke script now uses `bootstatus`, inter-app cool-down, and retry for Worker/Manager/Customer; CI `ios-ui-smoke.yml` cools down between apps.

## Explicitly NOT merged (SKIP)

Dependabot majors still FAIL for real break risk / empty product value: #561 eslint 10, #562 jsdom 31, #563 stripe 23, #564 AGP 8.13, #565 @supabase/ssr 0.12, #566 lucide-react 1.x, #567 Kotlin 2.4. Do not blind-merge.

Archive-only #559 (esbuild/tsx under `docs/_archive/...`) is safe to re-run after this CI fix lands.

## Stale validation PRs closed

#326 / #324 / #290 (Sep 2026 exact-head validation chore) permanently fail `check` against current main; superseded by live CI on main. Closed as obsolete.

## OWNER_GATE (unchanged)

Play internal draft → completed, Gemini/ZDR, physical device smoke.
