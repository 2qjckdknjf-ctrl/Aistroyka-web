# Отчёт: готовность Manager, Worker и Customer к App Store

**Статус цикла:** `PARTIAL_EXTERNAL_BLOCKERS`

## Исходное состояние

Актуальный `origin/main` (`dab8cd0f`) уже содержит три отдельных iOS-приложения: Manager, Worker и Customer. Основной рабочий каталог на ветке `release/phase8-ops-2026-08-02` отстаёт и содержит чужие незакоммиченные правки, поэтому код собран в отдельной копии `mobile/ios-appstore-readiness-2026-12-12`.

В приложениях уже были вход, Sign in with Apple, иконка без альфа-канала и прошлые номера сборок TestFlight. Не было удаления аккаунта, ссылок на политику и условия, и манифеста конфиденциальности в бандле.

## Что сделано в этом цикле

- `DELETE /api/v1/account` удаляет только пользователя текущей сессии. Идентификатор в теле запроса игнорируется. Нужно явное подтверждение `DELETE`.
- Для полевого клиента разрешён только точный путь `DELETE /api/v1/account`.
- Миграция `20261212230000_account_self_deletion.sql` переносит обязательные ссылки на запрещённую служебную учётную запись и удаляет `auth.users`. На production она не применялась.
- В настройках Manager, в разделе «Ещё» Worker и в профиле Customer есть политика, условия и удаление аккаунта. Строки en/ru/es/it.
- `PrivacyInfo.xcprivacy` входит в три экспортированных IPA.

## Проверки

- Симулятор: сборка Manager, Worker, Customer — PASS.
- Тесты пакета Shared, включая ссылки на политику — PASS.
- Vitest по удалению аккаунта и allow-list — 31 PASS.
- IPA App Store для трёх bundle id, профиль Store, `get-task-allow` false. Файлы лежат локально в `/tmp/aistroyka-appstore-archives` и в git не входят.
- Загрузка в App Store Connect — NOT_RUN.
- Физическое устройство — NOT_RUN.

## Что остаётся владельцу

1. Применить миграцию удаления аккаунта в проекте AISTROYKA.
2. Выкатить API через staging и production до сборки, которую увидит ревьюер.
3. Дать `APPROVE_TESTFLIGHT_UPLOAD=YES` и ключ App Store Connect API либо загрузить уже собранные IPA через Transporter.
4. Заполнить скриншоты, демо-аккаунт ревьюера и ответы по конфиденциальности в App Store Connect.
5. Отзыв токена Sign in with Apple остаётся на ключе провайдера Apple в Supabase. Этот цикл сам токен Apple не отзывает.

Приложения не опубликованы и не находятся в TestFlight из этой сессии.
