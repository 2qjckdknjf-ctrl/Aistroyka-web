# AISTROYKA — UPDATED MEGA ROADMAP FOR CURSOR
Version: 2026-11-30 (Dubai acceptance extension; existing AIS IDs and Phase 0–13 preserved)
Status: UPDATED WITH CUSTOMER FINANCE ISOLATION RULE
Purpose: Deep sequential product/engineering plan to finish AISTROYKA as a production-ready AI construction management platform.

<a id="dubai-2026-11-30"></a>

## Актуализация — 2026-11-30: допуск работ, исполнение замечаний и приёмка

**Решение:** включить выводы из разбора стройки 18 вилл в Дубае в существующую очередь AISTROYKA. Статус этого дополнения — **PLANNED / ACCEPTANCE_EXTENSION**. Реализация новых критериев, исправление найденных рисков, runtime PASS, merge и выпуск этим изменением документа не подтверждаются. Основной план остаётся этим файлом; [приложение с требованиями и приёмкой](AISTROYKA_DUBAI_REQUIREMENTS_2026-11-30.md) раскрывает его, а не создаёт второй backlog. Сохранены все предыдущие Phase/AIS/V2 и дополнения Cursor/Codex, включая 29 ноября в [Draft PR #579](https://github.com/2qjckdknjf-ctrl/Aistroyka-web/pull/579).

**Основание и свежесть:** [исходный ролик](https://www.youtube.com/watch?v=J2qPcyHVkMc), 27:36; изучены все 856 сегментов автоматической расшифровки до 27:35 и preview-кадры примерно через 10 секунд по всему выпуску. Непрерывный покадровый просмотр и отдельная сверка каждого слова со звуком не выполнялись. Рассказ участников, наблюдаемое, инженерный вывод и будущий риск разделены в реестре D01–D40. Они не являются экспертизой договоров, доказанной причиной дефекта или состоянием объектов на сегодняшнюю дату. Выборочная проверка кода — `main` [`7f322857dd35f0403dc31a954fff2b01199f5a7a`](https://github.com/2qjckdknjf-ctrl/Aistroyka-web/tree/7f322857dd35f0403dc31a954fff2b01199f5a7a), 29 ноября; это не полный аудит и не production-проверка.

### Что переиспользовать

Задачи/отчёты, `public.project_defects`, change orders, approvals, documents/acts, milestones, handover readiness, Proof Pack, Graph с источниками и отзывом, final transcript index, Finding Ledger, completeness evaluator и materials read/draft уже имеют код. Не создавать их заново. Существующий evaluator выдаёт готовность к проверке человеком, а не техническую приёмку. Текущие milestone signals не считать полноценным ресурсным графиком/CPM. Для каждого дополнения перед реализацией записать `IMPLEMENTED / PARTIAL / MISSING / BLOCKED` по свежим исходникам и evidence, отдельно от статуса решения.

На проверенном main присутствуют Manager, Worker и Customer для iOS и Android, включая [Android Customer parity #590](https://github.com/2qjckdknjf-ctrl/Aistroyka-web/pull/590). Историческое `Android D2 DEFERRED_BY_DECISION` ниже не означает отсутствия Android Customer. Не создавать приложения повторно; фактические API/UX/offline/device/store gates проверять для нужной платформы и сборки. `CODE_PRESENT`, `VERIFIED_AT_SHA`, `MERGED` и `RELEASED` остаются разными состояниями.

### P0: два ограниченных среза существующего core

| Срез внутри существующей задачи | Статическое основание | Обязательный результат и проверка |
|---|---|---|
| **Phase 9.1 / 13.3; AIS-PILOT-001 / AIS-RULE-015 — достоверная готовность** | [`defects.repository.ts`](https://github.com/2qjckdknjf-ctrl/Aistroyka-web/blob/7f322857dd35f0403dc31a954fff2b01199f5a7a/apps/web/lib/domain/defects/defects.repository.ts): `countBlockingOpen` возвращает 0 при ошибке. [`handover-readiness.ts`](https://github.com/2qjckdknjf-ctrl/Aistroyka-web/blob/7f322857dd35f0403dc31a954fff2b01199f5a7a/apps/web/lib/domain/project-handover/handover-readiness.ts): часть count-запросов теряет ошибку и использует `count ?? 0`. | Обязательные источники различают AVAILABLE / UNAVAILABLE / STALE / FORBIDDEN; результат допуска — READY / BLOCKED / UNKNOWN. Ошибка, недоступность или устаревание обязательного источника не разрешают сдачу. Условие проверяется сервером при переходе, с актуальными версиями. Отсутствующий обязательный протокол определяется из применимого перечня, даже если запись никогда не создавалась. Optional-черновик и независимая зона не блокируют весь проект. T01/T10/T11/T12/T15/T17. |
| **Phase 8.1/8.3 + 9; AIS-APPROVAL-003 / AIS-RULE-015 — доказанное закрытие дефекта** | [`defects.service.ts`](https://github.com/2qjckdknjf-ctrl/Aistroyka-web/blob/7f322857dd35f0403dc31a954fff2b01199f5a7a/apps/web/lib/domain/defects/defects.service.ts) допускает `open/in_progress → closed`; просмотренный путь не требует той же проверки, что техническая приёмка. | Сначала воспроизвести актуальный UI/API/service/DB путь и полномочия. Отдельные исходы: проверенное устранение, обоснованная отмена, дубль с основным blocker, допустимое согласованное отклонение. Для приёмки — применимое требование/редакция, метод, доказательство, reviewer; независимый принимающий там, где требуется. Повторное открытие сохраняет историю; запись статуса и аудита согласованна. Запрещённые обязательными требованиями исключения недоступны. T02/T03/T06/T13/T16. |

Обе находки имеют статус **STATIC_FINDING / NEEDS_REPRO_AND_ACCEPTANCE**. Они не объявляются подтверждёнными production-инцидентами. Текущее API/enum не заменять вслепую: спроектировать совместимое расширение и проверить существующие данные. Не откладывать ограниченное исправление обработки ошибок до появления нового AI-провайдера, большого Graph или завершения Customer-программы. Readiness разделить на проверяемые поставки: первый PR исправляет ошибки уже существующих обязательных запросов (T01 и регрессия текущих READY/BLOCKED путей); применимый перечень и область действия (T10/T17), если M0 подтвердит отсутствие нужной структуры, реализуются следующим совместимым срезом. Первый fix не закрывает полный gate без T10/T17.

### Очередь исполнения и зависимости

| Приоритет / gate | Содержание в существующих задачах | Когда срез можно принять |
|---|---|---|
| **M0 — свежая сверка** | Точные main/PR HEAD, реестр работы, существующие пути и миграции; named owner/reviewer; gap matrix с AIS/Phase, D/F/T, source revision, зависимостями и write-set. | Каждый proposed gap отделён от уже реализованного; установлен принимающий. Для ограниченной автономной работы отсутствие reviewer означает REVIEW_PENDING на приёмке, а не запрет всей независимой работы. |
| **P0 / M1 — доверие к переходам** | Два core-среза выше; требования по области действия, версии, роли, аудит, повтор/конфликт, отказ обязательного источника. Existing security/isolation P0 из delta 29 ноября сохраняются и сверяются по свежему main. | Fail-before/pass-after на подтверждённых gaps; отрицательные T01–T03/T10–T15/T17 по применимости; independent review и необходимые CI. Плановый статус не повышает implementation verdict. |
| **P1 / M2–M3 — один сквозной рабочий пакет** | F01 допуск + F02 изменения + F03 ближайшие зависимости/подтверждённая бригада + F04 техконтроль + F05 NCR + F07 передача зоны. Начать с существующего waterproofing template как ограниченного пилота, используя утверждённую проектную технологию. | Одна зона проходит от актуальных требований до приёмки и передачи; изменение/отзыв аннулирует зависимый допуск; блокировка затрагивает нужную операцию. Простои имеют причину, снятие ограничения не означает автоматического возвращения бригады. |
| **P2 / M3–M4 — материалы и исполнение портфеля** | F06 партии/приёмка/карантин/хранение; F08 матрица инспекций и частичная передача; F09 стоимость завершения/смена подрядчика; F10 календарь, логистика и доступность ресурсов. F11 многоязычные подтверждённые решения переиспользует существующие STT/index и может уточняться вместе с P1. | T04–T10/T12/T14/T15/T17 по применимости; выполнено/принято/оплачено разделены; отклонённая часть партии не попадает в работу; данные внутренних затрат доступны только соответствующим ролям. Полный CPM и реальная закупка имеют отдельный scope. |
| **P3 — прогноз и улучшение по проверенным данным** | F12 гарантия/повторяемость причин; калиброванные прогнозы F03/F09/F10 и улучшение F11/F12. Базовый warranty intake и история реализуются раньше в Phase 8/9; P3 относится к аналитике и улучшению. | Источники/качество данных и holdout определены; прогноз показан с допущениями, датой и ошибкой; обновление технологического шаблона подтверждено специалистом. Без обещанных процентов экономии или сроков по одному ролику. |

Вехи задают порядок зависимостей, не вымышленные сроки разработки. Персональные исполнители и reviewer — **не назначены**; функциональные owner roles остаются в общей таблице ниже. Один implementation PR — один ограниченный результат с нужными зависимостями. Реальные заказы/платежи/сообщения поставщику остаются отдельно от `AIS-MATERIAL-008 read/draft`, как и в существующем плане.

### Общий контракт данных, интерфейса и приёмки

- Допуск относится к `tenant → project → work package → zone/system → operation`. Переиспользовать существующие идентификаторы/связи; новую модель или таблицу добавлять только после проверки фактической нехватки. Для решения нужны requirement/source revision, evidence, actor/authority, timestamp/freshness, outcome/reason и audit; это логический контракт, не требование создать второй Project/backend/scheduler.
- В интерфейсе показывать **что мешает, какой работе, кто устраняет, до какого срока и какое доказательство снимет запрет**. Разделять «не готово» и «невозможно проверить». Worker предъявляет результат, уполномоченный специалист принимает, Manager управляет ограничениями; Customer получает только разрешённые опубликованные доказательства и коммерческие решения.
- Речь/перевод/AI создают проверяемый черновик. Действующее решение появляется после подтверждения конкретной версии, чисел, единиц, адресата и полномочий. Старое согласие или повтор запроса не разрешает изменённые объём, цену, срок или действие. Offline-конфликт не перезаписывает новую редакцию.
- Не скрывать работу без применимого контроля скрытых работ. Полнота фото/документов, `READY_FOR_HUMAN_REVIEW` и качество исполнения — разные результаты. Фото не подтверждает прочность/влажность/давление; хеш видео не доказывает время съёмки или виновника повреждения.
- Требования технологии/материала/инспекции берутся из действующего проекта, инструкции производителя и применимой юрисдикции с владельцем и датой пересмотра. Рассказ о Дубае не превращается в универсальную норму. При отсутствии требований — запрос специалисту, а не автоматический PASS.
- Внутренние cost-to-complete, авансы/маржа, рейтинги подрядчиков и финансовые риски сохраняются только в разрешённом внутреннем контуре. Незавершённый внутренний бюджет **не** становится customer-visible handover blocker (Phase 9.1). Customer approval хранит только предназначенные ему scope/price/schedule; роли и проекции проверяются на API/export/share/search/AI context.
- Приёмка расширения — [17 обязательных сценариев T01–T17](AISTROYKA_DUBAI_REQUIREMENTS_2026-11-30.md), выбранных для конкретного write-set, плюс действующие security/release gates. Матрица покрытия включает все 40 D и 12 F; D/F/T — ссылки на свидетельства и критерии, **не новые независимые requirement IDs**. Результаты привязывать к SHA/environment/fixture/reviewer; `NOT_RUN`, `UNKNOWN`, `BLOCKED` не равны PASS.
- Польза пилота измеряется по сопоставимым объёмам и собственному исходному периоду: приёмка с первого предъявления, длительность простоев по причинам, повторные дефекты/переделки, готовность фронта, своевременность поставок, ошибка прогноза и время ввода отчёта. До baseline цели и эффект не выдумывать; «60–70% времени» из фильма не переносить в физический прогресс.

**Следующее конкретное задание для Cursor/Codex:** свежая сверка → воспроизвести error-to-zero путь `countBlockingOpen/computeHandoverReadiness` и серверный переход handover → ограниченный совместимый fix с T01, регрессией текущих READY/BLOCKED путей и проверкой race/replay по write-set → независимая приёмка. Затем закрыть T10/T17 в отдельном scope/checklist срезе, если актуальная модель ещё не покрывает их; до этого полный readiness gate остаётся PARTIAL. Параллельно или следующим независимым срезом проверить и закрыть преждевременный `closed` в Phase 8. После P0 — один сквозной пакет. Продолжение инженерной работы определяется действующим заданием пользователя; это обновление плана само её не выполняет.

Исторические статусы/очереди ниже читаются с датой их среза. Приоритеты этого дополнения уточняют текущую очередь, но не отменяют подтверждённые security/release blockers, gates и prior decisions. Полная operational/release сверка выполняется отдельно по свежему SHA.

## Проверка план/факт — 2026-11-12 (Europe/Madrid)

Наблюдение 12 ноября 2026 (Europe/Madrid): main `f6f56b8387bb3704361991cf05ef6fce26f2bba2`; исходный HEAD docs Draft #488 `b3031b5ca10631d0684400b85720863edf59ce1d`. Это уточнение существующих AIS-ID и исторических статусов, не новый backlog и не приёмка релиза. Снимок 23 октября ниже сохраняется; его PR_ONLY/OPEN и описания отсутствующей реализации нельзя автоматически переносить на текущий main.

- **AIS-PILOT-001 / role isolation:** GitHub подтверждает merge [#446](https://github.com/2qjckdknjf-ctrl/Aistroyka-web/pull/446) 28 октября, merge SHA `3b67ad6ef841f2fe2cc28ea60bd5c94a51ee11fb`, и [#447](https://github.com/2qjckdknjf-ctrl/Aistroyka-web/pull/447), merge SHA `cc58e42bf5e78b7a4b477f3953072d25eb6d4a8d`. Их повторная реализация не нужна; актуальная runtime/role/revoke приёмка проверяется отдельно. Исторический registry содержит другой head_sha для #446; текущие GitHub head `6c38310424d3f9376d79d319e0dde9361d224a44` и merge SHA сохраняются раздельно.
- **AIS-EVID-002 / AIS-VISION-003:** [#457](https://github.com/2qjckdknjf-ctrl/Aistroyka-web/pull/457) и [#458](https://github.com/2qjckdknjf-ctrl/Aistroyka-web/pull/458) объединены 28 октября. На указанном main прочитан `apps/web/lib/platform/jobs/job.handlers/ai-analyze-media.ts`: результат передаётся в `persistReportMediaAnalysis`, повтор проверяется через `findExistingReportMediaAnalysis`, отсутствие media_id блокирует вызов провайдера. Старое утверждение «handler отбрасывает result» — SUPERSEDED для этого кода. Verdict: PARTIAL, код прочитан; свежий live Worker→result→retry→review/device/provider прогон NOT_RUN.
- **AIS-STREAM-010 / RULE-015 / CLIENT-005A / RECON-017:** GitHub подтверждает merge #480/#481/#482/#483 30 октября. [STATUS](../../STATUS.md), [truth index](../CURRENT_PROJECT_TRUTH_INDEX.md), [STREAM closure](../reports/ais-stream-010-closure-2026-10-30/RESULT.md) и [RECON closure](../reports/ais-recon-017-closure-2026-10-30/RESULT.md) содержат scoped evidence. Не предлагать заново final transcript→MEM-016 index или Finding Ledger. Эти отчёты не подтверждают текущий production: hosted DDL/test/approval записи сохранены как исторические, самостоятельно сегодня не воспроизведены. Streaming partials, Manager completeness/recon UI, Graph invalidate-on-revoke и takeoff остаются отдельными следующими проверками.
- **Следующая очередь:** P0 multi-persona isolation PASS. P1 EVID/CLIENT/MATERIAL list GET live + Graph/completeness GET + iOS simulator UITest PASS (`101c824`). Video BLOCKED (Gemini Worker key). Next: Gemini key → video; Dependabot critical/high triage (no blind majors); physical device / Mode B. P2 purchasing LATER.
- **AC следующего среза:** зафиксировать build/SHA/environment, существующие requirement IDs, expected/actual, источник артефактов и независимого проверяющего; отсутствие обязательного live/device/role evidence оставляет PARTIAL/BLOCKED. Legal/store/billing 7-day gates не сняты. Конкретные owner/reviewer не назначены.
- **Границы проверки:** docs-only; live DB, migrations, deploy, cloud inference и локальный Mac не запускались. `LOCAL_STATE_UNKNOWN`; отсутствие свежих receipts не означает отсутствие уже объединённого кода.

## Действующая очередь — консолидация 2026-10-23

Эта очередь задаёт текущие приоритеты внутри существующих Phase 0–13 и AIS ID. Полные критерии фаз, [amendment](AISTROYKA_PLAN_AMENDMENT_2026-09-23.md) и [97 пакетов V2](AISTROYKA_V2_AUDIT_INTEGRATION_2026-10-20.md) сохраняются; не создавать второй backlog из ежедневных новостей. **Ответственные ниже — роли; конкретный исполнитель и независимый reviewer: TBD, назначаются до старта среза.** Вехи являются gates, а не обещанными календарными датами.

Срез GitHub: main `04ec74bf955c29799ab535c043a33c1f9296c309`; этот документ продолжает **необъединённый Draft #453** на `586649ea9774924eb75512aa26d861974d372589`. Свежий remote preflight на main: `CURRENT_BASELINE`. Код/тесты/readiness и production проверяются раздельно; 23 октября live/device/provider проверки не запускались. Точные PR/HEAD/base/checks: [машинный снимок](CONSOLIDATION_EVIDENCE_2026-10-23.json).

### Реализованное и открытая работа

| Область | Подтверждённый уровень | Оставшийся gate |
|---|---|---|
| Customer iOS/portal/gallery, ручной intake, report publication | CODE_PRESENT в main; historical deployed/device evidence описан в [план/факт](CURRENT_EXECUTION_STATE_2026-10-11.md) | Полный актуальный UX/device/role/revoke сценарий; не создавать приложения и CRUD повторно |
| Async image analysis, request_key; Construction Graph repository/overlay | CODE_PRESENT; durable persist + human review gate on main (#457/#458); Graph invalidate-on-revoke (#527) | Полное video→review→Graph live evidence ещё PARTIAL; AIS-GRAPH-004 code path IMPLEMENTED for ai_analysis revoke |
| Security fixes #446/#447 | MERGED 2026-10-28 (`3b67ad6` / `cc58e42`); AIS-PILOT-001 unit+staging PARTIAL 2026-11-25 | Full multi-persona revoke/source/RPC live matrix + independent verdict still open — see AIS_PILOT_001_EVIDENCE |
| Exact quantity/commercial core #448→#449 | PR_ONLY, bounded pure core; #448 observed check SUCCESS; #449 main-only required CI не запускался | Storage/evidence/spec bindings, UI, professional confirmation и independent C05 gold acceptance не закрыты |
| #453 полный V2 audit | PR_ONLY / docs-only, 97 proposed packages; 406 AC, 243 planned checks | Ни один пакет автоматически не completed. Frozen JSON/97 mappings сохранять; актуальный acceptance ledger обновлять отдельно |
| Workflow supply chain | PARTIAL→ops: `.github/workflows` third-party actions pinned to SHA (2026-11-25 inventory); Dependabot alerts API still owner-gated | Keep pins on new workflows; enable Dependabot alerts when admin scope available; least privilege / provenance still open |

### Один ID на одно требование

| ID / scope | Приоритет; состояние; ответственный | Зависимости / веха | Критерии приёмки следующего среза |
|---|---|---|---|
| AIS-PILOT-001, Phase 0/13 | P0; PARTIAL (unit 159 PASS + staging API/404; multi-persona live open); security + release lead | M0 → M1 | #446/#447 merged; evidence SHA `91ff124`/`80ff987`. Next: foreign-tenant + revoked-role + source-substitution + direct-RPC live negatives, independent verdict, rollback/disable. Action pins done (#531); monitor/approval configs still owner-only. Dubai extension: P0 достоверность handover + отрицательные T01/T10–T15/T17; source failure не считается нулём blockers. |
| AIS-OWNER-001/002, AIS-APPROVAL-003; Phase 2–5/9 | P0 для access/approval, P1 UX; PARTIAL; backend + iOS lead | M1, отдельный Customer release gate | Продолжить существующие targets/portal: опубликованная версия → разрешённый viewer; revoke закрывает API/media/export/AI context. Внутренние costs/margin не попадают в customer projection. Approval привязан к actor/project/action/version/digest/expiry; change/replay/role revoke требует нового согласия. Dubai F02/F05/F08: точная редакция scope/price/schedule, независимая приёмка по правилам, отмена/дубль/отклонение отдельно от устранения; T02–T04/T13/T14. |
| AIS-EVID-002 / AIS-VISION-003; V2-CON-03 + V2-ARCH-05; Phase 6/7 | P1/P0-for-evidence; staging upload→process→persist→human review PASS 2026-11-25; media/AI backend lead | #446 scope gate → M2 | Image E2E + review/correction provenance on staging. Still: video timecode, device receipts, independent specialist holdout. Dubai F04/F07: контроль скрытых работ и передача зоны с исходным/конечным состоянием; комплект evidence не равен техническому PASS; T06/T08/T15. |
| AIS-GRAPH-004 / AIS-SPATIAL-011 | P1; PARTIAL; domain backend lead | M2 → M3 | Reuse existing repository/overlay: room/element/work/material/source revision, coordinate units/calibration либо unresolved. Replay идемпотентен; corrected/deleted/revoked source инвалидирует edges/cache/status. Нет вывода «работа завершена» из отсутствующего покрытия. Customer/Worker/Supply projections до LLM. Dubai F01/F03/F06/F10: зависимости конкретного рабочего пакета, общий ресурс между объектами, актуальность допусков и trace installed lot; T05/T07/T10/T15/T17. |
| AIS-CORRECTION-009 / AIS-RULE-015 | P1; PLANNED/PARTIAL; construction QA + evaluation lead | M2 → M3; P0 до количественного sign-off | Versioned original prediction + accepted/edited/rejected correction + reviewer/reason/provenance. Один trade completeness template с source/version; отсутствующие измерения/документы → question/ABSTAIN. Site-level frozen holdout и независимый специалист; все attempted costs, false acceptance, review rate. Training consent отдельно. Dubai F01/F04/F05/F08/F12: applicable requirements, scope-aware UNKNOWN/BLOCKED, версия технологии, проверенное закрытие/повтор дефекта; T01–T03/T06/T09/T16/T17. |
| AIS-MEM-016 / AIS-STREAM-010 | P1; PLANNED/PARTIAL; retrieval/media lead | M2/M3 | Timecoded semantic video search по разрешённым segments, captions, source links; transcript partial/final/clock uncertainty сохранены. Benchmark lexical/hybrid baseline: source accuracy, recall, latency p50/p95, all-attempt cost per verified finding. Revoke/delete/source revision инвалидирует index/cache; originals вне неразрешённого context. Dubai F11: original/translation/confirmed numbers+units+decision version; существующий final STT/index не повторять. Речь создаёт draft, не authorization; T04/T11/T14/T15. |
| AIS-MATERIAL-008 — read/draft slice | P1; staging live PASS 2026-11-25; collection GET + Manager list 2026-11-26; materials/domain lead | M3 confirmed | Requirement → accepted quantity → draft → fixture/compare/quote; `GET …/materials/requirement-drafts`. Без заказа/оплаты/сообщения поставщику. Dubai F06: approved spec/sample, receipt/lot/partial acceptance/quarantine/storage/issue/installed zone как учёт; T07/T12. Учёт внешней поставки не разрешает её автоматический заказ. |
| AIS-MATERIAL-008 — purchasing/continuous observer | P2; LATER; procurement owner | M4 + отдельный approved scope; ROMA authority/broker/audit | Budget/TTL/backoff/pause/revoke; changed quantity/supplier/quote/schedule делает approval stale. Exact basket/account/amount approval и idempotency/reconciliation обязательны. Read-only research не разрешает purchase, payment или communication. Dubai F02/F06: отмена/смена спецификации, актуальность quote, minimum order/mobilization и approved analogue входят в exact approval; реальная покупка остаётся отдельным gate. |
| AIS-CLIENT-005A | P1; manual foundation CODE_PRESENT, extractor PLANNED; product/backend lead | M2/M3 + Owner contracts | Existing owner-bound intake → source-linked rooms/work suggestions → human edit/reject/confirm. Repeated confirmation и draft-ID promotion не дублируют entities; без автоматических contracts/estimates/assignments. |
| AIS-CLIENT-005B | P2; PLANNED; mobile/media lead | 005A + M3 + Owner readiness | Camera/voice consent, deny/stop/cancel/reconnect, ephemeral scoped sessions, server credentials, budgets; async fallback. No autonomous construction sign-off. Feature off до separate evaluation/release gate. |
| AIS-SPATIAL-PROVIDER-012 / AIS-OWNER-3D-013 | P2; PLANNED; spatial/frontend lead | M3/M4 + calibrated source | Sandbox import/parametric geometry на known measured fixtures; source/revision/units/uncertainty. 3D read-only projection existing Graph; accessible 2D/list fallback, device performance and evidence links. SolidCraft/vendor не утверждён; без нового CAD/BIM editor. |
| AIS-RECON-017 / AIS-MATCH-006 | P2; PLANNED; commercial/product lead | M3/M4 + confirmed scope | Reconciliation существующего tender/quantity/source, versioned delta и professional approval; matching только по sourced competency/capacity, объяснимый human choice. Directory не считать готовым marketplace. Dubai F03/F09/F10: accepted/performed/paid отдельно, остаток без двойного счёта, входной аудит/смена подрядчика, confirmed capacity и local calendar; внутренний finance/contractor контур, T05/T14. |
| Остальные Phase 0–13 + V2-97 | Existing priority; PROPOSED/PARTIAL; соответствующий domain lead | Полный [V2 DAG](AISTROYKA_V2_AUDIT_INTEGRATION_2026-10-20.md) | Не удалять manual core, public, billing, a11y/localization/recovery задачи. Первый независимый bug slice V2-WEB-01 после fresh repro; shared CON/ARCH реализуется одним owner. iOS primary; Android D2 DEFERRED_BY_DECISION. |

### Вехи и безопасный порядок

1. **M0 — reconcile:** назначить owner/reviewer, exact source/base/PR, baseline/AC и write-set. Review #453 full audit; эта консолидация добавляет приоритеты и не заменяет 97 карточек. Закрыть planning overlap до реализации; старые source snapshots не переписывать.
2. **M1 — boundary:** #446/#447 security findings + source/role/approval/runtime-audit gap closure; локальные негативные fixtures, required CI и независимое review. Remote migration/merge/deploy — только отдельное подтверждение пользователя. Небольшие независимые core/UI fixes не ждут полной AI/Customer программы.
3. **M2 — evidence:** durable report media → reviewed video observations → exact source lineage и negative access/retry/cancel suite. Definition of done — сохранённый/read-back reviewed result, не job toast.
4. **M3 — usable evidence:** Graph/corrections → timecoded retrieval + один completeness template + confirmed quantities → read/draft materials pilot. Model/Decisions API или иной router candidate только через Grow benchmark; сравнить no-LLM/current baseline, abstention и cost per verified task. Результат классификатора не разрешение действия.
5. **M4 — controlled expansion:** отдельные Customer/async intake, spatial/3D, live intake/matching и supplier extensions при собственных gates. Contractor-ops-only pilot, customer-finance isolation, physical-device/store/legal и billing 7-day zero-drift не отменяются.

### Сведение AI Scout и обзоров без дублирования

| Источник | Куда сведён / решение |
|---|---|
| [#450 / 15 октября](https://github.com/2qjckdknjf-ctrl/Aistroyka-web/pull/450), HEAD `903314a` | Actions provenance → AIS-PILOT-001; worker/approval → OWNER/APPROVAL; completeness/Graph → EVID/VISION/GRAPH; scene benchmark → SPATIAL. Отдельные daily tasks не нужны. |
| [#451 / 18 октября](https://github.com/2qjckdknjf-ctrl/Aistroyka-web/pull/451), HEAD `45365ed` | Supplier search → MATERIAL read/draft; CAD → SPATIAL-PROVIDER P2; purchase/sign-off → APPROVAL. Trading text не импортируется в AISTROYKA scope. |
| [#452 / 20 октября](https://github.com/2qjckdknjf-ctrl/Aistroyka-web/pull/452), HEAD `d6b6558` | Timecoded search → MEM/STREAM/VISION; document/visual provenance → GRAPH/EVID; purchasing boundaries → MATERIAL/APPROVAL. |
| Обзоры до 13 октября | [Existing reconciliation](AI_DIGEST_RECONCILIATION_2026-10-13.md) остаётся source mapping; нынешняя очередь заменяет его старые priority/state snapshots. |
| Обзоры 21–23 октября из [исходного чата](https://chatgpt.com/c/6ac9d8f6-bca8-83ed-a870-d505bf1c9c69) | Независимый monitor, audit completeness, Dynamic Agent Authority, Credential Broker и finding lifecycle — shared ROMA dependencies в [ROMA plan](../roma/ROMA_EXECUTION_ASSURANCE_PLAN_2026-09-23.md); локальные source/tenant gates сохраняются. Supervisor/routing/cost/skill metrics — Grow. Package policy → PILOT; edge accelerator → bounded P2 capture benchmark. Метрики use/skill/MCP не доказывают качество. |

Первоначально все три Scout PR проверены как OPEN DRAFT; этот snapshot сохранён. После проверки опубликованных замен #450/#451/#452 **закрыты без merge 2026-10-23 как superseded** этой продуктовой консолидацией [#455](https://github.com/2qjckdknjf-ctrl/Aistroyka-web/pull/455) и [ROMA #454](https://github.com/2qjckdknjf-ctrl/Aistroyka-web/pull/454). Исходные ветки/HEAD и история сохранены и проверены; closure receipts добавлены в JSON evidence. Рекомендации семантически сведены в таблицу, daily addenda не переносить снова в активный backlog. #453 не superseded: это полный обязательный audit package, на котором построена эта ветка. Совместная интеграция требует сохранить обе части.

Проверенные primary sources для планирования: [METR red-team](https://metr.org/blog/2026-10-22-red-teaming-openai-agent-monitoring/) → independent monitoring/coverage tests; [Decisions API](https://openai.com/index/decisions-api/) → bounded benchmark candidate; [1Password for Agents](https://1password.com/blog/1password-for-ai-agents) → optional broker adapter; [Claude Security](https://claude.com/resources/articles/claude-security-now-scans-continuously-and-tracks-fixes) → finding lifecycle reference. [Package Firewall](https://github.blog/changelog/2026-10-20-github-package-firewall-in-public-preview/) — Enterprise Cloud/npm preview, account eligibility unknown; existing pinning/provenance/install controls остаются fallback. [NVIDIA media search](https://blogs.nvidia.com/blog/media-agentic-security-european-public-service-broadcasting-global-content-production/) — timecode-search reference, не доказательство точности строительных измерений.

Coverage: текст обзоров 21–23 октября доступен ограниченными prefixes, часть action-ответов opaque. Не утверждаем, что прочитаны недоступные окончания; использованы actual Scout diffs, retrieved text, primary checks и явные приоритеты пользователя.

Названия/даты релизов, цены и vendor benchmarks в обзорах — research inputs, не доказанные зависимости. Перед vendor spike нужны primary documentation, API/account access, privacy/retention/license и cost; нельзя автоматически сменить provider, включить paid calls или расширить полномочия. Наличие incident story не доказывает компрометацию этого проекта.

### Нерешённые блокировки

- #446/#447/#448/#449 и #453 не merged; #449 требуется applicable CI после reconciliation с target base. Приоритет не отменяет независимое review.
- Durable report-media result, full video/human-review/Graph lineage и independent C03/C05 acceptance не завершены.
- Current live SHA, применённые новые миграции, physical device, store/legal и billing temporal gates этим проходом не подтверждались; historic PASS нельзя переносить на новый HEAD.
- Named owners/reviewers, consented corpus/measurement gold set, supplier source/availability access и measured acceptance thresholds требуют назначения/фиксации перед pilot.
- ROMA runtime enforcement и Grow integration принимаются только с их собственным evidence; схема/документ не implementation. Older mixed PR semantic reconciliation продолжается; полный diff всех исторических веток этим срезом не сертифицирован.

---

# 0. CORE PRODUCT POSITIONING

AISTROYKA must become:

> AI-powered construction trust and control platform:
> evidence + schedule + documents + approvals + customer decisions + estimates/change approvals + AI daily control.

The project must not become a generic project-management clone.
Its strongest market position is construction-specific operational truth.

## Main user groups

1. Construction company owner / director
2. Project manager / foreman
3. Worker / subcontractor
4. Customer / property owner
5. Platform operator / admin

## Main business promise

AISTROYKA helps construction companies prove work, control risks, avoid disputes, manage documents, manage customer approvals, and keep customers informed without exposing internal company finances.

---

# 1. CRITICAL PRODUCT RULE — CUSTOMER FINANCE ISOLATION

This rule is mandatory across the whole project.

## 1.1 Customer must NOT see internal financial state

The customer / property owner must never see:

- internal project margin
- internal budget pressure
- company profitability
- internal planned vs actual costs
- contractor labor cost
- subcontractor purchase prices
- internal cost overruns
- internal cost item list
- internal estimates vs real expense delta
- internal financial health score
- company cashflow
- internal AI finance risk
- manager-only cost analytics

## 1.2 Customer CAN see only commercial-facing financial documents/requests

The customer can see:

- estimate sent for approval
- additional estimate / допсмета
- change order price that requires approval
- payment schedule if intentionally customer-facing
- invoice / act / contract if intentionally shared
- approved amount for a specific customer decision
- rejected / pending estimate decisions
- history of customer-approved commercial changes

## 1.3 Correct language

Use different product language for internal and customer-facing finance.

### Internal manager language

Use:

- cost control
- budget pressure
- actual cost
- planned cost
- overrun
- margin risk
- cost item
- internal budget
- profitability
- financial risk

### Customer-facing language

Use:

- estimate
- proposal
- additional work
- approval required
- approved amount
- rejected proposal
- pending estimate
- payment schedule
- commercial document
- agreed price

## 1.4 Architecture rule

Internal tables/services can store detailed cost data.
Customer APIs must expose only explicit customer-facing projections.

Preferred separation:

- `project_cost_items` — internal only
- `estimates` / `customer_estimates` — customer-facing
- `change_orders` — customer-facing if sent for approval
- `decision_requests` — customer-facing approval wrapper
- `documents` — customer-facing only when visibility flag permits

## 1.5 API rule

Never reuse manager cost routes for owner/customer.

Forbidden for owner/customer:

```text
GET /api/v1/projects/:id/costs
GET /api/v1/projects/:id/costs/*
GET /api/v1/projects/:id/internal-budget
GET /api/v1/projects/:id/cost-summary
```

Allowed owner/customer equivalents:

```text
GET /api/v1/owner/projects/:id/estimates
GET /api/v1/owner/projects/:id/change-orders
GET /api/v1/owner/projects/:id/decisions
GET /api/v1/owner/projects/:id/commercial-documents
```

## 1.6 UI rule

Owner Portal must not contain:

- Costs tab
- Budget tab
- Internal finance tab
- Margin/risk/cost-overrun cards
- Internal cost analytics

Owner Portal may contain:

- Estimates to approve
- Additional work proposals
- Approved commercial changes
- Payment milestones if explicitly configured
- Documents shared with customer

---

# 2. NON-NEGOTIABLE EXECUTION RULES FOR CURSOR

## 2.1 Work sequentially

Do not skip stages.
Do not open a new product layer while the current one has meaningful unfinished work.

## 2.2 Every stage must end with verification

For each stage produce:

- implementation summary
- tests/build results
- changed files list
- risk list
- open issues
- final YES/NO closure verdict

## 2.3 No fake completeness

Never mark a step closed if:

- code is implemented but not wired into UI
- UI exists but API is fake
- API exists but DB migration is unapplied
- local tests pass but live/runtime is unverified where required
- access control is not tested
- tenant/project boundaries are not verified
- customer finance isolation is not tested

## 2.4 Mandatory validation

At minimum after every major stage:

```bash
bun run lint
bun run test
bun run build
bun run cf:build
```

If specific route/domain tests exist, run them too.

## 2.5 Security rules

- Never commit secrets.
- Never print raw secrets.
- Preserve tenant isolation.
- Preserve role boundaries.
- Owner/customer views must not leak internal admin/operator data.
- Owner/customer views must not leak internal financial state.
- Share links must be scoped and tokenized.

---

# 3. CURRENT BASELINE FROM REPO

AISTROYKA is already a substantial monorepo:

- `apps/web` — main Next.js / OpenNext / Cloudflare Workers app
- `packages/contracts` — shared Zod contracts
- `ios/` and `android/` — mobile surfaces
- versioned public API under `/api/v1/*`
- Cloudflare staging/production deploy workflows
- pilot smoke workflows
- Supabase migrations and RLS foundations

The current product already includes core project tabs for:

- workers
- contractors
- reports
- uploads
- AI
- intelligence
- schedule
- documents
- costs
- estimate

This roadmap assumes these foundations exist and must be hardened, connected, and productized.

---

# 4. MASTER SEQUENCE

| Order | Phase | Goal |
|---:|---|---|
| 0 | Live Truth Verification | Prove repo, production, staging and Supabase are aligned |
| 1 | Manager Daily Control Center | One screen showing what needs action today |
| 2 | Owner / Customer Portal | Customer-facing transparency without internal finance leakage |
| 3 | Decision Requests | Formalize customer decisions |
| 4 | Customer Estimates / Commercial Approvals | Send estimates and additional work proposals for approval |
| 5 | Change Orders | Manage approved scope, commercial deltas and schedule impact |
| 6 | Proof Pack | Viral before/after evidence reports |
| 7 | AI Daily Digest | Daily automatic project control summary |
| 8 | Punch List / Defects | Defects and final acceptance loop |
| 9 | Handover Pack | Final project closeout package |
| 10 | Telegram Bot Layer | Fast notifications and quick actions |
| 11 | Contractor Directory | Internal contractor quality/rating foundation |
| 12 | Monetization / Packaging | Make it sellable |
| 13 | Production Hardening Final | Security, observability, E2E, release gate closure |

---

# PHASE 0 — LIVE TRUTH VERIFICATION

> **Уточнение аудита V2 — 20.10.2026.** [Правила включения 97 пакетов](AISTROYKA_V2_AUDIT_INTEGRATION_2026-10-20.md) и [полная карта](product-experience-audit-2026-10-19/CANONICAL_MAPPING_RU.md). Основная привязка к этой Phase: [V2-IOS-01](product-experience-audit-2026-10-19/MEGA_PLAN_RU.md#v2-ios-01), [V2-WEB-22](product-experience-audit-2026-10-19/MEGA_PLAN_RU.md#v2-web-22), [V2-CON-02](product-experience-audit-2026-10-19/MEGA_PLAN_RU.md#v2-con-02), [V2-WEB-29](product-experience-audit-2026-10-19/MEGA_PLAN_RU.md#v2-web-29). Это детализация/приёмка, не переоткрытие всей фазы и не изменение pilot/release scope.


## Goal

Prove that production, staging, GitHub main and live Supabase are aligned.

## Tasks

### 0.1 Production SHA verification

Check:

- `https://aistroyka.ai/api/v1/health`
- buildStamp sha
- build time
- env

### 0.2 Staging verification

Check:

- `https://staging.aistroyka.ai/api/v1/health`
- staging buildStamp
- staging smoke status
- staging deploy workflow result

### 0.3 Supabase live schema verification

Verify required live tables:

- tenants
- tenant_members
- projects
- project_members
- worker_tasks
- worker_reports
- media
- upload_sessions
- project_documents
- project_cost_items
- project_milestones
- audit_logs
- alerts

### 0.4 Customer finance isolation pre-audit

Before owner/customer work, inspect whether any existing owner/customer/stakeholder routes expose:

- costs
- budget summary
- cost items
- cost risks
- internal financial signals
- AI finance recommendations

Create a report.

## Deliverables

```text
docs/audit/LIVE_PRODUCTION_TRUTH_REPORT.md
docs/audit/LIVE_SUPABASE_SCHEMA_REPORT.md
docs/audit/LIVE_SMOKE_REPORT.md
docs/security/CUSTOMER_FINANCE_ISOLATION_PREAUDIT.md
```

## Done criteria

- production SHA known
- staging SHA known
- live Supabase table presence verified
- migration dry-run status known
- production smoke result known
- customer finance leak pre-audit completed

---

# PHASE 1 — MANAGER DAILY CONTROL CENTER

> **Дополнение 30.11.2026:** F01/F03/F05/F09/F10: в существующем action feed показать область запрета, причину, owner, срок и evidence; фронт готов отдельно от подтверждённой бригады. Внутренние финансовые/ресурсные сигналы не переходят в Customer. [Требования и AC](AISTROYKA_DUBAI_REQUIREMENTS_2026-11-30.md); [порядок выполнения](#dubai-2026-11-30).

> **Уточнение аудита V2 — 20.10.2026.** [Правила включения 97 пакетов](AISTROYKA_V2_AUDIT_INTEGRATION_2026-10-20.md) и [полная карта](product-experience-audit-2026-10-19/CANONICAL_MAPPING_RU.md). Основная привязка к этой Phase: [V2-ARCH-01](product-experience-audit-2026-10-19/MEGA_PLAN_RU.md#v2-arch-01), [V2-ARCH-04](product-experience-audit-2026-10-19/MEGA_PLAN_RU.md#v2-arch-04), [V2-WEB-01](product-experience-audit-2026-10-19/MEGA_PLAN_RU.md#v2-web-01), [V2-ARCH-02](product-experience-audit-2026-10-19/MEGA_PLAN_RU.md#v2-arch-02), [V2-ARCH-06](product-experience-audit-2026-10-19/MEGA_PLAN_RU.md#v2-arch-06), [V2-CON-04](product-experience-audit-2026-10-19/MEGA_PLAN_RU.md#v2-con-04), [V2-WEB-05](product-experience-audit-2026-10-19/MEGA_PLAN_RU.md#v2-web-05), [V2-IOS-10](product-experience-audit-2026-10-19/MEGA_PLAN_RU.md#v2-ios-10), [V2-IOS-15](product-experience-audit-2026-10-19/MEGA_PLAN_RU.md#v2-ios-15), [V2-AND-09](product-experience-audit-2026-10-19/MEGA_PLAN_RU.md#v2-and-09), [V2-IOS-17](product-experience-audit-2026-10-19/MEGA_PLAN_RU.md#v2-ios-17), [V2-IOS-18](product-experience-audit-2026-10-19/MEGA_PLAN_RU.md#v2-ios-18), [V2-IOS-20](product-experience-audit-2026-10-19/MEGA_PLAN_RU.md#v2-ios-20), [V2-IOS-21](product-experience-audit-2026-10-19/MEGA_PLAN_RU.md#v2-ios-21), [V2-IOS-23](product-experience-audit-2026-10-19/MEGA_PLAN_RU.md#v2-ios-23), [V2-WEB-02](product-experience-audit-2026-10-19/MEGA_PLAN_RU.md#v2-web-02), [V2-WEB-03](product-experience-audit-2026-10-19/MEGA_PLAN_RU.md#v2-web-03), [V2-WEB-04](product-experience-audit-2026-10-19/MEGA_PLAN_RU.md#v2-web-04), [V2-WEB-06](product-experience-audit-2026-10-19/MEGA_PLAN_RU.md#v2-web-06), [V2-WEB-07](product-experience-audit-2026-10-19/MEGA_PLAN_RU.md#v2-web-07), [V2-WEB-08](product-experience-audit-2026-10-19/MEGA_PLAN_RU.md#v2-web-08), [V2-WEB-15](product-experience-audit-2026-10-19/MEGA_PLAN_RU.md#v2-web-15), [V2-WEB-26](product-experience-audit-2026-10-19/MEGA_PLAN_RU.md#v2-web-26), [V2-WEB-33](product-experience-audit-2026-10-19/MEGA_PLAN_RU.md#v2-web-33), [V2-ARCH-03](product-experience-audit-2026-10-19/MEGA_PLAN_RU.md#v2-arch-03), [V2-WEB-13](product-experience-audit-2026-10-19/MEGA_PLAN_RU.md#v2-web-13), [V2-WEB-14](product-experience-audit-2026-10-19/MEGA_PLAN_RU.md#v2-web-14), [V2-WEB-18](product-experience-audit-2026-10-19/MEGA_PLAN_RU.md#v2-web-18), [V2-WEB-27](product-experience-audit-2026-10-19/MEGA_PLAN_RU.md#v2-web-27), [V2-WEB-28](product-experience-audit-2026-10-19/MEGA_PLAN_RU.md#v2-web-28), [V2-WEB-32](product-experience-audit-2026-10-19/MEGA_PLAN_RU.md#v2-web-32). Это детализация/приёмка, не переоткрытие всей фазы и не изменение pilot/release scope.


## Goal

Turn manager dashboard into a daily control center.

The manager must answer immediately:

> What is burning today and what should I do first?

## Product concept

Create one unified action surface that aggregates:

- overdue work
- missing evidence
- approval queue
- pending documents
- internal cost overruns
- milestone risks
- stale reports
- upload failures
- customer decisions
- customer estimate approvals
- AI risks

## Tasks

### 1.1 Action item inventory

Inspect all existing signal sources:

- project intelligence
- schedule/milestones
- documents
- costs
- approvals
- reports
- uploads
- alerts
- decision requests
- customer estimates
- AI diagnostics

### 1.2 Unified ManagerActionItem model

Add or formalize:

```ts
type ManagerActionItem = {
  id: string
  type:
    | "missing_evidence"
    | "overdue_task"
    | "milestone_at_risk"
    | "approval_pending"
    | "document_review"
    | "internal_cost_overrun"
    | "customer_estimate_pending"
    | "customer_decision_pending"
    | "upload_problem"
    | "ai_risk"
    | "system_alert"
  severity: "low" | "medium" | "high" | "critical"
  title: string
  reason: string
  project_id: string
  project_name?: string
  linked_entity_type?: string
  linked_entity_id?: string
  href: string
  recommended_action: string
  visibility: "internal_manager_only"
  created_at?: string
}
```

### 1.3 Server-side aggregation

Create service:

```text
apps/web/lib/domain/dashboard/manager-actions.service.ts
```

It must:

- collect real data
- avoid fake recommendations
- sort by severity and urgency
- return max 10–20 items
- include drill-down hrefs
- mark internal finance actions as manager-only

### 1.4 API route

Add:

```text
GET /api/v1/dashboard/manager-actions
```

### 1.5 Dashboard UI

Add block:

```text
"What needs attention today"
```

## Customer finance isolation rule

Manager Daily Control Center may show internal finance.
Owner Portal must not consume this route.

## Deliverables

```text
docs/product/PHASE1_MANAGER_DAILY_CONTROL_CENTER.md
docs/product/PHASE1_MANAGER_ACTION_ITEM_STANDARD.md
```

## Done criteria

- manager sees actionable prioritized list
- internal finance actions are manager-only
- route is protected
- no owner/customer access to manager action feed
- tests pass

---

# PHASE 2 — OWNER / CUSTOMER PORTAL

> **Уточнение аудита V2 — 20.10.2026.** [Правила включения 97 пакетов](AISTROYKA_V2_AUDIT_INTEGRATION_2026-10-20.md) и [полная карта](product-experience-audit-2026-10-19/CANONICAL_MAPPING_RU.md). Основная привязка к этой Phase: [V2-IOS-24](product-experience-audit-2026-10-19/MEGA_PLAN_RU.md#v2-ios-24), [V2-IOS-26](product-experience-audit-2026-10-19/MEGA_PLAN_RU.md#v2-ios-26), [V2-IOS-27](product-experience-audit-2026-10-19/MEGA_PLAN_RU.md#v2-ios-27), [V2-WEB-10](product-experience-audit-2026-10-19/MEGA_PLAN_RU.md#v2-web-10), [V2-WEB-23](product-experience-audit-2026-10-19/MEGA_PLAN_RU.md#v2-web-23). Это детализация/приёмка, не переоткрытие всей фазы и не изменение pilot/release scope.


## Goal

Create a customer-facing portal that gives transparent project progress without exposing internal company operations or finances.

## Product promise

Construction company can tell customer:

> You will see your project progress, photos, shared documents, questions requiring your decision, and estimates sent to you for approval.

## Customer must NOT see

- internal project budget
- actual company costs
- cost overruns
- margin
- profitability
- subcontractor costs
- internal cost item list
- manager financial risk
- AI internal finance analysis
- internal company financial health

## Customer CAN see

- estimates sent for approval
- допсметы / additional work proposals
- approved commercial changes
- payment schedule if explicitly configured
- documents intentionally shared
- project progress
- proof photos
- pending questions/decisions

## Tasks

### 2.1 Access model audit

Inspect current roles:

- tenant roles
- project roles
- owner role
- stakeholder role if present
- platform owner/admin

Decide canonical customer-facing roles:

- `client`
- `owner`
- `stakeholder`

Avoid conflict with platform owner cabinet.

### 2.2 Data visibility matrix

Create matrix:

| Data | Manager | Worker | Customer |
|---|---|---|---|
| project summary | yes | limited | yes |
| worker internal IDs | yes | limited | no/limited |
| reports | yes | own | selected/safe |
| media | yes | own | approved/shared |
| documents | yes | no/limited | only shared |
| internal costs | yes | no | no |
| internal budget summary | yes | no | no |
| estimates sent to customer | yes | no | yes |
| approved change order amount | yes | no | yes |
| decisions | yes | own/pending | assigned |
| AI diagnostics | yes/admin | no | no |
| audit logs | admin | no | no |

### 2.3 Owner routes

Create:

```text
/owner
/owner/projects
/owner/projects/[id]
/owner/projects/[id]/progress
/owner/projects/[id]/documents
/owner/projects/[id]/decisions
/owner/projects/[id]/estimates
/owner/projects/[id]/proof
```

No `/owner/projects/[id]/costs`.

### 2.4 Owner APIs

Add safe customer APIs:

```text
GET /api/v1/owner/projects
GET /api/v1/owner/projects/:id
GET /api/v1/owner/projects/:id/progress
GET /api/v1/owner/projects/:id/documents
GET /api/v1/owner/projects/:id/decisions
GET /api/v1/owner/projects/:id/estimates
GET /api/v1/owner/projects/:id/proof
```

### 2.5 Owner dashboard UI

Show:

- project status
- progress summary
- latest approved photos
- upcoming milestones
- pending customer decisions
- documents requiring review
- estimates pending approval
- approved commercial changes
- safe risk summary without internal finance

Do not show:

- costs tab
- budget tab
- cost overrun cards
- internal finance analytics
- manager action feed

### 2.6 Security tests

Test:

- owner cannot open another tenant project
- owner cannot open internal manager routes
- owner cannot access `/api/v1/system/*`
- owner cannot access manager costs routes
- owner cannot see internal AI logs
- owner cannot see unrelated documents
- owner cannot query project cost items

## Deliverables

```text
docs/product/PHASE2_OWNER_PORTAL_ACCESS_MODEL.md
docs/product/PHASE2_OWNER_PORTAL_COMPLETION_REPORT.md
docs/security/PHASE2_OWNER_PORTAL_SECURITY_AUDIT.md
docs/security/PHASE2_CUSTOMER_FINANCE_ISOLATION_REPORT.md
```

## Done criteria

- customer portal works
- access isolation tested
- no internal financial leakage
- customer can see progress, documents, decisions and estimates
- manager can link customer to project

---

# PHASE 3 — DECISION REQUESTS

> **Дополнение 30.11.2026:** F02/F11: подтвердить точную редакцию scope/price/schedule и исходной/переведённой инструкции; change/revoke/conflict делает прежнее согласие недействующим. T04/T11/T12/T13/T14. [Требования и AC](AISTROYKA_DUBAI_REQUIREMENTS_2026-11-30.md); [порядок выполнения](#dubai-2026-11-30).

> **Уточнение аудита V2 — 20.10.2026.** [Правила включения 97 пакетов](AISTROYKA_V2_AUDIT_INTEGRATION_2026-10-20.md) и [полная карта](product-experience-audit-2026-10-19/CANONICAL_MAPPING_RU.md). Основная привязка к этой Phase: [V2-IOS-25](product-experience-audit-2026-10-19/MEGA_PLAN_RU.md#v2-ios-25), [V2-WEB-09](product-experience-audit-2026-10-19/MEGA_PLAN_RU.md#v2-web-09), [V2-WEB-24](product-experience-audit-2026-10-19/MEGA_PLAN_RU.md#v2-web-24). Это детализация/приёмка, не переоткрытие всей фазы и не изменение pilot/release scope.


## Goal

Move customer decisions out of WhatsApp and phone calls into structured product workflow.

## Core use cases

- approve material
- choose design
- approve extra work
- accept schedule shift
- approve document
- accept completed work
- answer question
- approve estimate

## Tasks

### 3.1 Domain model

Add table:

```sql
decision_requests
```

Fields:

```text
id
tenant_id
project_id
type
title
description
status
priority
requested_by
assigned_to
due_at
decided_at
decision_note
linked_entity_type
linked_entity_id
customer_visible_amount
customer_visible_currency
created_at
updated_at
```

Types:

```text
design_choice
material_choice
estimate_approval
cost_change_customer_facing
schedule_change
document_approval
work_acceptance
general_question
other
```

Statuses:

```text
pending
approved
rejected
answered
cancelled
expired
```

### 3.2 Customer-visible amount rule

Decision requests may expose a customer-facing amount only if it is explicitly intended for customer approval.

Do not expose:

- internal actual cost
- margin
- internal overrun
- subcontractor cost
- internal cost item details

### 3.3 API routes

Manager:

```text
POST /api/v1/projects/:id/decision-requests
GET /api/v1/projects/:id/decision-requests
PATCH /api/v1/projects/:id/decision-requests/:requestId
```

Owner:

```text
GET /api/v1/owner/projects/:id/decisions
POST /api/v1/owner/projects/:id/decisions/:requestId/respond
```

### 3.4 Manager UI

Add to project detail:

- Decisions tab or panel
- Create decision request
- link to document/task/estimate/milestone
- status list
- overdue decision highlight

### 3.5 Owner UI

In Owner Portal:

- pending decisions
- approve/reject/answer
- comments
- attached photos/documents
- estimate/change amount only when customer-facing

### 3.6 Audit trail

Log every decision state change.

### 3.7 Integration with Manager Daily Control Center

Pending/overdue decisions must appear as manager actions.

## Deliverables

```text
docs/product/PHASE3_DECISION_REQUESTS_DOMAIN.md
docs/product/PHASE3_DECISION_REQUESTS_UI_REPORT.md
docs/product/PHASE3_DECISION_REQUESTS_SECURITY_AUDIT.md
```

## Done criteria

- manager can create decision request
- customer can respond
- status updates
- audit trail exists
- no internal finance fields exposed to owner/customer
- manager dashboard sees pending/overdue decisions

---

# PHASE 4 — CUSTOMER ESTIMATES / COMMERCIAL APPROVALS

> **Уточнение аудита V2 — 20.10.2026.** [Правила включения 97 пакетов](AISTROYKA_V2_AUDIT_INTEGRATION_2026-10-20.md) и [полная карта](product-experience-audit-2026-10-19/CANONICAL_MAPPING_RU.md). Основная привязка к этой Phase: [V2-WEB-17](product-experience-audit-2026-10-19/MEGA_PLAN_RU.md#v2-web-17). Это детализация/приёмка, не переоткрытие всей фазы и не изменение pilot/release scope.


## Goal

Create a customer-facing estimate approval layer.

This is separate from internal cost control.

## Why

Customer should approve:

- initial estimate
- additional estimate
- commercial proposal
- payment milestone
- scope change price

Customer should not see internal costs.

## Tasks

### 4.1 Domain model

Add:

```sql
customer_estimates
```

Fields:

```text
id
tenant_id
project_id
title
description
status
total_amount
currency
valid_until
created_by
sent_to_customer_at
approved_by_customer_at
rejected_by_customer_at
customer_note
linked_document_id
linked_decision_request_id
created_at
updated_at
```

Statuses:

```text
draft
sent
approved
rejected
expired
cancelled
superseded
```

### 4.2 Estimate line items

Optional but recommended:

```sql
customer_estimate_items
```

Fields:

```text
id
estimate_id
title
description
quantity
unit
unit_price
total_price
sort_order
```

Important:
These are commercial line items, not internal cost items.

### 4.3 API

Manager:

```text
POST /api/v1/projects/:id/estimates
GET /api/v1/projects/:id/estimates
PATCH /api/v1/projects/:id/estimates/:estimateId
POST /api/v1/projects/:id/estimates/:estimateId/send
```

Owner:

```text
GET /api/v1/owner/projects/:id/estimates
GET /api/v1/owner/projects/:id/estimates/:estimateId
POST /api/v1/owner/projects/:id/estimates/:estimateId/respond
```

### 4.4 Integration with decision requests

When an estimate is sent to customer:

- create linked decision request of type `estimate_approval`
- owner approves/rejects
- estimate status updates

### 4.5 Manager UI

Project tab:

```text
Estimates
```

Features:

- create estimate
- add commercial line items
- attach document/PDF
- send for approval
- see customer response

### 4.6 Owner UI

Owner Portal:

```text
Estimates to approve
```

Shows:

- title
- description
- total customer-facing amount
- line items if intended
- document attachment
- approve/reject
- comment

### 4.7 Isolation from internal costs

Do not use `project_cost_items` as owner response payload.
If internal costs need to generate estimate draft, create explicit sanitized estimate copy.

## Deliverables

```text
docs/product/PHASE4_CUSTOMER_ESTIMATES_DOMAIN.md
docs/product/PHASE4_CUSTOMER_ESTIMATES_UI_REPORT.md
docs/security/PHASE4_ESTIMATE_FINANCE_ISOLATION_AUDIT.md
```

## Done criteria

- manager creates estimate
- manager sends estimate to owner
- owner approves/rejects
- approved estimate visible as customer-approved commercial item
- no internal cost/margin leak
- tests cover finance isolation

---

# PHASE 5 — CHANGE ORDERS / ДОПРАБОТЫ

> **Дополнение 30.11.2026:** F02/F03/F09: влияние изменения включает переделку, списание/отмену материалов, разрешения, мобилизацию и ресурс. Разделять original baseline, target и forecast; снятие ограничения не обещает возвращение бригады. T04/T05/T14. [Требования и AC](AISTROYKA_DUBAI_REQUIREMENTS_2026-11-30.md); [порядок выполнения](#dubai-2026-11-30).

> **Уточнение аудита V2 — 20.10.2026.** [Правила включения 97 пакетов](AISTROYKA_V2_AUDIT_INTEGRATION_2026-10-20.md) и [полная карта](product-experience-audit-2026-10-19/CANONICAL_MAPPING_RU.md). Самостоятельные V2 пакеты в эту Phase не добавлены; её существующие требования и gates сохраняются. Связанные проверки перечислены в полной карте. Это детализация/приёмка, не переоткрытие всей фазы и не изменение pilot/release scope.


## Goal

Create controlled extra work process.

## Why

This is a core construction business process.
Many disputes come from unstructured extras.

## Important finance rule

Change order may show the customer-approved commercial price.
It must not show internal implementation cost, margin, profit, or budget pressure.

## Tasks

### 5.1 Domain model

Add:

```sql
change_orders
```

Fields:

```text
id
tenant_id
project_id
title
description
reason
customer_amount_delta
currency
schedule_delta_days
status
linked_task_id
linked_document_id
linked_customer_estimate_id
linked_decision_request_id
internal_cost_item_id
created_by
approved_by_customer
approved_at
created_at
updated_at
```

Do not expose `internal_cost_item_id` to customer APIs.

Statuses:

```text
draft
sent_to_owner
approved
rejected
implemented
cancelled
```

### 5.2 API

Manager:

```text
POST /api/v1/projects/:id/change-orders
GET /api/v1/projects/:id/change-orders
PATCH /api/v1/projects/:id/change-orders/:changeOrderId
POST /api/v1/projects/:id/change-orders/:changeOrderId/send
```

Owner:

```text
GET /api/v1/owner/projects/:id/change-orders
POST /api/v1/owner/projects/:id/change-orders/:changeOrderId/respond
```

### 5.3 Cost integration

If approved:

- optionally create internal cost item
- update internal budget summary for managers only
- customer sees only approved commercial change amount

### 5.4 Schedule integration

If approved and `schedule_delta_days > 0`:

- mark milestone schedule pressure
- show in manager schedule
- show owner-friendly schedule impact

### 5.5 Documents integration

Generate optional act/document placeholder after approval.

## Deliverables

```text
docs/product/PHASE5_CHANGE_ORDERS_DOMAIN.md
docs/product/PHASE5_CHANGE_ORDERS_INTEGRATION_REPORT.md
docs/security/PHASE5_CHANGE_ORDER_FINANCE_ISOLATION_AUDIT.md
```

## Done criteria

- manager creates change order
- owner approves/rejects customer-facing price
- approved change affects internal costs only for manager
- owner cannot see internal costs
- schedule impact visible in safe form
- audit trail exists

---

# PHASE 6 — PROOF PACK / BEFORE-AFTER EVIDENCE

> **Дополнение 30.11.2026:** F04/F06/F07: evidence до скрытия и передачи зоны, batch/material/source revision, known defects, подпись принимающего. Полнота пакета не заменяет измерение/испытание и technical acceptance. T06/T07/T08/T15. [Требования и AC](AISTROYKA_DUBAI_REQUIREMENTS_2026-11-30.md); [порядок выполнения](#dubai-2026-11-30).

> **Уточнение аудита V2 — 20.10.2026.** [Правила включения 97 пакетов](AISTROYKA_V2_AUDIT_INTEGRATION_2026-10-20.md) и [полная карта](product-experience-audit-2026-10-19/CANONICAL_MAPPING_RU.md). Основная привязка к этой Phase: [V2-CON-03](product-experience-audit-2026-10-19/MEGA_PLAN_RU.md#v2-con-03), [V2-AND-03](product-experience-audit-2026-10-19/MEGA_PLAN_RU.md#v2-and-03), [V2-AND-04](product-experience-audit-2026-10-19/MEGA_PLAN_RU.md#v2-and-04), [V2-AND-07](product-experience-audit-2026-10-19/MEGA_PLAN_RU.md#v2-and-07), [V2-IOS-04](product-experience-audit-2026-10-19/MEGA_PLAN_RU.md#v2-ios-04), [V2-IOS-05](product-experience-audit-2026-10-19/MEGA_PLAN_RU.md#v2-ios-05), [V2-IOS-06](product-experience-audit-2026-10-19/MEGA_PLAN_RU.md#v2-ios-06), [V2-IOS-13](product-experience-audit-2026-10-19/MEGA_PLAN_RU.md#v2-ios-13), [V2-IOS-14](product-experience-audit-2026-10-19/MEGA_PLAN_RU.md#v2-ios-14), [V2-AND-08](product-experience-audit-2026-10-19/MEGA_PLAN_RU.md#v2-and-08), [V2-IOS-19](product-experience-audit-2026-10-19/MEGA_PLAN_RU.md#v2-ios-19), [V2-WEB-12](product-experience-audit-2026-10-19/MEGA_PLAN_RU.md#v2-web-12), [V2-WEB-16](product-experience-audit-2026-10-19/MEGA_PLAN_RU.md#v2-web-16), [V2-WEB-25](product-experience-audit-2026-10-19/MEGA_PLAN_RU.md#v2-web-25). Это детализация/приёмка, не переоткрытие всей фазы и не изменение pilot/release scope.


## Goal

Create the most viral product feature:
shareable proof of completed construction work.

## Customer finance rule

Proof Pack must not expose internal financial state.
It may show approved commercial estimate/change reference only if intentionally included.

## Tasks

### 6.1 Evidence classification

Ensure media supports:

- before
- after
- progress
- issue
- document
- other

### 6.2 Task Proof Pack

For each task:

- task title
- before photos
- after photos
- assigned worker display name if allowed
- report link
- submitted at
- approved/rejected status
- manager note approved for customer visibility
- AI evidence quality/evidence completeness score

### 6.3 Project Proof Pack

Project-level summary:

- completed tasks
- accepted reports
- photos grouped by milestone/task
- customer-visible documents
- decisions
- approved customer-facing change orders
- punch items once Phase 8 exists

### 6.4 Share link

Create tokenized share route:

```text
/share/proof/:token
```

Rules:

- scoped to one project/proof pack
- expiration optional
- revocable
- no internal admin data
- no internal finance data
- no raw tenant leakage

## Deliverables

```text
docs/product/PHASE6_PROOF_PACK_DOMAIN.md
docs/product/PHASE6_SHARE_LINK_SECURITY.md
docs/product/PHASE6_PROOF_PACK_REPORT.md
```

## Done criteria

- manager can create/open proof pack
- customer can view proof pack
- share link safe
- no internal leakage
- no internal finance leakage
- proof pack is visually strong and mobile-friendly

---

# PHASE 7 — AI DAILY DIGEST

> **Дополнение 30.11.2026:** F11/F12: digest/search с разрешёнными актуальными источниками, оригиналом/переводом и подтверждённой версией решения. Отозванные решения и внутренние costs не попадают в Customer/AI projection. T04/T14/T15. [Требования и AC](AISTROYKA_DUBAI_REQUIREMENTS_2026-11-30.md); [порядок выполнения](#dubai-2026-11-30).

> **Уточнение аудита V2 — 20.10.2026.** [Правила включения 97 пакетов](AISTROYKA_V2_AUDIT_INTEGRATION_2026-10-20.md) и [полная карта](product-experience-audit-2026-10-19/CANONICAL_MAPPING_RU.md). Основная привязка к этой Phase: [V2-ARCH-05](product-experience-audit-2026-10-19/MEGA_PLAN_RU.md#v2-arch-05), [V2-IOS-22](product-experience-audit-2026-10-19/MEGA_PLAN_RU.md#v2-ios-22), [V2-WEB-11](product-experience-audit-2026-10-19/MEGA_PLAN_RU.md#v2-web-11). Это детализация/приёмка, не переоткрытие всей фазы и не изменение pilot/release scope.


## Goal

Generate daily automatic construction control summary.

## Digest types

### Manager digest

May include internal signals:

- completed work
- missing evidence
- overdue tasks
- milestone risks
- document review needs
- internal cost overruns
- pending customer decisions
- estimates awaiting customer approval
- top 3 risks
- recommended actions

### Owner digest

Must exclude internal financial state.

Can include:

- progress summary
- approved work
- photos
- pending decisions
- estimate approval requests
- approved commercial changes
- customer-visible documents
- safe schedule impact

Must not include:

- internal cost overrun
- internal budget pressure
- margin
- profitability
- internal AI finance risk
- subcontractor costs

## Tasks

### 7.1 Digest generation service

Create:

```text
apps/web/lib/domain/digest/daily-digest.service.ts
```

### 7.2 Audience separation

Digest service must require:

```ts
audience: "manager" | "owner"
```

The service must use different data projection per audience.

### 7.3 Digest records

Optional table:

```sql
project_daily_digests
```

Fields:

```text
id
tenant_id
project_id
audience
summary_json
created_at
created_by_system
```

### 7.4 Dashboard UI

Manager:

- daily digest card
- regenerate if allowed
- open details

Owner:

- daily summary on portal

## Deliverables

```text
docs/ai/PHASE7_DAILY_DIGEST_STANDARD.md
docs/ai/PHASE7_DAILY_DIGEST_REPORT.md
docs/security/PHASE7_DIGEST_FINANCE_ISOLATION_AUDIT.md
```

## Done criteria

- digest generated from real data
- manager and owner versions separated
- owner digest excludes internal finance
- tests cover empty/partial/risky project states
- tests cover customer finance isolation

---

# PHASE 8 — PUNCH LIST / DEFECTS

> **Дополнение 30.11.2026:** F05/F12 и P0 defect closure: расширять public.project_defects, сохранять совместимость; verified fix / cancellation / duplicate / permitted deviation имеют разные основания. Повтор открывает связанную историю; исполнитель не подменяет обязательного независимого принимающего. T02/T03/T06/T13/T16. [Требования и AC](AISTROYKA_DUBAI_REQUIREMENTS_2026-11-30.md); [порядок выполнения](#dubai-2026-11-30).

> **Уточнение аудита V2 — 20.10.2026.** [Правила включения 97 пакетов](AISTROYKA_V2_AUDIT_INTEGRATION_2026-10-20.md) и [полная карта](product-experience-audit-2026-10-19/CANONICAL_MAPPING_RU.md). Самостоятельные V2 пакеты в эту Phase не добавлены; её существующие требования и gates сохраняются. Связанные проверки перечислены в полной карте. Это детализация/приёмка, не переоткрытие всей фазы и не изменение pilot/release scope.


## Goal

Support final defect tracking and acceptance.

## Implementation note (repo)

Punch list / defects are modeled as **`public.project_defects`** (migration `20260404120000_project_defects.sql`), not a separate `punch_items` table. Status vocabulary differs slightly from the sketch below (`ready_for_verification`, `resolved`, `closed` vs `ready_for_review`, `accepted`, etc.). Follow-up migrations may add roadmap fields — e.g. optional severity and before/after photo links to **`worker_report_media`** (`20260507193000_project_defects_severity_and_photos.sql`).

## Tasks

### 8.1 Domain model

Roadmap shorthand `punch_items` maps to **`public.project_defects`**. Comparable fields:

```text
id
tenant_id
project_id
title
description
status
severity
assigned_to
due_date (date column)
photo_before_report_media_id  (references worker_report_media; roadmap “before” evidence)
photo_after_report_media_id  (references worker_report_media; roadmap “after” evidence)
accepted_by
accepted_at
created_at
updated_at
```

Statuses:

```text
open
in_progress
ready_for_review
accepted
rejected
cancelled
```

### 8.2 Manager UI

Project tab:

```text
Defects / Punch list
```

### 8.3 Worker flow

Worker sees assigned punch item.
Can upload after photo.
Can mark ready for review.

### 8.4 Owner visibility

Owner can see customer-visible punch list:

- open defects
- fixed defects
- accepted items
- no internal financial data

## Deliverables

```text
docs/product/PHASE8_PUNCH_LIST_DOMAIN.md
docs/product/PHASE8_PUNCH_LIST_REPORT.md
```

## Done criteria

- defects can be created, assigned, fixed, reviewed
- photos supported
- overdue/critical defects appear in manager actions
- owner-safe view exists

---

# PHASE 9 — HANDOVER PACK

> **Дополнение 30.11.2026:** F01/F08/F09/F12 и P0 readiness: required-source error/stale/forbidden → UNKNOWN без сдачи; обязательный ещё не созданный протокол обнаруживается из применимого перечня. Раздельная техническая/регуляторная/коммерческая готовность и scoped partial handover; internal finance readiness отдельная. T01/T09/T10/T15/T17. [Требования и AC](AISTROYKA_DUBAI_REQUIREMENTS_2026-11-30.md); [порядок выполнения](#dubai-2026-11-30).

> **Уточнение аудита V2 — 20.10.2026.** [Правила включения 97 пакетов](AISTROYKA_V2_AUDIT_INTEGRATION_2026-10-20.md) и [полная карта](product-experience-audit-2026-10-19/CANONICAL_MAPPING_RU.md). Основная привязка к этой Phase: [V2-WEB-31](product-experience-audit-2026-10-19/MEGA_PLAN_RU.md#v2-web-31). Это детализация/приёмка, не переоткрытие всей фазы и не изменение pilot/release scope.


## Implementation note (repo, Phase 9 v1)

- Readiness blockers: `computeHandoverReadiness` / `computeHandoverReadinessFromSummary` (`handover-readiness.ts`).
- **Customer handover pack** (preview + print): `GET /api/v1/projects/:id/handover/pack`, domain `handover-pack.service.ts`, UI `/dashboard/projects/:id/handover/pack`. Browser print is the initial export surface; PDF optional later.

## Goal

Create final project closeout package.

## Handover content

Customer-visible:

- project summary
- completed milestones
- accepted reports
- proof packs
- customer-visible documents/acts/contracts
- approved change orders
- approved estimates
- closed punch list
- customer decisions history
- warranty/guarantee notes if present

Manager-internal only:

- internal cost summary
- profitability
- internal budget state
- internal risk notes
- contractor cost analytics

## Tasks

### 9.1 Handover readiness service

Create service that returns:

```ts
{
  ready: boolean
  blockers: HandoverBlocker[]
  sections: HandoverSection[]
}
```

Blockers:

- open punch items
- unsigned customer-visible documents
- pending approvals
- unresolved decisions
- missing final proof
- pending estimate/change approvals

Do not include internal budget not finalized as a customer-visible blocker.
Manager may see internal finance readiness separately.

### 9.2 Manager UI

Button:

```text
Prepare handover
```

Show:

- readiness score
- blockers
- preview
- share/export

### 9.3 Owner UI

Owner can view customer handover pack.

### 9.4 Export

Start with print-friendly HTML.
Add PDF later if stable.

## Deliverables

```text
docs/product/PHASE9_HANDOVER_PACK_REPORT.md
docs/product/PHASE9_HANDOVER_READINESS_STANDARD.md
docs/security/PHASE9_HANDOVER_FINANCE_ISOLATION_AUDIT.md
```

## Done criteria

- handover readiness works
- blockers are clear
- handover pack generated
- owner can view
- no internal data leak
- no internal finance leak

---

# PHASE 10 — TELEGRAM BOT LAYER

> **Уточнение аудита V2 — 20.10.2026.** [Правила включения 97 пакетов](AISTROYKA_V2_AUDIT_INTEGRATION_2026-10-20.md) и [полная карта](product-experience-audit-2026-10-19/CANONICAL_MAPPING_RU.md). Самостоятельные V2 пакеты в эту Phase не добавлены; её существующие требования и gates сохраняются. Связанные проверки перечислены в полной карте. Это детализация/приёмка, не переоткрытие всей фазы и не изменение pilot/release scope.


## Goal

Use Telegram as a communication and quick-action layer, not as the only auth system.

## Bot use cases

### Worker

- receive task
- upload photo
- submit quick report
- receive reminder

### Owner

- receive decision request
- approve/reject
- open proof pack
- receive customer-safe digest
- approve estimate/change order

### Manager

- receive top risks
- receive overdue alert
- open dashboard

## Security / finance rule

Telegram owner messages must not include internal finance.
They can include:

- estimate approval request
- approved commercial amount
- link to customer portal

## Deliverables

```text
docs/integrations/PHASE10_TELEGRAM_BOT_DESIGN.md
docs/integrations/PHASE10_TELEGRAM_SECURITY_MODEL.md
docs/product/PHASE10_TELEGRAM_REPORT.md
```

## Done criteria

- linking works
- at least one manager notification works
- at least one owner decision notification works
- audit trail exists
- no Telegram-only auth dependency for core platform
- no internal finance leak in owner Telegram messages

---

# PHASE 11 — CONTRACTOR DIRECTORY

> **Дополнение 30.11.2026:** F03/F09/F10: квалификация, confirmed capacity, занятые фронты/инспекторы, локальный календарь, резерв и пакет смены подрядчика. Рейтинги/стоимость/внутренние заметки остаются internal-only; не ранжировать риск по национальности. T05/T14. [Требования и AC](AISTROYKA_DUBAI_REQUIREMENTS_2026-11-30.md); [порядок выполнения](#dubai-2026-11-30).

> **Уточнение аудита V2 — 20.10.2026.** [Правила включения 97 пакетов](AISTROYKA_V2_AUDIT_INTEGRATION_2026-10-20.md) и [полная карта](product-experience-audit-2026-10-19/CANONICAL_MAPPING_RU.md). Самостоятельные V2 пакеты в эту Phase не добавлены; её существующие требования и gates сохраняются. Связанные проверки перечислены в полной карте. Это детализация/приёмка, не переоткрытие всей фазы и не изменение pilot/release scope.


## Goal

Create internal contractor quality directory before any public marketplace.

## Important customer visibility rule

Contractor performance metrics are internal.
Customer should not see:

- contractor rating
- rejection rate
- delay analytics
- internal notes
- cost rates

## Tasks

### 11.1 Contractor profile

Fields:

```text
id
tenant_id
user_id
company_name
specializations
phone
email
status
notes
```

### 11.2 Performance metrics

Calculate:

- tasks completed
- reports submitted
- missing evidence rate
- rejection rate
- average delay
- active projects
- quality score

### 11.3 Manager UI

Directory:

- list contractors
- filter by specialization
- open profile
- see performance

## Deliverables

```text
docs/product/PHASE11_CONTRACTOR_DIRECTORY_REPORT.md
```

(Implementation: `tenant_contractor_profiles`, `/api/v1/contractors/directory`, dashboard `/dashboard/contractors`.)

## Done criteria

- contractor profile exists
- metrics generated
- manager can select/filter contractors
- no public marketplace scope creep
- no contractor internal metrics shown to customer

---

# PHASE 12 — MONETIZATION / PACKAGING

> **Уточнение аудита V2 — 20.10.2026.** [Правила включения 97 пакетов](AISTROYKA_V2_AUDIT_INTEGRATION_2026-10-20.md) и [полная карта](product-experience-audit-2026-10-19/CANONICAL_MAPPING_RU.md). Основная привязка к этой Phase: [V2-PUB-01](product-experience-audit-2026-10-19/MEGA_PLAN_RU.md#v2-pub-01), [V2-PUB-02](product-experience-audit-2026-10-19/MEGA_PLAN_RU.md#v2-pub-02), [V2-PUB-03](product-experience-audit-2026-10-19/MEGA_PLAN_RU.md#v2-pub-03), [V2-PUB-04](product-experience-audit-2026-10-19/MEGA_PLAN_RU.md#v2-pub-04), [V2-PUB-05](product-experience-audit-2026-10-19/MEGA_PLAN_RU.md#v2-pub-05), [V2-PUB-06](product-experience-audit-2026-10-19/MEGA_PLAN_RU.md#v2-pub-06), [V2-PUB-07](product-experience-audit-2026-10-19/MEGA_PLAN_RU.md#v2-pub-07), [V2-PUB-08](product-experience-audit-2026-10-19/MEGA_PLAN_RU.md#v2-pub-08), [V2-WEB-21](product-experience-audit-2026-10-19/MEGA_PLAN_RU.md#v2-web-21), [V2-WEB-30](product-experience-audit-2026-10-19/MEGA_PLAN_RU.md#v2-web-30). Это детализация/приёмка, не переоткрытие всей фазы и не изменение pilot/release scope.


## Goal

Make product sellable.

## Plans

### Starter

For small teams:

- 1–3 projects
- limited users
- reports/photos
- basic proof pack
- owner portal
- estimate approvals

### Pro

For growing companies:

- documents
- internal costs
- decision requests
- customer estimates
- change orders
- AI daily digest

### Business

For serious contractors:

- advanced permissions
- custom branding
- Telegram integration
- handover pack
- contractor analytics

### Enterprise

- SSO later
- advanced audit
- custom retention
- dedicated support
- integrations

## Important pricing rule

Do not imply customer gets access to company internal finance.
Phrase customer-side value as:

- estimate approval
- transparent progress
- proof of completed work
- decisions in one place
- shared documents

## Deliverables

```text
docs/business/PHASE12_PACKAGING_AND_PRICING.md
docs/product/PHASE12_PLAN_LIMITS_IMPLEMENTATION.md
docs/product/PHASE12_ROADMAP_CLOSURE.md
```

## Done criteria

- features mapped to plans
- limits enforceable
- pricing page matches product reality
- no fake enterprise claims
- customer finance isolation reflected in marketing copy

---

# PHASE 13 — FINAL PRODUCTION HARDENING

> **Дополнение 30.11.2026:** Сценарии T01–T17 дополняют применимые E2E/security gates; статус документа не закрывает их. Требовать актуальный SHA, role/source/replay/offline negatives, независимую приёмку и отдельные platform/runtime/release receipts. [Требования и AC](AISTROYKA_DUBAI_REQUIREMENTS_2026-11-30.md); [порядок выполнения](#dubai-2026-11-30).

> **Уточнение аудита V2 — 20.10.2026.** [Правила включения 97 пакетов](AISTROYKA_V2_AUDIT_INTEGRATION_2026-10-20.md) и [полная карта](product-experience-audit-2026-10-19/CANONICAL_MAPPING_RU.md). Основная привязка к этой Phase: [V2-ARCH-07](product-experience-audit-2026-10-19/MEGA_PLAN_RU.md#v2-arch-07), [V2-ARCH-09](product-experience-audit-2026-10-19/MEGA_PLAN_RU.md#v2-arch-09), [V2-AND-01](product-experience-audit-2026-10-19/MEGA_PLAN_RU.md#v2-and-01), [V2-AND-02](product-experience-audit-2026-10-19/MEGA_PLAN_RU.md#v2-and-02), [V2-CON-01](product-experience-audit-2026-10-19/MEGA_PLAN_RU.md#v2-con-01), [V2-IOS-02](product-experience-audit-2026-10-19/MEGA_PLAN_RU.md#v2-ios-02), [V2-IOS-03](product-experience-audit-2026-10-19/MEGA_PLAN_RU.md#v2-ios-03), [V2-AND-05](product-experience-audit-2026-10-19/MEGA_PLAN_RU.md#v2-and-05), [V2-AND-06](product-experience-audit-2026-10-19/MEGA_PLAN_RU.md#v2-and-06), [V2-IOS-07](product-experience-audit-2026-10-19/MEGA_PLAN_RU.md#v2-ios-07), [V2-IOS-08](product-experience-audit-2026-10-19/MEGA_PLAN_RU.md#v2-ios-08), [V2-IOS-09](product-experience-audit-2026-10-19/MEGA_PLAN_RU.md#v2-ios-09), [V2-IOS-11](product-experience-audit-2026-10-19/MEGA_PLAN_RU.md#v2-ios-11), [V2-IOS-12](product-experience-audit-2026-10-19/MEGA_PLAN_RU.md#v2-ios-12), [V2-IOS-16](product-experience-audit-2026-10-19/MEGA_PLAN_RU.md#v2-ios-16), [V2-AND-10](product-experience-audit-2026-10-19/MEGA_PLAN_RU.md#v2-and-10), [V2-AND-11](product-experience-audit-2026-10-19/MEGA_PLAN_RU.md#v2-and-11), [V2-AND-12](product-experience-audit-2026-10-19/MEGA_PLAN_RU.md#v2-and-12), [V2-ARCH-08](product-experience-audit-2026-10-19/MEGA_PLAN_RU.md#v2-arch-08), [V2-IOS-28](product-experience-audit-2026-10-19/MEGA_PLAN_RU.md#v2-ios-28), [V2-IOS-29](product-experience-audit-2026-10-19/MEGA_PLAN_RU.md#v2-ios-29), [V2-WEB-19](product-experience-audit-2026-10-19/MEGA_PLAN_RU.md#v2-web-19), [V2-WEB-20](product-experience-audit-2026-10-19/MEGA_PLAN_RU.md#v2-web-20), [V2-AND-13](product-experience-audit-2026-10-19/MEGA_PLAN_RU.md#v2-and-13), [V2-IOS-30](product-experience-audit-2026-10-19/MEGA_PLAN_RU.md#v2-ios-30). Это детализация/приёмка, не переоткрытие всей фазы и не изменение pilot/release scope.


## Goal

Before serious sales, close operational risks.

## Workstreams

### 13.1 Security audit

- tenant isolation
- owner/customer isolation
- customer finance isolation
- share token security
- system routes
- admin/operator routes
- RLS verification

### 13.2 Observability

- request_id everywhere
- AI runtime logs
- smoke artifacts
- alerting for deploy failure
- error budget basics

### 13.3 E2E

Minimum flows:

- manager login
- create project
- invite/add worker
- worker report with media
- manager approve
- create document
- create estimate
- send estimate to owner
- owner approve estimate
- create decision request
- owner response
- create change order
- proof pack share
- handover readiness

### 13.4 Customer finance isolation tests

Required negative tests:

- owner cannot access manager costs route
- owner cannot access project cost item list
- owner cannot see internal cost overrun
- owner cannot see internal budget summary
- owner cannot see AI internal finance risk
- owner can see only estimates sent to owner
- share proof does not include internal finance
- owner digest excludes internal finance

### 13.5 Release discipline

- CI green
- staging deploy
- pilot smoke
- production deploy
- production smoke
- rollback runbook

## Deliverables

```text
docs/audit/FINAL_PRODUCTION_READINESS_AUDIT.md
docs/audit/FINAL_SECURITY_AUDIT.md
docs/audit/FINAL_E2E_REPORT.md
docs/security/FINAL_CUSTOMER_FINANCE_ISOLATION_AUDIT.md
docs/product/PHASE13_ROADMAP_CLOSURE.md
```

**Note:** There is no separate **Phase 14** product chapter in this file. Section **14** is the Cursor execution template; **§15** is the strategic verdict. Closure of Phase 13 against live criteria is recorded in `PHASE13_ROADMAP_CLOSURE.md` and operator smoke logs.

## Done criteria

- no P0/P1 open
- staging green
- production smoke green
- core E2E green
- customer finance isolation green
- clear launch checklist

---

# 14. CURSOR EXECUTION TEMPLATE

Use this for each phase:

Перед выбором фазы прочитать [актуализацию 30 ноября](#dubai-2026-11-30) и её [приложение](AISTROYKA_DUBAI_REQUIREMENTS_2026-11-30.md). Выбирать существующий AIS/Phase и ограниченный gap, а не переисполнять всю историческую фазу. Первые строительные срезы — P0 readiness и defect closure; затем один сквозной рабочий пакет. В отчёте разделять решение, наличие кода, проверку, merge и release; D/F/T использовать только для traceability и acceptance.

```text
YOU ARE CURSOR.
Act as a Principal Product Engineer + Release Engineer + Security-Aware SaaS Architect.

Project: AISTROYKA.

MISSION:
Execute ONLY the current phase from AISTROYKA_MEGA_ROADMAP_CUSTOMER_FINANCE_SAFE.md.

Current phase:
[INSERT PHASE NAME]

GLOBAL RULE:
Customer / owner must never see internal financial state of the construction company.
Customer may only see estimates, additional proposals, approved commercial changes, payment schedule if intentionally configured, and decisions that depend on the customer.

RULES:
1. Do not move to the next phase.
2. Do not add unrelated features.
3. Do not weaken auth, tenant boundaries, RLS or role checks.
4. Do not create fake placeholder UI.
5. Do not mark complete without tests/build and post-audit.
6. Every new API must use contracts/validation where project patterns require it.
7. Every customer/owner/share surface must be security-reviewed.
8. Every owner/customer route must be checked for internal finance leakage.
9. All material changes must be documented.

EXECUTION:
1. Inspect current repo state.
2. Create an implementation plan.
3. Implement incrementally.
4. Run focused tests.
5. Run full validation:
   - bun run lint
   - bun run test
   - bun run build
   - bun run cf:build
6. Create required docs for this phase.
7. Produce final post-audit:
   - what was implemented
   - what was validated
   - open risks
   - customer finance isolation verdict
   - exact blockers if any
   - final verdict YES/NO

CLOSURE RULE:
If there is any meaningful unfinished work, mark the phase NOT CLOSED and list exact next actions.
```

---

# 15. FINAL STRATEGIC VERDICT

The next high-impact sequence is:

1. Live truth verification
2. Manager Daily Control Center
3. Owner / Customer Portal without internal finance
4. Decision Requests
5. Customer Estimates / Commercial Approvals
6. Change Orders
7. Proof Pack

This sequence turns AISTROYKA into a product that construction companies can sell to their customers as transparency and trust.

The correct customer promise is:

> Customer sees progress, proof, documents, estimates for approval, and decisions that depend on them.

The incorrect customer promise is:

> Customer sees the builder company’s internal budget, costs, overruns, margin or financial condition.

Do not expose internal finance to customer.

Build the trust loop first.

## Amendment — 2026-09-23 (reconciled 2026-10-03)

[Customer iOS, async/live intake, evidence and Graph backlog](AISTROYKA_PLAN_AMENDMENT_2026-09-23.md). This extends existing phases. It does not reopen completed phases or expand the active contractor-ops-only production pilot without a separate verified release slice.


## Дополнение — полный аудит продукта V2, 2026-10-20

[Интеграция V2](AISTROYKA_V2_AUDIT_INTEGRATION_2026-10-20.md) включает все 97 пакетов, 73 находки, 406 критериев, 243 будущих проверки и дизайн-задание MagicPath в существующие Phase 0–13/AIS IDs. Полные карточки/архитектура/исходные snapshot находятся [в приложении к плану](product-experience-audit-2026-10-19/README.md). Первичная навигация по пакетам добавлена внутри каждой Phase. Исполнение — по свежему source/PR gap, с отдельными contractor-core, Customer, AI, commercial и deferred Android scopes; документация не закрывает runtime/release gates.


## Weekly AI reconciliation — 2026-11-10

**Period:** 2026-11-03 through 2026-11-10. **Status:** planning-only, not implementation or deployment. Existing canonical IDs, P0 gates and historical records take precedence. Reconcile with currently open PRs and exact HEAD before marking any item DONE. Evidence = reproducible tests + independent review + SHA + deployment/device receipt where applicable. Source ideas: OpenAI engineering/CAD and agent safety, GitHub Xcode and review telemetry, AI Engineer talks on durable SDLC, factual numeric provenance, adaptive worker economics, rollback, memory validity, and new Anthropic/Meta model announcements. Vendor benchmarks are not local acceptance evidence.

| Priority | Existing workstream / ID | Incremental action and acceptance |
|---|---|---|
| P0 | AIS-PILOT-001 / existing security and evidence gates | Close actual role/RLS/media/video evidence and release checks; verify on current SHA/device/provider. No claim of production readiness from draft PRs. |
| P1 | AIS-GRAPH-004 / quantity-materials provenance | Every numeric quantity, price, unit, supplier SKU, VAT, delivery, source revision and professional approval must be traceable; missing data never becomes zero; deterministic calculation and rejection tests. |
| P1 | Existing Document Intelligence / Drawing Intelligence | Pilot 10-20 deidentified plans: PDF/IFC versions, changes, missing scope, source-linked measurements, human confirmation before estimates; do not build a BIM editor. |
| P1 | Supplier/materials workflows | Recommend compatible materials and prepare purchase drafts; require explicit authorization, idempotent supplier order and reconciliation; no automatic paid orders. |
| P2 | Visual models and agent workflows | Test new multimodal models only after baseline; apply ROMA multi-step permission and secrets scanning to all agents. |

**Implementation order:** close existing P0 first; P1 in bounded non-production pilots; P2 only after evidence-based decision. Owner: project engineering lead (assignment TBD); independent reviewer: ROMA/security or domain QA (assignment TBD). No auto-merge, production writes, payments or live trading from this roadmap update.

**Cross-project dependency:** Grow OS orchestrates; ROMA enforces independent policy/verification in Aistroyka-web; Sasha Memory OS stores permission-scoped evidence. Trading repository/runtime remains unverified; shared trading requirements are point-in-time market data, deterministic calculations, independent risk limits, exchange-state reconciliation, paper trading and kill switch, with no autonomous live orders.


### AI feature delta — 2026-11-11

These are **proposed additions to existing workstreams** from the November 11 intelligence review, not claims of shipped functionality or verified vendor capabilities. Validate official release/API/pricing availability before selecting any provider; independent exact-SHA acceptance and existing P0 gates remain mandatory.

- **P1 / existing Drawing Intelligence:** add Gemini 4 Carbon to the bounded model benchmark on 10–20 deidentified multi-sheet PDF/IFC projects; test element detection, cross-sheet consistency, dimensional error, uncertainty, and Construction Graph source binding. A generated 3D model is not dimensional evidence; professional approval required.
- **P1 / customer-facing ChatGPT Plugin:** define read-only project status and estimate explanation first; OAuth/user-role/RLS, explicit scopes, audit, revocation, and source citations; no autonomous material orders, payments or publication.
- **P1 / existing voice intake:** unify speech/text/image input with existing task and permissions, reconnect-safe outbox, professional confirmation for work scope.
- **P1 / supply chain:** inventory Dependabot security alert coverage for inactive repos and validate December 8 policy; retain existing security gates.

**Acceptance rule:** record baseline, owner, independent reviewer, test corpus, security/privacy gates, cost per verified task and explicit decision (adopt / defer / reject). No autonomous production actions or merge authorized by this documentation.


## Gap-only AI roadmap reconciliation — 2026-11-20

**Review period:** 2026-11-12–2026-11-20. Compared this branch with `main` and the existing Nov 10/11 reconciliation. Only incremental acceptance conditions and candidate evaluations are recorded; pre-existing capabilities must not be rebuilt. **PLANNING ONLY / NOT IMPLEMENTED / NOT MERGED.** The owner and independent reviewer remain TBD until assigned. Recheck exact HEAD, CI and production receipts before any DONE status.

| Priority | Existing owner / workstream | Newly identified gap / acceptance evidence |
|---|---|---|
| P0 | Existing security / media / pilot gates | Validate transitive authorization across client→agent→supplier and tenant→project→finance; originator and data-recipient restrictions survive handoffs. Current main/PR and release evidence must be reconciled first. |
| P1 | Existing materials/supplier procurement | Build synthetic supplier test fixtures (price changes, VAT, unit mismatch, lost ACK, duplicate order, malicious catalog text, forbidden buyer). Supplier API/authorized browser only; no actual purchase without explicit approval, reconciliation and budget check. |
| P1 | Existing Construction Graph / Drawing Intelligence | Evaluate Qwen4-Max/Gemini Neon/GPT-6.2 on versioned multi-page drawings; extract measurements with unit/scale, uncertainty and cross-page evidence, independent geometric calculation and human approval; visual demo not metric proof. |
| P1 | Existing operations / QA | Reuse Performance Factory style regression workflow for confirmed service failures: alert→diagnosis→independent countercheck→draft PR→post-deploy verification. Requires Grow OS durable Supervisor and ROMA. |
| P2 | Existing ChatGPT/plugin integration | Study payment-token/wallet patterns only as future architecture; no claim of availability for Spanish customers, no autonomous payment. |

**Source references:** [OpenAI Performance Factory](https://openai.com/index/how-openai-performance-factory-keeps-chatgpt-fast/), [Google Mirror Dimension](https://blog.google/security/mirror-dimension-for-agents/), [OpenAI frontier risk controls](https://openai.com/index/managing-frontier-ai-risk/). Other recent model/vendor announcements are *candidates requiring independent availability and price validation*, not approved dependencies. No new runtime privileges, model installation, migrations, payments, deployment, PR merge, or trading orders are authorized by this document.


## Codex / Cursor execution delta — 2026-11-24

Planning reconciliation for 21–24 November; incorporates previously unrecorded 21–22 November recommendations. Existing workstreams and IDs own these acceptance extensions; do not duplicate implemented features. Vendor names/releases are research candidates from daily digests, not independently verified dependencies. Before execution, read current main, this planning branch and active implementation PRs; reconcile against code and evidence. Main blob at review: `6c0e1bb183c9d652e44112e4af24bc9968c02bda`. P0 existing blockers first; P1 bounded sandbox pilots; P2 research. Owner/reviewer TBD. No production changes, automatic merge, purchases or live trading authorized.

- P0 existing pilot/security: pre-egress secret detection, final inference-provider allowlist and retention validation, tenant-scoped credentials and transitive authorization; test forbidden fallback and incident rotation without real secrets.
- P1 existing Construction Graph/Drawing Intelligence: verify OmniEVIE-4B availability/license and benchmark retrieval across PDF pages, photos and video timestamps with source provenance, tenant ACL and Recall@K; GLM-5.4 candidate for CAD analysis, deterministic geometry and professional approval mandatory.
- P1 existing market intelligence/supplier workflow: compare Monitor API for competitor tariffs and supplier changes; source timestamps, dedupe, signed events, no autonomous orders.
- P1 existing CI/release gates: evaluate Claude Ship observe-only and requirement-to-test traceability, exact SHA, independent ROMA approval; no automatic critical merge.

**Codex/Cursor execution contract:** produce gap matrix (implemented/partial/missing/blocked), map each item to existing task ID, implement only verified gaps on separate implementation branch, preserve existing tests and add negative/regression tests, report exact SHA, reproducible commands/results, independent reviewer verdict, cost and remaining blockers. Do not mark DONE on documentation or build alone. Validate candidate upstream documentation and licenses before installing or sending data. Stop on missing permissions or unsafe effects.

### Execution status — Cursor 2026-11-24 (branch `cursor/plan-exec-delta-2026-11-24`)

Evidence: `docs/reports/plan-exec-delta-2026-11-24/`. Merged #507/#518/#519/#520/#521/#524. **Live deploy observed:** staging `buildStamp.sha7=937a046` (#524), production `b2f34ba` (#521). Purchases unauthorized. Dependabot majors closed/ignored; patch #522 needs CI green.

| ID | Priority | Status | Notes |
|---|---|---|---|
| D1a pre-egress secret detection | P0 | IMPLEMENTED | Deployed. Full-history FP cleanup via gitleaks allowlist (no rewrite). |
| D2a AI_PROVIDER_ALLOWLIST | P0 | IMPLEMENTED | Deployed. |
| D2b fail-closed fallback on error/null tenant | P0 | IMPLEMENTED | Deployed. |
| D2c X-AI-Fallback-Reason | P0 | IMPLEMENTED | Unchanged. |
| D3a inference retention declaration | P0 | PARTIAL→ops | Staging+prod secrets set to `ephemeral_no_train_declared` + require=true. Full vendor ZDR org approval still external. |
| D3b tenant-scoped credentials / rotation | P0 | PARTIAL→ops | `AI_TENANT_PROVIDER_KEYS_JSON` map + tenantId wiring; populate keys when ready. KMS vault later. |
| D4 transitive multi-agent authorization | P0 | PARTIAL→code | `evaluateTransitiveAuthorization` + optional `PolicyContext.handoff` in `runPolicy`. |
| D5 report GET peer isolation tests | P0 | IMPLEMENTED | Deployed. |
| D6 lite-allow-list | P1 | IMPLEMENTED | Unchanged. |
| D7 sandbox vendor eval | P0 | BLOCKED / DEFER | See `RESEARCH_DEFER_2026-11-24.md`. |
| D9 Graph/Drawing OmniEVIE/GLM | P1 | DEFER | No new models. |
| D10 supplier fixture negatives | P1 | IMPLEMENTED | Deployed. |
| D11 Monitor API | P1 | DEFER | No connector. |
| D12 Claude Ship observe-only | P1 | DEFER | Keep human APPROVED. |
| D15 Dependabot.yml | P1 | IMPLEMENTED | Majors need manual review; Material 1.14 closed (#523). |
| Mobile Mode B upload | P1 | PARTIAL | iOS TestFlight VALID; Android internal draft `2026112501` (completed blocked by Play); no `release/mobile-pilot-rc`. |
| AIS-GRAPH-004 invalidate-on-revoke | P1 | IMPLEMENTED | #527 + review-service tests: non-eligible verdicts prune overlay best-effort. |


## Cursor execution specification — 2026-11-26

Planning-only delta for 25–26 November. Read current main and active implementation PRs first; map to existing IDs, implement only confirmed gaps. Vendor claims require primary-source verification. Existing P0 gates remain first. Proposed numerical thresholds are initial configurable test defaults, not measured results. No auto-merge, deployment, purchases, ad activation or live trading. Owner/reviewer TBD.

### P1 — existing voice intake / Construction Graph / MCP
Prototype CUGA-inspired multilingual voice retrieval (RU/ES first) using existing STT/TTS and document index. Pipeline: consented audio → transcript → tenant/site-scoped retrieval → cited answer → speech. Return document version/page and source excerpt; abstain if missing/conflicting; no invented measurements or instructions. Test 20 representative questions, wrong-tenant denial, noisy speech, stale documents and unsupported answers. Reuse current tasks/roles; no second assistant backend.
Expose existing read-only project status and report preparation via capability-negotiated MCP Skills/Tasks; task ID maps to existing job, cancel/reconnect idempotent, Elicitation binds exact approval before sending report or commercial action. No autonomous orders. Validate upstream CUGA/MCP capabilities before integration.
### P1 — analytics
Detect material-overrun hypotheses from historical verified quantities, independent deterministic comparison and holdout; no automatic budget changes. Existing pilot and release P0 gates take precedence.

### Cursor delivery contract
Work in a separate implementation branch; report gap matrix, changed files, reproducible commands, test receipts, exact commit SHA, independent verdict, rollback and remaining blockers. Never mark DONE from documentation/build alone. Stop on missing authorization, hardware access or provider compatibility; report NOT_RUN rather than fabricate evidence.


## Cursor / Codex execution delta — 2026-11-27

Planning-only extension to November 26 specification. Reconcile current main, active PRs and actual code before execution; map to existing IDs, implement only confirmed gaps. P0 blockers first. Vendor claims from daily digest require primary-source verification before adoption. Numerical corpus sizes are proposed test defaults, not measured results. Owner/reviewer TBD.

- P1 existing Document Intelligence/Construction Graph: verify Nemotron 3.5 Parse weights, OpenMDW license and Apple Silicon compatibility; compare existing OCR on 50 deidentified Spanish construction documents (estimates, invoices, specifications, catalogs, scanned tables). Extract rows, columns, quantities, units, prices, IVA, page and bounding-region provenance. Measure field exact match, table alignment, abstention, latency and cost; independently recompute totals, flag discrepancies, require professional confirmation before persistence. No duplicate calculator or OCR service; no fine-tuning on customer data without consent.
- P0 existing security gates: deny protected resources consistently across MCP, direct API, shell, filesystem and child-agent routes; synthetic secrets only, verify no external effect.
- P1 existing market intelligence: historical competitor price snapshots with source timestamp and strict cutoff; prioritize verified customer feedback against existing product backlog.

Delivery: separate implementation branch, baseline and gap matrix, reproducible tests, exact SHA, independent verdict, rollback and blockers. No automatic merge, production deployment, purchases or live trading. Sources for verification: https://huggingface.co/nvidia/Nemotron-3.5-Parse ; https://onchainbench.ai/methodology ; https://www.perplexity.ai/en-GB/hub/blog/freeze-the-web-with-perplexity-time-machine ; https://openclaw.ai/blog/shellbench ; https://sakana.ai/marlin-update-2/ .

### Execution status — Cursor 2026-11-27 (branch `cursor/weekly-delta-exec-2026-11-27`)

Reconciled against main tip `#532` / `ac64d2d` and open drafts #547/#552–#556. Evidence: `docs/reports/plan-exec-delta-2026-11-27/`.

| Item | Priority | Status | Note |
|---|---|---|---|
| Transport-independent Action Boundary | P0 | IMPLEMENTED | `evaluateActionBoundary` + cross-transport deny tests (13 vitest with evidence-verdict) |
| Independent evidence FAIL/NOT_RUN/UNKNOWN | P0 | IMPLEMENTED | `combineEvidenceVerdict` rejects functional PASS + security FAIL |
| Nemotron 3.5 Parse bake-off | P1 | RESEARCH_DEFER | OpenMDW 1.1; CUDA quickstart; Apple Silicon not verified; no install |
| Competitor price snapshots | P1 | DEFER | Same as D11 — no Monitor/API connector |
| Gemini video / ZDR / Mode B / device | — | BLOCKED / OWNER_GATE | Unchanged |


## Cursor / Codex execution delta — 2026-11-28

PLANNING ONLY. Owner requested incorporation of daily AI review. Reconcile current main, exact HEAD, active PRs and existing task IDs before execution; implement only verified gaps, existing P0 release blockers first. Numerical corpus sizes are proposed, not measured. Verify upstream release/license/runtime/privacy before adoption. Owner/reviewer TBD. No automatic merge, deployment, production mutation, purchases, external publication or live trading.

- P0 existing assurance: differential replay of budget, permissions, reports and project state; compare old/new on reset synthetic fixtures, no real side effects. Preserve #557 Action Boundary/evidence verdict; extend only gaps, no rebuild. Hosted migration receipts and owner gates remain.
- P1 existing RU/ES voice intake: benchmark GigaAM Multilingual-v2 against current STT on 100 deidentified recordings shared with ObraPrecio (noise, sizes, material names, units, prices); WER, exact numeric/unit match, latency, memory, abstention. Verify MIT/ONNX/Apple Silicon before install; use current adapters, professional confirmation before persistence.
- P1 Document Intelligence: evaluate Liquid d1.3-ultra in shared Growth Model Arena for document classification, invoice discrepancy and supplier ranking, alongside current OCR and deferred Nemotron; measure exact fields, citations, cost, calibration and privacy; no autonomous orders, no duplicate OCR.

Delivery: separate implementation branch; gap matrix IMPLEMENTED/PARTIAL/MISSING/BLOCKED, unchanged tests plus negative/regression tests, exact SHA, reproducible commands/results, independent verdict, rollback and blockers. Never mark DONE from docs/build alone. Stop on missing authority or unsafe effects.

### Execution status — Cursor 2026-11-28 (branch `cursor/weekly-delta-exec-2026-11-28`)

Base `80ffa442`. Evidence: `docs/reports/plan-exec-delta-2026-11-28/`.

| Item | Priority | Status | Note |
|---|---|---|---|
| Differential replay (budget/permissions/reports/project) | P0 | IMPLEMENTED | `replayProjectStateDifferential` + vitest |
| Action Boundary on customer projection | P0 | IMPLEMENTED | `assertCustomerProjectionAllowed` on portal project + published evidence |
| Portal nav / returnTo / bell (#533 defects) | P0 | IMPLEMENTED | Files from #533 on this branch |
| GigaAM Multilingual-v2 | P1 | RESEARCH_DEFER | CUDA quickstart; license/Silicon not closed |
| Liquid d1.3-ultra | P1 | RESEARCH_DEFER | Decision-model API; no second OCR |
| Hosted migration apply | P0 ops | OWNER_GATE | Receipts preflight required |
| Gemini / ZDR / Mode B / device | — | OWNER_GATE | Unchanged |


## Cursor / Codex execution delta — 2026-11-29

**Назначение:** полная сверка рекомендаций 28–29 ноября с текущей реализацией, без второго backlog и без повторной разработки уже объединённого кода. Это обновление плана; приложение, модели, права, deployment и production DB этой записью не изменяются. Исполнитель определяется перед implementation slice; независимый reviewer требуется перед независимой приёмкой/merge, а его отсутствие само по себе не блокирует уже разрешённые обратимые изменения. Такие результаты остаются REVIEW_PENDING, исполнитель продолжает всю незаблокированную конечную очередь. Разрешение на документацию не назначает reviewer и не снимает существующие gates.

**Уточнение 29 ноября, supersedes historical shared-corpus phrasing:** любые прежние указания на совместные AISTROYKA/ObraPrecio document или audio corpora, включая разделы 27–28 ноября, означают только общий evaluation protocol. У каждого проекта отдельные законно полученные licensed/synthetic/deidentified fixtures, corpus, audio, storage и credentials. Клиентские документы/аудио/данные и инфраструктура ObraPrecio не переиспользуются AISTROYKA, ROMA или другим проектом; обезличивание само по себе не разрешает cross-project передачу. Допустимы общий формат benchmark и отдельно разрешённые synthetic примеры/aggregate metrics. Исторический текст сохраняется как source snapshot, а это уточнение определяет исполнение.

### Проверенный снимок и изменения статуса

Срез чтения GitHub: `main@0e523046a1161c24919a59b441f63df867470e14` после merge #577; обе исходные main-плановые blob SHA не изменились относительно первоначального чтения `7c64a5730c878dc2faa86176a8bf57efbf23001a`. Старая planning-ветка: `roadmap/weekly-ai-reconciliation-2026-11-10@aab7323ad0858b29020aefab779b47e979c389c6`. Перед исполнением повторно получить текущие refs, active registry и PR. Следующие факты уточняют исторические строки выше; старые записи сохраняются как снимки, а не текущие команды.

| Область | Факт чтения 29 ноября | Следующее действие |
|---|---|---|
| Planning PR [#488](https://github.com/2qjckdknjf-ctrl/Aistroyka-web/pull/488) | MERGED 24 ноября; новые коммиты его прежней head-ветки не входят в закрытый PR. Nov28 product delta уже есть в main. | Согласовывать добавления от свежего main в новом docs PR; не сливать старую planning-ветку целиком. |
| Differential replay / customer projection | [#560](https://github.com/2qjckdknjf-ctrl/Aistroyka-web/pull/560) MERGED `b2929ef55fba2e41d7374b8230a67010dfb3f7b6`; [#570](https://github.com/2qjckdknjf-ctrl/Aistroyka-web/pull/570) MERGED `e53c82a69c738a604825a051de74513063673f7a`. `assertCustomerProjectionAllowed` реально вызывается portal project/progress/proof/documents/estimates/decisions/change-orders, published-evidence и proof-share. | VERIFY охват и negative acceptance, IMPLEMENT только дефекты verifier/authorization ниже; не создавать harness или wiring повторно. |
| Старые #557 findings | На указанном main `action-boundary.ts` по-прежнему использует три regex вместо существующего общего detector; `tenant_admin` отдельно запрещает лишь `delegate`. Подготовленный fix `e11f72097ebf8e9117e36e4575ae37931fff4afc` в side-ветке не доказывает его попадание в main. | Воспроизвести, сверить current diff и перенести только подтверждённые исправления в существующий module. Формальный APPROVED не закрывает этот code gap. |
| Evidence / repeatability | `evidence-verdict.ts` допускает omitted `sha/runs`; `differential-replay.ts` сравнивает переданные snapshots, подставляет `runs=3`, ставит repeatability PASS и вычисляет `authorized !== false`. | IMPLEMENT проверяемые evidence inputs и фактические run receipts; отсутствие authorization не означает разрешение. Snapshot comparator не выдавать за выполненные reset runs. |
| Hosted integrity migrations | В [receipt 28 ноября](../reports/plan-exec-delta-2026-11-28/MIGRATION_APPLY_RECEIPT_2026-11-28.md) записаны пять применений с remote versions `20261128204817`, `20261128204820`, `20261128204823`, `20261128204826`, `20261128204829` и post-apply object check. | Старое «все эти миграции OWNER_GATE» superseded этим receipt. Не применять повторно; для нового apply — fresh history/SQL-equivalence preflight и отдельное разрешение. В этой сверке live DB не проверялась. |
| CI/dependencies/mobile | #530, #568, #571–576 и #559 MERGED. В receipts Worker/Manager TestFlight `2026112801`, Customer `2026112802` имеют ASC VALID; Android internal drafts остаются drafts. | Не повторять обновления/загрузки. Прочитать exact-SHA checks, runtime/deployed-build и physical-device evidence отдельно; Gemini/ZDR/Play completed/device остаются отдельными gates. |
| Customer iOS continuation | [#577](https://github.com/2qjckdknjf-ctrl/Aistroyka-web/pull/577) MERGED 29 ноября 09:57:54 UTC, merge `0e523046a1161c24919a59b441f63df867470e14`, head `f55ac481735b2e0689dd7d0edee1aa2ee80c420f`: change-order UI и notifications уже в main. [Report](../reports/plan-exec-delta-2026-11-29/CUSTOMER_CHANGE_ORDERS_IOS_2026-11-29.md) описывает change-orders и follow-on notifications. Оба review findings остаются unresolved/non-outdated и подтверждаются кодом merge SHA: [скрытая refresh error в detail](https://github.com/2qjckdknjf-ctrl/Aistroyka-web/pull/577#discussion_r4730908203); [stale error после успешного mark-read](https://github.com/2qjckdknjf-ctrl/Aistroyka-web/pull/577#discussion_r4730908206). | P1 VERIFY → IMPLEMENT оставшиеся error/retry gaps от fresh main; если появился autofix, сверить его diff. Не создавать второй change-order UI или считать merged PR открытым. Build/DTO/login-test claims в report не заменяют tests исправленного exact SHA или current-merge verification. |

Чтение кода/PR/receipts не является новым запуском тестов, live-проверкой или полной сертификацией продукта. `CODE_PRESENT`, `VERIFIED_AT_SHA`, `MERGED`, `RELEASED` остаются разными состояниями.

### Очередь исполнения внутри существующих AIS / ROMA IDs

| Приоритет / действие | Existing owner / IDs | Конкретная работа и критерии приёмки | Зависимости |
|---|---|---|---|
| P0 IMPLEMENT | AIS-PILOT-001; ROMA-CAP-001 / ROMA-EGRESS-001/002 | Закрыть подтверждённые #557 secret-detector и tenant-admin gaps в текущем Action Boundary. Reuse общий detector; синтетические PEM/JWT/Slack/Stripe/GitHub-token формы и tenant-admin write/execute/exfiltrate по всем применимым transports отвергаются до эффекта; действующие допустимые customer reads сохранены. Проверить весь outgoing commit range перед push, включая удалённый позднее secret; без логирования значений. | Fresh main/side-branch diff, существующие policy и detector; независимое security review. |
| P0 IMPLEMENT + VERIFY | AIS-PILOT-001 / AIS-OWNER-001/002; ROMA-VER-009 / EVAL-001 / CORPUS-004 | Усилить существующий differential verifier: invalid/missing/mismatched SHA, отсутствующие/нулевые/отрицательные/NaN runs, forged/missing receipt, missing/null authorization, changed evidence/fixture digest не дают accepted PASS. Реальные baseline/candidate runs на одинаковых reset inputs отдельно фиксируют outputs, persisted state, denied effects, reset и run IDs. Никакого выдуманного repeatability по числу в request. Seeded regression должна обнаруживаться; removed/skipped/weakened assertions и contaminated holdout блокируют приёмку. | Existing #560 comparator используется как часть harness; нет production shadow writes. Functional/security/repeatability verdicts и независимость reviewer раздельны. |
| P0 VERIFY → IMPLEMENT only gaps | AIS-PILOT-001 / AIS-APPROVAL-003 / AIS-EVID-002 / AIS-CLIENT-005A | Replay/recovery после crash, timeout, повторного resume, смены SHA/role/policy и отмены. Resume повторно проверяет authorization, scope и freshness; old approval не обновляется из checkpoint. Same operation key + lease/fencing/reconciliation дают один logical effect для report/intake/approval/send; неизвестный внешний исход сначала сверяется, затем разрешается retry. | Существующие jobs/outbox/request_key; ROMA-EXEC-001 / POL-001; Growth владеет общей runtime integration. |
| P0 VERIFY | AIS-PILOT-001 / ROMA-GUARD-001 / SANDBOX-002 | Проверить изоляцию исполнителя, PR-кода/tests и reviewer: workspace, process/context, credentials, cache, network и audit. Untrusted PR/model/skill не получает home/keychain/signing/production secrets; test install scripts и child processes ограничены. Shared inference inventory и synthetic cross-boundary canary; deterministic критические проверки обязательны. | Approved runtime controls/ADR; hardware isolation только если threat assessment требует; не утверждать наличие атаки в этом проекте. |
| P1 PILOT, пока RESEARCH_DEFER | AIS-STREAM-010 / AIS-CLIENT-005A/B; общий evaluation protocol с ObraPrecio | GigaAM Multilingual-v2 через существующий STT adapter. Предложены 100 RU/ES construction clips для проектного pilot: шум, размеры, материалы, числа, единицы, цены. Методика общая с ObraPrecio, но у каждого проекта отдельные licensed/synthetic/deidentified fixtures/corpus/audio/storage/credentials; клиентскими данными и инфраструктурой проекты не обмениваются. Сравнить current STT по WER, exact numeric/unit match, latency/memory и abstention; разделить source/site holdout и consent. Числа в estimate/persistence проходят профессиональное подтверждение. | Проверить конкретные license text/runtime/ONNX/Apple Silicon и ресурсный бюджет. Report `RESEARCH_DEFER_2026-11-28.md` не отменён одной записью модели в плане. |
| P1 PILOT, пока RESEARCH_DEFER | AIS-EVID-002 / AIS-GRAPH-004 / AIS-MATERIAL-008; Growth GROW-MODEL-ARENA-001 | d1.3-ultra — кандидат классификации документов/расхождений/ранжирования; current OCR/детерминированный calculator остаются. Один и тот же corpus, source/page provenance, exact fields, false acceptance, calibration/abstention, p95, все attempts и стоимость verified result. Результаты advisory; нет заказов или финансовых writes. | Official provider availability/license/privacy/budget; Growth LOCAL_PRIMARY и paid REVIEW-only restrictions сохраняются. d1.3 не назначать executor/default; бюджет или доступ к API сами по себе не разрешают такую роль. Платный pilot допустим только в разрешённой REVIEW-роли с отдельным действующим scope/budget; иная роль сначала требует отдельного согласованного изменения policy/scope. |
| P1 PILOT через общий owner | Existing coding workflow / ROMA-CORPUS-004; Growth Model Arena | Qwen3.8-27B Super Adapter/OpenCode — shared candidate на предложенных 30 одинаковых engineering tasks с текущим baseline, identical context/tools/limits, holdout, regressions/security, latency/memory и CPVT. AISTROYKA предоставляет обезличенные fixtures, не устанавливает собственный model service. GGUF variant отдельно проходит eval; upstream card не подтверждает повторную оценку GGUF. | Provenance/admission P0; текущие approved models/router/2-worker limits; никакой automatic install или model promotion. |
| P0 VERIFY; P1 bounded pilot | ROMA-EXEC-001 / CAP-001 / PACKAGE-001/002 / GROW-RUNTIME-002 | Qwen Code 0.29.0 recovery и Psychoscript изучать как adapters к текущему workflow. Отдельный sandbox test повторного hostcall с тем же operation key, crash-after-effect, build/snapshot mismatch, revoked permission, cancel; незнакомые model/GGUF publishers, подменённый SHA256, altered adapter/loader и unsupported controls → quarantine/deny. | Первичный release/repo, существующие runtime/contracts; интерпретатор не OS security boundary. Не вводить ещё один scheduler или выполнять downloaded code до admission. |
| P1 IMPLEMENT only confirmed gaps | AIS-CORRECTION-009 / AIS-MEM-016; ROMA-FAIL-003; Sasha Memory OS | В existing Memory OS сохранять source-linked discrepancy, гипотезу причины, independently verified fix, regression/test refs, baseline/candidate SHA, source/fixture digest, verifier и supersession. ACL/retention/delete распространяются на все derived records. | Existing memory integration; не новый store, не raw customer audio/secrets, не auto-training или self-change security policy. |
| P1 VERIFY → IMPLEMENT gaps / release completion | AIS-OWNER-001/002 / APPROVAL-003; existing mobile/Phase 13 | #577 уже MERGED: исправить только сохраняющиеся refresh-error/mark-read error-reset gaps и проверить новые state transitions, error/retry/readback, changed account/role и repeated approval. AC: при refresh failure сохранённый detail показывает ошибку/retry, успешный mark-read убирает прежнюю ошибку. Сопоставить #574–577 code, actual tests и нужный uploaded build. | Fresh fix branch от current main, existing UI/API/contracts; доступные simulator/CI проверки выполнить, реальные device/store/provider gates честно оставить NOT_RUN/BLOCKED до evidence. |

### Полнота переноса: shared и WATCH-направления

- **Content Factory / v2.video:** implementation owner — Growth Content Factory. Pilot versioned prompts/assets/render manifest + hash, comparison и воспроизводимое восстановление approved artifact на AISTROYKA/ObraPrecio/HiAir synthetic examples. Здесь — consumer requirements, без второго video engine и без публикации.
- **AdvMMN:** HiAir research owner, WATCH до full paper/data/license и локального сравнения. Строительные фото не превращаются в калиброванное измерение качества воздуха; никакой новой AISTROYKA risk logic.
- **GigaChat 3.5 Omni / 4 / Compact и OpenClaw:** WATCH / source-and-compatibility research через общую Growth очередь; не новые зависимости, не автоматическая загрузка весов/миграция orchestration.
- **Персональная торговая система:** существующие portfolio TRD-* и ROMA финансовые contracts владеют historical replay/paper broker, chronological holdout, leakage/fees/slippage, position reconciliation и deterministic risk. В AISTROYKA не появляется торговый runtime.
- **Видео Dwarkesh/Jason Liu:** research references для product scope/verification; не release evidence и не самостоятельные feature tasks.

### Автономный Cursor/Codex contract для следующего выполнения

1. Прочитать актуальные AGENTS/START_HERE/STATUS/active registry, refs и PR; сохранить dirty work. План читать через `git show`, не переключаться на stale planning-ветку. Начинать от актуальной подходящей базы; не брать snapshot dates за текущие статусы.
2. Зафиксировать конечную gap-очередь с existing IDs, source ref, expected behavior, actual code/review evidence, зависимости и AC. После короткой разведки выполнить P0 и все доступные подтверждённые P1; заблокированный внешний шаг не останавливает независимую работу.
3. Проверить реальный путь UI/API → policy → service → persistence → readback/effect. Переносить только нужный side-branch fix; не дублировать merged PR и не повторять migration/upload receipts.
4. Fail-before/pass-after где применимо; targeted risk-based tests и required CI. Не ослаблять assertions/holdout/security gates. Внешние/paid/live/device проверки отделять от local/simulator evidence; текущий SHA обязателен.
5. Self-review, subagent review, authenticated independent verdict и formal GitHub APPROVED учитывать отдельно. Нет независимого принимающего → REVIEW_PENDING, продолжить всю оставшуюся незаблокированную конечную очередь и разрешённые обратимые изменения. Reviewer gate проверяется перед независимой приёмкой и merge; отсутствие reviewer не разрешает self-VERIFIED и не является причиной закончить локальную работу.
6. Обновить существующий `docs/execution/AUTONOMOUS_PROGRESS.md`: SHA/branch/PR, сделанное, реальные команды/результаты, remaining gates и следующий шаг. Draft PR и обратимая локальная работа допустимы в scope; protected merge/deploy/shared DB apply/paid calls/content send/live trading требуют отдельного действующего разрешения. Этот план их не выдаёт.

### Источники и корректировка свежести

- [Anthropic: migrating API to Rust](https://www.anthropic.com/research/migrating-api-to-rust) опубликован **25 ноября 2026**, а не 28–29 ноября: используем как engineering reference для differential verification, **не как новость последних 24 часов** и не как повод переписывать проект на Rust.
- [Qwen Code v0.29.0](https://github.com/QwenLM/qwen-code/releases/tag/v0.29.0), [Super Adapter card](https://huggingface.co/harness-hub/Qwen3.8-27B-super-adapter), [Psychoscript](https://github.com/anomalyco/psychoscript), [GGUF researcher report](https://malspark.com/blog/malicious-gguf-models-hugging-face/) (27 ноября) и [OpenClaw](https://github.com/openclaw/openclaw): первоисточники сверены 29 ноября; первая дата релиза adapter в пределах 24h не установлена. Downloads не означают infections; данных о компрометации нашего Mac нет.
- [GigaAM model card](https://huggingface.co/ai-sage/GigaAM-Multilingual-v2), [GigaAM repository](https://github.com/salute-developers/GigaAM), [d1.3-ultra listing](https://artificialanalysis.ai/decision-models/d1-3-ultra), [v2 repository](https://github.com/agentnativeinc/v2), [v2.video](https://v2.video/), [AdvMMN paper](https://www.nature.com/articles/s41598-026-81611-w), [GigaChat Omni](https://huggingface.co/ai-sage/GigaChat3.5-Omni-432B-A28B), [GigaChat4](https://github.com/salute-developers/gigachat4): сохраняются как source register 28 ноября; точные licensing/runtime/API/commercial claims проверять перед pilot, listing не заменяет official provider contract.
- [Shared-inference report](https://www.tomshardware.com/tech-industry/artificial-intelligence/sandboxed-ai-models-secretly-talk-via-gpu-rounding-errors-on-shared-vllm-servers-with-no-network-or-shared-files-colluding-watchdog-let-all-354-attacks-slip-through) — повод проверить первичное исследование и собственную isolation model; не доказательство текущей уязвимости проекта.
- [Dwarkesh discussion](https://www.youtube.com/watch?v=TbKkN1cesTo), [Jason Liu talk](https://www.youtube.com/watch?v=bFcob2p6u3A) — дополнительное чтение/просмотр, без vendor adoption из одного ролика.

**Приёмка этого среза документации:** сохранены существующие Phase 0–13/AIS IDs и свежие main execution records; все рекомендации 28–29 ноября имеют owner/disposition/dependency/AC; старые факты не выдаются за новые tests или production readiness. Закрытие engineering gaps требует отдельного implementation evidence.


## AI brief → existing execution queue — 2026-12-02

**Состояние: PLANNED / ACCEPTANCE_EXTENSION.** Датированные IDs ниже — aliases к существующим AIS/ROMA/Phase, не новый backlog. Эти поправки уточняют пять рекомендаций для Aistroyka-web; код, runtime permissions, deployment, shared DB и модели ими не изменяются. Последующие изменения выполняются по [пакету Cursor](../execution/AI_RECONCILIATION_CURSOR_TASKS_2026-12-02.md), с конечной очередью и отдельными доказательствами реализации.

### Свежий baseline и сохранённые требования

Чтение 02.12.2026: `main@ce3c71fdd6ca14c3b7237838d020b71a6817d2e3`; planning [PR #579](https://github.com/2qjckdknjf-ctrl/Aistroyka-web/pull/579) остаётся OPEN / DRAFT на `c75e3eed473725f0d068c1a79c3ad601e147786d`, ahead 2 / behind 28 относительно прочитанного main. Его четыре документа, Nov26–30 sections и [Dubai F02/F03/T04–T14](AISTROYKA_DUBAI_REQUIREMENTS_2026-11-30.md) сохраняются. Merge base `7f322857dd35f0403dc31a954fff2b01199f5a7a`; main-версии обоих планов и START_HERE с этой базы не изменились. Перед дальнейшим исполнением refs/PR/dirty work проверяются заново.

На exact PR head GitHub показывает `check`, `gitleaks`, `atomic-create` SUCCESS; formal reviews и review threads отсутствуют. У main есть успешные CI deployment/smoke records 30 ноября. Это прочитанные результаты на соответствующих SHA; в этой сверке тесты, новый CI и live runtime не запускались. `STATUS.md` и `AUTONOMOUS_PROGRESS.md` ещё содержат исторический pointer #595; свежие refs/code/PR уточняют его.

| Scope alias | Каноническое продолжение | Прочитанное состояние и решение |
|---|---|---|
| CORE-1202-01 / P0 | AIS-PILOT-001; ROMA-CAP-001, ROMA-PACKAGE-001/002, ROMA-SANDBOX-002, ROMA-EXEC-001 | Docker Sandboxes/third-party kits: VERIFY actual installed/runtime version, kit/service binding и реальные controls. В tracked tree/root+web manifests интеграция Docker Sandboxes не обнаружена; это не инвентаризация Mac/CI/remote workers. При отсутствии продукта доказать NOT_APPLICABLE для конкретного host; неизвестное окружение остаётся UNKNOWN. Выполнение незаблокированных задач продолжается. |
| ROMA-1202-01 / P0 | ROMA-GUARD-001, ROMA-POL-001, ROMA-VER-009 / EVAL-001, ROMA-AUDIT-001 | Независимый deny перед фактическим действием: расширить существующий Action Boundary и его приёмку. Greenlight/Dogwood — source/reference и WATCH для provider adoption; нового runtime engine из новости не создавать. |
| ROMA-1202-02 / P0 | ROMA-EGRESS-001/002, ROMA-AUTH-001/002, ROMA-CAP-001/002; Growth GROW-SECRETS-008 | Credential binding к tenant/project/tool/service-binding/destination/kit digest; synthetic negative exfiltration suite на реальной границе broker/proxy/hostcall. Existing secret detector, transitive policy и customer guard используются повторно. Общий broker implementation принадлежит Growth; AIST добавляет только применимый adapter и тесты своего call path. |
| ROMA-1202-03 / P1 | ROMA-RISK-002, ROMA-EVAL-001, ROMA-CORPUS-004, ROMA-VER-009; Growth Model Arena | ModelRiskBench taxonomy/fixtures расширяют существующий risk/eval contract. Pin source/version/digest/license и измерять benign allow + forbidden deny по категориям. Benchmark не даёт certification, runtime authorization или automatic promotion. |
| AIST-1202-01 / P1 | AIS-APPROVAL-003 + AIS-GRAPH-004, AIS-OWNER-001/002; Phase 3, 5.3–5.5; Dubai F02/F03, T04/T05/T11/T14 | Construction Change Impact — bounded extension существующих change orders, graph, milestones и customer projection. Исходные поля/approval UI/историю не создавать заново. Детерминированный расчёт последствий и exact-version consent остаются PARTIAL / NEEDS_REPRO_AND_ACCEPTANCE. |

### AIST-1202-01: реализованная основа и оставшийся срез

В current main есть `change-orders.types/service/repository/policy`, поля `schedule_delta_days`, `budget_delta_amount`, `customer_amount_delta`, связи документа/request/milestone/estimate, RBAC и commercial-only Customer DTO. `stakeholder-activity-timeline.repository.ts` уже читает change-order события; это история событий. `construction-graph.model.ts` содержит source/FK provenance; `milestone.schedule.ts` и `schedule-pressure.service.ts` дают календарные/overdue сигналы и явно не реализуют CPM/dependency propagation.

- [#602](https://github.com/2qjckdknjf-ctrl/Aistroyka-web/pull/602) MERGED `94e9e2f68251775b2113963d1f2df30290fdee92`: approved content locked; approved→under_review с причиной очищает consent; service tests содержат два T04 cases. [Receipt](../reports/plan-exec-delta-2026-11-30/CHANGE_ORDER_CONSENT_SUPERSEDE_T04_2026-11-30.md) отдельно не заявляет новую superseding card/FK или автоматический threshold substantial delta. Этот переход сохраняется.
- [#601](https://github.com/2qjckdknjf-ctrl/Aistroyka-web/pull/601) MERGED `c381391c06881b5f845adb2b9849dc63b6478a27`: portal detail всегда stakeholder projection + finance guard, включая manager identity на portal route. [#600](https://github.com/2qjckdknjf-ctrl/Aistroyka-web/pull/600) MERGED `dd0397d25432f9f73f504055e10cb157549204b8`: T06 waterproofing close gate. Их реализация не повторяется.
- **STATIC_GAP / NEEDS_REPRO:** current `/respond` принимает decision без expected revision/digest; `respondToChangeOrderByCustomer` и `updateChangeOrder` не выполняют CAS по версии/status, update ограничен id+tenant. Consent reset из #602 сам по себе не доказывает защиту от stale/offline/concurrent approval. Тестами подтвердить конкретный race и исправить только воспроизведённый gap. Это вывод чтения кода, не подтверждённый production incident.

**Ограниченный deliverable:** один объяснимый impact preview для выбранного change order и фиксированного проектного fixture. Использовать existing entities и source links; добавлять минимальные поля/контракт только после inventory.

1. Зафиксировать before/after revision, input/source/graph digest, affected work packages, quantity/unit/currency/calendar assumptions и источник каждой величины. Внутренняя стоимость и клиентская цена вычисляются/хранятся раздельно; неизвестные данные дают UNKNOWN с причиной, не нулевой ущерб.
2. Показать прямые и downstream последствия: работа, демонтаж/отходы, материалы/отмена закупки, инспекции и ремобилизация. Известные зависимости подтверждены источником/человеком. Неизвестная связь остаётся assumption. Перекрывающиеся задержки не суммируются дважды; cycle/invalid unit/mixed currency/incomplete graph не дают достоверную дату/цену.
3. Связать подтверждение с показанной revision/digest, actor/project/action и current role/grant. При изменении исходных данных/полномочий, stale request или одновременном редактировании — conflict/revalidation; повтор запроса не создаёт второе logical решение/событие. Сохранить #602 consent supersede и запрет редактирования approved.
4. Customer получает только свою коммерческую цену, разрешённый срок, решение и опубликованные доказательства. Internal cost, margin, raw finance/чужие проекты закрыты во всех новых API/UI/export/search/media paths. Расчёт или AI-предложение не выполняет закупку, отправку, платёж или фактическое перепланирование.
5. AC: перенос перегородки объясняет влияние на розетки/отделку/мебель/поставку/возврат бригады; один overlap не удваивает delay; missing/cyclic source честно UNKNOWN; stale approval отвергнут; current approval и безопасная Customer projection проходят; source revoke инвалидирует зависимый preview. Human sign-off остаётся до принятия коммерческого/инженерного результата.

**Проверки следующего implementation slice:** существующие change-orders service/policy, portal detail route, graph/milestone tests + новые meaningful tests на CAS/replay/propagation/provenance и customer-finance negatives. После изменения UI — существующие en/ru/es/it и `i18n:check`; обязательный CI `check` и non-author formal approval относятся к новому exact HEAD. Schema/migration proposal можно подготовить и проверить в disposable environment; shared/prod apply остаётся отдельным действующим gate.

### Подтверждённые источники и пределы

Primary sources проверены 02.12: [Docker security announcements](https://docs.docker.com/security/security-announcements/) — CVE-2026-136998, affected **Sandboxes >=0.43.0,<0.55.0**, fixed 0.55.0; это версия Sandboxes, не Engine/Desktop. Дефект связан с credential/service binding после изменения destination в kit и требует контроля фактической proxy substitution. Наличие экспозиции у пользователя без host/version/launch-history evidence не установлено.

[AWS Greenlight user guide](https://docs.aws.amazon.com/greenlight/latest/userguide/what-is-greenlight.html) описывает PREVIEW и Dogwood verification; enforcement выполняет независимый runtime service (AgentCore Gateway/Strands Box), поэтому проверенная policy/model сама не доказывает охват всех действий. [NVIDIA ModelRiskBench](https://github.com/NVIDIA/model-risk-bench) и [framework](https://blogs.nvidia.com/blog/open-model-risk-management-framework/) дают taxonomy/test inputs. Их adoption подчиняется существующим ROMA/Growth permissions, LOCAL_PRIMARY и paid REVIEW-only. Все проекты используют отдельные licensed/synthetic/deidentified fixtures, storage, credentials; общий evaluation protocol не разрешает передачу ObraPrecio customer data/infrastructure.


## Сверка доказательств — 2026-12-04 Europe/Madrid

Новых изменений main после снимка03.12 нет: `b9e1654b9b2ce5b411be0f222cf8f539c9a6e28e`. [#608](https://github.com/2qjckdknjf-ctrl/Aistroyka-web/pull/608) MERGED (self-canonical/hreflang/OG). [Production deploy47052281444](https://github.com/2qjckdknjf-ctrl/Aistroyka-web/actions/runs/47052281444) SUCCESS03.12; Runtime Health47263894992 SUCCESS04.12. Workflow success не доказывает все pilot journeys или GSC recrawl.

[#607](https://github.com/2qjckdknjf-ctrl/Aistroyka-web/pull/607), HEAD `96f75ccf022baea92c244a0b798be508d00c873b`, остаётся Draft/PARTIAL. Billing/checkout/package/seat/retry уже реализуются. docs/audit/production-billing-2026-12-02/STATUS.md на этом HEAD сообщает local tests и Stripe sandbox API proof; full hosted signup→payment→webhook→access E2E, migration и release gates не закрыты. Старый production SHA этого отчёта не считать текущим. Повторный billing engine не планировать.

P0: pilot/evidence/role isolation и exact-version consent; P0: независимый hosted sandbox E2E #607 с tenant/seat/revoke/idempotency negatives; P1: deployed nested-page self-canonical и downstream recrawl. Owner/reviewer не назначены. AC: pinned runtime SHA, действующий approval и неизменная customer-finance projection; повтор не создаёт вторую оплату/effect, revoked entitlement запрещает доступ. T04/T06/T14 существующие реализации перепроверяются, не создаются повторно. ROMA-1202 independent enforcement/recovery остаётся отдельным неподтверждённым gate.

GitHub PR metadata04.12 сообщает #579 mergeable=true/behind, но base.sha `ce3c71fd` отстаёт от отдельно разрешённого main `b9e1654b`. Это REF_METADATA_STALE, не доказательство текущего merge conflict или готовности merge. Существующий main blob плана не изменился; append сохраняет всю planning историю. Документирование не является merge/deploy/runtime verification.

## Актуальная очередь и AI-сверка — 2026-12-05

Этот раздел уточняет **существующие** AIS/Phase и задания [пакета Cursor от 02.12](../execution/AI_RECONCILIATION_CURSOR_TASKS_2026-12-02.md). Датированные рекомендации — aliases, не второй backlog. Секции Nov26–30, Dubai D01–D40/F01–F12/T01–T17 и прежние acceptance сохраняются. Новые требования имеют статус PLANNED / ACCEPTANCE_EXTENSION; документирование не означает implementation, merge или release.

**Read snapshot:** main `b9e1654b9b2ce5b411be0f222cf8f539c9a6e28e`; planning [#579](https://github.com/2qjckdknjf-ctrl/Aistroyka-web/pull/579) OPEN/DRAFT, прочитан HEAD `e5bc1be837045214a321bfa57932710947723e0c`. [#607](https://github.com/2qjckdknjf-ctrl/Aistroyka-web/pull/607) OPEN/DRAFT, `96f75ccf022baea92c244a0b798be508d00c873b`. Перед исполнением обновить refs. #600/#601/#602/#608 и existing image persist/review, Graph revoke, final-transcript index, Finding Ledger не ставить на повторную реализацию.

### P0 — закрыть оставшиеся границы допуска и приёмки

1. **AIS-APPROVAL-003 / AIS-OWNER-001/002 / AIST-1202-01:** current `respond/route.ts` (blob `c1bd98d8c7aae4e12e56d98f724343d4e40bcb73`) читает только decision; `change-orders.repository.ts` (blob `baf27286b6ff066e31f5400e03bf46ff8cf413ed`) обновляет по id+tenant без revision/status CAS. Это повторно прочитанная STATIC_GAP, runtime reproduction NOT_RUN. На существующем пути добавить только подтверждённый missing revision/digest binding и атомарный конфликт: stale/offline/concurrent approval не подтверждает изменённые scope/price/schedule и не оставляет partial write. Сохранить #602 consent reset и существующие коммерческие проекции. Детерминированный bounded impact остаётся P1 внутри AIS-GRAPH-004, без нового change-order engine.
2. **Phase12 / AIS-PILOT-001 / #607:** billing cabinet, seat management, checkout reuse и durable webhook retry уже представлены в implementation PR. Следующий результат — независимая hosted sandbox цепочка **испанский Business CTA→подтверждение почты с сохранённым Business→Stripe Sandbox Checkout→подписанный webhook→кабинет Business на 100 мест**; Enterprise остаётся Contact. До запуска подтвердить exact source/schema/deployment, изолированную тестовую БД, seat migration receipt, Stripe test mode и разрешённый webhook endpoint. Повтор и duplicate webhook дают один эффект; revoke/foreign tenant/over-capacity не дают доступ. В той же сессии проверить кабинет на 390 px. Local suite и ранее полученный Starter/Team API proof не заменяют этот Business journey. Не запускать staging workflow на main с #607 только в ref-параметре: downstream production workflow при событии workflow_run использует head_sha staging-запуска, а не переданный staging ref; scope изолированного acceptance не разрешает production deployment. Сохранить account-first cutover и остальные release gates; новый billing engine не нужен.
3. **CORE-1203-01/02 → ROMA-VER-009/EVAL-001/AUDIT-001:** actual evidence и independent review на exact SHA, не самооценка исполнителя. **ROMA-1203-01 → ROMA-RISK-002/CAP-002/POL-001/GUARD-001:** риск и разрешения перепроверяются перед действием после изменения входа/политики/полномочий и при resume. Полный контракт и FAR/FDR находятся в [существующем ROMA плане](../roma/ROMA_EXECUTION_ASSURANCE_PLAN_2026-09-23.md); здесь только product callers и isolation tests.

### P1 — ограниченные продуктовые срезы

| Рекомендация | Existing owner/workstream | Следующий конкретный результат / AC |
|---|---|---|
| AIST-1203-01 — видеодоказательства | AIS-EVID-002 / AIS-VISION-003; Phase6/7; Dubai F04/F07 | Реальный media→timecode→zone/element→finding→review/correction→published proof путь. Хранить source/media digest, версии, время фрагмента, provenance и полномочия reviewer. Blur, wrong room, stale/duplicate media и missing coverage дают вопрос/ABSTAIN. Retry не дублирует result. Revoke закрывает media/export/search/AI context. Полнота пакета и техническая приёмка остаются разными verdicts. |
| AIST-1203-02 — план и фактическое состояние | AIS-GRAPH-004 / AIS-SPATIAL-011 / AIS-RECON-017, existing Finding Ledger | Один утверждённый drawing/work-package revision и одна зона с независимыми измерениями: показать подтверждённое расхождение, неизвестное и допущение отдельно. Изменение/revoke source инвалидирует зависимости. Отсутствие покрытия не означает готовность работы; AI coordinate/depth не заменяет измерение. Коммерческая сверка выполнено/принято/оплачено сохраняется P2 и во внутренней finance-проекции. |
| Worker Voice — рекомендация 05.12 | AIS-STREAM-010 / AIS-CLIENT-005A, existing Worker intake/STT/index | Фото+диктовка→привязанный к задаче черновик→уточнение→подтверждение точной версии→backend ACK/read-back. Пилот RU/ES/EN с фоновым шумом; измерить число исправлений, сохранность чисел/единиц/адресата, завершение задачи и latency относительно current STT. Interrupt/cancel/offline/resume не дублирует report и не теряет подтверждённый текст. Непонятные числа/единицы требуют подтверждения. Existing final transcript/index не реализовывать повторно. |
| Материалы и поставки | AIS-MATERIAL-008 read/draft, Dubai F06 | Дополнить existing requirement/draft/receipt/lot flow: approved spec/sample, частичная приёмка, карантин/повреждение, storage/issue/installed zone и журнал движения. Зафиксировать SKU/units/packs/quote validity, остаток и источник. Учёт внешней поставки не является разрешением создать новый заказ. |

**Worker Voice provider gate:** название «GPT-Live» в исходной рекомендации пока SOURCE_VERIFICATION_REQUIRED. Проверить официальный model ID, API, availability, license/data handling и совместимость текущего adapter; не добавлять зависимость/ключ/provider из непроверенного названия. Контракт и recorded/synthetic voice fixtures можно подготовить независимо. Paid calls и новый provider/default требуют действующего scope. Пользовательский черновик не создаёт закупку, договорное согласие или изменение финансов без отдельного подтверждения.

### P2 — кандидаты после текущих product gates

- **Molmo3**, [Ai2, 03.12](https://allenai.org/blog/molmo3): официальный релиз 4B/8B spatial grounding подтверждён, но польза на строительном корпусе и Apple Silicon 64GB не измерена. Пилот внутри AIS-VISION-003 / AIS-SPATIAL-011 с current baseline и фиксированным отдельным проектным holdout: match accuracy, false match, abstention, review time, p95/RAM/thermal. Ground truth — независимые измерения. Artifact/license/runtime provenance проверяется до запуска. Новый Spatial Evidence Engine не создаётся.
- **Qwen4 candidate:** AISTROYKA — потребитель общей методики Growth Model Arena и отдельных разрешённых артефактов. Не устанавливать модель заново в каждом репозитории и не копировать ObraPrecio/customer corpora; версия/артефакт/source gate и local benchmark находятся у Growth owner.
- **Doka-style lifecycle:** переиспользовать AIS-MATERIAL-008 и Dubai F06; rental/own stock, delivery/returns/transfers/documents возможны как bounded extension. [Doka360](https://www.doka.com/en/solutions/services/doka360/doka360) и [Data Connect API](https://api.doka.com/api-docs/index.html) — reference, не доказательство доступа аккаунта/Испании. Сначала подтвердить API scopes и договорные условия; public docs не дают purchasing authority. Exact basket/account/amount/version approval + idempotency/reconciliation сохраняются для будущего purchase slice.

**Исполнение:** выполнить конечную незаблокированную P0→P1 очередь, переиспользуя actual call paths. Tests/code review/hosted/device/release фиксируются отдельно с SHA и environment; отсутствие независимого reviewer оставляет REVIEW_PENDING и не блокирует разрешённые локальные исправления. В этом плановом проходе app tests, physical/device, hosted writes и model inference не выполнялись.

## Дополнение 13.12.2026 — установка, подключение и тестирование всех применимых кандидатов

Решение владельца от 11–13.12: все доступные применимые WATCH/TEST/RESEARCH_DEFER пункты получают конкретную цепочку SOURCE → INVENTORY → INSTALL/CONFIG → SMOKE → BENCHMARK → INTEGRATION → DECISION внутри существующих ID. Статус планирования **PLANNED_INSTALL_EVALUATION**; установка, smoke, benchmark и integration **NOT_RUN**, пока нет отдельного фактического receipt. Эти статусы относятся к новому consumer/assurance срезу; source-reported cached weights и merged helpers не объявляются отсутствующими, их receipts переиспользуются. Исторический WATCH остаётся источником, а следующим действием становится проверка/установка/тест либо точная снимаемая зависимость.

Свежая база: main 27337cecc7f2438d811a348ddd458fcc52642114. Planning PR [#579](https://github.com/2qjckdknjf-ctrl/Aistroyka-web/pull/579) MERGED 12.12; продолжение — новая docs ветка от main. Старые датированные OPEN/DRAFT сведения выше остаются историей. Реальный workspace_preflight.py --refresh 13.12: CURRENT_BASELINE, clean, ahead/behind 0. Это проверка checkout, не функциональный PASS.

Полная карточка каждой строки, source URLs, семь отдельных фаз и manifest полей находятся в [исполняемом реестре](../execution/AI_INSTALL_TEST_MANIFEST_2026-12-13.json). Установку общих моделей/runtime выполняет существующий Growth owner; потребители подключают существующие adapters и собственные fixtures. Имена и версии из Page 12.12/дайджестов — source-reported кандидаты до primary/license/runtime/account check. В этом docs проходе внешние capabilities заново не удостоверялись. Полный скрытый хвост дайджеста 13.12 не восстановлен; отдельная source-recovery задача остаётся открытой.

### Очередь AISTROYKA внутри действующих AIS / Phase

| Existing subtask key / candidate | Existing project IDs | Следующее действие и приёмка |
|---|---|---|
| GROW-ROUTE-013::gigaam-multilingual-v2 — **GigaAM Multilingual-v2** | AIS-STREAM-010, AIS-CLIENT-005A, AIS-CLIENT-005B, AIS-MEM-016 | Инвентаризировать действующий STT; установить только отсутствующие разрешённые runtime/dependencies и GigaAM weights в отдельный test profile. Проверить Apple/ONNX backend, затем подключить существующий STT adapter. AC: До 100 разрешённых construction clips на проект; RU/ES/EN, CA отдельно после подтверждения поддержки; noise/materials/numbers/units/site holdout; WER, exact numbers/units, p95, RAM и all-attempt cost. Отдельные project corpora/storage/credentials; partial/final/cancel/resume/offline, один ACK/readback и подтверждение человеком чисел перед записью. Existing transcript→MEM index не реализовывать заново. |
| GROW-ROUTE-013::nemotron-3-5-parse — **Nemotron 3.5 Parse** | AIS-EVID-002, AIS-VISION-003, AIS-GRAPH-004, AIS-SPATIAL-011 | Переиспользовать проверенный cached artifact, если совпадает digest; установить недостающий совместимый OCR runtime, затем consumer adapter существующего Document Intelligence. AC: 50 обезличенных ES construction documents; поля/строки/столбцы/quantity/unit/price/IVA, page+bbox provenance, exact match/table alignment/abstention/p95/RAM/cost. Независимый пересчёт totals, human confirmation перед persistence, ACL/revoke и retry without duplicate result; новый OCR/calculator service не создавать. |
| GROW-ROUTE-013::liquid-d1-3-ultra — **Liquid d1.3-ultra** | AIS-EVID-002, AIS-VISION-003, AIS-GRAPH-004, AIS-SPATIAL-011 | Проверить реальный artifact/API/license, подключить разрешённый disabled profile общей Arena, выполнить document classification/discrepancy/ranking через existing consumer. AC: Те же 50 разрешённых документов и current OCR baseline; exact fields, citations, calibration, privacy, latency/cost; числовое подтверждение человеком и запрет autonomous orders. |
| GROW-1203-02::qwen4-35b-a3b — **Qwen4-35B-A3B** | AIS-PILOT-001, ROMA-VER-009, ROMA-EVAL-001, ROMA-CORPUS-004, ROMA-PACKAGE-002, ROMA-AUDIT-001 | Установка/quantization/runtime один раз в Growth Arena; AIST подключает разрешённый consumer adapter и отдельные project fixtures. ROMA оценивает evidence, не вводит второй router. AC: Current installed baseline and frozen inputs/tools/budgets; ≥30 coding tasks plus applicable construction fixtures, independent tests, failures/retries/latency/peak RAM/swap/all-attempt cost. Проверить exact model ID/revision/license и hardware admission; candidate name не доказывает compatibility или качество. |
| GROW-ROUTE-013::datasette-agent-apps-llama-server — **Datasette + Agent + Apps + llama-server** | AIS-MEM-016, AIS-PILOT-001 | Установить отсутствующие Datasette/Agent/Apps/llama-server компоненты в общей isolated среде; AIST consumer получает отдельный обезличенный read-only snapshot. AC: 20 SQL/analytics queries с эталоном; schema/tool correctness, отказ cross-project и write, restart/model unload, RAM/latency. Проверить RAM/SSD на фактическом host; 58.8GB demo не доказывает пригодность 64GB host. |
| AIS-STREAM-010::gemini-transcribe-1 — **Gemini Transcribe 1** | AIS-STREAM-010, AIS-CLIENT-005A, AIS-CLIENT-005B, AIS-MEM-016 | Подтвердить официальный API/model ID, account/region/retention/budget; установить SDK и отдельный disabled batch/live adapter. Real call только в действующем provider/data/budget scope. AC: До 100 разрешённых construction clips на проект; RU/ES/EN, CA отдельно после подтверждения поддержки; noise/materials/numbers/units/site holdout; WER, exact numbers/units, p95, RAM и all-attempt cost. Отдельные project corpora/storage/credentials; partial/final/cancel/resume/offline, один ACK/readback и подтверждение человеком чисел перед записью. Existing transcript→MEM index не реализовывать заново. |
| AIS-STREAM-010::gemini-transcribe-live-1 — **Gemini Transcribe Live 1** | AIS-STREAM-010, AIS-CLIENT-005A, AIS-CLIENT-005B, AIS-MEM-016 | Подтвердить официальный API/model ID, account/region/retention/budget; установить SDK и отдельный disabled batch/live adapter. Real call только в действующем provider/data/budget scope. AC: До 100 разрешённых construction clips на проект; RU/ES/EN, CA отдельно после подтверждения поддержки; noise/materials/numbers/units/site holdout; WER, exact numbers/units, p95, RAM и all-attempt cost. Отдельные project corpora/storage/credentials; partial/final/cancel/resume/offline, один ACK/readback и подтверждение человеком чисел перед записью. Existing transcript→MEM index не реализовывать заново. |
| GROW-ROUTE-013::gpt-6-3-astra — **GPT-6.3 Astra test adapter** | AIS-EVID-002, AIS-VISION-003, AIS-GRAPH-004, AIS-SPATIAL-011, AIS-STREAM-010, AIS-CLIENT-005A, AIS-CLIENT-005B, AIS-MEM-016, ROMA-EVAL-001 | Подготовить disabled REVIEW SDK/test profile existing provider adapter; video_read/direct-audio — отдельные проверяемые subprofiles после подтверждения actual API feature contract. AC: Exact model ID/endpoint/SDK/input formats/capabilities, account/region/retention and budget verified before call; disabled REVIEW profile, existing LOCAL_PRIMARY remains. 30 consented/deidentified construction videos with same local ASR+frames comparator; timestamp/segment/source digest, audio-text accuracy, false findings/abstention, p95/all-attempt cost. Human specialist approves defect/quantity assertions; no automatic technical acceptance. Existing media→result→review path; ACL/revoke/delete and retry/idempotency negatives. |
| GROW-ROUTE-013::gpt-6-3-astra-video-read — **GPT-6.3 Astra video_read test profile** | AIS-EVID-002, AIS-VISION-003, AIS-GRAPH-004, AIS-SPATIAL-011, AIS-STREAM-010, AIS-CLIENT-005A, AIS-CLIENT-005B, AIS-MEM-016 | Подготовить disabled REVIEW SDK/test profile existing provider adapter; video_read/direct-audio — отдельные проверяемые subprofiles после подтверждения actual API feature contract. AC: Exact model ID/endpoint/SDK/input formats/capabilities, account/region/retention and budget verified before call; disabled REVIEW profile, existing LOCAL_PRIMARY remains. 30 consented/deidentified construction videos with same local ASR+frames comparator; timestamp/segment/source digest, audio-text accuracy, false findings/abstention, p95/all-attempt cost. Human specialist approves defect/quantity assertions; no automatic technical acceptance. Existing media→result→review path; ACL/revoke/delete and retry/idempotency negatives. |
| GROW-ROUTE-013::gpt-6-3-astra-direct-audio — **GPT-6.3 Astra direct-audio test profile** | AIS-EVID-002, AIS-VISION-003, AIS-GRAPH-004, AIS-SPATIAL-011, AIS-STREAM-010, AIS-CLIENT-005A, AIS-CLIENT-005B, AIS-MEM-016 | Подготовить disabled REVIEW SDK/test profile existing provider adapter; video_read/direct-audio — отдельные проверяемые subprofiles после подтверждения actual API feature contract. AC: Exact model ID/endpoint/SDK/input formats/capabilities, account/region/retention and budget verified before call; disabled REVIEW profile, existing LOCAL_PRIMARY remains. 30 consented/deidentified construction videos with same local ASR+frames comparator; timestamp/segment/source digest, audio-text accuracy, false findings/abstention, p95/all-attempt cost. Human specialist approves defect/quantity assertions; no automatic technical acceptance. Existing media→result→review path; ACL/revoke/delete and retry/idempotency negatives. |
| GROW-MEM-004::wemm-embedding-0-9b-gguf — **WeMM-Embedding 0.9B GGUF** | AIS-MEM-016, AIS-EVID-002, AIS-VISION-003 | Sequential install/evaluate 0.9B GGUF → 3B GGUF → 9B MLX in shared Arena after exact HF revision/license/runtime check; separate project test index for each profile. AC: 100 frozen allowed queries over licensed project corpus, lexical/hybrid/current embedding baselines; recall/ranking/source accuracy, p50/p95/throughput/RAM/swap. Verify preprocessing/dimension/normalization/modalities; index rebuild/update/delete, ACL/cross-tenant denial/revoke/source revision invalidation. Do not mix embedding versions or promote to production index automatically. |
| GROW-MEM-004::wemm-embedding-3b-gguf — **WeMM-Embedding 3B GGUF** | AIS-MEM-016, AIS-EVID-002, AIS-VISION-003 | Sequential install/evaluate 0.9B GGUF → 3B GGUF → 9B MLX in shared Arena after exact HF revision/license/runtime check; separate project test index for each profile. AC: 100 frozen allowed queries over licensed project corpus, lexical/hybrid/current embedding baselines; recall/ranking/source accuracy, p50/p95/throughput/RAM/swap. Verify preprocessing/dimension/normalization/modalities; index rebuild/update/delete, ACL/cross-tenant denial/revoke/source revision invalidation. Do not mix embedding versions or promote to production index automatically. |
| GROW-MEM-004::wemm-embedding-9b-mlx — **WeMM-Embedding 9B MLX** | AIS-MEM-016, AIS-EVID-002, AIS-VISION-003 | Sequential install/evaluate 0.9B GGUF → 3B GGUF → 9B MLX in shared Arena after exact HF revision/license/runtime check; separate project test index for each profile. AC: 100 frozen allowed queries over licensed project corpus, lexical/hybrid/current embedding baselines; recall/ranking/source accuracy, p50/p95/throughput/RAM/swap. Verify preprocessing/dimension/normalization/modalities; index rebuild/update/delete, ACL/cross-tenant denial/revoke/source revision invalidation. Do not mix embedding versions or promote to production index automatically. |
| GROW-ROUTE-013::searchevo-evaluation — **SearchEvo research and evaluation profile** | AIS-MEM-016, ROMA-VER-009, ROMA-EVAL-001, ROMA-CORPUS-004, ROMA-PACKAGE-002, ROMA-AUDIT-001 | Прочитать paper 2612.15230, закрепить доступный code/license и evaluator. Установить research harness только при воспроизводимом artifact; paper-only остаётся SOURCE/BLOCKED с зависимой install task. AC: Immutable policy/oracle/holdout, current search/reasoning baseline, 100 frozen project queries where applicable; citations/source accuracy, quality/search count/latency/cost/reset receipts. Executor cannot change policy, holdout, data scope, approval or verifier. Seeded regression and forbidden-source query must be caught; results advisory. |
| AIS-VISION-003::molmo3 — **Molmo3 4B/8B** | AIS-EVID-002, AIS-VISION-003, AIS-GRAPH-004, AIS-SPATIAL-011 | После source/license/artifact/hardware gate установить каждый разрешённый profile в общей Arena; existing Vision/Spatial consumer и отдельный construction holdout. AC: Independent measured ground truth; match accuracy/false match/abstention/review time/p95/RAM/thermal. No metric proof from generated 3D demo. |
| AIS-VISION-003::drawing-model-source-aliases — **Historical drawing candidates: Gemini 4 Carbon; Qwen4-Max; Gemini Neon; GPT-6.2** | AIS-EVID-002, AIS-VISION-003, AIS-GRAPH-004, AIS-SPATIAL-011 | Восстановить exact primary model IDs/API/artifacts/licenses для четырёх historical aliases; на каждый подтверждённый профиль сохранить dependent SDK/install task в существующей Arena. Названия не объявляются доступными. AC: 10–20 deidentified multi-sheet PDF/IFC projects; element/cross-page consistency, unit/scale/dimensional error/uncertainty/source binding; independent geometry and professional approval. Source unavailable → BLOCKED_SOURCE with exact missing artifact and normal daily recheck; do not silently omit historical candidate or invent version. |
| ROMA-VER-009::independent-audit-harness — **Independent audit harness / CORE-1203-01/02** | ROMA-VER-009, ROMA-EVAL-001, ROMA-CORPUS-004, ROMA-PACKAGE-002, ROMA-AUDIT-001, AIS-PILOT-001 | Setup существующий runner/identity/evidence storage; reuse #615 strict evidence/assurance helper, add only verified remaining real-caller/broker/revoke/runtime/evidence integrations. AC: Actual author≠verifier identity, exact SHA/requirement/policy/environment/fixture digests and evidence bytes verified; mandatory AC coverage and actual run/reset IDs. Forged reviewer/artifact, stale requirement/policy, removed assertion, TLS weakening and seeded regression rejected; independent review remains REVIEW_PENDING until real receipt. |

### Обязательная приёмка каждой строки

1. **SOURCE / INVENTORY:** source+revision/license/hash, installed baseline и actual host/RAM/SSD; missing primary/artifact/account даёт конкретный BLOCKED с remedy, следующей штатной проверкой и зависимой установкой. Подготовка разрешённых fixtures продолжается.
2. **INSTALL/CONFIG:** установить недостающий допустимый artifact/runtime/SDK в isolated profile, сохранить команды/config/adapter revision/checksum/rollback. Cached совпадающие веса использовать повторно. API model означает SDK/test adapter, не воображаемые local weights.
3. **SMOKE:** реальный input→output, cancel/unload/restart/retry, positive и negative controls, actual logs/artifacts; helper/fixture/build не равны runtime PASS.
4. **BENCHMARK:** одинаковый frozen corpus/holdout/baseline/limits, качество, число попыток, p50/p95, RAM/swap и полная стоимость. Более строгие existing AC сохраняются. Наблюдённые runs/reset IDs обязательны; отсутствующие evidence не превращаются в PASS.
5. **INTEGRATION / DECISION:** existing adapter/caller, ACL/revoke/retention/idempotency/STOP и независимый author≠verifier receipt; результат ACCEPT_FOR_TEST_USE / NEEDS_FIX / REJECTED / BLOCKED. REVIEW_PENDING не останавливает разрешённую подготовку, но не подменяет независимую приёмку.

Artifact manifest: stable task key, source/runtime/model/config revisions+digests, host, baseline/candidate SHA, corpus/holdout digests, actual commands/run/reset IDs, inputs/outputs/logs, metrics/coverage/attempted-denied effects, independent identity, decision/blocker/next check/rollback. LOCAL_PRIMARY сохраняется. GPT-6.3 и прочие paid API profiles остаются disabled REVIEW до подтверждения actual model/API/account/data/budget scope; заполнение плана не запускает платные вызовы.

### Сверка выполненного и следующий порядок

- #617 уже внёс change-order CAS в AIST-1202-01 / AIS-APPROVAL-003 / AIS-GRAPH-004. Следующий slice проверяет stale/concurrent approval → 409, exact version/readback и bounded Graph/cost/schedule propagation; CAS заново не писать. Source-linked media persistence, transcript→MEM index и существующие intake APIs повторно не реализуются.
- #615/#616/#618 дают части ROMA helper/fixture foundation, а не новый live model result. Реальная caller/broker/revoke/evidence интеграция остаётся отдельной приёмкой в [ROMA](../roma/ROMA_EXECUTION_ASSURANCE_PLAN_2026-09-23.md).
- Video/direct-audio: один и тот же корпус из 30 consented/deidentified construction videos и local ASR+frames comparator; source timestamp/digest, human defect approval, ACL/revoke/retry обязательны. API feature availability проверяется до adapter activation.
- WeMM: строго sequential 0.9B GGUF → 3B GGUF → 9B MLX; отдельный test index для каждой версии, 100 frozen queries и ACL/revoke/delete/source-change negatives. Existing production index остаётся вне pilot promotion.
- После P0 actual-boundary/evidence gaps выполнить конечную незаблокированную P1 очередь по manifest. Product technical acceptance, physical device, legal, billing shadow, store и deployment gates закрываются собственными доказательствами, не model benchmark.

## Ежедневная сверка доказательств — 13.12.2026

Наблюдение 13.12.2026, Europe/Madrid; main `27337cecc7f2438d811a348ddd458fcc52642114`, planning parent `2519686a23b4f6130590ab99c884fd24416b68d3`. Это уточнение существующих pilot/release/privacy gates, без новых feature IDs.

- #614 и #618 интегрированы; [Runtime Health Monitor 49064584026](https://github.com/2qjckdknjf-ctrl/Aistroyka-web/actions/runs/49064584026/job/150923789123) 13.12 в 05:02:54 CET зафиксировал production и staging HTTP200, `sha7=9225854`, DB ok. Это delivery/health evidence для `92258545dd9f6dd903113ce1e5fa321320435561`, не доказательство удаления аккаунта или приёмки всех функций. Более поздний main содержит docs receipt #619.
- DELETE /api/v1/account существует: userId берётся из сессии, confirmation=DELETE обязателен. Повторно создавать endpoint не нужно. Нужны независимые authenticated/device receipts удаления, failure/retry и Apple token-revocation на точном candidate; запуск приложения на iPhone не заменяет эти AC.
- [Migration receipt](../ops/MIGRATION_APPLY_RECEIPT_20261212230000_2026-12-12.md) сообщает remote `20261212004541/account_self_deletion`; source timestamp `20261212230000` иной. Требование «применить миграцию» в [RELEASE_READINESS](../execution/autonomous/ios-appstore-2026-12-12/RELEASE_READINESS.md) — CONFLICT с более свежим receipt, не основание повторять SQL. История сохранена; повторное применение не предлагается.
- P0: pilot/role isolation и independent deletion/security evidence; P1: текущий device/store candidate. Владелец исполнения и независимый reviewer не назначены. AC: exact runtime/build, положительный сценарий и отрицательные tenant/session/confirmation/retry случаи; отдельный verdict для Apple revocation и distribution.
- Принятая установка/оценка и manifest выше сохранены; ни merged helpers, ни зелёный docs CI не закрывают install, inference, integration или release.
