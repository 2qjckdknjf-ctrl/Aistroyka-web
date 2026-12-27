# STATUS — AISTROYKA

## AI install/evaluation plans — 2026-12-13

Docs task: docs/ai-install-evaluation-2026-12-13, baseline main 27337cecc7f2438d811a348ddd458fcc52642114; prior #579 MERGED. Canonical [AIST plan](docs/roadmap/AISTROYKA_MEGA_ROADMAP_CUSTOMER_FINANCE_SAFE.md) / [ROMA plan](docs/roma/ROMA_EXECUTION_ASSURANCE_PLAN_2026-09-23.md) include explicit install/config→smoke→benchmark→integration tasks and [manifest](docs/execution/AI_INSTALL_TEST_MANIFEST_2026-12-13.json). 39 scoped references, PLANNED_INSTALL_EVALUATION; no model/runtime execution in this docs change. #615/#616/#618/#617 reused, remaining actual-boundary/evidence acceptance kept. [Task](docs/tasks/2026-12-13-ai-install-evaluation.md) · [handoff](docs/handoff/2026-12-13-ai-install-evaluation.md). [Draft PR #620](https://github.com/2qjckdknjf-ctrl/Aistroyka-web/pull/620) OPEN/DRAFT; first observed HEAD 7a4d54fbb80f2f3358542cb76342e01e7bfd3816, exact remote contents read back successfully. Registry records this dated first HEAD; fetch current PR HEAD before continuation.

## Plan-exec Dubai — 2026-11-30

MERGED through #595 T11 (`0319468d`). Next: T15 protocol revoke on `fix/handover-protocol-revoked-t15`. Evidence `docs/reports/plan-exec-delta-2026-11-30/`. Device/Play/Gemini OWNER_GATE.

## Mode B distribution — 2026-11-29

Staging/prod `buildStamp.sha7=221f388`. iOS W/M/C UITest login smoke PASS; TestFlight build `2026112901` upload + ASC **VALID** (3 apps). Android AAB `versionCode=2026112901` Play internal **draft** for Worker+Manager; Customer Play package **NOT_FOUND** (create listing). Evidence: `docs/reports/plan-exec-delta-2026-11-29/MODE_B_UPLOAD_2026-11-29.md`. Device smoke / Play completed / Android Customer Play listing OWNER_GATE.

## Apps smoke QA — 2026-11-29

Staging/prod `buildStamp.sha7=e107190`. iOS W/M/C login + Worker/Manager V4.3 preview UITests PASS; Android assemble + instrumented login tags PASS (session-clear fix). ASC builds VALID; Play internal drafts. Evidence: `docs/reports/plan-exec-delta-2026-11-29/APPS_SMOKE_QA_2026-11-29.md`. Device/Gemini/ZDR/Play-completed OWNER_GATE.

## iOS Manager completeness/recon — 2026-11-28

Staging/prod live `buildStamp.sha7=0517795`. Web completeness/recon already on main; iOS Manager gains additive `ProjectCompletenessReconView` over existing APIs (templates/evaluate/findings). Evidence: `docs/reports/plan-exec-delta-2026-11-28/IOS_MANAGER_COMPLETENESS_RECON_2026-11-28.md`. Gemini/ZDR/device/Play-completed remain OWNER_GATE.

## Customer iOS brand + Mode B — 2026-11-28

AiStroykaCustomer aligned to V4.3 brand kit (navy/`#FFC400`); login UITest PASS; TestFlight build `2026112802` upload + ASC **VALID** (Delivery UUID `d9e6a5cb-…`). Evidence: `docs/reports/plan-exec-delta-2026-11-28/CUSTOMER_MODE_B_AND_BRAND_2026-11-28.md`.

## Plan-exec follow-through — 2026-11-28 (Mode B + finish)

Mode B executed same session after gate verify: iOS Worker+Manager build `2026112801` → TestFlight upload SUCCEEDED + ASC **VALID**. Android AABs `versionCode=2026112801` → Play internal **draft committed** (completed blocked by residual Play Console targetSdk error). Evidence PR **#571** → `9553c585`; Dependabot security-crypto **#568** → `5f520b15`. Portal/share Action Boundary + hosted integrity migrations already applied. Dependabot majors still open. Gemini/ZDR/device + Play draft→completed remain OWNER_GATE. Deploy tip at Mode B start: `e53c82a6` (#570).

## Plan-exec follow-through — 2026-11-28 (continue)

Portal/share Action Boundary wiring extended to all remaining portal GETs + proof share. Hosted integrity migrations applied via MCP (remote `20261128204817`–`029`; see `MIGRATION_APPLY_RECEIPT_2026-11-28.md`). Dependabot majors left open (CI fail / major bumps). Gemini/ZDR/Mode B/device still OWNER_GATE.

Weekly delta `Cursor / Codex execution delta — 2026-11-28` executed. **#560** → `b2929ef5` (differential replay + portal Action Boundary + #533 portal fixes). **#530** → `7ffcd0c2` (Dependabot Bun). Main tip `b2929ef5`. P1 GigaAM/d1.3 RESEARCH_DEFER. Hosted migration apply / Gemini / ZDR / Mode B / device remain OWNER_GATE. Evidence: `docs/reports/plan-exec-delta-2026-11-28/`.

## Plan-exec follow-through — 2026-11-27

Weekly delta `Cursor / Codex execution delta — 2026-11-27` executed. P0 Action Boundary + evidence verdict merged **#557** → `82119b95`. Monthly integrity/deps protected merges: **#547** `2e6abaa0`, **#553** `9db67515`, **#554** `ceb5dde2`, **#555** `1dbd927b`, **#556** `9a64a4c5`, **#552** `5debb153`. Docs receipts **#558** → `80ffa442` (main tip at branch start). Nemotron → RESEARCH_DEFER. Hosted DB apply still needs receipts. Gemini/ZDR/Mode B/device OWNER_GATE. Evidence: `docs/reports/plan-exec-delta-2026-11-27/`.

## Plan-exec follow-through — 2026-11-25

Staging/prod `101c824`: MATERIAL list GET live PASS; Graph read + completeness/recon GET PASS; iOS simulator UITest (W/M/C) PASS. Main tip may include later docs merges. Dependabot enabled (1 critical proxy-addr + highs inventoried, no blind bumps). Gemini video still BLOCKED (no Worker key). Remaining OWNER: Gemini key, ZDR, Mode B upload, physical device.


## P0 закрыт — 2026-11-19: Supabase снова доступен

Живая проверка 2026-11-19 08:33 Europe/Madrid: `GET /api/v1/health` на `aistroyka.ai` и `staging.aistroyka.ai` → **200**, `ok: true`, `db: ok`, `supabaseReachable: true`, `buildStamp.sha7 = f6f56b8`. Staging smoke (`apps/web/scripts/smoke-staging.sh`) → PASS. DNS `vthfrxehrursfloevnlp.supabase.co` резолвится. Авария ~2026-11-09 → восстановление владельцем 2026-11-19 (тот же проект, без нового).

GDPR Deletion Processor: прогоны 14–18 ноября падали с HTTP 503 `Failed to list tenants` из‑за БД. `workflow_dispatch` из агента — GitHub 403; следующий schedule 02:20 UTC (03:20 Europe/Madrid). Ручной запуск: Actions → GDPR Deletion Processor → Run workflow.

Исправления аудита (ждут non-author APPROVED): #489 отчёт, #490 `/smoke`+robots, #491 stakeholder fail-closed, #492 Next 15.5.29, #493 runtime health monitor, #494 дубликаты «(1)», #495 i18n support/uploads, #496 docs truth, #497 smoke 503=FAIL, #498 owner/platform route tests. Legal/store/billing 7-day — `OWNER_GATE`.

## Актуальная плановая сверка — 2026-10-30

Локальный conveyor Oct-23 закрыт: [closure](docs/reports/conveyor-closure-2026-10-28/RESULT.md). Main tip после #480–#483: `ff7d0894`. Hosted SQL applied (grants, quantity/material/corrections/captions, completeness evaluations, intake_draft unique, tender findings).

Stage2a A01–A05 + MATERIAL-008 + CORRECTION-009 + MEM-016 + STREAM-010 (#480) + RULE-015 (#481) + CLIENT-005A idempotency (#482) + RECON-017 Finding Ledger (#483) на main. Closures: [STREAM-010](docs/reports/ais-stream-010-closure-2026-10-30/RESULT.md), [RULE-015](docs/reports/ais-rule-015-closure-2026-10-30/RESULT.md), [005A](docs/reports/ais-client-005a-idempotency-closure-2026-10-30/RESULT.md), [RECON-017](docs/reports/ais-recon-017-closure-2026-10-30/RESULT.md). Следующее локальное: Manager UI для completeness/recon, Graph invalidate-on-revoke. Live Gemini/Worker fixtures и legal/store/billing 7-day — `OWNER_GATE`. [Очередь](docs/roadmap/AISTROYKA_MEGA_ROADMAP_CUSTOMER_FINANCE_SAFE.md#действующая-очередь--консолидация-2026-10-23).

## Дополнение 2026-10-20 — полный аудит включён в план

**Текущая задача документации:** `docs/aistroyka-audit-v2-plan-2026-10-20`. [Task](docs/tasks/2026-10-20-audit-v2-plan-integration.md), [handoff](docs/handoff/2026-10-20-audit-v2-plan-integration.md), [интеграция 97 пакетов](docs/roadmap/AISTROYKA_V2_AUDIT_INTEGRATION_2026-10-20.md). Состояние: открыт [PR #453](https://github.com/2qjckdknjf-ctrl/Aistroyka-web/pull/453) (docs-only); текущий HEAD всегда получать из GitHub PR. Ни один V2 implementation/runtime/release gate этим не закрывается. Следующий docs слой — [PR #455](https://github.com/2qjckdknjf-ctrl/Aistroyka-web/pull/455) (Oct-23 evidence/materials queue), stacked on #453.

Факты сверены 2026-10-28 после protected merges: #446/#447/#457/#448/#449/#458. Hosted SQL applied for private-helper grants, `ai_analysis.platform_job_id`, и human-review columns. Durable report-media persist + manager review gate в main; Graph lineage/video/live Worker fixture остаются следующими. Legal/store/billing/time gates сохраняются.

## Исторический операционный снимок 12 октября

Факты сверены 2026-10-12. Последний наблюдённый main: `ec0c2c6f333b21a44684ea944fe90d9f973a158d` (#444). Текущий main при продолжении определяется свежим `origin/main` и GitHub. Исторические доказательства оригиналов: #437, 13 живых HTTP-проверок PASS; следующие изменения очереди имеют отдельные отчёты.

Текущий проверенный runtime: staging/apex/www `ec0c2c6` (#444), staging 38203225218 / production 38203511775 SUCCESS. #444 required CI 38202800356 SUCCESS, final HEAD 3e8338c5, точное независимое одобрение и защищённое объединение. #443: четыре live handler/SDK reconciliation проверки PASS; четыре session rows и два PNG удалены.

Активная задача: `fix/platform-maintenance-lease-recovery-2026-10-12` в архивной рабочей папке runtime verification. 83 job/route теста и четыре native PostgreSQL recovery контракта PASS; [recovery proof](docs/reports/platform-maintenance-recovery-2026-10-12/RESULT.md). Две точные старые блокировки QA возвращены в queued с аудитом; шесть старых maintenance claims других компаний ждут защищённого rollout/restore. Один AI job с существующим report/attachment удерживается до durable-result/idempotency контракта. Recovery helper исключает AI и push. После этого — [сохранение report-media результатов](docs/audit/2026-10-12-report-media-result-hard-audit.md), human review/Graph/video и reviewed preproject extraction. Получить свежие main/PR/registry и preflight перед продолжением.

| Контур | Факт | Следующая работа |
|---|---|---|
| Оригиналы и доступ | #433/#434 вызвали runtime-регрессию; #436 локализовал stream_open; #437 исправил несовместимый redirect:error. Пять реальных SDK/Workerd контрактов и 13 живых PNG/Proof Pack/PDF/revocation проверок PASS | Проверить production и свежий SHA после последующих публикаций |
| Публикация | #432 web/API/unique-source rollout доставлен; #435 native Manager реализован, live simulator 1/1 PASS и независимый readback published=false; три приложения smoke PASS на предыдущем HEAD | CI/review #435 завершены; серверный runtime подтверждён; API flow 12/12 PASS, camera/native Worker UX отдельно |
| Customer | #431 web/iOS gallery и live simulator image decode PASS | iPhone wired/Developer Mode, Debug build PASS; два UI initialization timeout, 0 tests. Ожидается UI Automation readiness. Camera/manual keyboard/OAuth/push/offline/store отдельно |
| Vision | #438 исправил transport; живой job завершён, один результат привязан к media/job/tenant; strict provider gate exit 0, fallback 0 | Durable audit PASS в #439; report-media handler пока отбрасывает результат. Lease/source-safe persistence и human review → video/Graph lineage |
| БД и очистка | 11 источников / 10 remote IDs в receipts, 199 записей истории; в этом срезе новых DDL нет. Свежий тестовый PNG/PDF/share/document, восемь записей и Auth удалены; task sessions закрыты | Historical full-reset/drift отдельно; до каждого apply свежий receipt preflight, применённый SQL неизменен |
| План | Ручной intake, async request_key, Graph persistence и Customer уже существуют | Source-linked Vision/Graph → reviewed preproject extractor; Android D2/live camera после зависимостей. Legal/store/billing 7-day gates требуют реальных внешних/временных доказательств |

[Worker API proof](docs/reports/worker-publication-flow-2026-10-12/RESULT.md), [Async Vision live proof](docs/reports/async-vision-live-2026-10-12/RESULT.md), [Runtime repair](docs/reports/private-original-runtime-2026-10-12/RESULT.md), [native Manager](docs/reports/manager-native-publication-2026-10-12/RESULT.md), [registry](docs/tasks/ACTIVE_WORK_REGISTRY.csv), [plan/fact](docs/roadmap/CURRENT_EXECUTION_STATE_2026-10-11.md), [receipts](docs/ops/VERIFIED_DB_MIGRATION_RECEIPTS.md). 74 старых смешанных PR требуют semantic review; dirty/ahead/release/cursor источники сохранены. Полная готовность проекта остаётся открытой. [Physical gallery](docs/reports/customer-physical-gallery-2026-10-12/RESULT.md).

Отдельный локальный срез 2026-10-13: C04 computational parity — PR #449 на `feat/stage2a-calculation-parity-2026-10-13` после merge #448. Чистое quantity/commercial ядро и синтетические сценарии готовы к review; targeted tests, lint и TypeScript PASS. Хранение, API и Manager/Worker интеграция остаются A01–A05; публикация и independent real-data C05 не подтверждены. [Контракт и ограничения](docs/roadmap/STAGE2A_C04_QUANTITY_ENGINE_2026-10-13.md), [задача](docs/tasks/2026-10-13-stage2a-calculation-parity.md), [handoff](docs/handoff/2026-10-13-stage2a-calculation-parity.md).

Пилотный scope остаётся `contractor-ops-only`. DAG 100% не закрыт внешними гейтами.

PR #350: [планирование Customer / ROMA](docs/handoff/2026-09-23-roadmap-consolidation.md), сверка 2026-10-13 — [product](docs/roadmap/AI_DIGEST_RECONCILIATION_2026-10-13.md) / [ROMA](docs/roma/AI_DIGEST_RECONCILIATION_2026-10-13.md). Planning changes не подтверждают новый runtime/deployment.

## Daily evidence reconciliation — 13.12.2026

В существующем Draft #620 уточнены [pilot/privacy evidence](docs/roadmap/AISTROYKA_MEGA_ROADMAP_CUSTOMER_FINANCE_SAFE.md#ежедневная-сверка-доказательств--13122026) и [ROMA evidence](docs/roma/ROMA_EXECUTION_ASSURANCE_PLAN_2026-09-23.md#ежедневная-сверка-доказательств--13122026). Runtime health 13.12 05:02:54 CET показывает staging/production 9225854; main27337ce содержит последующий docs receipt. Deletion/device и actual ROMA enforcement остаются PARTIAL; migration timestamp mismatch не требует повторного apply. Это docs continuation, не новый feature backlog; install/evaluation manifest сохранён. История выше не переписана.
