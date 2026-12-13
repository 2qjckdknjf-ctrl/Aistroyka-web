# Task — включить установку и тестирование в планы AISTROYKA / ROMA

## Task name
AI install/evaluation planning, 2026-12-13. Docs-only; owner asked to fill development plans. [Draft PR #620](https://github.com/2qjckdknjf-ctrl/Aistroyka-web/pull/620) OPEN/DRAFT; first observed HEAD 7a4d54fbb80f2f3358542cb76342e01e7bfd3816.

## Branch
docs/ai-install-evaluation-2026-12-13, новая clean branch от origin/main 27337cecc7f2438d811a348ddd458fcc52642114. #579 уже MERGED; не возобновляется.

## Goal
Превратить доступные применимые WATCH/TEST и отложенные кандидаты в проверяемую установку/подключение и оценку внутри existing AIS/ROMA IDs, сохранив merged work и реальные evidence gates.

## Scope
Два canonical addenda; 39 scoped manifest records (17 AIST, 26 ROMA, shared records counted once); task/handoff/pointers/registry. Seven phases and exact artifact/acceptance/blocker manifest per record. These are references to existing master tasks, not new top-level requirements.

## Out of scope
Application code, model/runtime install, paid/provider runs, manual CI dispatch, merge/deploy, DB/store changes. No claims of new runtime verification.

## Files allowed to change
Canonical AIST/ROMA plans; docs/execution/AI_INSTALL_TEST_MANIFEST_2026-12-13.json and existing Cursor packet; this task/handoff, task/handoff README indexes, ACTIVE_WORK_REGISTRY.csv after actual PR exists, STATUS.md, PROJECT_DASHBOARD.md, docs/agent-memory/current-focus.md, docs/CURRENT_PROJECT_TRUTH_INDEX.md.

## Files / areas NOT allowed to change
All product code/config/migrations/native builds; tenant/auth/billing/customer-finance behavior; AGENTS.md or other workspace permissions.

## Required checks
Actual workspace_preflight.py --refresh CURRENT_BASELINE; exact main/source blob comparison; no duplicate open docs task; unique stable keys and nonempty seven-phase/acceptance/source/blocker contracts; relative links and docs-only allowlist; git diff --check; GitHub expected-SHA branch guard and exact content/blob readback. Application lint/tests/build/i18n NOT_RUN because this diff changes documentation only; required PR CI remains separate.

## Completion criteria
Canonical plans and executable manifest available in one Draft PR from current main, task/handoff/pointers agree, source/model/runtime uncertainty and remaining gates explicit. Protected review/merge remains separate.

## Handoff requirements
[Handoff](../handoff/2026-12-13-ai-install-evaluation.md); PR URL and first observed head recorded after successful exact content readback. Current HEAD must be fetched before continuing.

## Rollback notes
Before merge close only this docs PR if declined; after merge use reviewed revert of its docs commits. No product data changed; no force/reset needed.

## Evidence reconciliation continuation — 13.12.2026

Существующая задача #620 дополнена только границами pilot/privacy/deployment и ROMA-1202-03 evidence в двух канонических планах; task/handoff/STATUS сохраняют тот же scope. Проверены main, OPEN/DRAFT PR620 и совпадение remote/local parent 2519686a23b4f6130590ab99c884fd24416b68d3, clean tree, ahead2/behind0. CLI resume preflight сообщил RECONCILE_FIRST из-за недоступного gh PR read; состояние PR независимо сверено через авторизованный GitHub connector, скрипт не изменялся. Отдельный clean main checkout прошёл штатный baseline preflight --refresh: CURRENT_BASELINE, exit0, clean/ahead0/behind0. Нет обхода review/merge gates.

Проверки изменения: сохранён исходный текст, только пять Markdown-файлов (два плана, task, handoff, STATUS), без изменения manifest/IDs; diff whitespace check; guarded fast-forward с expected parent и обязательный commit/diff/readback. Product tests/inference/deploy/DB writes NOT_RUN.
