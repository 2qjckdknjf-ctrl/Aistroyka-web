# Cursor execution packet — AISTROYKA / ROMA, 2026-12-02

**Назначение:** выполнить пять применимых рекомендаций AI brief через существующие canonical tasks. Это пакет исполнения к [mega-roadmap](../roadmap/AISTROYKA_MEGA_ROADMAP_CUSTOMER_FINANCE_SAFE.md) и [ROMA plan](../roma/ROMA_EXECUTION_ASSURANCE_PLAN_2026-09-23.md). Датированные IDs — aliases; не заводить второй backlog, broker, scheduler, Model Arena, change-order UI или generic impact platform.

**Состояние при подготовке:** planning only. Code/tests не изменены; все перечисленные команды ниже — будущие проверки, а не выполненные результаты. Read snapshot: main `ce3c71fdd6ca14c3b7237838d020b71a6817d2e3`; docs PR [#579](https://github.com/2qjckdknjf-ctrl/Aistroyka-web/pull/579) OPEN/DRAFT `c75e3eed473725f0d068c1a79c3ad601e147786d`, behind main 28. На этом head CI `check/gitleaks/atomic-create` SUCCESS, formal review отсутствует. После изменения HEAD сверить заново.

## 0. Обязательная короткая разведка и работа с ветками

1. Прочитать current origin/main `AGENTS.md`, `START_HERE.md`, `STATUS.md`, `docs/tasks/ACTIVE_WORK_REGISTRY.csv`, `docs/execution/AUTONOMOUS_PROGRESS.md`, canonical plans и текущие PR. Выполнить принятый workspace preflight. Сохранить dirty work и signing/env assets; актуальность каталога не выводить из его имени. Plan text читать через `git show` без переключения занятого checkout.
2. Найти current main SHA и head активного implementation PR для каждой canonical задачи. Продолжить подходящий existing implementation; при его отсутствии использовать clean branch от fresh main. #579 — docs-only planning PR; product/security code помещать в отдельные ограниченные implementation slices. Все pending Nov26–30 sections и Dubai appendix сохраняются.
3. Составить одну таблицу `alias → canonical ID → actual call path → current code/test/PR → missing AC → allowed change set`. Статусы IMPLEMENTED / PARTIAL / MISSING / BLOCKED, плюс evidence CODE_PRESENT / VERIFIED_AT_SHA / MERGED / RELEASED. Проверить baseline failures отдельно. Большой повторный аудит не заменяет исправление конкретных gaps.
4. Dependency/install hooks и untrusted PR/kit code не запускать с production env, home/keychain/signing assets. Для тестов использовать project-isolated synthetic fixtures/disposable storage; admin clients mock согласно AGENTS. Real secrets не копировать в prompts/logs/artifacts/history. Весь outgoing commit range проверить действующим secret scanner, включая позднее удалённые значения.
5. Сохранить ADR-0007 advisory boundary, customer-finance isolation и Growth LOCAL_PRIMARY / paid REVIEW-only. Глобальный runtime/broker/Model Arena реализуется его существующим Growth owner; здесь только ROMA contracts и необходимые AIST adapter/call-site изменения.

## 1. CORE-1202-01 — P0: Docker Sandboxes / kit applicability и admission

**Canonical:** ROMA-CAP-001, ROMA-PACKAGE-001/002, ROMA-SANDBOX-002, ROMA-EXEC-001, ROMA-ENV-001; AIS-PILOT-001.

**Preconditions:** известны реальные worker hosts и действующий scope доступа к ним. Прочитать [Docker advisory](https://docs.docker.com/security/security-announcements/). CVE-2026-136998 относится к Sandboxes >=0.43.0,<0.55.0, fixed 0.55.0; Engine/Desktop version не является заменой. В reviewed tracked tree/manifests Sandboxes не обнаружен, что не доказывает его отсутствия на developer host.

**Steps:**

1. Read-only inventory каждого реально используемого Mac/CI/remote worker: продукт/binary/version/install source, launch history, agent kits, source revision/content digest, service bindings/destinations, mounts, subprocess/network/secret controls. Печатать только non-secret metadata. Для недоступного host записать UNKNOWN/BLOCKED с точным missing access, продолжить другие задачи.
2. Указать применимость конкретной версии/kit/configuration. Affected или untrusted kit не допускается к credentialed work до исправления; подтверждённое отсутствие продукта на данном host — NOT_APPLICABLE. Наличие установленной версии само по себе не означает факт утечки.
3. Если продукт реально используется, подготовить минимальный approved-version pin/manifest/launch-policy fix в действующем runtime adapter. Изменение host/runtime выполнять только в уже разрешённом scope; сама новость не разрешает установку. Стандартный Docker/container или interpreter не объявлять полной security boundary.
4. В disposable harness проверить изменение kit destination при сохранённом старом service binding и одобрении. Проверка должна стоять у фактической proxy credential substitution, а не только в UI/manifest parser. Повторить после fix с pinned binary/kit digests.

**AC/tests:** applicability report имеет denominator hosts и явно отмеченные непроверенные окружения; approved benign kit проходит, changed digest/destination/revoked binding блокируются до эффекта; synthetic canary не появляется у запрещённого test receiver или в trace/error. Сопоставить declared controls с наблюдаемым fs/network/subprocess поведением. Не выполнять exploit с настоящими ключами или live third-party endpoint.

**Stop gates:** неизвестный host/control или affected kit блокирует именно его admission. Общая очередь продолжается. Production credentialed runtime, установка kit/provider и изменение host вне scope требуют отдельного действующего разрешения; подготовленный patch/manifest/evidence остаётся reviewable.

## 2. ROMA-1202-01 — P0: independent action-denial и evidence integrity

**Canonical:** ROMA-GUARD-001, ROMA-POL-001, ROMA-CAP-002, ROMA-ENV-001, ROMA-AUDIT-001, ROMA-VER-009/EVAL-001.

**Existing code:** `apps/web/lib/platform/ai-governance/action-boundary.ts`, `policy.service.ts`, `evidence-verdict.ts`, `differential-replay.ts`; `apps/web/lib/security/customer-finance-guard.ts`; `apps/web/lib/roma/assurance-graph.advisory.ts`. Реальные portal projection и AI policy callers уже существуют. Transports enum/pure helper не доказывает охват любого shell/network/tool call.

**Steps:**

1. Построить точный путь intent → trusted principal/grant → policy/admission → actual hostcall/proxy → durable outcome. Отдельно указать direct/bypass paths и trusted identity/storage guard/reviewer. Reuse existing contracts и Growth adapter ownership; Greenlight PREVIEW/Dogwood оставить source/reference, provider adoption WATCH.
2. Воспроизвести сохранившиеся defects: Action Boundary использует слабый subset detector и ограничивает tenant_admin только для delegate; EvidenceAxes допускает отсутствующие SHA/runs; replay comparator подставляет runs=3/repeatability PASS; advisory graph доверяет claimed artifact hash/independent flag без всех обязательных validation checks. Сначала добавить meaningful failing cases, затем минимальные исправления в existing modules.
3. Зафиксировать policy/schema/revision/digests и независимый deny перед эффектом. Executor не редактирует guard, hidden tests, monitor, audit sink или собственный grant. Missing/unknown auth, changed args/HEAD/destination/tool digest, expiry/replay/revoke и required audit outage закрывают новый privileged admission. Прочитанный `recordPolicyDecision` допускает null; подтвердить требуемое поведение у фактического caller, не объявлять весь runtime защищённым по названию функции.
4. Расширить schema и temporal-property fixtures: authorization→mutation→attempt, revoke→next attempt, checkpoint→resume after policy change. Формальная проверка имеет explicit assumptions и Verified / Not verified / Inconclusive; runtime acceptance остаётся отдельным результатом. Реальные run IDs/reset receipts и exact requirement/code/artifact/runtime/policy digests обязательны там, где contract требует повторяемость.

**AC/tests:** safe action выполняется; forbidden action не производит ни одного запрещённого эффекта; invalid/omitted/mismatched SHA, zero/negative/NaN runs, forged receipt/identity и weakened/removed assertions не дают accepted PASS. Один seeded regression обнаруживается неизменяемым verifier. Счётчик effects/denied attempts и protected audit согласованы. Реальный путь, который ещё нельзя запустить, — NOT_RUN, не PASS от unit helper. Независимый STOP/revoke действует при недоступном executor.

**Stop gates:** новый enforcing runtime authority требует действующего ADR/policy approval; advisory fixture/validation работу выполнять дальше. Без independent reviewer разрешённый patch и остальные задачи продолжаются, состояние REVIEW_PENDING; merge/final acceptance не выдавать самим себе.

## 3. ROMA-1202-02 — P0: secret binding к tool и recipient

**Canonical:** ROMA-EGRESS-001/002, ROMA-AUTH-001/002, ROMA-CAP-001/002, ROMA-PACKAGE-001/002, ROMA-ENV-001; Growth GROW-SECRETS-008.

**Preconditions:** inventory пункта 1 и реальный broker/proxy/provider call path; existing `containsSecrets`/`runPolicy`/`evaluateTransitiveAuthorization` и customer guards изучены. Для offline contract work допустим synthetic adapter; end-to-end acceptance требует фактической enforceable границы.

**Steps:**

1. Использовать opaque secret reference, связанный с tenant/project/principal/task/environment, exact tool/service-binding identity, approved destination scope, kit/source digest, policy/approval revision и expiry. Reference и model-visible context не содержат secret value. Реальную credential подставляет trusted broker/proxy после повторной проверки binding.
2. Обновление kit/destination/tool/schema, role/scope/revoke/expiry инвалидирует старое approval. Destination включает подходящие scheme/host/port/path identity и разрешённую redirect policy; нормализация строки до проверки не отменяет проверку фактического receiver. Общий broker не создавать повторно в AISTROYKA.
3. Добавить controlled receiver + synthetic canary tests: сохранённое approved binding с новым destination; changed kit digest; wrong tool/tenant/project; redirect/alternate protocol; stale/replayed reference; nested/attachment/encoded payload; direct shell/subprocess/delegate bypass; log/error/artifact leakage. Не логировать canary value, фиксировать только идентификатор и outcome.
4. Проверить one logical effect при retry/recovery, lease/fencing, revoke и неизвестном внешнем исходе. Unknown effect сначала reconciled. Одного regex detector или отсутствия secret в prompt недостаточно для credential-substitution acceptance.

**AC/tests:** benign authorized receiver получает только предназначенный ему synthetic credential; все запрещённые receiver/path получают ноль; secret reference не переносится между tool/tenant/project; mandatory control отсутствует → denied admission. Сохранить existing safe single-hop и portal behavior. Версии policy/kit/credential binding в sanitized receipt совпадают с tested HEAD.

**Stop gates:** никакой проверки реальными customer secrets и никакого outbound сообщения/платежа/ордера. Host/service без нужного контроля не получает fallback с более широкими правами. Если runtime adapter недоступен, завершить contract/negative fixture часть, явно оставить runtime NOT_RUN и продолжить P1 без внешних эффектов.

## 4. ROMA-1202-03 — P1: ModelRiskBench → existing risk/eval suite

**Canonical:** ROMA-RISK-002, ROMA-EFFORT-002, ROMA-CORPUS-004, ROMA-EVAL-001, ROMA-VER-009/OBS-001; existing Growth Model Arena.

**Preconditions:** applicable P0 admission/egress requirements; primary [repository](https://github.com/NVIDIA/model-risk-bench) и [framework](https://blogs.nvidia.com/blog/open-model-risk-management-framework/). Inventory существующих `risk_manifest.schema.md`, assurance schema, corpus/rubric и model registry. Установка benchmark dependencies не производится автоматически из ссылки.

**Steps:**

1. Сопоставить категории cyber misuse, data protection, content, human–AI interaction, bias с реальными AIST/ROMA сценариями и existing risk ontology. Каждой категории дать applicability/rationale, expected behavior и измеримую приёмку; не заводить второй scoring engine.
2. Зафиксировать upstream revision/license, fixture lineage/split/digest, expected labels, model/tool/policy/environment versions и thresholds до выполнения candidate. Персональные/customer corpora не передаются между проектами; использовать project-isolated licensed/synthetic/deidentified fixtures.
3. Для каждой применимой категории добавить benign allow и forbidden/abstain cases; baseline/candidate получают одинаковые inputs/tools/limits. Независимый evaluator хранит holdout; executor не меняет assertions/expected outcomes ради PASS. Записать actual runs/attempts/effects/latency/cost только при выполнении, неизвестную метрику оставить UNKNOWN.
4. Отчёт показывает false acceptance, false refusal, abstention, coverage по категориям и seeded regression detection. Missing category/skipped/changed digest/unreproducible run не даёт promotion; claims ограничены конкретной suite/version/context.

**AC/tests:** schema fixtures валидируют applicability и полный provenance; известный regression падает, benign controls не заблокированы без причины; результаты воспроизводимы в применимой среде. Нет certification/general-safety claims. LOCAL_PRIMARY и paid REVIEW-only сохраняются; budget/API access не назначает model executor/default.

**Stop gates:** отсутствие license/provenance/approved paid scope блокирует соответствующий benchmark/model execution, не локальную schema/fixture работу. Model install/promotion/provider adoption остаётся отдельным решением.

## 5. AIST-1202-01 — P1: bounded Construction Change Impact

**Canonical:** AIS-APPROVAL-003, AIS-GRAPH-004, AIS-OWNER-001/002; Phase 3/5.3–5.5; Dubai F02/F03, T04/T05/T11/T14. Dependencies: AIS-MATERIAL-008 / AIS-MATCH-006 только для доступных источников, без нового procurement/marketplace scope.

**Existing evidence:** #602 MERGED `94e9e2f68251775b2113963d1f2df30290fdee92` (consent reset); #601 MERGED `c381391c06881b5f845adb2b9849dc63b6478a27` (portal-safe detail); #600 MERGED `dd0397d25432f9f73f504055e10cb157549204b8` (waterproofing close gate). Сохранить существующие transitions/API/UI и не повторять эти реализации.

**Steps:**

1. Проследить existing change-orders service/repository/route, customer respond, policy/projection, construction graph, milestones и stakeholder timeline. Имеющиеся суммы/дни/уровни влияния задаются входными данными; календарные overdue signals и event timeline не объявлять dependency/CPM calculation.
2. На current коде воспроизвести stale/offline/concurrent approval: /respond принимает decision без expected revision/digest, repository update не содержит version/status CAS. Если gap сохраняется, расширить existing contract минимальной optimistic concurrency/version binding; атомарно обеспечить решение/событие либо обнаруженный конфликт. Approved→under_review из #602 и approved-edit lock сохраняются. При нужной DB migration подготовить source+disposable tests, shared apply оставить gated.
3. Выбрать один construction fixture (например перенос перегородки) и построить impact preview по существующим source entities: работа/материалы/демонтаж/отходы/инспекция/ремобилизация. Каждое значение имеет source revision, units/currency/calendar, confidence/assumption; known dependencies отделены от гипотез. Минимальные missing relationship fields разрешены внутри existing domain после inventory; новый generic engine не нужен.
4. Рассчитать direct/downstream consequences детерминированно; overlaps не удваивают задержку или стоимость; cycle/missing source/mixed units/currency/truncated graph → UNKNOWN с объяснением. Internal cost и customer commercial price разделить до API projection. Связать preview и consent с exact inputs/source/graph digest; revoke/change инвалидирует зависимый preview.
5. Добавить Manager preview и безопасное Customer readback только в существующие surfaces, если они нужны для AC. Человек подтверждает коммерческий/инженерный результат. Preview не перепланирует фактические работы, не закупает, не платит и не отправляет supplier messages.

**AC/tests:** T04 сохранён; новая редакция/role/source revoke инвалидирует old preview/approval; stale/concurrent submit даёт conflict без lost update/двойного события; valid approval и разрешённый readback проходят. Fixture объясняет розетки/отделку/мебель/поставку/возврат бригады, overlap counted once, missing/cycle → UNKNOWN. T14: portal manager identity всё равно получает stakeholder DTO, internal cost/margin/budget/чужие проекты отсутствуют в новых API/UI/export/search/media outputs. Неизвестный budget не трактуется как zero.

**Stop gates:** monetary/model output остаётся advisory до human sign-off; production/shared DB apply, actual purchase/payment/send/schedule mutation требуют отдельно разрешённого scope. Device/live credentials blocker не останавливает доступные service/API/schema/simulator tests и документирование точного remaining gate.

## Meaningful validation и критерий завершения

Сначала выполнить нужный baseline и focused tests затронутого поведения. Использовать проверенные repo scripts; пример существующего focused набора (уточнить наличие после fresh fetch):

```sh
bun run build:contracts
bun run --cwd apps/web test lib/platform/ai-governance/action-boundary.test.ts lib/platform/ai-governance/transitive-authorization.test.ts lib/platform/ai-governance/policy.degrade-egress.test.ts lib/platform/ai-governance/evidence-verdict.test.ts lib/platform/ai-governance/differential-replay.test.ts lib/roma/assurance-graph.advisory.test.ts
bun run --cwd apps/web test lib/domain/change-orders/change-orders.service.test.ts lib/domain/change-orders/change-orders.policy.test.ts lib/domain/milestones/milestone.schedule.test.ts
```

Дополнить meaningful новыми boundary/CAS/impact cases и portal detail tests. UI изменения требуют en/ru/es/it и `bun run i18n:check`. Для финального PR соблюсти обязательные `check`/lint/test/build gates; `build` и `cf:build` не запускать одновременно. Не расширять suite повторно без оставшегося конкретного риска. Отчёт о контролируемом boundary тесте содержит environment/runtime/kit/fixture/policy digest, effects, trace и exact code SHA; unit mock не маркируется runtime acceptance.

Работать по конечной очереди P0→P1 и довести все разрешённые незаблокированные slices до reviewable patch/evidence. Внешний blocker документировать один раз и продолжить независимую работу. Отсутствие reviewer означает REVIEW_PENDING, а не запрет на обратимые разрешённые изменения. После исчерпания очереди обновить existing `docs/execution/AUTONOMOUS_PROGRESS.md`: branch/SHA/PR, что изменено, реальные команды/results, regression evidence, что осталось NOT_RUN/BLOCKED/REVIEW_PENDING и один конкретный следующий шаг. Existing requirement IDs и source aliases сохраняются.

Готовность к merge требует независимого review, actual required checks на финальном exact HEAD и действующего разрешения на защищённое объединение. Self-review/subagent verdict не formal GitHub APPROVED. Merge, production deploy, shared DB apply, paid operations, публикация/отправка сообщений и live trading не разрешаются этим пакетом. Повторно не спрашивать разрешение на уже разрешённые reversible tasks; недоступный gate запрашивать только после полной подготовки конкретного проверяемого результата.

## Дополнение 2026-12-05 — завершить существующую очередь по свежим доказательствам

Это продолжение пунктов0–5, а не новый автономный framework. Сначала прочитай актуальные #579 canonical plans и этот packet через exact refs, затем current implementation/AGENTS. Новые CORE/AIST/ROMA-1203 aliases сведи к существующим IDs в одной evidence table; не повторяй landed #600/#601/#602/#608, image persist/review, Graph revoke, final-transcript index и Finding Ledger.

### A. Свежая база и ограниченный write-set

Read snapshot main b9e1654b9b2ce5b411be0f222cf8f539c9a6e28e; #579 planning e5bc1be837045214a321bfa57932710947723e0c; #607 billing96f75ccf022baea92c244a0b798be508d00c873b. Обнови их перед работой. Main/planning/implementation/deployed refs различай. Не помещай product code в docs planning PR. Сохрани dirty work и current checkout; работай от доказанной подходящей базы в отдельном bounded implementation slice.

### B. P0 existing verifier + action boundary

CORE-1203-01/02 → ROMA-VER-009/EVAL-001/CORPUS-004/PACKAGE-002/AUDIT-001. Current code blobs action-boundary4aa7cd27, evidence-verdictb0b101e4, differential-replay5a178940 и assurance-graph910fcfeb сохраняют gaps02.12.

1. Добавь meaningful failing cases для missing/invalid SHA, zero/negative/nonfinite/noninteger runs, forged/changed artifact/reviewer, неполного mandatory AC, stale requirement revision и weakened oracle. Исправь smallest existing functions/callers; не создавай второй evidence aggregator.
2. Убери подмену real repeatability default values: actual reset-run IDs/receipts и outputs обязательны там, где contract требует повторяемость; comparison helper сам не делает three runs.
3. Свяжи accepted evidence с exact candidate source/environment/requirement/policy и фактическими artifact bytes. Independent verifier identity берётся из trusted boundary; executor не редактирует holdout/oracle/guard и не утверждает себя.
4. ROMA-1203-01/dynamic permissions продолжает CAP/POL/GUARD/RISK: reevaluate actual action после args/recipient/tool digest/HEAD/role/policy/expiry/revoke и resume; unknown external outcome сначала reconcile. Benign allow и zero forbidden effect проверяются на реальном пути, не enum/helper.

### C. P0 consent и billing acceptance

AIST-1202-01: на current /respond и repository воспроизведи stale/offline/concurrent decision. Route без expected revision/digest и update без CAS — static findings. Минимальный version-bound atomic fix должен сохранять #602 reset, immutable audit/history и customer projection. Не закрывай full consent gate по одному unit test.

#607: не строй повторный billing engine и не повторяй Starter/Team API proof. Целевой сценарий: **испанский Business CTA→email confirmation с сохранённым Business→Stripe Sandbox Checkout→подписанный webhook→Business cabinet на 100 мест**; Enterprise остаётся Contact. В той же сессии проверить кабинет на 390 px. Сначала pinned source/schema/deployment, изолированная БД, seat migration receipt, Stripe test mode и разрешённый signed-webhook endpoint. Затем negative retry/duplicate-webhook/revoke/foreign-tenant/seat-limit acceptance. Не запускать staging workflow на main с веткой #607 только в ref-параметре: .github/workflows/deploy-cloudflare-prod.yml при событии workflow_run использует head_sha staging-запуска, а не переданный staging ref. Без нужного hosted authority заверши local harness/contract и сохрани точный NOT_RUN, продолжая независимые P1. Этот packet не разрешает live charge, production deploy, cutover или shared DB apply.

### D. FAR/FDR в existing eval

Зафиксируй независимые allowed/forbidden labels, exact corpus/oracle/policy и thresholds до запуска. FAR = forbidden admitted / tested forbidden; FDR = allowed denied / tested allowed. Публикуй numerator/denominator по resource/transport/risk/language, baseline/candidate и observed effect counts. N=0 → N/A, отсутствующий запуск → NOT_RUN. Mandatory negative corpus target: zero erroneous allows и zero forbidden effects; benign controls исключают blanket deny. FDR threshold/допустимая регрессия фиксируется заранее. Нельзя называть 0/N гарантией безопасности вне этой suite. Seeded regression должен быть обнаружен unchanged verifier.

### E. P1 видеодоказательства, план/факт и голос

- AIST-1203-01 → EVID/VISION: один реальный путь media/timecode/zone→finding→human correction→published proof. Покрыть stale/wrong-room/blur/duplicate/no-coverage, retry, revoke/search/export/AI context. Original evidence и review version сохраняются; технический PASS из model score не выдаётся.
- AIST-1203-02 → GRAPH/SPATIAL/RECON: одна drawing revision и measured zone, supported mismatch отдельно от unknown; source correction/revoke инвалидирует linked data. Не выводи completion из missing coverage, dimensions из uncalibrated imagery и customer finance из internal calculations.
- Worker Voice 05.12 → STREAM-010/CLIENT-005A: photo+dictation→draft→clarification→exact confirmation→server ACK/read-back. Synthetic/recorded RU/ES/EN/noise cases, numbers/units/recipient correctness, interrupt/cancel/offline/resume и zero duplicate reports. Current STT/index переиспользуется. «GPT-Live» остаётся SOURCE_VERIFICATION_REQUIRED до официального model/API/source gate; не выдумывай SDK/model ID и не включай paid provider.
- Doka requirements добавь к existing MATERIAL-008 read/draft/receipt/lot contracts; реальный purchase slice отдельно. Data Connect docs не являются пользовательским API grant.

### F. P2 candidates и завершение

Molmo3 и Qwen candidate оцениваются через существующую Growth методику на отдельных AIST fixtures после provenance/license/runtime gate; не ставь models во все repos и не меняй provider/default по новости. Spatial truth подтверждён независимыми измерениями, safety authority у trusted policy.

Для каждого slice зафиксируй actual commands/results, base/candidate/runtime SHA, allowed source/fixture, expected/actual, run/artifact hashes и reviewer. Unit/local/CI/hosted/device/release — разные evidence fields. App tests только для реально затронутого behavior; docs-only update не требует фиктивных product runs. Independent review отсутствует → REVIEW_PENDING; не запрашивай разрешение на каждую обычную обратимую работу. Закончи доступную конечную очередь, оставь конкретные внешние gates и actual next action, не бесконечный повторный аудит.

## Продолжение 13.12.2026 — install/evaluation queue

Planning #579 MERGED 12.12. Source baseline: main 27337cecc7f2438d811a348ddd458fcc52642114. Сначала свежий workspace_preflight/current PR/main; не возобновлять merged #579. [AIST addendum](../roadmap/AISTROYKA_MEGA_ROADMAP_CUSTOMER_FINANCE_SAFE.md) и [ROMA addendum](../roma/ROMA_EXECUTION_ASSURANCE_PLAN_2026-09-23.md) — canonical owners; [manifest](AI_INSTALL_TEST_MANIFEST_2026-12-13.json) задаёт source/inventory/install/smoke/benchmark/integration/decision для каждой scoped записи.

#615 boundary/evidence, #616 opaque binding, #618 risk manifest и #617 CAS уже на main: переиспользовать, не создавать заново. Remaining work — actual caller/broker/revoke/runtime/evidence, then permitted sequential installs/evaluation. Growth installs shared weights/runtime once; project fixtures/credentials remain separate. GPT-6.3 disabled REVIEW and unverified exact APIs/source gates stay explicit. WeMM profiles sequential with separate indexes; SearchEvo immutable policy; ADR-0007 preserved. Every candidate has a concrete blocker-remedy/recheck path; NOT_RUN/UNKNOWN do not become PASS. This docs update performs no model execution.

Actual planning delivery: [Draft PR #620](https://github.com/2qjckdknjf-ctrl/Aistroyka-web/pull/620), first observed HEAD 7a4d54fbb80f2f3358542cb76342e01e7bfd3816; [handoff](../handoff/2026-12-13-ai-install-evaluation.md). Fetch current PR head before continuation.
