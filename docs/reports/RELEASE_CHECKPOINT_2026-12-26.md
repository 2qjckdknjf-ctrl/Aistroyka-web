# Релизный чекпоинт — 26.12.2026

Согласование публикации с Димой (Dot). Публичный релиз **не выполнен**. Merge в `main`, production deploy, Stripe, ключи, Apple/Google declarations и store submission в этом срезе **не выполнялись**.

## Точные SHA

| Контур | SHA | Комментарий |
|---|---|---|
| `origin/main` | `27337cecc7f2438d811a348ddd458fcc52642114` | Текущий интегрированный `main`. Это не SHA магазинных сборок. |
| Production `GET /api/v1/health` | `buildStamp.sha7=9225854`, `buildTime=2026-12-12 11:30` | Runtime отстаёт от `origin/main`. |
| Staging `GET /api/v1/health` | `buildStamp.sha7=9225854`, `buildTime=2026-12-12 11:26` | Тот же runtime stamp. |
| Уже прикреплённые iOS | Manager/Worker `2026122602`, Customer `2026122601` | Тестовое размещение ведёт владелец отдельно. |
| Уже сохранённые Google Play черновики | все три `2026122601` | Публикация не выполнялась. |

Интегрированный SHA для **новой** магазинной пересборки сейчас отсутствует: релизные срезы открыты как PR и ждут non-author review. Пересобирать магазинные бинарники с несмерженных HEAD нельзя считать интегрированным релизом.

## Сопоставление PR #669–#681 с `main`

Все PR ниже открыты, не смержены. Для PR в `main` обязателен non-author `APPROVED`. Self-approve не выполнялся.

| PR | HEAD | Base | CI `check` | Review | Мобильный API / пересборка |
|---|---|---|---|---|---|
| [#669](https://github.com/2qjckdknjf-ctrl/Aistroyka-web/pull/669) | `c983fa4f805e85eaf0568d26b41fb6b6e1952810` | `main` | SUCCESS | REVIEW_REQUIRED | Только web i18n кабинета биллинга. Пересборка не нужна. |
| [#670](https://github.com/2qjckdknjf-ctrl/Aistroyka-web/pull/670) | `1a7934d525da34ca5305630bd53f45c83dec7bf4` | `main` | SUCCESS | REVIEW_REQUIRED | Только публичная web-форма. Пересборка не нужна. |
| [#671](https://github.com/2qjckdknjf-ctrl/Aistroyka-web/pull/671) | `3994e31dc1cff8390babda234110ae9c43b04079` | `main` | SUCCESS | REVIEW_REQUIRED | Только web billing-pilot UI. Пересборка не нужна. |
| [#672](https://github.com/2qjckdknjf-ctrl/Aistroyka-web/pull/672) | `cc205dc422f656dcf05f38682f06f3387e039b45` | `main` | SUCCESS | REVIEW_REQUIRED | Меняет текст ошибок `POST /api/auth/login`. Нативные клиенты входят через Supabase Auth, не через этот web route. Пересборка не нужна. |
| [#673](https://github.com/2qjckdknjf-ctrl/Aistroyka-web/pull/673) | `5f4cf2e74145a5e47082be998762d21f4f00b6f7` | `main` | SUCCESS | REVIEW_REQUIRED | Меняет web forgot/reset password routes. Нативные клиенты эти routes не вызывают. Пересборка не нужна. |
| [#674](https://github.com/2qjckdknjf-ctrl/Aistroyka-web/pull/674) | `74e4c377cc5b5b257935c6525d4b79258a3d8f00` | `main` | SUCCESS | REVIEW_REQUIRED | Web Admin AI helper и export UI. `ios/` и `android/` не меняются. Пересборка не нужна. |
| [#675](https://github.com/2qjckdknjf-ctrl/Aistroyka-web/pull/675) | `879b7b4b67b764e799d28c0b91cd9109942d470b` | `main` | SUCCESS | REVIEW_REQUIRED | Только web Admin AI / review copy. Пересборка не нужна. |
| [#676](https://github.com/2qjckdknjf-ctrl/Aistroyka-web/pull/676) | `e22dadc3b603d63fd229a5b4787c0a4095753a98` | `main` | SUCCESS | REVIEW_REQUIRED | Только web admin labels. Пересборка не нужна. |
| [#677](https://github.com/2qjckdknjf-ctrl/Aistroyka-web/pull/677) | `c93be5342ad0a0d30145441c2ccc7683f33947d3` | `main` | SUCCESS | REVIEW_REQUIRED | Публичные `/account-deletion` и factual privacy. Это web deploy, не native rebuild. Тексты Android в #677 описывают текущий `main` (sign-out). После merge #680 их нужно обновить. |
| [#678](https://github.com/2qjckdknjf-ctrl/Aistroyka-web/pull/678) | `6a880a0414957e0f83c91798b00e2eb917e271e7` | `main` | SUCCESS | REVIEW_REQUIRED | Добавляет mobile-facing `GET/POST /api/v1/ugc/reports` и lite allow-list. Web/API deploy нужен до native UGC. Сам PR не меняет `ios/`/`android/`. |
| [#679](https://github.com/2qjckdknjf-ctrl/Aistroyka-web/pull/679) | `df7a4406bd31e215e4069ea0044a1d15e6b9430c` | `feat/ugc-reporting-2026-12-26` | stacked, `check` на `main` не гоняется | reviewDecision пустой | Меняет iOS и Android Manager/Worker/Customer. **Требует пересборки** после #678. |
| [#680](https://github.com/2qjckdknjf-ctrl/Aistroyka-web/pull/680) | `0b7b98cc180258a6b9264d04c3b7edf8266b5e23` | `main` | SUCCESS | REVIEW_REQUIRED | Меняет Android Manager/Worker/Customer. **Требует Android-пересборки**. API удаления уже есть на live (`DELETE /api/v1/account` → 401 без сессии). |
| [#681](https://github.com/2qjckdknjf-ctrl/Aistroyka-web/pull/681) | см. HEAD PR #681 | `main` | SUCCESS на `a96f80ec` | REVIEW_REQUIRED | Этот чекпоинт. Docs-only. Пересборка не нужна. Актуальный HEAD — в самом PR. |

Новые изменения #675–#681 не отменяют #669–#674. Все они ответвлены от актуального `origin/main`, кроме stacked #679.

## Публичное удаление аккаунта и privacy

Live:

- `https://aistroyka.ai/en/account-deletion` → **404**
- `https://staging.aistroyka.ai/en/account-deletion` → **404**
- production sitemap **200**, содержит privacy и **не** содержит `account-deletion`
- live `/en|/ru|/es|/it/privacy` → **200**, текст по-прежнему `Draft — pending legal counsel approval` / controlled pilot
- live `/en/terms` → **200**, по-прежнему draft

В #677 локально подготовлены полноценные фактические тексты ES/EN/RU/IT для владельца: реализованный `DELETE /api/v1/account`, iOS in-app delete, текущий Android sign-out на `main`, tombstone reassignment, без заявления мгновенного исчезновения backup. Страница прямо говорит, что это не юридическое заключение и что owner/counsel review ещё нужен. Юридические положения агент не утверждает.

Тесты #677: `account-deletion/page.test.ts`, `public-paths`, `host-routing` — 11/11 PASS в worktree `c93be534`.

Пока #677 не смержен и не задеплоен, публичный 404 и draft privacy остаются live-блокерами магазина.

## UGC: жалобы на контент и пользователя

На `origin/main` и live отдельного UGC reporting не было. Live `GET /api/v1/ugc/reports` сейчас **404**.

#678 добавляет проверяемый механизм без новой hosted-таблицы:

- жалобы `content` и `user` внутри текущего workspace
- lookup контента в `worker_reports` / `task_messages` / `project_documents` / `media` с `tenant_id`
- пользователь должен принадлежать тому же tenant
- запись идёт в существующие `support_tickets` с префиксом `UGC report:`
- tenant owner/admin уже может читать tenant tickets через существующий RLS
- lite allow-list открывает только `GET/POST /api/v1/ugc/reports`

Локальные тесты #678: parse/service/route/lite allow-list — 33/33 PASS в worktree `6a880a04`. Ранее локальный API: unauth 401; authenticated list 200; чужой/фейковый target 404 без создания тикета.

#679 добавляет native UI. iOS/Android content report сейчас всегда отправляет `contentType=task_message`. Это упрощение UI, не полный picker типов.

Модерация: отдельной очереди модератора нет; review идёт через support tickets владельца/админа workspace. Это нужно явно принять владельцу.

Изоляция организаций: проверка membership + `tenant_id` на цели. Customer/owner не получают внутренние contractor finance через этот механизм.

Согласия: iOS уже открывает privacy/terms. Android legal links добавлены в #680. Публичная privacy на live остаётся draft до #677 + deploy + counsel.

## Удаление аккаунта

Реализованный контракт на `main` и live:

- `DELETE /api/v1/account`
- только session user
- confirm `DELETE`
- unauth → 401 (`auth_required`)
- lite allow-list разрешает worker `DELETE /api/v1/account`
- receipt: `docs/ops/MIGRATION_APPLY_RECEIPT_20261212230000_2026-12-12.md` — tombstone objects уже на live, повторный apply запрещён

Клиенты:

- iOS Manager/Worker/Customer: in-app delete уже есть
- Android на `main`: только sign-out
- Android в #680: privacy/terms + confirmed in-app delete для трёх приложений
- web cabinet: отдельной кнопки удаления пока нет; есть API и публичная инструкция в #677

Локальные Android проверки #680: `:shared:testDebugUnitTest` PASS (`AccountDeletionApiTest` 2, `ProductLegalLinksTest` 1), compileDebugKotlin трёх приложений PASS. Maestro flows записаны, но не гонялись: `adb devices` пустой. Это `DEVICE_SMOKE_PARTIAL` / `NOT_RUN`, не PASS.

Web tests: account route, delete-own-account, lite allow-list — 31/31 PASS.

## Платный доступ: client / API / RLS

Проверено без живых денег и без создания checkout session.

API readbacks 26.12.2026:

- unauth `GET /api/v1/billing/access-status` local/prod/staging → **401** `{"error":"unauthorized"}`
- unauth `GET /api/v1/billing/overview` prod → **401**
- unauth `POST /api/v1/billing/checkout-session` prod → **401**; local без origin → **403** `Invalid origin`
- authenticated local smoke user: `allowed=true`, `reason=pilot_cohort`, `billingStatus=null`, `tier=null`
- authenticated local overview: `hasActiveSubscription=false`, `inPilotCohort=true`, `liveCheckoutEnabled=false`, `checkoutEnabled=false`, `sandboxMode=true`, `billingConnected=false`, `checkoutMode=sandbox`

Код:

- dashboard gate по умолчанию enforce
- доступ = `active`/`trialing` **или** billing-pilot cohort
- `pilot_cohort` **не** является paid GA
- unpaid без tenant → `plan_required`; unpaid с tenant → `subscription_required`
- native apps открывают website login/register/subscribe, не Stripe SDK
- `checkout-session` требует `billing:admin`, origin match, server-owned price; `enterprise` отклоняется как invalid plan key
- writes в `billing_customers` / `entitlements` для обычных ролей закрыты policy `using (false)`; запись только service role / webhook
- `ENTITLEMENT_RESOLUTION_SOURCE` на `main` нет; account-first entitlement cutover не включался

Тесты: `subscription-gate`, `access-status`, subscribe page — 19/19 PASS.

Коммерческие операции без проверенной оплаты не открывались. Live Stripe charges не вызывались.

## Что остаётся решением владельца

1. Non-author review и merge PR #669–#681. Этот чекпоинт тоже ждёт review.
2. После merge — staging deploy, сверка `buildStamp.sha7`, затем production deploy только по отдельному go-ahead. Сейчас live всё ещё `9225854`.
3. Counsel/owner: финальные privacy и terms. Агент подготовил factual copy, не legal signoff. `docs/06_PRIVACY_LEGAL_STATUS.md` остаётся OPERATOR_REQUIRED для store/legal.
4. Принять или заменить moderation path через support tickets.
5. После #680 обновить Android-абзац в #677 / публичной инструкции удаления.
6. Native UGC: пересборка только после появления API на том runtime, куда смотрят сборки. До этого attached builds `2026122602` / `2026122601` UGC API на production не увидят.
7. Android rebuild для #680, если владелец хочет in-app delete в следующем тестовом размещении.
8. Device smoke: нет подключённого Android device/emulator в этой сессии; iOS device smoke отдельно.
9. Store cards, declarations, TestFlight/Play submission — владелец, отдельное подтверждение.
10. Hosted DB apply в этом срезе не требовался и не выполнялся.
11. Terms page остаётся draft.
12. Web cabinet delete button отсутствует.

## Вердикт

Публичный релиз: **NO-GO**.  
Магазинные черновики/тестовое размещение: ведутся владельцем отдельно.  
Следующая безопасная пересборка возможна только после non-author merge нужных PR и отдельного сообщения точного интегрированного SHA. Сейчас такого SHA для новых native/web фиксов нет.
