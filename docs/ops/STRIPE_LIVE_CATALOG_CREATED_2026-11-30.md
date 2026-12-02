# Stripe live catalog created — 2026-11-30

**Account:** `acct_1THNgJJupAmjdwLY` (AIStroyka, ES, livemode)  
**Tax code on products:** `txcd_10103001` (SaaS — business use)  
**Price tax_behavior:** `exclusive` (list prices are net; IVA on top when Tax active)

## Products

| Name | Product ID | metadata.plan_code |
|------|------------|--------------------|
| AISTROYKA Starter | `prod_UieJiilARiiISF` | `client_personal` |
| AISTROYKA Team | `prod_VivcE2TRGgYLIk` | `team_contractor` |
| AISTROYKA Business | `prod_UieJd0xchYgSNL` | `business_operations` |
| AISTROYKA Enterprise | `prod_UieJV9q38vR2JH` | `enterprise` (no self-serve price) |
| AISTROYKA Extra Seat | `prod_VivcDjo6vcmea9` | `extra_users` |
| AISTROYKA AI Overage 100 | `prod_VivcpAPA9v9Mt3` | `ai_overage_100` |

## Prices (live)

| Env var | Amount | Interval | Price ID |
|---------|--------|----------|----------|
| `STRIPE_PRICE_CLIENT_PERSONAL_MONTHLY` | €89 | month | `price_1UhTlgJupAmjdwLYQnsjFUo5` |
| `STRIPE_PRICE_CLIENT_PERSONAL_ANNUAL` | €888 | year | `price_1UhTlgJupAmjdwLYdMFOmcaJ` |
| `STRIPE_PRICE_TEAM_CONTRACTOR_MONTHLY` | €349 | month | `price_1UhTlhJupAmjdwLYrYALUHaz` |
| `STRIPE_PRICE_TEAM_CONTRACTOR_ANNUAL` | €3480 | year | `price_1UhTlhJupAmjdwLYOR0jhmIi` |
| `STRIPE_PRICE_BUSINESS_OPERATIONS_MONTHLY` | €1290 | month | `price_1UhTliJupAmjdwLYRtVzHOCw` |
| `STRIPE_PRICE_BUSINESS_OPERATIONS_ANNUAL` | €12840 | year | `price_1UhTliJupAmjdwLYGcfNn7O2` |
| `STRIPE_PRICE_EXTRA_USERS_MONTHLY` | €29 | month | `price_1UhTliJupAmjdwLYYLEOGZF5` |
| `STRIPE_PRICE_EXTRA_USERS_ANNUAL` | €288 | year | `price_1UhTljJupAmjdwLYjN3zI934` |
| `STRIPE_PRICE_AI_OVERAGE_100` | €9 | one_time | `price_1UhTljJupAmjdwLYPOEbgGWg` |

Legacy aliases in local env: `STRIPE_PRICE_STARTER` → Starter monthly; `STRIPE_PRICE_BUSINESS` → Business monthly; `STRIPE_PRICE_ID` → Team monthly.

## Deactivated legacy prices

Wrong amounts (€49 / €149 / €499) archived:

- `price_1TjD0bJupAmjdwLYL4MuBVvI`
- `price_1TjD0iJupAmjdwLYFZZz9sac`
- `price_1TjD0iJupAmjdwLY5o29w3Om`

## Local wiring

- Written into gitignored `apps/web/.env.local` (commercial catalog block).

## Cloudflare Workers secrets

| Worker | Result |
|--------|--------|
| `aistroyka-web-staging` | **SET** — 12 `STRIPE_PRICE_*` keys (canonical + legacy aliases) |
| `aistroyka-web-production` | **BLOCKED** — CF error 10215: latest Worker version not currently deployed; secret edit would force accidental deploy. Set on next production promote of a staging-proven SHA, or temporarily deploy current production version then re-run secrets-bulk. |

## Still required (operator)

1. **Stripe Tax head office** — Tax settings status still `pending` (`missing_fields: head_office`). Set business address in Stripe Dashboard → Tax. Then optionally set `STRIPE_AUTOMATIC_TAX=1` on Workers.
2. **Production Worker secrets** — see table above (staging already done).
3. **MCP Stripe write OAuth** — plugin session was read-biased (403 on writes). Catalog was created via live `STRIPE_SECRET_KEY` API. Re-consent write scopes if agents should mutate Stripe via plugin next time.
4. **Test-mode mirror** — this session only had livemode account access. Create matching test Prices when you need sandbox Checkout without live charges.

## Smoke after Worker secrets

1. Staging Checkout Starter monthly → webhook maps to `client_personal` / PRO tier, **not FREE**.
2. Confirm amounts on Stripe Dashboard Product catalog.
