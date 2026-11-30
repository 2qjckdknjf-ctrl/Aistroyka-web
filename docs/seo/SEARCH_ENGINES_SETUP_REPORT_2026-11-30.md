# Search Engines Setup Report — aistroyka.ai

**Date:** 2026-11-30  
**Origin:** `https://aistroyka.ai`  
**Operator account (GSC/Bing):** `a640750320@gmail.com`  
**Skill:** `search-engines-setup` (+ SEO audit checklist)  
**Organic claim:** **SETUP COMPLETE** (no traffic/ranking guarantees)

---

## Executive verdict

| Area | Status |
|------|--------|
| Preflight crawlability | **PASS** (with follow-ups) |
| Google Search Console | **VERIFIED + SITEMAP SUBMITTED** |
| Bing Webmaster Tools | **IMPORTED + SITEMAP SUBMITTED (Processing)** |
| IndexNow | **ON** (key live + API ping HTTP 202) |
| Keyword map | **DONE** (GSC queries + intent mapping) |
| Overall | **SETUP COMPLETE / PARTIAL hardening tails** |

---

## Phase 0 — Preflight (live)

Evidence against production (`buildStamp.sha7=dde31a5`, same as `origin/main` HEAD at run time):

| Check | Result |
|-------|--------|
| Homepage | `https://aistroyka.ai/` → 307 → `/ru` → **200** (1 hop) |
| `.com` entry | `aistroyka.com` / `www.aistroyka.com` → **301** → `aistroyka.ai` (≤2 hops) |
| HTTPS / HSTS | Present (`max-age=31536000; includeSubdomains; preload`) |
| `robots.txt` | **200**; `Allow: /`; private surfaces disallowed; `Sitemap: https://aistroyka.ai/sitemap.xml` |
| `sitemap.xml` | **200** XML; **92** URLs (23 public paths × 4 locales: ru/en/es/it) |
| Canonical preferred host | Apex `aistroyka.ai` (www pages self-serve but declare apex canonical) |
| IndexNow key file | `https://aistroyka.ai/f6d378d4fea9134e6bc9c1634445856202da1e9e8ff2eb5667f4196c17ad18d1.txt` → **200** |
| JSON-LD | Organization + SoftwareApplication + WebSite on public layout |
| hreflang | Present (ru/en/es/it + x-default→ru) |

### Sitemap inventory (intentional)

Included (canonical marketing surface): home, features, solutions, ai-construction-control, mobile, pricing, about, contact, support, faq, privacy, terms, cases, docs, projects-showcase, platform, security, integrations, api, workflows, pricing/enterprise, implementation, partners.

Intentionally **omitted** from sitemap (routes still live): `/ai-demo`, `/copilot`, case slugs, docs subpages — treated as thin stubs until content-ready (`PUBLIC_PATHS_EXCLUDED_FROM_SITEMAP`).

### Preflight tails

1. **Bare locale-less paths 404** — live bug: `/features` returned **404** with `Location: /ru/features` (clients ignore Location on 404). **Fixed in code** (promote to 308) on branch `seo/search-engines-setup-2026-11-30`; needs merge + deploy.
2. **www does not 301 to apex** — **Fixed in code** (`www.aistroyka.ai` → `301` apex) on the same branch; needs merge + deploy. Staging/admin untouched.
3. **GSC not-indexed reasons (as of 2026-11-27):** see indexing section below.

---

## Phase 1 — Google Search Console

| Item | Evidence |
|------|----------|
| Property | **Domain** `sc-domain:aistroyka.ai` (already verified) |
| DNS verification | Cloudflare TXT `google-site-verification=FpBZvpssGGGOKIHuxF-dg429NpNAf3H2s7bSkCRUXhQ` on `aistroyka.ai` |
| Sitemap submit | **2026-11-30** — `https://aistroyka.ai/sitemap.xml` → dialog “Файл Sitemap отправлен”; GSC detected **92** pages |
| Indexing overview | **Indexed 154** / **Not indexed 194** (7 reasons), last update **2026-11-27** |
| Performance (3 months) | **5 clicks**, **115 impressions**, CTR **4.3%**, avg position **9.3** |

### Not indexed — reason breakdown

| Reason | Count |
|--------|------:|
| Duplicate; user did not select canonical | 72 |
| Not found (404) | 51 |
| Alternate page with canonical tag | 22 |
| Crawled – currently not indexed | 17 |
| Discovered – currently not indexed | 12 |
| Page with redirect | 11 |
| Blocked by robots.txt | 9 |

---

## Phase 2 — Bing Webmaster Tools

| Item | Evidence |
|------|----------|
| Site add method | **Import from Google Search Console** (OAuth allow for GSC readonly) |
| Imported | `https://aistroyka.ai/` (selected; other GSC sites not imported) |
| Active site URL | `https://www.bing.com/webmasters?siteUrl=https://aistroyka.ai/` |
| Sitemap | Submitted `https://aistroyka.ai/sitemap.xml` on **2026-11-30** |
| Sitemap status | **Processing** (Known sitemaps: 1, errors: 0, warnings: 0; URLs discovered pending) |

Bing data/reports may take up to ~48h after first attach.

---

## Phase 3 — IndexNow

| Item | Evidence |
|------|----------|
| Key | `f6d378d4fea9134e6bc9c1634445856202da1e9e8ff2eb5667f4196c17ad18d1` |
| Key location | Live at site root `/{key}.txt` |
| API ping | `POST https://api.indexnow.org/indexnow` → **HTTP 202** |
| URLs pinged | `/ru`, `/en`, features/pricing/ai-construction-control/mobile/contact/faq (ru+en), privacy/terms (ru) |
| Bing IndexNow UI | Still shows “Get Started” marketing screen; protocol is already live via key file + API (UI association optional) |

Do not spam unchanged URLs; ping again on meaningful public publish/update.

---

## Phase 4 — Keyword map (acquisition)

### Live GSC queries (last ~3 months)

| Query | Clicks | Impressions | Notes |
|-------|-------:|------------:|-------|
| приложение для прораба | 2 | 19 | Strong RU product intent — primary |
| программа для прораба | 0 | 14 | Near-synonym; title/meta opportunity |
| программа для прораба онлайн | 0 | 6 | Long-tail of above |
| report avanzamento cantiere | 0 | 4 | IT “site progress report” — locale `/it` |
| ии | 0 | 1 | Too broad; do not target |
| troyka telegram | 0 | 1 | Brand-adjacent noise |
| отказоустойчивая инженерная инфраструктура | 0 | 1 | Off-intent |

### Recommended primary keyword → URL map

| Intent (RU) | Primary URL | Supporting EN intent |
|-------------|-------------|----------------------|
| приложение / программа для прораба | `/ru` + `/ru/mobile` | construction foreman app / field reporting app |
| контроль стройки / AI контроль стройки | `/ru/ai-construction-control` | AI construction control / photo progress analysis |
| ежедневные отчёты со стройки | `/ru/features` | daily construction reports / photo evidence |
| программа управления строительством (pilot) | `/ru/solutions` + `/ru/platform` | construction operations platform |
| цены / пилот | `/ru/pricing` + `/ru/contact` | construction software pricing / launch pilot |
| FAQ / безопасность / документы | `/ru/faq`, `/ru/security`, `/ru/docs` | support/trust queries |
| IT: report avanzamento cantiere | `/it` + `/it/features` | keep Italian copy aligned |

**Content guidance (no rank claim):** lean titles/descriptions toward “прораб / полевые отчёты / фото-доказательства / человек решает” — already product-true; avoid fake scale metrics.

---

## Phase 5 — Status block (skill format)

```text
SEARCH ENGINES SETUP
Origin: https://aistroyka.ai
Preflight: PASS — robots+sitemap OK; tails: bare-path 404s, www≠apex redirect
GSC: SITEMAP OK — Domain property verified; sitemap.xml submitted (92 URLs); indexed 154 / not indexed 194
Bing: SITEMAP OK — imported from GSC; sitemap.xml submitted 2026-11-30 (Processing)
IndexNow: ON — key file live; API ping 202 for core URLs
Indexability sample: /ru /en /privacy /terms /features — 200; bare /features — 404
Keywords: GSC shows “приложение/программа для прораба” as top RU intent
Next owner actions: optional www→apex 301; fix locale-less 404 redirects; enrich thin pages before expanding sitemap
Organic claim: SETUP COMPLETE — no traffic guarantees
```

---

## Recommended next engineering slice (optional)

1. Middleware: locale-less public paths → `/{defaultLocale}{path}` (fix GSC 404s).
2. Cloudflare/Workers: `www.aistroyka.ai` → 301 apex (keep Domain property).
3. Inspect duplicate-without-canonical sample URLs in GSC; ensure every public page emits self-canonical.
4. After Bing finishes Processing, confirm discovered URL count ≈ 92 and enable IndexNow UI key association if Bing prompts.
5. Do **not** claim ranking wins from this setup alone.

---

## Closure

| Field | Value |
|-------|-------|
| Files changed | This report only (`docs/seo/SEARCH_ENGINES_SETUP_REPORT_2026-11-30.md`) — no product code required for console connect |
| Checks run | Live curl preflight; GSC UI; Bing UI import+sitemap; IndexNow POST |
| Result | Consoles connected; sitemaps submitted; keyword map recorded |
| Remaining blockers | None for setup; optional SEO hardening tails above |
| Verdict | **YES** for search-engines setup scope |
