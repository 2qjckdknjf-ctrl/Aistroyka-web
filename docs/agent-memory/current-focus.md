# Текущий фокус

Main/runtime 0bc5d602 после #420–425; actual stage/prod health 0bc5d60. #423 запретил staging cron bypass и добавил served-SHA проверки, #424 восстановил project flag из retained release branch и закрыл false finance proof, #425 Storage role/account repair applied 20261011140341. Восемь sources/семь IDs:[receipts](../ops/VERIFIED_DB_MIGRATION_RECEIPTS.md); SQL не повторять.

Customer functional Debug QA завершила login→project→detail→intake save→revocation→refresh removes cached view/actions→logout на физическом iPhone 17 Pro. Тест был в ветке test/customer-live-device-2026-10-11 с private launch credentials, без fabricated token/API/role. Typed-password UI и store binary этим не сертифицированы. Все exact fixture rows/blobs/user очищены, временные sessions revoked, xctestrun credentials удалены. [Отчёт](../reports/2026-10-11-customer-device-and-storage-closure.md).

Фактическая сеть iPhone:успешный proof через cellular; NWPath ранее показал Wi-Fi несмотря на ожидавшийся cellular. CoreDevice transport wired/connected — источник проверки кабеля; SPUSBDataType неполон для этой диагностики. Mac Wi-Fi TCP к Cloudflare по-прежнему отдельная сетевая проблема.

Переиспользовать existing intake/Vision/Graph; новый scope требует hard audit. Следующая очередь:Owner published-media/share/export/summary contracts и evidence/Vision→source-linked result, затем isolated owner-bound preproject extraction. Legacy image worker явно отклоняет video. Customer publication не заменяется raw Storage доступом. #196 старый Storage срез не безопасен для broad merge:он разрешает viewer и stakeholder INSERT; #195/#206 также смешанные PR.

Независимый review через текущий reviewer token, exact PR HEAD и required check; без self-approval/bypass. Сохранённые release/cursor/dirty/ahead sources остаются. 005 B и AndroidD2 после зависимостей; store/legal/billing требуют реальных свидетельств. При продолжении сначала fresh preflight и текущий реестр, затем существующий PR/код, без повторной реализации.

Последующий факт: #426 merged, main40c7e73b; staging38147780974/production38148048805 SUCCESS, actual health40c7e73. Рабочая точка canonical clean/current. Следующий guard в reused archive checkout, fix/published-evidence-guard-2026-10-11; [аудит #244](../audit/2026-10-11-owner-evidence-recovery.md). New source SQL candidate пока не applied.

Локальный C04 follow-up 2026-10-13 ведётся отдельно в feat/stage2a-calculation-parity-2026-10-13 от свежего Draft PR #448 HEAD f45f875d. Scope: чистое quantity/commercial ядро, parity и синтетические проверки, без runtime/DB/provider вызовов. [Задача](../tasks/2026-10-13-stage2a-calculation-parity.md), [контракт](../roadmap/STAGE2A_C04_QUANTITY_ENGINE_2026-10-13.md), [handoff](../handoff/2026-10-13-stage2a-calculation-parity.md). Предыдущие main/runtime факты выше остаются датированными наблюдениями.

## AI install/evaluation plans — 2026-12-13

Docs task: docs/ai-install-evaluation-2026-12-13, baseline main 27337cecc7f2438d811a348ddd458fcc52642114; prior #579 MERGED. Canonical [AIST plan](../roadmap/AISTROYKA_MEGA_ROADMAP_CUSTOMER_FINANCE_SAFE.md) / [ROMA plan](../roma/ROMA_EXECUTION_ASSURANCE_PLAN_2026-09-23.md) include explicit install/config→smoke→benchmark→integration tasks and [manifest](../execution/AI_INSTALL_TEST_MANIFEST_2026-12-13.json). 39 scoped references, PLANNED_INSTALL_EVALUATION; no model/runtime execution in this docs change. #615/#616/#618/#617 reused, remaining actual-boundary/evidence acceptance kept. [Task](../tasks/2026-12-13-ai-install-evaluation.md) · [handoff](../handoff/2026-12-13-ai-install-evaluation.md). Draft PR publication/readback pending; current HEAD must be refreshed before continuation.
