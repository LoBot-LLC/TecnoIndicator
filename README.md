# TecnoIndicator

**Real-time 10-year forecasts for global oil, water & electricity prices.**

<img width="1984" height="992" alt="image" src="https://github.com/user-attachments/assets/ceaff96a-4022-4f32-9a8b-d194ffd9e484" />

A commodity price forecasting web application for **oil**, **electricity**, and **water** that delivers interactive 10-year forecasts with scenario analysis, regional breakdowns, and **AI-curated factor insights** — every factor grounded in live statistics and linked to the exact source URLs the AI analyzed. Built with **Next.js 16.4.6 (App Router)** and deployed on Vercel: the UI is a React 19 client application, while market data, AI curation, and forecasting live in Next.js route handlers under `app/api/`.

**Live demo:** [https://lobotllc.vercel.app](https://lobotllc.vercel.app)

---

## ✨ Features

- **Hero Dashboard** — Clean landing with project name, tagline, current date, and prominent "Start Forecast" CTA.
- **Currency Selector** — Predict prices in your country's currency at any moment.
- **Interactive Prediction Tool**
  - Horizon slider (1–10 years)
  - Three commodity cards: **Brent Crude Oil (USD/barrel)**, **Global Water (USD/M³)**, and **Global Electricity (USD/MWh)**
  - Three scenarios per commodity: Average, Optimistic (Min), Pessimistic (Max)
  - Interactive line chart (Chart.js) + clean data table
- **Mobile Chart Interactions** — Touch-friendly chart controls built into the Chart.js forecast visualization:
  - **Pinch-to-zoom** — Two-finger pinch gesture to zoom the ~10-year forecast horizon (x-axis only, vertical/band scales stay fixed).
  - **Horizontal pan** — Single-finger horizontal drag to pan across the 10-year forecast window; clamped to the original data range with a minimum visible range so the chart never becomes unreadable.
  - **Tap-to-show tooltip** — On touch devices, a tap selects the nearest forecast point and shows the tooltip; tap-away clears it. Desktop hover behavior is unchanged.
  - Implemented as a self-contained Chart.js v4 plugin (`mobileChartInteractions`) registered in `src/components/ForecastTool.tsx` — no external zoom plugin required.

- **Real-time Feel** — Live-updating timestamp + "Refresh Data" button. Each commodity card in the **Interactive price forecasts** has its own "Re-fetch Live … Price" button that re-fetches the live TinyFish source and displays the live price next to its source URL and search timestamp (alongside the live/benchmark range). The Hero "Market Snapshot" / "Live global feed" rows show only the live number — no raw URL or timestamp.
- **Key Factors & Drivers** — Dynamic grid of 8 major price influencers with:
  - Factor name + explanation (reasons summarized from TinyFish-fetched source URLs, not hard-coded)
  - **Factor names derived from explanations** (price drivers), not publication titles — the pipeline auto-replaces report/outlook titles and agency names with concise names extracted from the curated explanation
  - Impact direction & magnitude (↑/↓ High/Medium/Low)
  - **Grounded in dashboard prices** — the oil/electricity/water spot prices the model evaluated its reasons against, so every reason is supported by the numbers shown on the dashboard
  - Full clickable source URL linking to the exact TinyFish-fetched page the model analyzed (never a bare publication name)
  - Horizon-aware highlighting (longer forecasts emphasize structural drivers)
- **Regional Intelligence** — The same 8-factor grid scoped to a region, with the same grounding prices and full clickable source URLs on every card.
- **Per-Continent AI Factors (max 8 per continent)** — For each continent (asia, europe, africa, americas, oceania) the "AI Factors" grid runs a **geo-targeted TinyFish search** (`location` country code bias + region-tailored `purpose` + region-relevant `include_domains` from `REGION_SEARCH_META`), then **filters candidate URLs for continent relevance** (`isContinentRelevant` → `filterContinentRelevant`, applied before scraping and before Kilo — with an unfiltered fallback when nothing matches), so **Kilo Gateway derives every reason only from those continent-relevant URLs**, and the section displays **at most 8 dynamic reasons per continent** (server cap via `toFactorsPayload` → `FACTOR_COUNT = 8`; display cap `MAX_AI_FACTORS = 8` in `RegionalEvaluation.tsx` and `app/region/[regionId]/page.tsx`).
- **Correlation Matrix** — Pearson-r heatmap of factors × commodities (see [Correlation Matrix](#-correlation-matrix)). Single-click a factor cell to select it and reveal per-region detail; click any cell number (oil/electricity/water) to show per-region correlation via that commodity; double-click to open the region detail page — `/region/global` when the matrix is in global scope, otherwise `/region/<continent>` (never `/region/americas` by default). `null` appears when a factor has no exposure or zero variance.
- **Export Options** — Download the global chart as PNG or the forecast table as CSV or Markdown (`.md`). In **Regional Intelligence**, select a region then open the **Export region** menu to download that region as a CSV table or a Markdown (`.md`) report. The region detail page exports from its loaded data: the Chart.js canvas as PNG, the 11-year series as CSV, and a Markdown report with the series table plus regional factors.
- **View all global continents** — One click to explore data for all continents: the Americas, Europe, Asia, Africa, Oceania.
- **Interactive Drill-Down by Region** — Click a factor cell in the Correlation Matrix or a region card in Regional Intelligence to navigate to a dedicated region detail page (`/region/[regionId]`). The page resolves the route param with `useParams` (never a `regionId` prop) and validates it against the five continents plus `global`. In **global** scope it populates **Factors**, **Analytics**, and the **Region Forecast Chart** from the global endpoints `/api/dynamic-factors`, `/api/analytics`, and `/api/forecast?region=global` (unwrapping the `.bands` envelope). On a **continent** it reads the unwrapped `/api/regional-factors`, `/api/regional-analytics`, and `/api/regional-forecast` payloads for that region. Invalid segments show a localized error instead of falling back to "Global Average".
- **Technical Transparency** — Collapsible "Show underlying assumptions" section.
- **Theming / Color theme** — Light / Dark / System modes, switchable from the Settings menu. The choice is persisted in `localStorage` under `tecno.theme`; "System" follows `prefers-color-scheme`. The theme is applied via a `.dark` class on `<html>` plus an inline pre-hydration script in `app/layout.tsx` (no flash of the wrong theme), with Tailwind v4 dark mode wired through `@custom-variant dark (&:where(.dark, .dark *))` in `app/globals.css`.
- **Production Polish**
  - Dark-mode friendly design with teal/navy accents
  - Fully responsive (desktop + mobile)
  - Smooth animations & micro-interactions
  - Accessibility (ARIA labels, keyboard navigation, high contrast)
  - Clear disclaimers throughout
- **AI Model Integration**
  - Search and fetch current prices
  - Search, analyze and display 8 dynamic factors affecting prices, each linked to its TinyFish-fetched source URL
  - **3 dynamic AI-curated strategies** generated by Kilo Gateway from the same canonical factor window plus fresh TinyFish-scraped web evidence; data-driven fallbacks only when AI is unavailable
  - **Always-on AI services**: Kilo Gateway inference and TinyFish web search run 24/7 regardless of active users; `/api/health` reports real key availability (`configuredKeys` / `usableKeys`) derived from the `KILO_GATEWAY_KEY_*` and `TINYFISH_KEY_*` environment variables
  - Executed via Kilo Gateway (OpenAI-compatible inference) and TinyFish API (search + scraping)
- **Price Threshold Alerts** — Per-commodity/region/year-range alerts ("rises above" / "drops below" a threshold) with in-app notifications, persisted in Supabase with row-level security. Evaluated on the 2-minute forecast poll plus a daily Vercel cron. See [Price Threshold Alerts](#-price-threshold-alerts).
- **About the model — Web-grounded factor correlation** — New card explaining how websearch-fetched factor reasons correlate with live dashboard prices (Live global feed), with grounding prices injected into AI prompts
- **About the model — Reason–price correlation** — New card documenting the Pearson-r methodology behind the Correlation matrix: how each websearch-fetched reason becomes a contribution series, how the live "Live global feed" spot prices (Brent, electricity, water) anchor the forecast price path, and how `r` is read per commodity (with the energy–water nexus and the `n/a` zero-variance rule)

## 🔒 User Activity Tracking

### How it works

The system automatically detects active users via their public IP address and records their activity to power telemetry and health reporting.

- **User Activity Tracking** — The frontend polls `/api/telemetry` every 60 seconds to register the user's IP address as active. The telemetry endpoint extracts the public IP from the `x-forwarded-for` request header and stores it in the shared cache with a 5-minute TTL.

- **Implementation** — The user activity tracker (`lib/api/_shared/userActivity.ts`) manages the in-memory/Redis cache; the telemetry route (`app/api/telemetry/route.ts`) handles heartbeat pings; the kiloRouter (`lib/api/_shared/kiloRouter.ts`) and tinyfishRouter (`lib/api/_shared/tinyfishRouter.ts`) read configured keys from environment variables (`KILO_GATEWAY_KEY_*` / `TINYFISH_KEY_*`) and always run inference/search regardless of user presence. The health endpoint (`/api/health`) reports real key availability and `onlineModelConnected` based on key status, not on user activity.

### Files

- `lib/api/_shared/userActivity.ts` — User activity tracker module with TTL-based active IP tracking
- `app/api/telemetry/route.ts` — Telemetry endpoint that registers active user IP addresses
- `lib/api/handlers/health.ts` — Health endpoint that reports `userActivity` status and key availability
- `lib/api/_shared/kiloRouter.ts` — Kilo Gateway model routing; keys are always active after initialization from env vars
- `lib/api/_shared/tinyfishRouter.ts` — TinyFish search and scrape routing; keys are always active after initialization from env vars

---

## 🎨 Theming / Color theme

The app ships a **Light / Dark / System** color theme, selectable from the Settings menu ("Color theme").

- **Persistence** — the choice is stored in `localStorage` under the `tecno.theme` key and restored on load.
- **System mode** — follows `prefers-color-scheme` and reacts live to OS-level changes.
- **No FOUC** — an inline pre-hydration script in `app/layout.tsx` applies the stored/system theme (adds/removes the `.dark` class on `<html>`) before first paint, so there is no flash of the wrong theme.
- **Tailwind v4 dark mode** — wired via `@custom-variant dark (&:where(.dark, .dark *))` in `app/globals.css`; dark overrides live under the `.dark` selector. The `<html>` element uses `suppressHydrationWarning`.
- **Implementation** — `src/context/ThemeContext.tsx` (`ThemeProvider` / `useTheme`, toggles `.dark` and persists the choice), consumed by `src/components/SettingsMenu.tsx`.

---

## 🌐 Languages

The UI is available in **English**, **Español** and **Tiếng Việt**.

- **Switching language** — Open the Settings menu and choose a language. The choice is persisted in `localStorage` under `tecno.language`. Static UI strings and region names come from the dictionaries in `src/i18n/dictionaries.ts`.
- **API `lang` parameter** — API routes accept `lang=en|es|vi` (default `en`). Unknown values fall back to `en`. Example: `GET /api/forecast?lang=vi`.
- **Translation is best-effort** — Web-searched content (factor explanations, solutions) is translated through the Kilo AI Gateway and cached. If translation fails or is unavailable, the English original is returned. Numeric values are preserved, and translations that change numbers are rejected.

## 🚀 How to Use

### Quick Start

1. Install the dependencies:

   ```bash
   npm install
   ```

2. Optionally copy the example environment file and fill in your API keys (see [Environment variables](#environment-variables) below):

   ```bash
   cp .env.example .env.local
   ```

3. Start the development server on <http://localhost:3000>:

   ```bash
   npm run dev
   ```

4. Use the **horizon slider** to select 1–10 years.
5. View results in the cards, table, and interactive chart.
6. Click **Refresh Data** to simulate live market updates.
7. Scroll to the **Key Factors** section — relevance updates automatically with the horizon.
8. Use the **Export** button in the navbar to download forecast data, or select a region in **Regional Intelligence** and use **Export region** to download its CSV table or Markdown report.

For a production build:

```bash
npm run build   # next build
npm start       # next start
```

### Scripts

| Command | Purpose |
| --- | --- |
| `npm run dev` | Start Next.js dev server |
| `npm run build` | Build for production (`next build`) |
| `npm start` | Serve the production build (`next start`) |
| `npm run typecheck` | Run `tsc --noEmit` for strict type checking |
| `npm test` | Run the unit suite with `tsx --test` (handlers, shared utilities, `src/lib`) |
| `npm run test:e2e` | Run the Playwright E2E tests in `e2e/` with `node --test` |

### Tests

Unit tests run on Node's built-in test runner via `tsx`:

```bash
npm test
```

The command expands to `tsx --test lib/api/handlers/__tests__/*.test.mjs lib/api/_shared/__tests__/*.test.mjs src/lib/__tests__/*.test.mjs`.

End-to-end tests use Playwright's programmatic Chromium API and live in `e2e/`. Start the app (the tests default to `http://localhost:3100`; override with `BASE_URL`), install Chromium once, then run them:

```bash
npx playwright install chromium
npm run dev -- -p 3100          # in another terminal
npm run test:e2e
```

`npm run test:e2e` expands to `node --test e2e/*.test.mjs`. It covers the region detail route: a valid continent renders its factors, analytics, and forecast chart with working PNG/CSV/Markdown downloads, while `/region/global` fetches the global scope data from `/api/dynamic-factors`, `/api/analytics`, and `/api/forecast?region=global` (no regional API calls).

### API endpoints

The backend runs as Next.js route handlers. The client calls these relative paths:

| Endpoint | Purpose |
| --- | --- |
| `/api/prices` | Live commodity spot prices (oil, electricity, water) via TinyFish search + batch scrape + Kilo extraction, with deterministic and static fallbacks |
| `/api/rates` | Exchange rates for currency conversion |
| `/api/analytics` | Global fuel-levy / electricity / water indices |
| `/api/regional-analytics?region=` | The same indices for one region |
| `/api/dynamic-factors` | The 8 curated global price factors (includes `aiCurated` flag; falls back to deterministic URL-backed factors when TinyFish/Kilo curation is unavailable) |
| `/api/regional-factors?region=` | ≤8 continent-relevant curated factors for one region (includes `aiCurated` flag) |
| `/api/solutions?region=` | Up to 3 AI-curated strategy recommendations — Kilo Gateway generates from the canonical factor window + fresh TinyFish-scraped evidence; data-driven fallbacks only when AI is unavailable |
| `/api/health` | Gateway/key availability plus real cache status |
| `/api/ai-forecast` | 11-year global forecast band |
| `/api/regional-forecast?region=` | 11-year region-specific forecast band |
| `/api/cron/curate-factors` | Nightly factor re-curation (Vercel cron, `0 2 * * *` UTC) |
| `/api/telemetry` | Active user tracking via periodic heartbeat; returns `activeUsers`, `hasActiveUsers`; IP extracted from `x-forwarded-for` header (tracking only — no longer gates AI services) |
| `/api/forecast` | Public, dashboard/BI-friendly forecast envelope (`version`, `bands`, `factors`, `sources`, `meta`) — see [Forecast API](#forecast-api-get-apiforecast) |
| `/api/alerts` | CRUD for price threshold alerts (anonymous `user_key` identity); lists alerts with their recent events |
| `/api/alerts/evaluate` | Evaluates a user's active alerts against the current forecast and fires in-app notifications |
| `/api/cron/evaluate-alerts` | Daily Vercel cron (`0 3 * * *` UTC) evaluating all active alerts |
| `CorrelationSection` (client-side) | Pearson-r correlation matrix (factors × commodities + per-region breakdown) computed in-browser from the forecast engine — see [Correlation Matrix](#-correlation-matrix) |

All factor producers and consumers share a single canonical cache key,
`dynamic-factors:{global|region}`, so the reasons shown in the UI are exactly
the reasons the solutions were generated from.

---

## 💱 Forecast API (`GET /api/forecast`)

Public, read-only endpoint for external dashboards, BI tools, and scripts. It wraps the
same forecast engine as the UI (`src/lib/model.ts` + live prices/factors) in a stable
envelope; implemented in `app/api/forecast/route.ts` with logic in
`lib/api/handlers/forecast.ts`.

### Query parameters

| Param | Values | Default | Notes |
| --- | --- | --- | --- |
| `region` | `global` \| `asia` \| `europe` \| `africa` \| `americas` \| `oceania` | `global` | Scope for regionalized bands/factors |
| `commodities` | comma-separated subset of `oil,electricity,water` | all three | e.g. `commodities=oil,water` |
| `horizon` | integer `1`–`10` | `10` | Forecast horizon in years |
| `format` | `json` \| `csv` | `json` | `csv` returns a flat band table (one row per commodity × year) |
| `fresh` | `1` \| `true` | cached | Bypass the short forecast cache and recompute |

Unknown/invalid values are rejected (see errors) rather than silently coerced, except
that an unrecognized `region` falls back to `global` for dashboard compatibility.

### Response envelope (JSON)

```jsonc
{
  "version": 1,                       // envelope version, also X-API-Version
  "region": "global",
  "horizon": 10,
  "generatedAt": "2026-11-20T00:00:00.000Z",
  "bands": {                          // per-commodity yearly bands
    "oil": { "unit": "USD/barrel", "points": [
      { "year": 2026, "avg": 104.86, "min": 82.1, "max": 131.4 }, /* … */ ] },
    "electricity": { "unit": "USD/MWh", "points": [ /* … */ ] },
    "water": { "unit": "USD/m³", "points": [ /* … */ ] }
  },
  "factors": [                        // curated drivers for the scope (may be [])
    { "id": "…", "name": "OPEC+ Production Cuts", "direction": "up",
      "magnitude": "high", "explanation": "With oil at $104.86/bbl, …",
      "source": "https://…" }
  ],
  "sources": [                        // distinct source URLs backing factors
    { "url": "https://…", "commodity": "oil" }
  ],
  "meta": { "cached": true, "aiCurated": true, "live": true }
}
```

`format=csv` returns the same bands as `text/csv` instead of JSON.

### Headers

| Header | Value |
| --- | --- |
| `Access-Control-Allow-Origin` | `*` (CORS enabled for dashboards/BI) |
| `Cache-Control` | `public, s-maxage=60, stale-while-revalidate=300` (short-lived; `fresh=1` bypasses) |
| `ETag` | quoted hash of the envelope body — send `If-None-Match` for `304 Not Modified` |
| `X-API-Version` | `1` |

### Errors & status codes

Errors use a consistent shape: `{ "error": { "code": "…", "message": "…" } }`.

| Status | `code` | Meaning |
| --- | --- | --- |
| `200` | — | Success (or `304` on matching `If-None-Match`) |
| `400` | `invalid_parameter` | Bad `commodities`, `horizon` out of 1–10, or unknown `format` |

### Examples

```bash
# Default global 10-year forecast (JSON)
curl 'https://lobotllc.vercel.app/api/forecast'

# One region, subset of commodities, fresh recompute
curl 'https://lobotllc.vercel.app/api/forecast?region=asia&commodities=oil,water&horizon=5&fresh=1'

# CSV for BI import
curl 'https://lobotllc.vercel.app/api/forecast?format=csv' -o forecast.csv

# Conditional request (ETag)
curl -H 'If-None-Match: <etag-from-previous-response>' -i \
  'https://lobotllc.vercel.app/api/forecast'
```

---

## ⚙️ Factor Curation Pipeline

The curation flow runs end-to-end whenever factors are requested (on-demand or via the Vercel cron). **Every explanation produced by the pipeline is now 1-3 meaningful sentences (max 400 chars total)**, with a strict enforcement that **every explanation MUST start with "With <commodity> at $<price>/<unit>, ..." or "<Commodity> <verb> ..." (e.g. "Brent crude rose ...")**. Anything else is rejected as "missing commodity+price start". The pipeline now:

1. **TinyFish Search** — A broad search query (with recency constraints) hits `api.search.tinyfish.ai` to gather candidate source URLs.
2. **Reputable + Recent Filter** — Results are filtered to reputable hosts and recent content. If that filter removes everything, curation retries with all recent results.
3. **Known-URL Fallback** — If search returns zero candidates after the reputable + recent filters (and after the retry with all recent results), curation falls back to scraping a list of `KNOWN_REPUTABLE_URLS` (IEA World Energy Outlook, OPEC, EIA, UN-Water, WRI, IRENA) directly via TinyFish fetch, then builds deterministic factors from whatever was scraped.
4. **TinyFish Scrape** — Each candidate URL is scraped via `api.fetch.tinyfish.ai`, with a short `purpose` statement so TinyFish tailors extraction to the price-relevance goal. Full article text is preserved for use in deterministic fallbacks when AI curation is unavailable.
5. **Kilo Gateway JSON Curation** — The scraped content is sent to Kilo Gateway (`api.kilo.ai/api/gateway`, OpenAI-compatible) with a `json_object` response request. The shared `safeParseJson` helper tolerates markdown code fences and surrounding prose. The system prompts include few-shot GOOD/BAD explanation examples that demonstrate concrete price drivers (supply changes, policy decisions, infrastructure events) — demand/forecast projections are explicitly excluded from GOOD examples.
6. **Server-side Explanation Sanitization** — The `sanitizeExplanation` function strips embedded URLs/markdown links, strips markdown headers (`###`, `####`), strips a leading bullet/list marker (`- `, `• `, `* `, `– `, `— `) so a pasted article bullet never reaches the UI, collapses whitespace, and enforces **up to 3 meaningful sentences** by cutting at sentence boundaries (if the cut is at least 30 chars from the start, avoiding abbreviations like "U.S."). If no sentence boundary is found (e.g., table-of-contents text), it truncates at a word boundary to **400 chars** and appends an ellipsis. **NEW: it also splits scraped list-style text on the middle-dot separator (`·`) and keeps only the first meaningful prose segment, and removes trailing truncated fragments (e.g. "... petroleum products. E" → "... petroleum products.")**. Explanations are sanitized server-side as defense-in-depth against model output that ignores prompt instructions.
7. **Explanation Quality Validation & Repair** — `validateExplanationQuality` checks format first (bullet starters, static "fallback factor maintained" placeholders, page chrome patterns like `#### Cite report`/`Share this report`/`Licence: CC BY 4.0`/`Report options`/`Download`, table-of-contents markers like "Chapters"/"Feature article"/"Archive", and a focused raw-article opener blacklist covering publication names, regional prefixes, modal verbs, demonstrative pronouns, prepositional openers, pronoun openers, adverb/conjunction openers, transitional phrases, question openers, and fragment starters like "demand " / "supply " — overly aggressive starters like "the ", "world ", "global " were removed to allow valid full-paragraph sentences), then length (>400 chars = too long, <50 chars = too short), then sentence-count enforcement (**1-3 sentences; rejects >3 sentences**). **NEW: Body-content check** — after the commodity+price opening, the explanation body must NOT contain generic forecast/meta-analysis text. The rejection list now includes projection language such as "forecast/projected/expected/anticipated/poised/set to (grow|fall|rise|decline|increase|decrease|expand|contract)", "estimates/outlook (sees|projects|forecasts) demand/supply/consumption/production", and "demand/consumption is (projected|expected|anticipated|poised|set) to" — these are generic demand forecasts, not concrete price drivers. **NEW: Generic scraped-fragment patterns** — phrases like "tight supply forecast", "recent prices are within expected ranges", "margins weakened almost everywhere", and "gas market in Q2 2026" are rejected as non-price-driver text. **NEW: Trailing-fragment rejection** — explanations ending with a single letter or short partial word after a period (e.g., "... products. E", "... gas co", "... cheaper") are flagged as "truncated trailing fragment" and repaired/dropped. Format checks run **before** the length check so a long bullet-pasted article is correctly classified as "starts with bullet point" and repaired. Failed explanations trigger `reSummarizeExplanation`, a second-pass Kilo summarization repair round that enforces **1-3 meaningful sentences under 400 chars** with a "With [commodity] at $[price]/[unit]..." opening; the repair prompt now explicitly forbids mere event descriptions, truncated fragments, middle-dot list glue, and requires a concrete price driver (supply change, demand change, outage, policy/sanctions, inventory change). Factors that still fail quality after repair are **rejected entirely**. Static fallback factors ("Static … fallback factor maintained when live AI curation is unavailable") are **auto-removed** rather than repaired.
8. **Factor Name Derivation from Explanations** — `normalizeFactor` detects publication-like names (report/outlook titles, agency names such as "World Oil Outlook", "Monthly Oil Market Report", "IEA", "OPEC") using `PUBLICATION_NAME_PATTERNS` and replaces them with a concise name derived from the explanation via `deriveFactorNameFromExplanation`. This function strips the "with [commodity] at $[price]/[unit]," preamble, takes the leading clause up to the first comma/semicolon, title-cases tokens while preserving acronyms (OPEC+, IEA) and units (mb/d, MWh), and truncates to ~80 chars. **NEW: All factor titles (model-provided, deterministic fallback, and cached) are now also sanitized by `sanitizeFactorTitle` — strips grounding preamble, publication prefixes, page chrome/@ticker tags, splits CamelCase glue, title-cases with acronym/unit preservation, caps at 100 chars, and trims dangling tail words so titles never end mid-word or on fragments like "…Entering A".** The Kilo curation system prompts (global + regional) now also instruct the model to return a concise 2–8 word `name` (never a full sentence, no preamble/URLs/@ticker tags/page chrome). The result: factor cards show meaningful driver names like "OPEC+ Extends Voluntary Production Cuts" instead of "OPEC Monthly Oil Market Report".
9. **Deterministic Fallback with Clean Source Selection & Clause Quality Check** — When AI curation fails (invalid JSON, empty results, or all factors rejected), `buildFactorsFromCandidates` builds URL-backed factors. It prefers the **search snippet** when it is a clean, substantive sentence summary (>=50 chars, sentence-ending punctuation, not page chrome such as markdown headers/licence text), falling back to full scraped text only when the snippet is missing or fragmentary. **NEW: `clauseQualityCheck()`** validates the clause after the "With <commodity> at $<price>/<unit>, " prefix. It rejects clauses that start with "the global ", "the world ", "is forecast", "are forecast", "is on track", "are on track", "the report provides", "the study examines", "this analysis", "the analysis", **or any bare projection openers like "demand is projected to", "supply is expected to", "consumption is anticipated to", "production is poised to"**, or contain "key developments", "impacting", "as well as", "according to", **"projected to", "expected to", "anticipated to", "poised to", "set to", "estimated to", "forecasts that", "estimates that", "outlook sees", "outlook projects", "outlook forecasts"**, or are bare numbers/units ("1.4 mb/d"). **NEW: generic scraped-fragment patterns** — "tight supply forecast", "recent prices are within expected ranges", "margins weakened almost everywhere" are also rejected at the clause level. Failing clauses trigger re-extraction from full scraped text; if that fails, the candidate is skipped. **NEW: Deterministic factors are de-duplicated** — identical grounded explanations from different candidates are skipped so each factor has distinct trailing content. These factors still pass through `validateAndRepairWindow` for final quality enforcement.
10. **Server-side Grounding** — Live oil/electricity/water spot prices (from `getScopePriceDefaults`, the same numbers shown on the dashboard) are injected into the curation prompt and attached to every factor as server-side `grounding`. The model cannot fabricate these.
11. **Rolling Window Merge** — Curated factors are stored under the canonical `dynamic-factors:{scope}` cache key (in-memory + optional Upstash Redis) with a `FactorWindow` shape (`{ factors, aiCurated, updatedAt }`). On each request, a fresh window is served if available; otherwise re-curation runs.
12. **Final Validation + Repair (Last Line of Defense)** — Before any factors reach the UI, `/api/dynamic-factors` and `/api/regional-factors` run `validateAndRepairWindow` on the complete factor array from every source (cache, fresh curation, deterministic fallback, error fallback). Any factor whose explanation fails `validateExplanationQuality` is repaired with `reSummarizeExplanation` (a second-pass Kilo summarization); static fallback factors are **auto-removed entirely**. If repair still fails for non-static explanations, the explanation is sanitized and re-validated; if it still fails (including the mandatory commodity+price opening), the factor is **dropped entirely** — no generic placeholder is used. No bad explanation ever reaches the UI.
13. **Cache Write-Back** — Repaired factors from the cached path are written back to the cache (`writeFactorWindow`) so stale bad factors are not re-served on subsequent requests within the freshness window.
14. **UI Consumption** — The UI consumes factors through `/api/dynamic-factors` (and `/api/regional-factors?region=`), reads the `aiCurated` flag to know whether factors are live or deterministic fallbacks, and renders each card with its grounding prices and clickable source URL. Factor explanations display up to 400 characters with a "Show more" toggle for full text. **NEW: Client-side loading states** — while factors are being fetched, skeleton loaders are shown; when the API returns an empty array after a successful fetch, a "No factors available" message is displayed instead of silently falling back to static publication-name factors. The `factorsLoaded` flag distinguishes "no data yet" from "API confirmed no live factors". **CRITICAL: The AI-Curated sections (both global and regional) now ONLY render factors that have a genuine fetched source URL (http/https). They NEVER fall back to the hard-coded `FACTORS` / `REGIONAL_FACTORS` arrays from `src/lib/model.ts` — those arrays are retained only as internal fallbacks for the forecast engine, not for display in the "AI-Curated" sections.**

**Regional scopes (asia / europe / africa / americas / oceania): geo-targeted search + continent-relevance filter.** For regional scopes the pipeline modifies the search/filter steps as follows; the global scope is unchanged (no `location`, no region domains, no regional prompt):

- **Geo-targeted TinyFish search** — search options add `location` (ISO 3166-1 alpha-2 geo-bias from `REGION_SEARCH_META` in `lib/api/_shared/regions.ts`: `SG` asia, `GB` europe, `NG` africa, `US` americas, `AU` oceania), a region-tailored `purpose` ("Find recent URLs whose content is relevant to …"), `include_domains` widened with the region's reputable hosts (`meta.domains` merged with `FACTOR_SEARCH_DOMAINS`), and `recency_minutes: 10080` (7 days). The unrestricted retry pass keeps `location` + `purpose` but drops the domain restriction.
- **Continent-relevance filter (before scraping)** — after search results are assembled (domain-restricted pass or unrestricted retry), `filterContinentRelevant()` keeps only candidates whose title/snippet/URL match `isContinentRelevant()` (case-insensitive keyword matching with non-alphanumeric word boundaries over `REGION_SEARCH_META.relevanceKeywords` — "eu" matches "EU ETS" but not "eucalyptus"). If no candidate matches, the pipeline logs a warning and uses the unfiltered list, so it is never starved of candidates. The regional scrape `purpose` additionally demands content relevant to the region, and `SYSTEM_PROMPT_REGIONAL` mandates that every reason be derived from the supplied continent-relevant URLs.

**At-most-8 cap (all scopes).** `toFactorsPayload` slices every factor window to `FACTOR_COUNT = 8` before it reaches a route (this also caps stale cached windows), the regional Kilo prompt mandates "AT MOST EIGHT factors", and the UI defensively caps rendered cards at `MAX_AI_FACTORS = 8` in `src/components/RegionalEvaluation.tsx` and `app/region/[regionId]/page.tsx` — so each continent's AI Factors section shows at most 8 dynamic reasons.

**Mandatory commodity+price opening check:** Every factor explanation must start with either:
- `"With <commodity> at $<price>/<unit>, ..."` (e.g., `"With oil at $104.86/bbl, OPEC+ members have agreed to extend voluntary production cuts..."`) 
- `"<Commodity> <verb> ..."` (e.g., `"Brent crude rose ..."`)

Any explanation that fails this check is rejected as "missing commodity+price start" and the factor is **removed entirely** (not shown with a generic placeholder).

The `aiCurated` flag on each API response tells the UI whether factors are live AI-curated or deterministic URL-backed fallbacks, and each scrape carries a short `purpose` statement so TinyFish tailors extraction to the price-relevance goal.

**Timeouts & Limits:** The global and regional factor routes are configured with `maxDuration = 60` seconds in their route handlers (matching `vercel.json`), and the internal abort signals are set to 58 seconds to allow the full pipeline (TinyFish search + scrape + Kilo inference) to complete before the platform timeout. The regional route previously used a 25s abort which was too short for the full pipeline; this has been increased to 58s to match the global route.

**Factor Curation Validation (lib/api/handlers/factor-analysis.ts):** Every explanation produced by the pipeline is validated to be **1–3 complete sentences ≤400 chars** and must open with `With <commodity> at $<price>/<unit>,` (e.g. `With oil at $104.86/bbl, OPEC+ members have agreed to extend voluntary production cuts…`) or `<Commodity> <verb> …` (e.g. `Brent crude rose …`). Raw page chrome / tweet tickers / mid-sentence fragments are rejected. Titles derive cleanly from explanations — `deriveFactorNameFromExplanation` strips the grounding preamble, takes the leading clause up to the first comma/semicolon, title-cases tokens while preserving acronyms (OPEC+, IEA) and units (mb/d, MWh), and truncates to ~80 chars — so units with spaces (e.g. "USD per barrel") render correctly. Client-side truncation in `src/components/{FactorsSection,RegionalEvaluation}.tsx` is sentence-boundary aware via `src/lib/truncate.ts` (`truncateAtSentence`), cutting at the last `.`, `!`, or `?` within the limit and never mid-word.

**NEW: Invalid Factor Title Rejection** — Factor titles are now validated to ensure they describe a concrete price-driver reason, not an article header or metadata fragment. The new `isInvalidFactorTitle()` check rejects titles such as `"Breaking News"`, `"Historically"`, `"News"`, `"Update"`, `"Alert"`, single-word titles that aren't acronyms, and other single adverb/header-style fragments. When a factor's title fails this check:
- The pipeline attempts to derive a valid title from the factor's explanation (the actual price-driver content).
- If no valid title can be derived, the factor is **dropped entirely** rather than surfacing a non-reason title to the UI.

This applies at all entry points: `normalizeFactor` (model-curated factors), `sanitizeFactorTitle` (shared title sanitization used by `validateAndRepairWindow`), and `buildFactorsFromCandidates` (deterministic URL-backed factors). The result is that factor cards in the "Key Factors & Drivers" (global) and "Regional Intelligence" (continental) sections always show a valid reason title like "OPEC+ Production Cuts" or "Drought-Driven Water Scarcity" — never "Breaking News" or "Historically".

---

## 💡 Solutions Generation Pipeline (Kilo Gateway + TinyFish)

The "3 actionable strategies" are **never hard-coded**. They are generated on-demand by Kilo Gateway (OpenAI-compatible inference) using the same canonical factor window the UI displays, plus fresh web evidence scraped via TinyFish.

**Pipeline:**

1. **Canonical Factor Window** — Reads the exact 8 factors (with grounding prices, source URLs, direction/magnitude) from the in-memory/Upstash cache key `dynamic-factors:{scope}` (same as `/api/dynamic-factors` and `/api/regional-factors`).
2. **Market Analytics** — Retrieves fuel levy, electricity tariff, and water scarcity indices for the scope/region (`getGlobalAnalytics` / `getRegionalAnalytics`).
3. **Fresh Web Evidence (TinyFish Scraped)** —
   - Runs 3 targeted search queries per scope (oil, electricity, water) with recency constraints.
   - De-duplicates candidate URLs across queries.
   - **Batch-scrapes the top 8 URLs** via `tinyfishScrapeBatch` (markdown format, `ttl: 0` for live fetches) with a `purpose` statement tailored to extracting price drivers and strategic context.
4. **Kilo Gateway Inference** — Sends a single prompt containing the analytics, all 8 factors (with explanations, grounding, sources), scope, and the scraped article content to `api.kilo.ai/api/gateway`. The system prompt (`SOLUTION_PROMPT`) instructs the model to produce exactly 3 differentiated strategies targeting: (1) operational resilience, (2) cost optimization, (3) strategic positioning.
5. **Validation & Caching** — Parsed JSON is validated (`buildSolution`), cached under `solutions:{scope}` (TTL 60s), and returned with `aiCurated: true`. If Kilo fails, a **data-driven fallback** (`buildFallbackSolutions`) derives 3 strategies from the highest-importance factors in the current factor window — still grounded in live dashboard data, never static templates.
6. **Real-Time Regeneration** — The frontend tracks a `factorSignature` (scope + factor IDs + `updatedAt`). Whenever the active scope's factor window changes identity, the client immediately calls `/api/solutions?force=true` to regenerate strategies matching the new reasons. This ensures the 3 strategies are always synchronized with the factors displayed in the UI.

**Key guarantees:**
- Strategies cite real TinyFish-fetched source URLs (included in `sources` field on AI-curated solutions).
- Solutions reference specific factor IDs via `relatedFactors` for traceability.
- Fallback strategies are derived from the **actual current factors** (sorted by importance, magnitude, and direction) — not from hard-coded templates.
- The `aiCurated` flag on the response tells the UI whether solutions are live Kilo-generated or data-driven fallbacks.

---

## ⚡ Parallel Execution & Performance Optimization

The factor curation and fetching architecture has been optimized for parallelism at multiple levels:

### 1. Client-Side Parallel Fetching (Frontend)
The `app/page.tsx` polling logic now fires **all six scope requests simultaneously** (1 global + 5 regional) using `Promise.all`, eliminating the previous 8-second stagger between regions. This reduces the full factor refresh latency from ~40+ seconds (sequential) to the duration of the slowest single request.

```tsx
// Before: Sequential with 8s gaps
global → wait → asia → wait 8s → europe → wait 8s → ...

// After: Parallel Promise.all
const [globalRes, ...regionalResults] = await Promise.all([
  fetch("/api/dynamic-factors"),
  ...EVAL_REGIONS.map(r => fetch(`/api/regional-factors?region=${r.id}`))
]);
```

Each scope maintains its own `factorsLoaded` state, so the UI shows skeleton loaders per region and updates cards incrementally as responses arrive.

### 2. Server-Side Parallelism Within Each Scope
Each `/api/dynamic-factors` and `/api/regional-factors` invocation runs its pipeline with maximum internal parallelism:

- **TinyFish Search**: 3 queries (oil, electricity, water) run in parallel via `Promise.all`
- **TinyFish Scrape**: Up to 10 candidate URLs (reduced from 15) scraped in parallel
- **Kilo Inference**: Single primary call; retry on failure
- **Re-summarization**: Multiple failing factors are repaired in parallel using `Promise.allSettled` (both in `runFactorAnalysis` normalization loop and in `validateAndRepairWindow`), replacing the previous sequential per-factor await pattern

### 3. Eliminated Duplicate Repair Passes
The route handlers (`dynamic-factors.ts`, `regional-factors.ts`) previously called `validateAndRepairWindow` **after** `runFactorAnalysis` returned, duplicating all quality checks and re-summarization work. This has been removed — `runFactorAnalysis` now returns fully validated, repaired factors directly, and the handlers trust that result.

### 4. Reduced Scrape Fan-Out
Maximum candidates per scope reduced from 15 to 10, cutting TinyFish scrape calls by 33% and reducing the slowest-scrape bottleneck.

### 5. Graceful Partial Failures
`Promise.allSettled` is used for parallel re-summarization so one factor's failure doesn't block others. Failed repairs fall back to server-side sanitization; only truly unrecoverable factors are dropped.

### 6. Cache Freshness & Staggering
- `FACTORS_CACHE_MS = 60s` (freshness gate) — shorter than poll interval to keep data fresh
- `FACTORS_POLL_MS = 120s` — client polls every 2 minutes
- Cron job runs daily at 02:00 UTC with 300s `maxDuration` for full pre-warming

---

## 💹 Live Prices Pipeline (Search → Batch Scrape → Extract)

**Problem:** The live commodity prices pipeline previously used only TinyFish **search snippets**, which are usually news headlines without a price figure. "Re-fetch Live" always fell back to static benchmark defaults and never surfaced a real live price or a proper source URL.

**Flow:**

1. 3 parallel TinyFish searches (oil, electricity, water) with price-targeted queries and a `purpose` statement.
2. For each commodity, collect up to 5 candidate URLs from search results (reputable hosts first via `isReputableSource`, then any other), de-duplicated.
3. If search returns no usable URLs, fall back to `KNOWN_PRICE_URLS` (known stable price pages): oil → tradingeconomics.com, economies.com, fueldataportal.com, worldoilmonitor.com; electricity → electricity-spot.com, euroenergy.live, euenergy.live; water → globalwaterintel.com (Global Water Tariff Survey 2026), World Bank data360.
4. `tinyfishRouter.tinyfishScrapeBatch(urls, signal, { purpose })` batch-scrapes up to 10 URLs per request via `api.fetch.tinyfish.ai` (per-URL isolation; one failure doesn't fail the batch). The 3 commodity batches run in parallel.
5. Kilo Gateway (`kiloRouter.kiloInfer`) extracts the price from the scraped page text + search snippets and returns strict JSON with price/unit/source/confidence (confidence ≥ 50, price > 0). EUR prices are converted to USD (1 EUR = 1.08 USD) and the original currency noted in the unit string.
6. If Kilo fails/incomplete: deterministic `extractPriceFromText` regex runs on scraped page text first, then on snippets; the URL where the price was found becomes the `source`.
7. If still incomplete: existing static benchmark defaults (`getScopePriceDefaults`) are served with `isLive: false` (unchanged behaviour).

**`tinyfishScrapeBatch`** (new method in `lib/api/_shared/tinyfishRouter.ts`): batch of up to 10 URLs/request, per-URL isolation, 15s fetch timeout, cache-aware (`tinyfish:scrape:{url}`, `SCRAPE_CACHE_MS` TTL), reuses key rotation/3-retry/backoff. The single-URL `tinyfishScrape` used by factor analysis stays at 10s.

**Timeouts:** internal abort in `resolvePrices` increased 25s → 55s. Vercel `maxDuration` for `app/api/prices/route.ts` increased 60s → 120s.

**Three-tier degradation:** Kilo extraction → deterministic regex (scraped text then snippets) → static benchmark defaults.

---

## 🚀 TinyFish Performance Optimizations

**Problem:** Factor curation was slow and often timed out because TinyFish search and scrape calls were using overly generous timeouts (15s each), scraping too many candidate URLs (10), and sending large prompt payloads (8000 chars per source). This caused the 58s internal abort to trigger before live factors could be returned, resulting in stale/fallback data shown to users.

**Solutions implemented:**

1. **Reduced TinyFish timeouts** (`lib/api/_shared/tinyfishRouter.ts`):
   - Search: 15s → 10s (matches TinyFish recommended 10s timeout; typical latency 1-3s)
   - Scrape: 15s → 10s (typical 1-20s; 10s covers p90+ cases)
   - Retries: 3 attempts with exponential backoff

2. **Added `recency_minutes` parameter** to search requests (default 7 days = 10080 minutes):
   - Filters results to recent content at the API level
   - Reduces irrelevant/old results that waste scrape budget
   - Improves relevance of first-page results

3. **Reduced candidate fan-out** from 10 → 8 URLs per scope:
   - Fewer parallel scrapes = less resource contention
   - Faster aggregate scrape completion
   - Still provides enough diversity for curation

4. **Reduced prompt payload sizes** (`factor-analysis.ts`):
   - Snippet: 2500 → 1500 chars
   - Full text: 8000 → 5000 chars
   - Cuts Kilo inference input tokens ~40%, reducing latency and cost

5. **Increased platform timeout** (`vercel.json`):
   - `dynamic-factors` / `regional-factors`: 60s → 120s `maxDuration`
   - Internal abort adjusted: 58s → 55s (5s buffer for response serialization)
   - Cron job remains at 300s for full pre-warming

**Expected impact:**
- Search phase: 3 queries × 10s (parallel) = ~10s (was ~15s)
- Scrape phase: 8 URLs × 10s (parallel) = ~10s (was ~15s)
- Kilo inference: ~20s (unchanged, but smaller prompt may be faster)
- Validation/repair: ~5s
- **Total: ~45s with 10s buffer** (was ~55s with 3s buffer)

---

## ✂️ Word-Boundary Truncation Fix

**Bug fixed:** Factor explanations were being truncated at exactly 400 characters using a hard `slice(0, 400)`, which split words mid-word and produced broken fragments like `"...incomes and infl"` and `"...cost-competi"` instead of complete words. This made explanations look like extraction errors rather than intentional summaries.

**Solution:** All truncation paths now use shared `truncateAtWordBoundary` / `truncateAtSentenceBoundary` utilities (`lib/api/_shared/textUtils.ts`) that:

- Prefer cutting at the last **sentence boundary** (`.`, `!`, `?` followed by space or end-of-text) within the limit.
- Fall back to the last **word boundary** (space) when no sentence boundary exists.
- **Never cut mid-word** — if the 400th character falls inside a word, the cut retreats to the previous space.
- Append an ellipsis (`…`) only when actual truncation occurs — full text that fits is returned verbatim.
- Behave identically on the server (sanitization, grounding, re-summarization) and the client (UI "Show more" toggle).

**Files updated:**

- `lib/api/_shared/textUtils.ts` — **NEW** shared utilities with comprehensive JSDoc and examples.
- `lib/api/handlers/factor-analysis.ts` — `sanitizeExplanation`, `truncateToSentenceBoundary`, `deriveFactorNameFromExplanation`, `applyGrounding`, and the `normalizeFactor` return object (id/name/category now word-boundary safe at 80/160/80 chars).
- `src/components/FactorsSection.tsx` — client-side truncation now word-boundary safe.
- `src/components/RegionalEvaluation.tsx` — client-side truncation now word-boundary safe.

**Note:** The bug also affected factor **names** (not just explanations). `normalizeFactor` previously did `name.slice(0, 160)` on the raw model name, which could split a long explanation-style name mid-word. Both the name fallback path (`buildFactorsFromCandidates`) and the `normalizeFactor` return object now use `truncateAtWordBoundary` with an empty ellipsis (names are silently truncated, never marked with `…`).

---

## ✂️ Factor Title Truncation Fix

**Bug fixed:** Factor card titles (`factor.name`) were previously cut off mid-sentence or carried junk from scraped articles, e.g.:

- "Oil prices fell slightly in Asian trade on Wednesday as fears of a looming supply glut persisted, although persistent tensions in the Middle East limited"
- "Investing.com -- Sub-saharan Africa's Major Energy Exporters Are Entering A"
- "With oil at $104.86/USD per barrel, in this article @LCO27J @LCO27F Oil prices fell on Tuesday ... recovering MiddleNew"

**Solution:** A new internal `sanitizeFactorTitle(rawName, explanation)` helper in `lib/api/handlers/factor-analysis.ts` now cleans every factor title:

- Strips the grounding preamble (`"With <commodity> at $<price>/<unit>,"`)
- Strips leading publication/site prefixes (`"Investing.com --"`, `"Reuters"`, `"Bloomberg"`, etc.)
- Removes inline page chrome / navigation / `@ticker` tags (`"in this article"`, `"@LCO27J"`, `"Skip to content"`, `"Share this report"`, etc.)
- Splits accidental CamelCase glue (`"MiddleNew"` → `"Middle New"`)
- Takes the leading clause, title-cases tokens (preserving acronyms like `OPEC+/IEA` and units like `mb/d`), caps at 100 chars, and trims dangling tail words (articles/prepositions/conjunctions/auxiliaries/participles) so a title never ends mid-word or on a dangling fragment like "…Entering A" or "…limited"

**Applied in three call sites:**

1. `normalizeFactor` — sanitizes model-provided names
2. `buildFactorsFromCandidates` — sanitizes deterministic fallback titles
3. `validateAndRepairWindow` — repairs cached/already-stored factors so stale bad titles are fixed on next serve

**Prompt updates:** The Kilo curation system prompts (global + regional) now also instruct the model to return a concise 2–8 word `name` (never a full sentence, no preamble/URLs/`@ticker` tags/page chrome).

**Follow-up fixes (2026-11-19):**

- **`sanitizeExplanation` JSDoc corrected.** The old doc claimed it "Enforces ONE sentence", but the implementation truncates via sentence/word-boundary-aware logic within a ~400 char budget and does not enforce a sentence count; the sentence-count cap lives in `validateExplanationQuality`. The doc now states this accurately, and the inline comment was updated accordingly.
- **`filterStaticFallbacks` JSDoc corrected.** It previously (incorrectly) described `validateAndRepairWindow`; it now correctly describes itself as the filter for deterministic static fallback factors. `validateAndRepairWindow` received its own JSDoc.

---

## 📊 Key Factors & Drivers UI

Each factor card in the UI shows:

- **Factor name** (derived from the curated explanation, not the publication title) and **explanation** (reason summarized from TinyFish-fetched content, not hard-coded).
- **Impact direction & magnitude** (↑/↓ with High/Medium/Low).
- **Grounding prices** — the current oil/electricity/water spot prices (from `getScopePriceDefaults`) that the model evaluated its reasons against, displayed alongside the reason so every statement is supported by the numbers shown on the dashboard.
- **Full clickable source URL** — a link to the exact TinyFish-fetched page the model analyzed. Never a bare publication name.

The same pattern applies to the regional factors view: each regional card carries the same grounding and a real clickable source URL.

---

## 📐 Correlation Matrix

The **Correlation Matrix** quantifies how strongly each price factor drives each commodity — Pearson's *r* between two time series over the selected horizon (1–10 years):

- **Price series** — the `avg` band from `generateForecast` (`src/lib/model.ts`) per commodity × year.
- **Factor contribution series** — `drift × (t/10) × regionWeight` per factor × year, where `regionWeight` is `0.35` when the region is outside the factor's `regions` scope (matching the `generateForecast` drift dampening) and `1` otherwise.

The UI renders a **heatmap grid (factors × commodities)**:

- Single-click a factor cell to select it and reveal per-region detail; click any cell number (oil/electricity/water) to show per-region correlation via that commodity; double-click to open the region detail page — `/region/global` when in global scope, otherwise `/region/<continent>` (never `/region/americas` by default).
- Each region row supports **region click-through** (jumps to that region's intelligence view).
- A cell is **`null`** (shown as neutral/empty) when the factor has no exposure to the commodity (`drift` missing/zero) or either series has zero variance.

**Implementation** (client-side only — no `/api/correlations` endpoint; a future
server route could precompute the matrix, but none exists yet):

- `src/lib/correlation.ts` — pure correlation math (Pearson *r*, series builders, `null`-on-no-exposure/zero-variance rules).
- `src/components/CorrelationSection.tsx` — heatmap grid + per-region breakdown + continent-safe click-through.

The methodology is also surfaced in-product: the **"Reason–price correlation"** card in the *About the model* section (`src/components/AboutSection.tsx`) explains how each websearch-fetched reason is turned into a contribution series and correlated against the live-anchored forecast path, and how the live spot prices from the **Live global feed** ground both series.

**Bug fix — TinyFish factors showed `n/a` everywhere.** TinyFish-curated factors ship
with `drift: {}` (see `lib/api/handlers/factor-analysis.ts`), so the contribution
series was constant zero, variance was zero, and Pearson *r* was `null` — every
factor × commodity cell rendered `n/a`. `derivedDrift()` in
`src/lib/correlation.ts` now derives a comparable drift from the factor's own
signal when explicit drift is missing: `direction` (`up`/`down` → sign),
`magnitude` (`High`/`Medium`/`Low` → `0.02`/`0.012`/`0.006`), and
`importanceScore` (scaled into `0…1`).

**Energy–water nexus transmission** — TinyFish factors frequently declare only
one commodity (e.g. oil-only factors show strong oil correlations but `n/a`
for electricity and water). Because oil shocks flow into electricity via
gas-fired dispatch and into water via energy-intensive desalination/conveyance,
`derivedDrift()` now transmits the factor's signal to undeclared commodities at
reduced nexus strength instead of returning 0. Factors with `mixed` direction or
no declared commodity still report `null`. `pearson()` also rejects
non-finite inputs instead of returning `NaN`.

**Dark-mode text color fix** — The Correlation matrix had several dark-mode contrast bugs because the dark palette in `app/globals.css` is inverted: dark shades map to light colors and vice versa (e.g. `--color-slate-200` = `#1e293b`, a dark navy). All affected text now uses a bright dark-mode color:

1. **Strong-correlation cell numbers** (`|r| > 0.5`) previously hardcoded text color to `#0b1220`, which became nearly invisible on dark-mode backgrounds. The cell text now uses the `--color-corr-text` CSS custom property (defined in `app/globals.css` under both `@theme` light defaults and `.dark` overrides), which resolves to dark text (`#0b1220`) in light mode and light text (`#f8fafc`) in dark mode for guaranteed contrast.

2. **Factor names** (the "dynamic reasons" in the left column) used `dark:text-slate-200` (`#1e293b`), giving only ~1.3:1 contrast on the `#0a1122` panel — nearly invisible. The factor name now uses `dark:text-slate-100` (`#f1f5f9`, near-white), matching the app-wide convention used for body text everywhere else.

3. **Column headers** ("Factor", "Oil", "Electricity", "Water") used `dark:text-slate-400` (`#475569`, ~2.8:1 — fails WCAG AA). Now `dark:text-slate-600` (`#94a3b8`, ~8:1).

4. **Region names** in the per-region breakdown used `dark:text-slate-300` (`#334155`, ~2.0:1 — invisible). Now `dark:text-slate-600` (`#94a3b8`, ~8:1).

5. **Empty-state message** (no factors / horizon < 2) used `dark:text-slate-400` (`#475569`, ~2.8:1). Now `dark:text-slate-600` (`#94a3b8`, ~8:1).

---

## 🔄 Static Fallback Behavior

When live curation is unavailable — TinyFish search/scrape fails, Kilo Gateway is down, or all retries are exhausted — the system **auto-removes** any static fallback factors (those with the generic "Static … fallback factor maintained when live AI curation is unavailable" explanation) in **all code paths**: during curation (`runFactorAnalysis`), during final validation (`validateAndRepairWindow`), and in API error handlers (`dynamic-factors.ts`, `regional-factors.ts`). The `validateAndRepairWindow` function removes static fallback factors entirely and does **not** substitute them with generic placeholders — factors whose explanations cannot be repaired into a valid commodity+price sentence are **dropped entirely** and not shown.

**NEW: Client-side loading & empty states** — The UI now tracks `factorsLoaded` flags (per scope) that distinguish three states:
- **Loading** (first fetch in progress): skeleton cards shown
- **Loaded with factors**: live URL-backed factors displayed
- **Loaded, empty array**: "No factors available" message shown (not static fallbacks)

The client only falls back to the static `FACTORS` / `REGIONAL_FACTORS` arrays defined in `src/lib/model.ts` when **no URL-backed factors exist AND the API has confirmed this by returning an empty array after a successful fetch**. These static factors contain **publication-name sources** (e.g., "IEA World Energy Outlook") rather than clickable URLs, and the `aiCurated` flag is set to `false`. The production goal is to eliminate this fallback by ensuring live curation succeeds reliably.

**Strict rule:** every factor reason (explanation) MUST open with the commodity + current price construct — `"With <commodity> at $<price>/<unit>, ..."` or `"<Commodity> <verb> ..."` (e.g. "Brent crude rose ..."). Factors whose explanations cannot be repaired into a valid commodity+price sentence are **removed entirely** by `validateAndRepairWindow` (and `reSummarizeExplanation` returns `null` when its output still fails quality), so the UI only ever shows valid reasons. Raw article extractions / fragments (e.g. "is forecast to fall ...") are dropped, never surfaced.

---

## 🔔 Price Threshold Alerts

Users can create alerts that fire when a commodity price **rises above** or **drops below** a threshold, scoped to a commodity (oil / electricity / water), a region (global or one of the five continents), and a forecast year range (1–10 years from now).

**How it works:**

- **Alert definition** — Each alert combines `commodity` + `region` + `direction` (`above` / `below`) + `threshold` + a `year_from`–`year_to` range. A user creates alerts from the **Alerts panel** on the homepage (`src/components/AlertsPanel.tsx`), driven by the `useAlerts` hook (`src/hook/useAlerts.ts`).
- **Anonymous identity** — Real auth is not required: the client generates an anonymous `user_key` (localStorage `tecno.user_key`, via `src/lib/alerts/userKey.ts`). Supabase RLS policies scope every row to that `user_key`.
- **Evaluation** — Alert evaluation is piggybacked on the existing 2-minute forecast poll (client calls `/api/alerts/evaluate` with its `user_key`), and additionally runs server-side daily via the Vercel cron `/api/cron/evaluate-alerts` (Vercel Hobby accounts are limited to once-daily cron jobs; Pro unlocks sub-daily). Triggered alerts are deduplicated — max one event per alert per 6 hours.
- **Notification channels** — `in_app` alerts appear as notifications in the Alerts panel. Email delivery was previously handled via Resend; the email channel has been removed, and only in-app notifications are supported now.
- **Persistence** — Supabase tables `price_alerts` and `alert_events` (schema in `supabase/schema.sql`) with **row-level security** keyed on `user_key`. The server uses `@supabase/ssr` (`lib/supabase/server.ts`) and the browser uses `@supabase/supabase-js` (`lib/supabase/client.ts`).

**Setup:**

1. Create a (free) Supabase project.
2. Open **Dashboard → SQL Editor**, paste the contents of `supabase/schema.sql`, and run it once (safe to re-run — it uses `CREATE TABLE IF NOT EXISTS`).
3. Set `NEXT_PUBLIC_SUPABASE_URL` and `NEXT_PUBLIC_SUPABASE_ANON_KEY` (see [Environment variables](#environment-variables)).

**Graceful degradation** — When Supabase is not configured, the Alerts panel shows a setup notice and the app runs exactly as before: no errors, no alerts, all other features unaffected.

---

## 🛠️ Tech Stack

### Frontend
- **Next.js 16.4.6** (App Router) — React framework with server components
- **React / React DOM 19.2.6** — UI library (concurrent features)
- **TypeScript 5.9.3** (`@types/node` 22.19.17, `@types/react` 19.2.7, `@types/react-dom` 19.2.3) — Static type checking across the entire codebase
- **Tailwind CSS 4.1.17** (`tailwindcss` + `@tailwindcss/postcss`) — Utility-first styling; dark mode via `@custom-variant dark` (`.dark` class strategy)
- **Chart.js 4.5.1** — Interactive data visualization (used directly, no React wrapper); mobile pinch-to-zoom, horizontal pan across the 10-year horizon, and tap-to-show-tooltip implemented as a self-contained plugin in `src/components/ForecastTool.tsx` — no external zoom dependency required
- **Region Detail** (`app/region/[regionId]/page.tsx`) — Next.js 16 client route that resolves the route param with `useParams` (never a `regionId` prop) and validates it against the five continents plus `global`. In **global** scope it fetches **Factors** from `/api/dynamic-factors`, **Analytics** from `/api/analytics`, and **Forecast** from `/api/forecast?region=global` (unwrapping the `.bands` envelope). On a **continent** it reads the unwrapped `/api/regional-factors`, `/api/regional-analytics`, and `/api/regional-forecast` payloads for that region. Renders a three-commodity (oil/electricity/water) Chart.js bar chart whose `beforeDraw` plugin paints the panel background so PNG exports are opaque; and builds CSV/Markdown exports from the loaded 11-year series. Unknown segments render a localized invalid-region state without calling the regional APIs. If live factor curation is unavailable, the deterministic static fallbacks are kept (rather than filtered to an empty list) so the Factors section never blanks during an outage.
- **lucide-react 1.45.0** — Clean, consistent icon system
- **clsx 2.1.1** + **tailwind-merge 3.4.0** — Conditional className utilities
- **flags 4.3.1** — Feature flag / feature gating support
- **@vercel/analytics 1.5.0 + @vercel/speed-insights 2.0.0** — Production analytics & performance

### Backend / API Layer
- **Next.js Route Handlers** (`app/api/*`) — Serverless API endpoints
- **Node.js 22** (`@types/node` 22.19.17) — Runtime environment (via Next.js on Vercel); strict `tsconfig.json` (`strict`, `noUnusedLocals`, bundler module resolution, `@/*` → `src/*`)
- **Kilo AI Gateway** — OpenAI-compatible inference API at `api.kilo.ai/api/gateway` (price extraction, factor curation, solutions, forecasting)
- **TinyFish API** — Live web research via `api.search.tinyfish.ai` (search with `include_domains` restriction and `recency_minutes` for both factor curation and the live-prices pipeline) and `api.fetch.tinyfish.ai` (single + batch URL scraping, up to 10 URLs per request via `tinyfishScrapeBatch`); each scrape uses `ttl: 0` for live (non-cached) fetches, returns markdown-format responses for clean downstream parsing, and carries a `purpose` statement to tailor extraction to price-relevance.
- **TinyFish Search API geo-targeting + region search metadata** — continent-scoped factor curation sends `location` (ISO 3166-1 alpha-2 country bias), a region-tailored `purpose`, region-expanded `include_domains`, and `recency_minutes` (10080 = 7 days) to `api.search.tinyfish.ai`, driven by the region search metadata module `lib/api/_shared/regions.ts` (`REGION_SEARCH_META` with per-region `location` / `relevanceKeywords` / `domains`, plus `isContinentRelevant()` word-boundary relevance matching consumed by `filterContinentRelevant` in `lib/api/handlers/factor-analysis.ts`).
- **Supabase** (`@supabase/supabase-js`, `@supabase/ssr`) — Persistence for price threshold alerts (`price_alerts` / `alert_events` tables with row-level security); `lib/supabase/server.ts` (server client via `@supabase/ssr`) and `lib/supabase/client.ts` (browser client via `@supabase/supabase-js`). See [Price Threshold Alerts](#-price-threshold-alerts).

- **Live Prices Pipeline** (`lib/api/handlers/prices.ts`) — Per-commodity TinyFish search (`include_domains`, `recency_minutes`) → batch Fetch/Scrape (`ttl: 0`, markdown) → Kilo extraction → deterministic regex fallback, with per-commodity plausibility ranges (oil 40–200 USD/bbl, electricity 30–300 USD/MWh, water 0.5–15 USD/m³), comma-aware number parsing, per-unit qualifier preference, annual-bill rejection, and USD/kWh → USD/MWh normalization. Three-tier degradation: Kilo → deterministic regex → static benchmark defaults.
- **Single-Source-of-Truth Live Flow** — `src/hook/useLiveMarket.ts` refreshes `liveQuotes` (price + source + asOf) on every fetch/poll, and the Hero "Market Snapshot" / live global feed renders those URL-sourced numbers (matching the Interactive price forecast cards) with no ad-hoc unit conversion.
- **In-memory cache** (`lib/api/_shared/cache.ts`) — Per-instance cache with TTLs, optionally backed by Upstash Redis REST (`lib/api/_shared/redis.ts`, no SDK dependency) for cross-instance sharing
- **Text utilities** (`lib/api/_shared/textUtils.ts`) — Shared `truncateAtWordBoundary` and `truncateAtSentenceBoundary` for word-safe truncation of factor explanations.
- **i18n (English, Español, Tiếng Việt)** — Custom client-side i18n in `src/i18n/` (dictionaries, `LanguageContext`, region text localization, `withLang` URL helper). Web-searched content (factor explanations, solutions) is translated via the Kilo AI Gateway (`lib/api/_shared/translate.ts`) with a translation cache in the shared cache layer; API routes accept a `lang` query parameter (`en` | `es` | `vi`, default `en`) parsed by `lib/api/_shared/language.ts`. See [Languages](#-languages).

### Data & Models (`src/lib/`)
- **Forecast Engine** (`model.ts`) — Client-side forecast computations, `FACTORS` / `REGIONAL_FACTORS` static fallbacks, commodity types, and scenario math
- **Correlation Math** (`correlation.ts`) — **NEW** Pearson-r factor↔commodity series correlation (see [Correlation Matrix](#-correlation-matrix))
- **Region Detail Helpers** (`regionDetail.ts`) — Pure continent resolution (`resolveContinentId`), forecast→evaluation conversion, RFC 4180 CSV builder, and GFM forecast table builder used by the region route and its unit tests
- **Currency & Unit Conversion** (`currencies.ts`, `units.ts`) — Multi-currency support with real-time formatting
- **Markdown Report Generator** (`markdown.ts`) — Export forecasts as `.md` reports

### Deterministic Analytics (Backend)
- **Fuel levy, grid loss, water scarcity calculations** (`lib/api/_shared/deterministicAnalytics.ts`)
- **Price grounding and cache utilities** (`lib/api/_shared/deterministicAnalytics.ts`)
- **Cache management** (`lib/api/_shared/cache.ts`) — In-memory + optional Upstash Redis with TTLs
- **Health checks** (`lib/api/handlers/health.ts`)
- **Environment & validation** (`lib/api/_shared/http.ts`, `lib/api/_shared/validation.ts`)

### Development & Build Tooling
- **TypeScript Compiler (`tsc`)** — Strict type checking (`npm run typecheck` / `npm run build`)
- **tsx 4.23** (`tsx` dev dependency) — Runs the TypeScript-aware `.mjs` unit tests through Node's built-in test runner (`npm test`)
- **Node.js built-in test runner** — `node --test` backs both the `tsx --test` unit suite and the `node --test e2e/*.test.mjs` E2E command
- **Playwright 1.64.0** — Programmatic Chromium end-to-end tests in `e2e/` (`npm run test:e2e`) covering region detail rendering and PNG/CSV/Markdown downloads
- **PostCSS** — Tailwind CSS 4 processing pipeline
- **dotenv 18.0.7** — Local environment loading
- **@vercel/sandbox 3.7.0** — Used in the standalone `sandbox-quickstart/` dev environment

### Deployment & Infrastructure
- **Vercel** — Native Next.js hosting, edge functions, cron jobs
- **Vercel Cron** (`vercel.json`) — Nightly factor re-curation (`0 2 * * *` UTC)
- **Environment Variables** — Secure secret management (`.env.local` locally, Vercel dashboard in prod)

---

## 📱 Mobile Responsiveness

The UI is fully responsive across desktop, tablet, and mobile devices (iPhone/Android). Key fixes applied:

- **Impact score inside card** (`FactorsSection.tsx`): Added `min-w-0` to left column and `shrink-0` to right column in `FactorCard` so the impact score never overflows outside the card on narrow screens.
- **Regional factor impact overflow** (`RegionalEvaluation.tsx`): Added `overflow-hidden` and `whitespace-nowrap` to the impact/direction row in `RegionalFactorCard` to keep text inside the card boundary.
- **Region cards grid** (`RegionalEvaluation.tsx`): Changed from implicit mobile grid to explicit `grid-cols-1` on mobile, `md:grid-cols-2`, `xl:grid-cols-3` so cards stack vertically on narrow screens instead of overflowing.
- **Deep dive commodity stats** (`RegionalEvaluation.tsx`): Replaced fixed-width `flex items-end justify-between` with `grid grid-cols-3 gap-2` on mobile so SPOT / HORIZON AVG / VS WORLD statistics fit side-by-side without horizontal scrolling on a 360px screen.
- **Region cards commodity grid** (`RegionalEvaluation.tsx`): Added `min-w-0` to commodity data cells and adjusted gaps (`gap-1.5 sm:gap-2`) to prevent overflow on narrow cards.
- **AI-curated factors grid** (`RegionalEvaluation.tsx`, `FactorsSection.tsx`): Explicit `grid-cols-1` on mobile, `sm:grid-cols-2`, `xl:grid-cols-3` so factor cards stack instead of compressing beyond readability.
- **Factor titles & text** (`FactorsSection.tsx`): Removed `truncate` class from factor names so they display fully without truncation; `min-w-0` retained for proper width handling. `overflow-hidden max-h-48 md:max-h-none` still applied to expanded explanations.
- **Commodity cards grid** (`ForecastTool.tsx`): Changed from `md:grid-cols-3` to `sm:grid-cols-2 md:grid-cols-3` so cards stack in pairs on small phones rather than forcing 3 columns on a 360px width.
- **Price min/max grid** (`ForecastTool.tsx`): Changed from fixed `grid-cols-2` to `grid-cols-1 sm:grid-cols-2` so low/high price boxes stack vertically on mobile.
- **Commodity name & price** (`ForecastTool.tsx`): Added `min-w-0 truncate` to commodity names and `whitespace-nowrap overflow-hidden text-ellipsis` to live prices to prevent name/badge collision and price overflow.
- **Live summary** (`ForecastTool.tsx`): Wrapped source/range text in `min-w-0 block truncate` so long URLs and timestamps don't push content off-screen.
- **Correlation matrix** (`CorrelationSection.tsx`): Removed `min-w-[560px]` minimum width on the grid wrapper and replaced with `min-w-0` so the heatmap grid shrinks within the `overflow-x-auto` wrapper instead of forcing horizontal scroll.

All tables already use `overflow-x-auto` wrappers and remain scrollable rather than clipped.

---

## 📁 Project Structure

```
.
├── AGENT_PROMPT.md                       # Agent instructions
├── PRICES_PIPELINE_REPORT.md             # Pipeline documentation
├── REMOVE_EMAIL_NOTIFICATION_PLAN.md     # Plan: email notification removal + alert-creation fix
├── app/                                  # Next.js App Router (frontend + API)
│   ├── api/                             # API route handlers (serverless functions)
│   │   ├── ai-forecast/route.ts         # 11-year global forecast band
│   │   ├── alerts/                      # Price threshold alerts
│   │   │   ├── route.ts                 # CRUD for alerts + recent events (anonymous user_key, Supabase)
│   │   │   └── evaluate/route.ts        # Evaluate a user's active alerts against current forecasts
│   │   ├── analytics/route.ts           # Global fuel/electricity/water indices
│   │   ├── cron/
│   │   │   ├── curate-factors/route.ts  # Nightly AI factor re-curation (Vercel cron)
│   │   │   └── evaluate-alerts/route.ts # Daily alert evaluation cron
│   │   ├── dynamic-factors/route.ts     # 8 curated global price factors
│   │   ├── forecast/route.ts            # Public dashboard/BI forecast envelope (CORS/ETag/cache)
│   │   ├── health/route.ts              # Gateway/key/cache status
│   │   ├── prices/route.ts              # Live commodity spot prices via TinyFish search + batch scrape
│   │   ├── rates/route.ts               # Exchange rates for currency conversion
│   │   ├── regional-analytics/route.ts  # Regional fuel/electricity/water indices
│   │   ├── regional-factors/route.ts    # 8 curated factors for a region
│   │   ├── regional-forecast/route.ts   # 11-year region-specific forecast
│   │   ├── solutions/route.ts           # Up to 3 AI-curated strategy recommendations
│   │   └── telemetry/route.ts           # Client-side analytics ingestion
│   ├── globals.css                      # Global styles + Tailwind CSS 4 imports + @custom-variant dark
│   ├── layout.tsx                       # Root layout (providers, fonts, metadata, inline theme pre-hydration script)
│   ├── page.tsx                         # Main single-page application entry
│   ├── region/[regionId]/page.tsx       # Region detail page — useParams resolution, factors, analytics, forecast chart, PNG/CSV/Markdown exports
│   ├── robots.ts                        # robots.txt generation
│   └── sitemap.ts                       # sitemap.xml generation
│
├── e2e/                                  # Playwright end-to-end tests
│   └── region-detail.test.mjs           # Region detail rendering + PNG/CSV/Markdown downloads + invalid-region guard
├── lib/                                  # Backend API implementation layer
│   ├── api/
│   │   ├── handlers/                    # Endpoint business logic
│   │   │   ├── __tests__/
│   │   │   │   ├── alerts.test.mjs      # Alerts handler unit tests
│   │   │   │   ├── forecast.test.mjs    # Forecast envelope unit tests
│   │   │   │   ├── language.test.mjs    # `lang` parsing and translation tests
│   │   │   │   └── regionalFactors.test.mjs # Continent-relevance curation + 8-factor payload-cap tests
│   │   │   ├── ai-forecast.ts           # Forecast band generation
│   │   │   ├── alerts.ts                # Price threshold alerts: CRUD + evaluation + in-app delivery
│   │   │   ├── analytics.ts             # Global indices computation
│   │   │   ├── cron-curate-factors.ts   # Nightly curation job
│   │   │   ├── dynamic-factors.ts       # Global factor curation
│   │   │   ├── factor-analysis.ts       # Factor curation pipeline (TinyFish → Kilo → grounding → cache)
│   │   │   ├── forecast.ts              # Public /api/forecast envelope (bands/factors/sources/meta, CSV, ETag)
│   │   │   ├── health.ts                # Health check implementation
│   │   │   ├── prices.ts                # Live prices: TinyFish search + batch scrape + Kilo extraction + fallbacks
│   │   │   ├── regional-analytics.ts    # Regional indices computation
│   │   │   ├── regional-factors.ts      # Regional factor curation
│   │   │   ├── regional-forecast.ts     # Regional forecast generation
│   │   │   └── solutions.ts             # AI solution generation
│   │   └── _shared/                     # Cross-cutting utilities
│   │       ├── __tests__/
│   │       │   └── regions.test.mjs     # Region search metadata + continent-relevance tests
│   │       ├── cache.ts                 # In-memory + optional Redis cache with TTLs
│   │       ├── deterministicAnalytics.ts# Fuel/grid/water math + getScopePriceDefaults
│   │       ├── http.ts                  # Constants, key utilities, shared HTTP helpers
│   │       ├── kiloRouter.ts            # Kilo Gateway model routing; keys loaded from env and always active
│   │       ├── language.ts              # `lang` parsing (en|es|vi, default en) from query/body
│   │       ├── redis.ts                 # Upstash Redis client (optional)
│   │       ├── regions.ts               # Region definitions & metadata
│   │       ├── textUtils.ts             # Word/sentence-boundary truncation utilities
│   │       ├── tinyfishRouter.ts        # TinyFish search (+ include_domains) + single/batch scrape routing
│   │       ├── translate.ts             # Best-effort Kilo Gateway translation of web-searched content (cached)
│   │       ├── types.ts                 # Shared TypeScript interfaces
│   │       ├── userActivity.ts          # Active-user tracking by public IP (TTL cache)
│   │       └── validation.ts            # Request validation helpers
│
│   └── supabase/                         # Supabase client factories
│       ├── client.ts                         # Browser client (@supabase/supabase-js createClient)
│       └── server.ts                         # Server-side client (@supabase/ssr createServerClient)
│
├── supabase/
│   └── schema.sql                        # price_alerts / alert_events tables + RLS policies (run in Supabase SQL Editor)
│
├── src/                                  # Frontend source code
│   ├── components/                      # React UI components
│   │   ├── AboutSection.tsx             # Project description & mission — includes correlation methodology cards
│   │   ├── AlertsPanel.tsx              # Price threshold alerts panel: create/manage alerts, notifications, setup notice
│   │   ├── CorrelationSection.tsx       # Factor×commodity correlation heatmap + per-region breakdown + continent-safe click-through
│   │   ├── CurrencySelector.tsx         # Multi-currency picker
│   │   ├── FactorsSection.tsx           # 8 dynamic factors grid
│   │   ├── Footer.tsx                   # Site footer
│   │   ├── ForecastTool.tsx             # Main prediction UI (slider, cards, chart, table) + Chart.js mobile touch plugin
│   │   ├── Hero.tsx                     # Landing hero with CTA
│   │   ├── icons.tsx                    # Custom SVG icon components
│   │   ├── Logo.tsx                     # Brand logo
│   │   ├── MarketIndexStrip.tsx         # Live market ticker
│   │   ├── Navbar.tsx                   # Top navigation + export menu
│   │   ├── RegionalEvaluation.tsx       # Regional intelligence panel
│   │   ├── Reveal.tsx                   # Scroll/fade animations
│   │   ├── SettingsMenu.tsx             # Units, theme, currency preferences
│   │   ├── SolutionsSection.tsx         # AI strategy recommendations
│   │   ├── Ticker.tsx                   # Animated price ticker
│   │   └── VercelAnalytics.tsx          # Analytics consent + init
│   ├── context/                         # React Context providers
│   │   ├── CurrencyContext.tsx          # Currency state & formatting
│   │   ├── FontContext.tsx              # Font loading & selection
│   │   ├── ThemeContext.tsx             # Light/dark/system color theme (persisted to localStorage `tecno.theme`)
│   │   └── UnitContext.tsx              # Unit system (metric/imperial)
│   ├── hook/                            # Custom React hooks
│   │   ├── useAlerts.ts                 # Alerts panel state: CRUD, evaluation polling, notifications
│   │   ├── useFlash.ts                  # Toast/flash notifications
│   │   └── useLiveMarket.ts             # Live market data polling
│   ├── i18n/                            # Client i18n (English, Español, Tiếng Việt)
│   │   ├── dictionaries.ts              # Language codes + UI string dictionaries
│   │   ├── LanguageContext.tsx          # LanguageProvider / useLanguage (persisted to localStorage `tecno.language`)
│   │   ├── regionText.ts                # localizeRegion — translated region names, blurbs and drivers
│   │   └── withLang.ts                  # Appends `lang=` to API URLs
│   ├── lib/                             # Frontend business logic
│   │   ├── __tests__/                   # Pure-logic unit tests (run via `tsx --test`)
│   │   │   ├── correlation.test.mjs     # Pearson-r, drift derivation, matrix computation
│   │   │   └── regionDetail.test.mjs    # Continent resolution, evaluation conversion, CSV/Markdown builders
│   │   ├── alerts/                      # Alerts client helpers
│   │   │   └── userKey.ts               # Anonymous user_key generation/persistence (localStorage `tecno.user_key`)
│   │   ├── correlation.ts               # Pearson-r series builders + matrix computation
│   │   ├── currencies.ts                # Currency codes, symbols, formatting
│   │   ├── events.ts                    # Event bus for cross-component comms
│   │   ├── fonts.ts                     # Font definitions & loading
│   │   ├── markdown.ts                  # Markdown report generation
│   │   ├── model.ts                     # Forecast engine + static FACTORS/REGIONAL_FACTORS
│   │   ├── regionDetail.ts              # Pure region-detail helpers: resolveContinentId, forecastToEvaluation, CSV/Markdown builders
│   │   ├── truncate.ts                  # Sentence-boundary truncation helper (truncateAtSentence)
│   │   └── units.ts                     # Unit conversion & display
│   └── utils/                           # Shared frontend utilities
│       └── cn.ts                        # clsx + tailwind-merge helper
│
├── images/                              # Brand assets
│   ├── lobotlogoonly.svg                # LoBot logo mark (SVG)
│   ├── lobottecnoindicator.svg          # TecnoIndicator waveform mark (SVG)
│   └── LoBot-Trademark.png              # LoBot brand wordmark (PNG)
├── sandbox-quickstart/                  # Standalone dev sandbox (separate package.json)
│   ├── .gitignore
│   ├── index.ts
│   ├── package.json
│   └── pnpm-lock.yaml
│
├── .env.example                         # Environment variable template
├── .github/
│   ├── ISSUE_TEMPLATE/
│   │   ├── bug_report.md                # Bug report template
│   │   └── feature_request.md           # Feature request template
│   └── workflows/                       # CI/CD workflows
│       ├── nextjs.yml
│       └── nodejs.yml
├── .gitignore
├── LICENSE                              # MIT License
├── next.config.ts                       # Next.js configuration
├── next-env.d.ts                        # Next.js TypeScript declarations (auto-generated, git-ignored)
├── package.json                         # Root dependencies & scripts
├── package-lock.json                    # npm lockfile
├── pnpm-lock.yaml                       # pnpm lockfile
├── postcss.config.mjs                   # PostCSS + Tailwind CSS 4 config
├── README.md                            # This file
├── tsconfig.json                        # TypeScript configuration
└── vercel.json                          # Vercel deployment config (crons, headers)
```

---

## 🛠️ Code of Conduct

We welcome contributions from everyone, including **AI-generated and AI-assisted code**.

### Our Standards
- Be respectful and inclusive.
- Provide constructive feedback.
- Focus on improving the project.

### Contribution Guidelines
- All contributions are welcome (features, bug fixes, documentation, design improvements, etc.).
- **AI-generated / AI-assisted contributions are explicitly allowed**, but **you must rigorously test the codebase** before pushing to the main repository.
- Always run the site in multiple browsers and test responsiveness, chart rendering, data exports, and edge cases (horizon = 1 and horizon = 10).
- Open a Pull Request with a clear description of changes.
- You are required to justify why your UI looks better and more consistent compared to the original one (e.g. better functionality, etc.) if your Pull Request has a different UI from the original or if you want to remove a feature.
- Ensure that your code passes the autotester before submitting a Pull Request.
- Reference any related issues.

Violations of this Code of Conduct may result in temporary or permanent bans from the project.

---

## 📄 License

This project is licensed under the **MIT License** — see the [LICENSE](LICENSE) file for details.

---

## 👤 Credits

**Author & Maintainer**
[LoBot LLC](https://github.com/LoBot-LLC)

We would like to give special thanks to the open-source community for Tailwind CSS and Chart.js.

---

## 🔐 Environment variables

Create a `.env.local` file (git-ignored) for local development. On Vercel, set
these as project environment variables.

| Variable | Required | Purpose |
| --- | --- | --- |
| `TINYFISH_KEY_1` … `TINYFISH_KEY_8` | Required | TinyFish search/fetch API keys used to gather and scrape market evidence. Without them the app still runs and serves deterministic fallback data. |
| `KILO_GATEWAY_KEY_1` … `KILO_GATEWAY_KEY_7` | Required | Kilo Gateway keys used for price extraction, factor curation, solution generation and forecasting. Also accepts bare `KILO_GATEWAY_KEY`. |
| `FUEL_BASE_DIESEL_PRICE` | Optional | Override the base diesel price for fuel-levy calculations. |
| `FUEL_FACTOR` | Optional | Override the fuel levy factor. |
| `GRID_LOSS_FACTOR` | Optional | Override the electricity grid-loss factor. |
| `WATER_SCARCITY_MULTIPLIER` | Optional | Override the water scarcity multiplier. |
| `UPSTASH_REDIS_REST_URL` / `UPSTASH_REDIS_REST_TOKEN` | Optional | Upstash Redis REST credentials for a shared cache across serverless instances. `REDIS_URL` / `REDIS_TOKEN` are accepted as aliases. Without Redis an in-memory per-instance cache is used. |
| `NEXT_PUBLIC_SUPABASE_URL` | Required for alerts | Supabase project URL (Dashboard → Project Settings → API). Required for the price-threshold alerts feature; the app degrades gracefully without it. |
| `NEXT_PUBLIC_SUPABASE_ANON_KEY` | Required for alerts | Supabase anon key. Pairs with the project URL; the `supabase/schema.sql` RLS policies scope data per anonymous `user_key`. |


The site degrades gracefully: with no keys configured every endpoint still
returns a response, backed by public benchmark defaults, and the health endpoint
reports `onlineModelConnected: false`. Likewise, with Supabase unconfigured the
alerts feature is simply disabled (the Alerts panel shows a setup notice) while
the rest of the app is unaffected.

---

## ⌨️ Keyboard Shortcuts

- Press `/` (when focused on the page) to jump to the horizon slider.
