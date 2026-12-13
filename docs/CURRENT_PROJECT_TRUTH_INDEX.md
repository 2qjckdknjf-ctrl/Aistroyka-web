# AISTROYKA Current Project Truth Index

Наблюдение 2026-10-30: main `ff7d0894` после #480 STREAM-010, #481 RULE-015, #482 CLIENT-005A idempotency, #483 RECON-017 Finding Ledger. Hosted DDL applied (caption segments earlier; completeness evaluations; intake_draft unique; tender findings). Closures: [STREAM-010](reports/ais-stream-010-closure-2026-10-30/RESULT.md), [RULE-015](reports/ais-rule-015-closure-2026-10-30/RESULT.md), [005A idempotency](reports/ais-client-005a-idempotency-closure-2026-10-30/RESULT.md), [RECON-017](reports/ais-recon-017-closure-2026-10-30/RESULT.md). Остаются live Gemini/Worker fixtures и OWNER_GATE legal/store/billing. Следующее локальное: Manager UI for completeness/recon, Graph invalidate-on-revoke, RECON takeoff automation later. Снимки ниже сохраняют свои даты.

Наблюдение 2026-10-28: protected conveyor + Stage2a + MATERIAL-008 закрыли #446/#447/#457/#448/#449/#458/#453/#455/#459/#454/#461/#463–#474; hosted grants/`platform_job_id`/human-review/quantity A01–A05/material drafts applied. Durable report-media + Graph + C04 + 005A + Stage2a + MATERIAL-008 на main. [A05](reports/stage2a-a05-commercial-quantity-bind-2026-10-28/RESULT.md), [MATERIAL-008](reports/ais-material-008-draft-slice-2026-10-28/RESULT.md). Остаются live Gemini/Worker fixtures и OWNER_GATE legal/store/billing. CORRECTION-009 (#476) closed. Следующее локальное тогда: AIS-MEM-016. Исторический снимок.

Наблюдение 2026-10-13: origin/main #445 e0c9f51a; staging/apex/www health e0c9f51, db ok. [Свежий аудит](audit/deep-2026-10-13/REPORT.md) и [таблица 71 требования](audit/deep-2026-10-13/requirements.csv) учитывают latest PR350 b5e84774 и объединённый workflow v2.6. Исторический снимок; не отменяет 2026-10-28.

Наблюдение 2026-10-12: main #440 `0891b08`; свежий origin/main остаётся источником текущего кода. #437 на staging `fac7a17` прошёл 13 реальных проверок PNG/Proof Pack/PDF/revocation, тестовый набор полностью очищен. Production run 38190089187 SUCCESS; apex/www обслуживают `fac7a17`. #433/#434 не являются успешным доказательством оригиналов: их регрессия исправлена #437. [Runtime proof](reports/private-original-runtime-2026-10-12/RESULT.md).

#435 реализует явную публикацию/отзыв выбранного фото в Manager: 7 Shared checks, Debug build, live simulator 1/1 и server readback PASS; previous-head three-app smoke PASS. #435 защищённо объединён на 4d3ddf75 после CI 38190538632/three-app smoke 38190538635 SUCCESS; runtime проверяется отдельно. #438 исправляет транспорт существующего async executor; 38 тестов PASS; живой scoped job завершён с одним связанным media/job/tenant result и strict provider gate exit 0/fallback 0. Durable audit #439 подтверждён fresh event/readback, staging/apex/www b47742e. Worker → Manager → отдельный Customer API flow 12/12 PASS; recipient fallback #440 protected merged/deployed, fresh fallback 13/13 и assigned manager 15/15 PASS. Runtime staging/apex/www 0891b08. [Async proof](reports/async-vision-live-2026-10-12/RESULT.md). [Native proof](reports/manager-native-publication-2026-10-12/RESULT.md).

Далее: полный Worker/report/publication сценарий, source-linked Vision/Graph/video, затем reviewed preproject extraction. 11-source/10-ID receipts сохраняются; DDL в этом срезе не применялся. Physical iPhone wired/Developer Mode, Debug build PASS; UI automation initialization blocked (0 tests); store/legal/billing/time gates и 74 смешанных PR остаются открытыми. Сохранённые папки не переписываются. [STATUS](../STATUS.md), [registry](tasks/ACTIVE_WORK_REGISTRY.csv), [plan/fact](roadmap/CURRENT_EXECUTION_STATE_2026-10-11.md). Старые снимки ниже являются историей.

---


# Historical pointer snapshot — 2026-10-03 (superseded)

**Last updated:** 2026-10-03  
**Main tip:** `0e3b1ede624183ac5e5d47ab3f72ad739553ebb7` (`0e3b1ed`)  
**Production / staging:** `buildStamp.sha7=0e3b1ed` **MATCH** (health observed 2026-10-03)  
**Classification:** `production-capable / controlled-pilot candidate` — **not Public GA**  
**Active audit:** `docs/audit/AISTROYKA_100_PERCENT_COMPLETION_AUDIT_2026-10-03.md`  
**PR #350:** draft docs backlog HEAD `b7db4208` — reconciled into amendment/DAG; not a runtime certification  

The 2026-08-24 “100% Readiness RC” block below is **historical**. Do not treat `3838726a` or `a7144249` as current main or production.

---

# Historical section — 2026-08-24 (superseded as current pointer)

**Last updated (historical):** 2026-08-24  
**Main tip (historical):** `3838726ab3521e19671118ef847936ee62ea5605` (`3838726a`)  
**100% Readiness RC tag:** `v1.0.0-rc.1` @ `a7144249` (tag unchanged; main advanced post-tag)  
**Runtime match (historical):** staging deploy **PENDING** post-#240 merge — verify via `buildStamp.sha7`  
**Classification:** `production-capable / controlled-pilot candidate` — **not Public GA**

## 0. 100% Readiness program (current)

| Field | Value |
|-------|-------|
| Active phases closed | 5–11 CONDITIONAL YES; 12 launch **NO** |
| Merged to main | [#242](https://github.com/2qjckdknjf-ctrl/Aistroyka-web/pull/242) tenant priority · [#240](https://github.com/2qjckdknjf-ctrl/Aistroyka-web/pull/240) auth + Day-0 pack |
| Open docs PR | [#241](https://github.com/2qjckdknjf-ctrl/Aistroyka-web/pull/241) |
| Execution log | `docs/reports/AISTROYKA_100_PERCENT_EXECUTION_LOG.md` |
| STATUS | `STATUS.md` |
| Phase 12 launch | **NO** — real client intake not filed |
| Post-merge verify | `verify_forgot_password_route.sh` + Day-0 rehearsal after staging deploy |

---

**Historical baseline below** (Product Design audit 2026-08-09 @ `02baa6a…`) — retained as snapshot evidence.

**Last updated (historical section):** 2026-08-09

## 1. Purpose

This document is the **current project truth index** for AISTROYKA.

Historical docs under `docs/` may contain older readiness, certification, GO/NO-GO, or “production ready” claims. Those documents are **evidence snapshots** unless explicitly revalidated here.

**If a historical doc conflicts with this index, this index wins** unless newer dated evidence (SHA, PR, CI, deployment, smoke, governance) supersedes it.

## 2. Current main

| Field | Value |
|-------|-------|
| **audited baseline** | `02baa6a379ca9ff30735d35e53aea5198e972d45` (Product Design audit source/runtime MATCH) |
| **current origin/main tip** | `02baa6a379ca9ff30735d35e53aea5198e972d45` — equals audited baseline **until** PR #215 merges |
| **date** | 2026-08-09 (tip includes PR #214; open docs PR #215 not yet on main) |
| **repo** | `2qjckdknjf-ctrl/Aistroyka-web` |
| **runtime match (audit)** | apex/www/staging `buildStamp.sha7=02baa6a` — MATCH at audit time |
| **Open docs PR** | #215 Ready / not merged — after merge, set canonical tip to the merge SHA (distinct from audited baseline) |

### Latest merged post-baseline slices (on main)

| PR | Topic |
|----|-------|
| #120 | API security headers |
| #122 | Live/staging smoke runbook (`docs/ops/LIVE_STAGING_SMOKE_RUNBOOK.md`) |
| #124 | Architecture lockdown forensic audit (docs-only intake) |
| #125 | GitHub governance forensic audit + remediation evidence |
| #126 | Diagnostics route test stabilization (test-only) |
| #127 | Reports export UI polish (UI/i18n/tests only) |
| #128 | Current project truth index (this file) |
| #129 | Stale branch archival plan (docs-only) |
| #130 | Branch archival dry-run manifest (docs-only) |
| #131 | Branch archival execution report (docs-only) |
| #132 | Security follow-up audit for issue #114 (docs-only) |
| #133 | Middleware page security header regression tests (test-only) |
| #134 | Truth index housekeeping (docs-only) |
| #135 | Design/public follow-up audit for issue #113 (docs-only) |
| #136 | Public CTA copy alignment — i18n-only, pilot-first EN/RU/ES/IT (no components/layout/CSS/design-system/mobile/backend changes) |
| #138 | Public homepage truth cleanup — removed `MOCK_METRICS` / fake numeric claims; qualitative capability cards; pilot-first CTAs preserved (homepage component + i18n only; no design-system/Liquid Glass/mobile/backend changes) |
| #139 | Truth index housekeeping after PR #138 (docs-only) |
| #140 | Mobile fresh audit for issue #112 (docs-only) — current iOS/Android state on main, branch risk, validation reality, one safe next slice |
| #141 | Mobile pilot readiness docs refresh (`docs/release-hardening/MOBILE_PILOT_READINESS.md`, docs-only) — corrects stale Android/WorkerLite claims |
| #142 | AGENTS.md continual-learning durable learnings update (docs/governance-only) |
| #143 | Truth index housekeeping after PRs #140–#142 (docs-only) |
| #144 | Mobile build/pilot evidence plan for issue #112 (docs-only) — iOS/Android/web buildStamp evidence requirements, go/no-go checklist, future execution prompt; `MOBILE_PILOT_READINESS.md` cross-link |
| #145 | Truth index housekeeping after PR #144 (docs-only) |
| #146 | iOS simulator evidence report for issue #112 (docs-only) — first real iOS native evidence: simulator build PASS + login-surface UITest smoke PASS |

## 2b. Product Design audit pack (2026-08-09)

| Field | Value |
|-------|-------|
| Pack | `docs/audit/product-design-current-main-2026-08-09/` (`00`–`08` + evidence) |
| Audited baseline | `02baa6a379ca9ff30735d35e53aea5198e972d45` |
| Verdict | `PRODUCT_DESIGN_AUDIT_PARTIAL_BLOCKED_EXTERNAL` |
| Counts | P0:0 / P1:6 / P2:8 / P3:3 |
| Design wave | Wave C **in progress** |
| Slice 01 | Prompt only under `docs/ops/CURSOR_PRODUCT_DESIGN_SLICE_01_IMPLEMENTATION_PROMPT_2026-08-09.md` — **implementation not started** |
| PR | #215 Ready; merge SHA will differ from audited baseline after merge |

## 3. What is verified

- **Current-main Product Design audit (2026-08-09):** published pack + Slice 01 prompt on PR #215; audited against `02baa6a…` (not claiming PR #215 merged).
- **CI/build/test on main after PR #146:** green in operator validation (install, lint, contracts, i18n:check, `I18N_CHECK_ALL=1` i18n:check, tests, build, cf:build).
- **Test count (post PR #146):** 1546/1546 passing in full suite run.
- **Security headers slice (PR #120 scope):** API header slice PASS; verified with staging/production smoke at time of that slice (see PR #120 evidence; not re-run by this index).
- **Security follow-up (issue #114, CLOSED):** PR #132 audit + PR #133 regression tests — page/login/protected-redirect CSP and page security headers covered in `middleware.security-headers.test.ts`; API CSP omission remains covered; no production code, middleware runtime, or auth/RBAC changes in PR #133.
- **Governance (issue #110):** P0 remediation applied (`enforce_admins: true`); issue closed after non-author APPROVED protected merge of forensic audit PR #125.
- **Reports export UI (issue #118):** acceptance criteria met via PR #127; protected merge with non-author approval; backend CSV schema, role gates, and `/api/v1/reports/export` authorization unchanged.
- **Architecture lockdown forensic intake (PR #124):** external “9.5/10 CERTIFIED” claim **rejected** — documented in `docs/reconciliation/architecture-lockdown-forensic-intake-2026-06-22/`.
- **Design/public follow-up (issue #113, CLOSED):** PR #135 docs-only audit + PR #136 i18n-only public CTA copy alignment (EN/RU/ES/IT pilot-first wording: Launch pilot → Contact us → Get presentation); Cabinet/login CTAs unchanged. No components/layout/CSS, design-system, mobile, or backend/API changes.
- **Public homepage truth cleanup (PR #138):** homepage `MOCK_METRICS` constant and fake numeric claims (`500+`, `12K+`, `8K+`, `45K+`) removed; metrics cards replaced with truthful qualitative capability statements; pilot-first CTAs preserved. Scope: `apps/web/app/[locale]/(public)/PublicHomeContent.tsx` + EN/RU/ES/IT `public.homeMetrics` only; no design-system, Liquid Glass, mobile, or backend/auth/RBAC changes. `i18n:check` and `I18N_CHECK_ALL=1 i18n:check` PASS.
- **Mobile fresh audit (issue #112, OPEN):** PR #140 docs-only audit recorded current `main` mobile state — iOS Manager + Worker present/source-complete (WorkerLite→Worker rename complete); Android Manager + Worker present as Compose scaffolds (Worker has FCM + an instrumented launch test), thinner than iOS; shared API/auth/session aligned to `/api/v1`. Broad mobile merge remains **unsafe** (`release/mobile-pilot-rc` still `manual_review_again`); no TestFlight/App Store/Google Play/pilot-live/deploy claim made. Audit docs: `docs/reconciliation/issue-112-mobile-fresh-audit-2026-06-26/`.
- **Mobile pilot readiness refresh (PR #141):** `docs/release-hardening/MOBILE_PILOT_READINESS.md` refreshed to current `main` — corrected stale "Android: no app in repo" and "WorkerLite rename in progress" claims; clarified native validation requirements (iOS needs Xcode/simulator; Android needs SDK/Gradle); referenced confirmed workflows `ios-ui-smoke.yml`, `ios-e2e-integration.yml`, `android-instrumented-smoke.yml`; no store/pilot-live/deployment claim added. Docs-only.
- **AGENTS.md durable learnings (PR #142):** continual-learning update — anti-fake homepage metrics preference (no synthetic production-scale numbers; qualitative capability statements) and mobile workspace facts (Android Manager/Worker Compose apps exist on `main`, thinner than iOS, Worker FCM + instrumented launch test; iOS WorkerLite→Worker rename complete; readiness tracked in `docs/release-hardening/MOBILE_PILOT_READINESS.md`; no store/pilot-live claims without verified evidence). Docs/governance-only; no secrets.
- **Mobile build/pilot evidence plan (issue #112, OPEN):** PR #144 docs-only plan defining the exact evidence required before any mobile claim — iOS (Xcode/simulator/device build + UITest smoke; archive/signing/upload/TestFlight/App Store), Android (Android SDK/Gradle/JDK 17/emulator assemble + instrumented launch; release bundle/signing/Play upload), and web `buildStamp.sha7` deployment evidence; plus a mobile pilot **go/no-go checklist** (all gates **NOT VERIFIED** at this SHA) and a future execution prompt. **No native builds were run; no TestFlight/App Store/Google Play/pilot-live/deploy claim made.** Plan: `docs/reconciliation/issue-112-mobile-build-evidence-plan-2026-06-26/`; readiness cross-link added to `docs/release-hardening/MOBILE_PILOT_READINESS.md`.
- **First real iOS native evidence (issue #112, OPEN — partial):** PR #146 docs-only evidence report captured a real iOS simulator run at evidence SHA `2607842599e0149ba60357124e035c8bebcef206` — **iOS simulator build PASS** (Worker + Manager, Debug iphonesimulator, signing disabled) and **login-surface UITest smoke PASS** (`WorkerSmokeUITests` + `ManagerSmokeUITests`), on **Xcode 26.5 / 17F42**, **iPhone 17 Pro** simulator, schemes `AiStroykaWorker`/`AiStroykaManager`. Local build required copying gitignored `ios/Config/Secrets.xcconfig` from `Secrets.xcconfig.example` (CI `ios-ui-smoke.yml` pattern). **No signing, no TestFlight/App Store upload, no iOS source/Android/web/workflow/env changes.** Login-surface smoke is **not** full iOS/pilot readiness. Report: `docs/reconciliation/issue-112-ios-simulator-evidence-2026-06-26/`.
- **Production runtime on current main (2026-06-28, read-only):** `GET https://aistroyka.ai/api/v1/health` returned `buildStamp.sha7 = bc992b7` (buildTime `2026-06-26 15:57`), matching `origin/main` short SHA `bc992b72` — so **latest main is deployed** (verified via build stamp). Production public landing (`/en`) returned HTTP 200 (~183 KB) with **0 Liquid Glass markers**, which is **consistent with current main** (main has no `liquid-glass` components). **Liquid Glass is NOT live and NOT in main** — it remains on unmerged design branches; no deploy was performed. Evidence: `docs/reconciliation/production-public-drift-2026-06-28/`.

## 4. What is NOT verified

- **Latest main deployment after PR #146** is **not** automatically confirmed unless a deployment run and/or `GET /api/v1/health` `buildStamp.sha7` on production/staging proves the merged SHA.
- **Mobile build/pilot/store status** is **not** fully verified. **Partial** iOS evidence exists (PR #146: simulator build + login-surface UITest smoke PASS). Still **NOT** verified: iOS device/archive, Layer B live E2E, Android native build/instrumented launch, TestFlight, and Google Play. No full iOS/mobile readiness, store, or pilot-live claim — those require the remaining evidence per `docs/reconciliation/issue-112-mobile-build-evidence-plan-2026-06-26/`.
- **Architecture lockdown 9.5/10** is **not** accepted as current truth.
- **Broad merge** of `cursor/aistroyka-system-maturity-7957` is **not safe** (584 commits behind main; high-risk surface; see PR #124 audit).
- **Public GA** is **not** declared by this index or by docs-only updates.
- **AI / mobile / design** broad branches are **not** automatically accepted without fresh rebase, small-slice audit, and protected merge.
- **Historical GO/NO-GO, pilot-ready, or production-ready docs** are **not** current truth without revalidation against this SHA and runtime evidence.

## 5. Status by area

| Area | Current status | Evidence | Next safe step |
|------|----------------|----------|----------------|
| **Web main** | Current tip `02baa6a…` (includes #214); older June post-baseline slices remain historical | main `02baa6a…`; Product Design audit pack on PR #215 | Merge #215 when authorized; then Slice 01 only with separate auth |
| **Product Design** | Audit handoff Ready on PR #215; remediation not started | `docs/audit/product-design-current-main-2026-08-09/`; Slice 01 ops prompt | Fresh approve corrected head → merge docs → Slice 01 Draft later |
| **Production runtime** | Audited MATCH to `02baa6a` at audit time; re-confirm after any later deploy | `/api/v1/health` `buildStamp.sha7` | Run deploy/smoke only per `docs/ops/LIVE_STAGING_SMOKE_RUNBOOK.md` when operator-approved |
| **Security headers** | API slice PASS (#120); page regression tests added (#133); issue #114 **CLOSED** | PR #120, #132, #133; `apps/web/middleware.security-headers.test.ts` | No further issue #114 slices unless new evidence-backed gap |
| **Governance** | Remediated; protected merge process verified | PR #125; issue #110 closed; `enforce_admins: true` | Non-author APPROVED + CI before every main merge |
| **Reports export UI** | Polish merged (#127) | PR #127; issue #118 | No backend/CSV/role changes without explicit audit |
| **Architecture lockdown** | **NOT verified** (9.5/10 rejected) | `docs/reconciliation/architecture-lockdown-forensic-intake-2026-06-22/` | Do not broad-merge maturity branch; obtain primary source if claim persists |
| **AI / Flywheel** | Deferred; not production-certified | Issue #111 stacked audit | Fresh rebase + small-slice audit before implementation |
| **Mobile pilot** | Deferred; iOS-primary contour; fresh audit (#140) + readiness refresh (#141) + evidence plan (#144) + **first real iOS native evidence (#146: simulator build + login-surface UITest PASS, partial)**; issue #112 **OPEN** | PRs #140, #141, #144, #146; `docs/reconciliation/issue-112-mobile-fresh-audit-2026-06-26/`; `docs/reconciliation/issue-112-mobile-build-evidence-plan-2026-06-26/`; `docs/reconciliation/issue-112-ios-simulator-evidence-2026-06-26/`; `docs/release-hardening/MOBILE_PILOT_READINESS.md` | Remaining: iOS Layer B live E2E + Android debug assemble/instrumented launch evidence; login-surface smoke is not full pilot readiness; concrete store/pilot-live claim requires device/archive/TestFlight/Google Play/CI evidence; no broad mobile/`release/mobile-pilot-rc` merge; no speculative Android expansion |
| **Design / Public** | Follow-up audit (#135) + i18n-only CTA alignment (#136) + homepage `MOCK_METRICS` cleanup (#138) merged; issue #113 **CLOSED** | PRs #135, #136, #138; `docs/reconciliation/issue-113-design-public-followup-2026-06-24/` | No broad design-branch merges; Liquid Glass requires fresh rebase + explicit small-slice plan |
| **Docs truth** | Index merged (#128); housekeeping updates ongoing (#134, #137, #139, #143, #145 + this update); AGENTS.md learnings refreshed (#142) | Issue #116; PRs #128, #134, #137, #139, #142, #143, #145; this file | Narrow index updates only; avoid mass doc rewrites |
| **Stale branches** | Owner-approved archival executed (#131); 21 branches tagged/deleted | `docs/reconciliation/branch-archival-execution-2026-06-24/` | No broad merges; `cursor/aistroyka-system-maturity-7957` remains forbidden |

## 6. Historical docs policy

- Readiness, certification, GO/NO-GO, pilot-ready, and “final verdict” documents are **historical evidence**.
- They are **not** automatically current truth for today’s `main`.
- Any **CERTIFIED**, **PRODUCTION READY**, **GA**, **LOCKED DOWN**, or numeric score claim (e.g. 9.5/10) requires **current** main SHA, PR, CI, deployment/smoke, and governance evidence if used as a **runtime** or **release** claim.
- Forensic/reconciliation audits under `docs/reconciliation/` describe **point-in-time** findings; check their dated baseline SHA.

### Key evidence-only docs (non-exhaustive)

- `docs/publication-readiness/FINAL_GO_NO_GO_AUDIT.md`
- `docs/release/FINAL_GO_NO_GO_VERDICT.md`
- `docs/reconciliation/architecture-lockdown-forensic-intake-2026-06-22/`
- `docs/reconciliation/issue-110-github-governance-forensic-2026-06-23/`
- `docs/reconciliation/issue-116-docs-truth-stacked-audit/`
- `docs/reconciliation/issue-114-security-followup-2026-06-24/`

## 7. Forbidden assumptions

- Do **not** claim production readiness from docs alone.
- Do **not** broad-merge stale architecture/AI/mobile/design branches.
- Do **not** use owner/admin bypass for protected merges (`enforce_admins` must stay enabled).
- Do **not** apply live Supabase migrations without explicit operator gate.
- Do **not** deploy or claim live smoke PASS without following `docs/ops/LIVE_STAGING_SMOKE_RUNBOOK.md` and confirming buildStamp.
- Do **not** accept external architecture lockdown certification without in-repo reproducible rubric + SHA + CI proof on `main`.

## 8. Current safe backlog (prioritized)

1. **PR #215 Product Design audit handoff** — finish review-fix corrections; fresh independent approval on corrected head; merge when authorized (docs/evidence only).
2. **Product Design Remediation Slice 01** — only after #215 merge + separate implementation authorization (PD-P1-01, PD-P1-03 a11y, PD-P2-01/02).
3. **#111 / #112 AI/mobile** — only after fresh rebase and small-slice audit. Issue #112 mobile: fresh audit (#140) + readiness refresh (#141) + evidence plan (#144) + first real iOS native evidence (#146: simulator build + login-surface UITest PASS, partial) merged; **OPEN** pending remaining evidence — iOS Layer B live E2E and Android debug assemble + instrumented launch — backed by Xcode/Android SDK/device/emulator/TestFlight/Google Play/CI.
4. **Truth index housekeeping** — narrow updates after each merged slice (docs-only).
5. **~~Homepage `MOCK_METRICS` removal~~** — **DONE** (PR #138; fake numeric metrics removed, qualitative cards, pilot-first CTAs preserved).
6. **~~#113 design/public~~** — **CLOSED** (PR #135 audit + PR #136 i18n-only CTA alignment + PR #138 homepage cleanup).
7. **~~#114 middleware/security~~** — **CLOSED** (PR #132 audit + PR #133 regression tests).
8. **~~#116 docs truth~~** — initial index merged (#128); ongoing housekeeping only.
9. **~~#117 stale branch archival~~** — plan (#129), dry-run (#130), execution (#131) complete; no broad merges.

---

*For deployment topology and canonical paths, see `docs/runbooks/DEPLOYMENT_SOURCE_OF_TRUTH.md`. For live/staging smoke policy, see `docs/ops/LIVE_STAGING_SMOKE_RUNBOOK.md`.*

Next report-result gap: [hard audit](audit/2026-10-12-report-media-result-hard-audit.md). Reuse current provider/source/queue contracts; no duplicate execution or fake source entities. Physical readiness: [report](reports/customer-physical-gallery-2026-10-12/RESULT.md).

## AI install/evaluation plans — 2026-12-13

Docs task: docs/ai-install-evaluation-2026-12-13, baseline main 27337cecc7f2438d811a348ddd458fcc52642114; prior #579 MERGED. Canonical [AIST plan](roadmap/AISTROYKA_MEGA_ROADMAP_CUSTOMER_FINANCE_SAFE.md) / [ROMA plan](roma/ROMA_EXECUTION_ASSURANCE_PLAN_2026-09-23.md) include explicit install/config→smoke→benchmark→integration tasks and [manifest](execution/AI_INSTALL_TEST_MANIFEST_2026-12-13.json). 39 scoped references, PLANNED_INSTALL_EVALUATION; no model/runtime execution in this docs change. #615/#616/#618/#617 reused, remaining actual-boundary/evidence acceptance kept. [Task](tasks/2026-12-13-ai-install-evaluation.md) · [handoff](handoff/2026-12-13-ai-install-evaluation.md). [Draft PR #620](https://github.com/2qjckdknjf-ctrl/Aistroyka-web/pull/620) OPEN/DRAFT; first observed HEAD 7a4d54fbb80f2f3358542cb76342e01e7bfd3816, exact remote contents read back successfully. Registry records this dated first HEAD; fetch current PR HEAD before continuation.
