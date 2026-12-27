# Environment Variables — Aistroyka (Production Runtime)

Список переменных окружения для production-деплоя. Не коммитить реальные значения.
Каноничный runtime в текущем репо: Cloudflare Workers (через `wrangler`/GitHub workflows).
Vercel может встречаться как исторический/дополнительный путь и доменный редирект.

---

## Обязательные для работы приложения

| Variable | Описание | Пример (не подставлять секреты) |
|----------|----------|----------------------------------|
| `NEXT_PUBLIC_SUPABASE_URL` | URL проекта Supabase | `https://xxxx.supabase.co` |
| `NEXT_PUBLIC_SUPABASE_ANON_KEY` | Публичный anon-ключ Supabase | (из Supabase Dashboard → API) |
| `NEXT_PUBLIC_APP_URL` | Канонический URL сайта (без trailing slash) | `https://aistroyka.ai` |
| `NODE_ENV` | Режим запуска | `production` |

Без этих переменных приложение не пройдёт валидацию (middleware, auth, callbacks).

---

## Обязательные для серверных функций (API, jobs, admin)

| Variable | Описание |
|----------|----------|
| `SUPABASE_SERVICE_ROLE_KEY` | Service role key из Supabase (секрет). Нужен для server-side операций, cron, admin и **публичных ссылок Proof Pack** (`GET /api/v1/share/proof/:token`), иначе маршрут вернёт 503. |

В production при отсутствии ключа часть функций будет ограничена (предупреждение в логах).

---

## Cron / защита job-эндпоинтов (production)

| Variable | Описание |
|----------|----------|
| `REQUIRE_CRON_SECRET` | В production рекомендуется `true`. |
| `CRON_SECRET` | Секрет для вызова cron/job-эндпоинтов (задать при `REQUIRE_CRON_SECRET=true`). |

---

## AI (опционально, но рекомендуется для pilot)

| Variable | Описание |
|----------|----------|
| `OPENAI_API_KEY` | Ключ OpenAI для vision/analysis. |
| `AI_ANALYSIS_URL` | Опционально: URL in-app AI endpoint (по умолчанию `NEXT_PUBLIC_APP_URL` + `/api/ai/analyze-image`). |
| `ANTHROPIC_API_KEY` | Опционально: альтернативный vision-провайдер. |
| `GOOGLE_AI_API_KEY` / `GEMINI_API_KEY` | Опционально: Google AI (Gemini vision и **обязательно** для `POST /api/v1/ai/analyze-video-daily`). |
| `AI_PROVIDER_ALLOWLIST` | Опционально: comma-separated allowlist (`openai`, `anthropic`, `gemini`). Пусто = все встроенные. Провайдеры вне списка не вызываются. |
| `AI_FALLBACK_ON_ERROR` | Опционально: `true`/`1` — при отсутствии tenant или ошибке чтения флагов оставлять cross-provider fallback. По умолчанию fail-closed (`false`). |
| `AI_INFERENCE_RETENTION_MODE` | Декларация retention для inference egress — `undeclared` (default), `ephemeral_no_train_declared`, `zero_retention_declared`, `blocked`. Staging/prod (2026-11-24): `ephemeral_no_train_declared` (API default no-train; full OpenAI/Anthropic ZDR org approval still separate). |
| `AI_REQUIRE_RETENTION_DECLARATION` | `true`/`1` — блокировать AI egress при `undeclared`/`blocked`. Staging/prod (2026-11-24): `true`. |
| `AI_TENANT_PROVIDER_KEYS_JSON` | Опционально: JSON map `{ "<tenantId>": { "openai"|"anthropic"|"gemini": "<key>" } }` для tenant-scoped ключей. Пусто = только global env. Не коммитить значения. |
| `AI_TRUSTED_IMAGE_HOSTS` | Опционально: trusted hosts для media URL при `pii_mode=strict`. |

Хотя бы один из `OPENAI_API_KEY` или `AI_ANALYSIS_URL` нужен для полноценной работы классического анализа изображений; **видео «работа за день»** дополнительно требует ключ Gemini (см. выше).

---

## Billing (Stripe, опционально)

| Variable | Описание |
|----------|----------|
| `SUBSCRIPTION_GATE_DASHBOARD` | Server-only. `enforce`/`on` (или не задано) — при неактивном биллинге редирект с dashboard на `/subscribe`, **если** у tenant нет иного доступа. Доступ в кабинет без платной подписки: tenant в `billing_pilot_workspaces` или в allowlist env `BILLING_PILOT_WORKSPACE_IDS`; плюс стандартно Stripe `active`/`trialing` и tier PRO/ENTERPRISE. `off`, `pilot` или `bypass` — не применять редирект на subscribe вообще (staging/pilot; задавать явно в Workers). |
| `STRIPE_SECRET_KEY` | Секретный ключ Stripe. |
| `STRIPE_WEBHOOK_SECRET` | Webhook signing secret для Stripe. |
| `NEXT_PUBLIC_STRIPE_PUBLISHABLE_KEY` | Публичный ключ Stripe для клиента. |

---

## Push-уведомления (FCM / APNS, опционально)

| Variable | Описание |
|----------|----------|
| `FCM_PROJECT_ID`, `FCM_CLIENT_EMAIL`, `FCM_PRIVATE_KEY`, `FCM_TOKEN_URI` | FCM (Android). |
| `APNS_KEY`, `APNS_KEY_ID`, `APNS_TEAM_ID`, `APNS_BUNDLE_ID` | APNS (iOS). |

---

## Telegram (опционально, Phase 10)

| Variable | Описание |
|----------|----------|
| `TELEGRAM_AUTH_ENABLED` | Включает Telegram Login bridge (рекомендуемо `true` только после полной настройки). |
| `TELEGRAM_BOT_TOKEN` | Токен бота (`@BotFather`). Нужен для исходящих сообщений и приёма webhook. |
| `TELEGRAM_BOT_USERNAME` | Имя бота **без** `@` — для deep link `https://t.me/...`. |
| `NEXT_PUBLIC_TELEGRAM_BOT_USERNAME` | Публичное имя бота для Telegram Login widget в web auth UI (если не задано, используется server-side `TELEGRAM_BOT_USERNAME`). |
| `TELEGRAM_WEBHOOK_SECRET` | Секрет `secret_token` при `setWebhook`; в **production** обязателен (иначе webhook отвечает 503). Заголовок входящих запросов: `X-Telegram-Bot-Api-Secret-Token`. |

---

## Platform admin / owner gate (опционально)

Канонический вход: `https://admin.aistroyka.ai/{locale}/platform-admin`. См. `docs/security/ADMIN_DOMAIN_CURRENT_STATE.md`.

| Variable | Описание | Default if unset |
|----------|----------|------------------|
| `OWNER_ALLOWED_HOSTS` | Comma-separated hosts for owner/platform surfaces **and** admin-host classification. Phase 3 hard cutover (commented in `wrangler.deploy.toml`) — do not enable without an explicit plan. | Owner gate allows all hosts; admin-host routing defaults to `admin.aistroyka.ai` |
| `OWNER_IP_ALLOWLIST` | IP allowlist for platform-owner middleware/API/page gates. | No IP filter |
| `OWNER_GATE_SECRET` | Optional `X-Owner-Key` for selected platform API paths. | Not required |
| `OWNER_STEP_UP_SECRET` | HMAC step-up for `critical` platform mutations. | Critical routes return 503 if missing |
| `OWNER_TOTP_SECRET` | Optional TOTP header check. | Not enforced |
| `OWNER_AUDIT_DENIED` | When set, denied owner-gate attempts may be written to DB audit. | Off |

Cloudflare Access on `admin.aistroyka.ai` is **separate** from Supabase auth: Access success does not create a Supabase session; operators still need login + `platform_owner_grants`.

---

## Дополнительные (опционально)

| Variable | Описание |
|----------|----------|
| `NEXT_PUBLIC_APP_ENV` | Метка окружения для клиента, например `production` или `staging`. |
| `LOG_LEVEL` | Уровень логов: `info`, `debug`, `warn`, `error`. |
| `OPENAI_VISION_MODEL` | Модель vision (по умолчанию `gpt-4o`). |
| `OPENAI_COPILOT_MODEL` | Модель для Copilot (текст / SSE), по умолчанию `gpt-4o-mini`. |
| `OPENAI_COPILOT_TIMEOUT_MS` | Таймаут одной попытки HTTP к OpenAI для Copilot (15 000–120 000, по умолчанию 60 000). |
| `OPENAI_COPILOT_MAX_RETRIES` | Число **дополнительных** повторов при 429/5xx для Copilot (0–5, по умолчанию 2). |
| `OPENAI_TRANSCRIPTION_MODEL` | Модель Whisper (по умолчанию `whisper-1`). |
| `OPENAI_TRANSCRIPTION_TIMEOUT_MS` | Таймаут запроса транскрибации (30 000–180 000, по умолчанию 120 000). |
| `OPENAI_TRANSCRIPTION_MAX_RETRIES` | Доп. попытки при 429/5xx для транскрибации (0–5, по умолчанию 1). |
| `GEMINI_VIDEO_MODEL` | Модель Gemini для анализа видео «работа за день» (по умолчанию — `GEMINI_VISION_MODEL` или `gemini-1.5-flash`). |
| `GEMINI_VIDEO_FETCH_MAX_BYTES` | Верхняя граница размера скачиваемого ролика на один запрос (байты); не выше лимита тарифа и этого значения (в коде по умолчанию ~45 MiB). |
| `WEBHOOK_INCOMING_SECRET` | Секрет для входящих webhooks (если используется). |
| `WEBHOOK_INCOMING_REQUIRE_SIGNATURE` | Если `true`, входящие webhooks требуют подпись всегда (в т.ч. не-production). |
| `WEBHOOK_INCOMING_ALLOW_UNSIGNED` | Только аварийный bypass: если `true`, в production допускаются неподписанные webhook payloads (не рекомендуется). |

---

## Запрещённые в production

Не задавать или явно отключать в production:

- `DEBUG_AUTH`
- `DEBUG_DIAG`
- `ENABLE_DIAG_ROUTES`

При необходимости отладки только с одного хоста можно использовать `ALLOW_DEBUG_HOSTS=hostname`.

---

## Где задавать в production

При Cloudflare Workers:

1. Runtime vars (`NEXT_PUBLIC_*` и др.) задаются в `wrangler.toml`/`wrangler.deploy.toml` для нужного env.
2. Секреты задаются через `wrangler secret put` или через GitHub Actions secrets для deploy workflows.
3. После изменения переменных требуется новый deploy.

При использовании Vercel (legacy/fallback окружения):

1. Vercel Dashboard → выбранный проект → **Settings** → **Environment Variables**.
2. Добавить каждую переменную, выбрать окружения: **Production**, **Preview** (по желанию).
3. Секреты (ключи, пароли) помечать как **Sensitive** (скрыты в логах).

После изменения переменных пересобрать деплой (Redeploy/Deploy).

---

## GitHub Actions: Playwright pilot E2E (опционально)

Репозиторные **Actions secrets** (Settings → Secrets and variables → Actions), если нужен ручной или post-deploy прогон `.github/workflows/pilot-e2e-audit.yml`:

| Secret | Описание |
|--------|----------|
| `PILOT_E2E_BASE_URL` | Базовый URL без trailing slash, например `https://staging.aistroyka.ai`. |
| `PILOT_E2E_EMAIL` | Email пользователя для логина в браузерных тестах. |
| `PILOT_E2E_PASSWORD` | Пароль. |
| `PILOT_E2E_PROJECT_ID` | Опционально: UUID проекта; иначе берётся первый из API после входа. |

После `pilot-smoke` workflow **Deploy Cloudflare (Staging)** может вызывать тот же аудит с `continue-on-error: true`, поэтому отсутствие секретов не блокирует деплой, но шаг завершится ошибкой до установки зависимостей.

---

## Проверка готовности

Из корня репозитория (с установленными зависимостями):

```bash
NODE_ENV=production node scripts/validate-release-env.mjs
```

Скрипт использует `apps/web/lib/config/release-env.ts` и выводит отчёт по наличию и безопасности переменных.
