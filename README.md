# TecnoIndicator

**Real-time 10-year forecasts for global oil, water & electricity prices.**

<img width="1984" height="992" alt="image" src="https://github.com/user-attachments/assets/ceaff96a-4022-4f32-9a8b-d194ffd9e484" />

A commodity price forecasting dashboard for **oil**, **electricity**, and **water** that delivers interactive 10-year forecasts with scenario analysis, regional breakdowns, and **AI-curated factor insights** — every factor grounded in live dashboard statistics and linked to the exact source URLs the AI analyzed. Built with **Next.js 16 (App Router)** and deployed on Vercel: the UI is a React 19 client application, while market data, AI curation, and forecasting live in Next.js route handlers under `app/api/`.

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
- **Correlation Matrix** — Pearson-r heatmap of factors × commodities (see [Correlation Matrix](#-correlation-matrix)). Click a factor for its per-region correlation breakdown with region click-through; `null` when a factor has no exposure or zero variance.
- **Export Options** — Download the chart as PNG or the forecast table as CSV or Markdown (`.md`). In **Regional Intelligence**, select a region then open the **Export region** menu to download that region as a CSV table or a Markdown (`.md`) report.
- **View all global continents** — One click to explore data for all continents: the Americas, Europe, Asia, Africa, Oceania.
- **Interactive Drill-Down by Region** — Click a factor cell in the Correlation Matrix or a region card in Regional Intelligence to navigate to a dedicated region detail page (`/region/[regionId]`) showing region-specific factors, regional analytics indices (fuel levy, electricity tariff, water scarcity), a region-only forecast chart (Chart.js), and PNG / CSV / Markdown export options.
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
  - **3 dynamic AI-curated strategies** generated by Kilo Gateway from the same canonical factor window plus fresh TinyFish-scraped web evidence — never hard-coded
  - Executed via Kilo Gateway (OpenAI-compatible inference) and TinyFish API (search + scraping)
- **About the model — Web-grounded factor correlation** — New card explaining how websearch-fetched factor reasons correlate with live dashboard prices (Live global feed), with grounding prices injected into AI prompts
- **About the model — Reason–price correlation** — New card documenting the Pearson-r methodology behind the Correlation matrix: how each websearch-fetched reason becomes a contribution series, how the live "Live global feed" spot prices (Brent, electricity, water) anchor the forecast price path, and how `r` is read per commodity (with the energy–water nexus and the `n/a` zero-variance rule)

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
| `npm test` | Run all unit, handler, correlation and embedded PostgreSQL/RLS tests |
| `npm run test:e2e:alerts` | Run desktop/mobile browser tests against the local Supabase-compatible fixture |

### Tests

The root test suite is reproducible without hosted credentials:

```bash
npm ci
npm run typecheck
npm test
npm run build
```

The Node test runner uses the lockfile-managed `tsx` dependency. Alerts tests include strict comparison/band/year validation, partial-data safety, auth/CSRF checks, private cache behavior (including 304), user-scoped evaluation, email requests/idempotency/retries, and execution of the **actual migration SQL** against **PGlite PostgreSQL** with Supabase-compatible Auth roles. The database tests verify RLS across owners, column grants, the rule quota, atomic latches/revisions, leases, retry limits, recipient changes and cascaded deletion. Existing forecast, language and correlation tests also run.

For the browser suite, use **test credentials only** and an isolated local server. It exercises the real Next.js handlers and SSR pages against a local Supabase-compatible Auth/PostgREST fixture backed by the same PostgreSQL migration, not a production project:

```bash
npx playwright install --with-deps chromium
npm run build
# Terminal 1: fake Supabase/Auth service (OTP is 123456; never deploy this fixture)
node tests/fixtures/supabase.mjs
# Terminal 2: app with fake credentials (without real secrets in .env.local)
NEXT_PUBLIC_SUPABASE_URL=http://127.0.0.1:54321 \
NEXT_PUBLIC_SUPABASE_ANON_KEY=test-anon-key \
SUPABASE_SERVICE_ROLE_KEY=test-service-role \
CRON_SECRET=test-cron-secret \
npm start -- --hostname 0.0.0.0
# Terminal 3:
npm run test:e2e:alerts
```

`TEST_BASE_URL` defaults to `http://localhost:3000`; `ALERTS_FIXTURE_URL` defaults to `http://127.0.0.1:54321`. Optional `PLAYWRIGHT_CHROMIUM_EXECUTABLE_PATH` selects an existing compatible Chromium. Use no real Supabase public variables during this test build, as Next.js can inline `NEXT_PUBLIC_*` values. Real `.env.local` values can override/complicate fixture configuration: use an isolated test checkout/environment. The fixture holds only fake users and ephemeral in-memory data; **never expose it on a production deployment**.

Desktop (1440px) and mobile (390px) scenarios cover OTP sign-in, rule creation, threshold evaluation, duplicate suppression, private API responses, persisted rules/history in SSR HTML before hydration, session-cookie refresh, reloads, read acknowledgements, edits, pause/resume, Settings language, deletion, secret-protected cron evaluation while no browser scope is watching, and sign-out. Other market APIs/fonts are stubbed to avoid unrelated external services. Live Supabase Auth mail, Resend delivery, and real hosted cron scheduling still need deployment smoke tests with your own service configuration; local tests cannot certify those external systems or guarantee 100% uptime. The standalone `sandbox-quickstart/` package retains its original placeholder test script and is not an application test suite.

**Verification for this implementation:** clean `npm ci`, strict typecheck, all **50** automated tests, a production build, frozen pnpm lockfile validation, and both desktop/mobile browser scenarios passed. The protected cron was also exercised against the local PostgreSQL-backed fixture. External service provisioning and production email delivery have not been performed.

### API endpoints

The backend runs as Next.js route handlers. The client calls these relative paths:

| Endpoint | Purpose |
| --- | --- |
| `/api/prices` | Live commodity spot prices (oil, electricity, water) via TinyFish search + batch scrape + Kilo extraction, with deterministic and static fallbacks |
| `/api/rates` | Exchange rates for currency conversion |
| `/api/analytics` | Global fuel-levy / electricity / water indices |
| `/api/regional-analytics?region=` | The same indices for one region |
| `/api/dynamic-factors` | The 8 curated global price factors (includes `aiCurated` flag; falls back to deterministic URL-backed factors when TinyFish/Kilo curation is unavailable) |
| `/api/regional-factors?region=` | The 8 curated factors for one region (includes `aiCurated` flag) |
| `/api/solutions?region=` | Up to 3 AI-curated strategy recommendations — Kilo Gateway generates from the canonical factor window + fresh TinyFish-scraped evidence; data-driven fallbacks only when AI is unavailable |
| `/api/health` | Gateway/key availability plus real cache status |
| `/api/ai-forecast` | 11-year global forecast band |
| `/api/regional-forecast?region=` | 11-year region-specific forecast band |
| `/api/cron/curate-factors` | Nightly factor re-curation (Vercel cron, `0 2 * * *` UTC) |
| `/api/telemetry` | Client-side analytics ingestion |
| `/api/forecast` | Public, dashboard/BI-friendly forecast envelope (`version`, `bands`, `factors`, `sources`, `meta`) — see [Forecast API](#forecast-api-get-apiforecast) |
| `CorrelationSection` (client-side) | Pearson-r correlation matrix (factors × commodities + per-region breakdown) computed in-browser from the forecast engine — see [Correlation Matrix](#-correlation-matrix) |

All factor producers and consumers share a single canonical cache key,
`dynamic-factors:{global|region}`, so the reasons shown in the UI are exactly
the reasons the solutions were generated from.

---

## 🔔 Price threshold alerts (Supabase SSR + cron)

The **Alerts** panel is on the main dashboard at `/#alerts`, directly after the forecast tool, with desktop/mobile navigation links. All form, history, and email text supports English, Español, and Tiếng Việt.

### What users can configure

- Commodity: oil, electricity, or water; global scope or any of the five world regions.
- Forecast value: lower (`min`), average (`avg`), or upper (`max`) band.
- Strict conditions: **price exceeds X** (`>`), or **drops below Y** (`<`). Equality is not a crossing.
- A single calendar year or an **inclusive year range**, within the current year through current year + 10.
- In-app notifications are always persisted. Optional email goes only to the signed-in account's verified address; users cannot supply another recipient. The email language is captured when the rule is saved; re-save a rule after changing Settings if you want to change its email language.
- Create, edit, pause/resume, and delete up to **50 rules per account**; mark notifications read. Deleting a rule deletes its history and queued email too.

**Crossing behavior:** a notification is created when *any* selected year first satisfies the condition, including the first evaluation of a newly created rule. While the condition stays true, repeated polls/cron runs do not notify again. The rule re-arms only once *all* selected years stop satisfying it. Editing a rule or resuming it resets the latch and can produce a new notification. Past years roll out of evaluation; a rule with no remaining forecast years is expired. Missing, partial, non-finite, duplicate-year, or unordered band data never clears an existing latch.

**Forecast contract:** alerts evaluate the complete canonical `/api/forecast` 10-year server envelope in **USD/bbl**, **USD/MWh**, or **USD/m³**, independently of the chart's current horizon, selected display currency/units, or animation jitter. This uses the existing server forecast engine and its benchmark/fallback inputs; it does **not** turn that API into a guaranteed live-market feed. In particular, chart forecasts anchored to a newly fetched spot price can differ from the cached server forecast. Every notification records the matched year/value, threshold, forecast timestamp, and `model`/`fallback` provenance; fallback notifications are explicitly labeled.

### Supabase and email setup

1. Create a Supabase project. In its SQL editor, apply **once**:
   `supabase/migrations/202611280001_price_alerts.sql`.
   Alternatively, initialize/link the Supabase CLI to your project and run `supabase db push`. The migration creates rules, notifications/outbox, indexes, RLS policies, restricted column grants, quota/revision triggers, and service-role-only evaluator/email RPCs. Do not grant public execution on those RPCs or broaden the table grants.
2. Copy `.env.example` to `.env.local`. Configure `NEXT_PUBLIC_SUPABASE_URL`, **one** of `NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY` / `NEXT_PUBLIC_SUPABASE_ANON_KEY`, and the server-only `SUPABASE_SERVICE_ROLE_KEY`. Public keys do not bypass RLS. Never put the service-role key in a `NEXT_PUBLIC_*` variable.
3. In Supabase Auth, enable email sign-in and set the Site URL to your canonical app origin. Add `<origin>/auth/callback` to allowed redirect URLs (and the corresponding localhost/preview URL if needed). Set `NEXT_PUBLIC_SITE_URL` to that same origin. Configure production Auth email delivery/custom SMTP in Supabase; these settings are separate from alert emails.
4. The default magic-link email is supported through the PKCE callback, returning to `/#alerts` with cookie authentication. To also use the panel's numeric-code form, include `{{ .Token }}` in the Supabase **Magic Link** email template. Keep `{{ .ConfirmationURL }}` if you want both link and code. Open a PKCE magic link in the same browser that requested it. Supabase's Auth rate limits still apply.
5. Set a random `CRON_SECRET` (for example `openssl rand -hex 32`). Deploy `vercel.json` on a plan supporting the configured **10-minute** schedule, or invoke `GET /api/cron/evaluate-alerts` from an external scheduler with `Authorization: Bearer <CRON_SECRET>`. Vercel automatically sends that header when the environment variable is configured. The new cron endpoint fails closed if the secret is missing or incorrect. Vercel Hobby's daily-only cron allowance does not support this schedule: change the schedule or use a suitable plan/external scheduler.
6. For optional alert email, configure `RESEND_API_KEY` and `ALERT_EMAIL_FROM` using a **verified Resend sending domain**. Without both, users can still use in-app alerts and the UI disables email selection. No email recipient is accepted from the browser. Email delivery is queued; it normally runs on the next successful cron invocation, not synchronously with a forecast request.

Without Supabase configuration, the Alerts panel displays a setup/unavailable state, while the existing public dashboard continues working. A database outage does not silently replace persisted rules with localStorage-only rules.

### Persistence, isolation, and scheduling

- `app/page.tsx` is a dynamic Server Component that loads the verified user's rules and latest 50 notifications before rendering `src/components/Dashboard.tsx`. The interactive dashboard and all existing sections remain client-side on the same page. The new page is not publicly cached.
- `lib/supabase/server.ts` uses `await cookies()` with `@supabase/ssr`'s `getAll`/`setAll` adapter. `proxy.ts` refreshes sessions and propagates refreshed cookies to both the server request and browser response. Cookies are HttpOnly, SameSite=Lax, and Secure in production. User identity is verified with `auth.getUser()`, never trusted from an unverified session payload.
- Signed-in users poll full 10-year `/api/forecast` envelopes for their enabled rules' regions every **120 seconds**, then refresh the Alerts panel. This adds polling that the previous client-only chart did not perform. Forecast GETs piggyback evaluation even on cache hits, conditional **304** responses, and partial-horizon/commodity requests. They evaluate only the authenticated owner's rules, using server-generated data, never client-supplied prices.
- Public forecast envelopes and cache behavior are unchanged. Cookie-bearing forecast responses are `private, no-store` with `Vary: Cookie`; no per-user state is added to the shared forecast cache. `/api/alerts*` responses are private/no-store. Same-origin mutation checks account for the browser-facing Host behind a preview reverse proxy.
- Cron selects at most **200** due enabled rules, oldest check first; browser-triggered evaluation selects at most **50** owned rules. There is a database-enforced 60-second minimum evaluation interval per unchanged rule. Full forecasts are reused per region during a run. Rule revisions, row locks, snapshot ordering, and atomic latch + event writes prevent overlapping poll/cron runs from producing duplicate notifications. Short execution budgets defer remaining work to subsequent polls/cron runs.
- Cron drains at most **20** queued email jobs per run, with a 35-second processing budget. A five-minute lease prevents parallel workers from sending the same job concurrently; budget-deferred jobs release their leases without consuming an attempt. Provider sends are paced for the default Resend rate limit and use `price-alert/<event-id>` idempotency keys. Failures retry on later cron invocations (up to five attempts); jobs older than 23 hours expire before the provider's 24-hour idempotency window. A send accepted by the provider is shown as **Email accepted**, not claimed as inbox delivery. There is no delivery-webhook/inbox confirmation in this version.
- Pending email is skipped if a rule was edited/paused or the verified account address changed. Already accepted/in-flight mail cannot be recalled. In-app notifications remain even if email fails. No recipient addresses or provider secrets are returned in notification API responses.
- RLS and explicit owner filters isolate accounts. Authenticated clients can change only allowlisted rule fields and notification `read_at`; they cannot alter ownership, latches, revisions, recipient addresses, delivery state, or evaluator RPC results. Direct Data API writes are also subject to column privileges and the 50-rule database quota.

### Alert endpoints

| Endpoint | Purpose |
| --- | --- |
| `GET /api/alerts` | SSR-equivalent session status, owned rules, latest 50 notifications, email capability |
| `POST /api/alerts` | Create an owned rule (server validates schema and year range) |
| `PATCH /api/alerts/:id` | Replace allowlisted configuration, or `{ "enabled": false/true }` to pause/resume |
| `DELETE /api/alerts/:id` | Delete own rule and associated history/outbox |
| `PATCH /api/alerts/events/:id` | Mark own notification read |
| `POST /api/alerts/auth` | `send-code`, `verify-code`, or `sign-out` using SSR cookies |
| `GET /auth/callback` | Exchange Supabase PKCE code; redirect only to the canonical main-page Alerts panel |
| `GET /api/cron/evaluate-alerts` | Secret-protected evaluation + email outbox processing |

Example creation body (replace the years with the current forecast's years):

```json
{
  "commodity": "oil", "region": "asia", "band": "max",
  "comparison": "above", "threshold": 120,
  "year_start": 2026, "year_end": 2030,
  "enabled": true, "email_enabled": false, "language": "en"
}
```

Mutation requests require the authenticated session cookies and a same-origin `Origin` header. `user_id`, `email_to`, and evaluator state are deliberately not accepted.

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

- Click a factor cell/row to open its **per-region correlation breakdown**.
- Each region row supports **region click-through** (jumps to that region's intelligence view).
- A cell is **`null`** (shown as neutral/empty) when the factor has no exposure to the commodity (`drift` missing/zero) or either series has zero variance.

**Implementation** (client-side only — no `/api/correlations` endpoint; a future
server route could precompute the matrix, but none exists yet):

- `src/lib/correlation.ts` — pure correlation math (Pearson *r*, series builders, `null`-on-no-exposure/zero-variance rules).
- `src/components/CorrelationSection.tsx` — heatmap grid + per-region breakdown + region click-through.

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

## 🛠️ Tech Stack

### Frontend
- **Next.js 16.4.3** (App Router) — Dynamic Server Component bootstrap for user-specific Alerts, with the interactive dashboard in `src/components/Dashboard.tsx`
- **React / React DOM 19.2.6** — UI library (concurrent features)
- **TypeScript 5.9.3** (`@types/node` 22.19.17, `@types/react` 19.2.7, `@types/react-dom` 19.2.3) — Static type checking across the entire codebase
- **Tailwind CSS 4.1.17** (`tailwindcss` + `@tailwindcss/postcss`) — Utility-first styling; dark mode via `@custom-variant dark` (`.dark` class strategy)
- **Chart.js 4.5.1** — Interactive data visualization (used directly, no React wrapper); mobile pinch-to-zoom, horizontal pan across the 10-year horizon, and tap-to-show-tooltip implemented as a self-contained plugin in `src/components/ForecastTool.tsx` — no external zoom dependency required
- **lucide-react 1.45.0** — Clean, consistent icon system
- **clsx 2.1.1** + **tailwind-merge 3.4.0** — Conditional className utilities
- **flags 4.3.1** — Feature flag / feature gating support
- **@vercel/analytics 1.6.1 + @vercel/speed-insights 2.0.0** — Production analytics & performance

### Backend / API Layer
- **Next.js Route Handlers** (`app/api/*`) — Serverless API endpoints, including authenticated alert CRUD/OTP and secret-protected evaluation cron
- **Supabase Auth + PostgreSQL** — Durable rules, notifications/outbox, RLS/column grants, and atomic evaluator/lease RPCs (`supabase/migrations/202611280001_price_alerts.sql`)
- **@supabase/ssr 0.12.7 + @supabase/supabase-js 2.120.0** — Cookie-backed SSR sessions; awaited Next.js cookies, request-scoped server clients and Next.js 16 `proxy.ts` refresh
- **Resend REST API** — Optional, queued price-alert emails with retries and per-event idempotency keys (native `fetch`, no email SDK dependency)
- **Node.js 22** (`@types/node` 22.19.17) — Runtime environment (via Next.js on Vercel); strict `tsconfig.json` (`strict`, `noUnusedLocals`, bundler module resolution, `@/*` → `src/*`)
- **Kilo AI Gateway** — OpenAI-compatible inference API at `api.kilo.ai/api/gateway` (price extraction, factor curation, solutions, forecasting)
- **TinyFish API** — Live web research via `api.search.tinyfish.ai` (search with `include_domains` restriction and `recency_minutes` for both factor curation and the live-prices pipeline) and `api.fetch.tinyfish.ai` (single + batch URL scraping, up to 10 URLs per request via `tinyfishScrapeBatch`); each scrape uses `ttl: 0` for live (non-cached) fetches, returns markdown-format responses for clean downstream parsing, and carries a `purpose` statement to tailor extraction to price-relevance.
- **Live Prices Pipeline** (`lib/api/handlers/prices.ts`) — Per-commodity TinyFish search (`include_domains`, `recency_minutes`) → batch Fetch/Scrape (`ttl: 0`, markdown) → Kilo extraction → deterministic regex fallback, with per-commodity plausibility ranges (oil 40–200 USD/bbl, electricity 30–300 USD/MWh, water 0.5–15 USD/m³), comma-aware number parsing, per-unit qualifier preference, annual-bill rejection, and USD/kWh → USD/MWh normalization. Three-tier degradation: Kilo → deterministic regex → static benchmark defaults.
- **Single-Source-of-Truth Live Flow** — `src/hook/useLiveMarket.ts` refreshes `liveQuotes` (price + source + asOf) on every fetch/poll, and the Hero "Market Snapshot" / live global feed renders those URL-sourced numbers (matching the Interactive price forecast cards) with no ad-hoc unit conversion.
- **In-memory cache** (`lib/api/_shared/cache.ts`) — Per-instance cache with TTLs, optionally backed by Upstash Redis REST (`lib/api/_shared/redis.ts`, no SDK dependency) for cross-instance sharing
- **Text utilities** (`lib/api/_shared/textUtils.ts`) — Shared `truncateAtWordBoundary` and `truncateAtSentenceBoundary` for word-safe truncation of factor explanations.
- **i18n (English, Español, Tiếng Việt)** — Custom client-side i18n in `src/i18n/` (dictionaries, `LanguageContext`, region text localization, `withLang` URL helper). Web-searched content (factor explanations, solutions) is translated via the Kilo AI Gateway (`lib/api/_shared/translate.ts`) with a translation cache in the shared cache layer; API routes accept a `lang` query parameter (`en` | `es` | `vi`, default `en`) parsed by `lib/api/_shared/language.ts`. See [Languages](#-languages).

### Data & Models (`src/lib/`)
- **Forecast Engine** (`model.ts`) — Client-side forecast computations, `FACTORS` / `REGIONAL_FACTORS` static fallbacks, commodity types, and scenario math
- **Correlation Math** (`correlation.ts`) — **NEW** Pearson-r factor↔commodity series correlation (see [Correlation Matrix](#-correlation-matrix))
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
- **PostCSS** — Tailwind CSS 4 processing pipeline
- **Playwright 1.64.0** — Desktop/mobile Alerts end-to-end tests (`tests/e2e/alerts.mjs`)
- **tsx 4.23.15** — TypeScript-aware Node test runner (`npm test`)
- **@electric-sql/pglite 0.6.1** — Embedded PostgreSQL for real migration/RLS tests and the local-only Supabase-compatible integration fixture
- **dotenv 18.0.7** — Local environment loading
- **@vercel/sandbox 3.7.0** — Used in the standalone `sandbox-quickstart/` dev environment

### Deployment & Infrastructure
- **Vercel** — Native Next.js hosting, edge functions, cron jobs
- **Vercel Cron** (`vercel.json`) — Nightly factor re-curation (`0 2 * * *` UTC), plus authenticated price-alert evaluation/outbox delivery (`*/10 * * * *`; plan must support sub-daily cron)
- **Environment Variables** — Secure secret management (`.env.local` locally, Vercel dashboard in prod)

---

## 📁 Project Structure

Source inventory refreshed for the Alerts implementation. Generated dependencies/builds, `next-env.d.ts`, `*.tsbuildinfo`, temporary test binaries and secrets are intentionally omitted. `app/` holds SSR pages and route adapters; `lib/alerts/` holds authentication/CRUD/evaluation/outbox logic; `lib/supabase/` holds server clients; `src/` holds the same-page dashboard, contexts, i18n and math; `supabase/migrations/` defines durable storage/security; `tests/` contains the browser suite and local-only fixture.

```text
lobot-tecnoindicator-free/
├── .github/
│   ├── ISSUE_TEMPLATE/
│   │   ├── bug_report.md
│   │   └── feature_request.md
│   └── workflows/
│       ├── nextjs.yml
│       └── nodejs.yml
├── app/
│   ├── api/
│   │   ├── ai-forecast/
│   │   │   └── route.ts
│   │   ├── alerts/
│   │   │   ├── [id]/
│   │   │   │   └── route.ts
│   │   │   ├── auth/
│   │   │   │   └── route.ts
│   │   │   ├── events/
│   │   │   │   └── [id]/
│   │   │   │       └── route.ts
│   │   │   └── route.ts
│   │   ├── analytics/
│   │   │   └── route.ts
│   │   ├── cron/
│   │   │   ├── curate-factors/
│   │   │   │   └── route.ts
│   │   │   └── evaluate-alerts/
│   │   │       └── route.ts
│   │   ├── dynamic-factors/
│   │   │   └── route.ts
│   │   ├── forecast/
│   │   │   └── route.ts
│   │   ├── health/
│   │   │   └── route.ts
│   │   ├── prices/
│   │   │   └── route.ts
│   │   ├── rates/
│   │   │   └── route.ts
│   │   ├── regional-analytics/
│   │   │   └── route.ts
│   │   ├── regional-factors/
│   │   │   └── route.ts
│   │   ├── regional-forecast/
│   │   │   └── route.ts
│   │   ├── solutions/
│   │   │   └── route.ts
│   │   └── telemetry/
│   │       └── route.ts
│   ├── auth/
│   │   └── callback/
│   │       └── route.ts
│   ├── region/
│   │   └── [regionId]/
│   │       └── page.tsx
│   ├── globals.css
│   ├── layout.tsx
│   ├── page.tsx
│   ├── robots.ts
│   └── sitemap.ts
├── images/
│   ├── LoBot-Trademark.png
│   ├── lobotlogoonly.svg
│   └── lobottecnoindicator.svg
├── lib/
│   ├── alerts/
│   │   ├── __tests__/
│   │   │   ├── database.test.mjs
│   │   │   ├── evaluation.test.mjs
│   │   │   └── handlers.test.mjs
│   │   ├── auth.ts
│   │   ├── cron.ts
│   │   ├── evaluate.ts
│   │   ├── forecast-hook.ts
│   │   ├── handlers.ts
│   │   ├── service.ts
│   │   ├── store.ts
│   │   ├── types.ts
│   │   └── validation.ts
│   ├── api/
│   │   ├── _shared/
│   │   │   ├── cache.ts
│   │   │   ├── deterministicAnalytics.ts
│   │   │   ├── http.ts
│   │   │   ├── kiloRouter.ts
│   │   │   ├── language.ts
│   │   │   ├── redis.ts
│   │   │   ├── regions.ts
│   │   │   ├── textUtils.ts
│   │   │   ├── tinyfishRouter.ts
│   │   │   ├── translate.ts
│   │   │   ├── types.ts
│   │   │   └── validation.ts
│   │   └── handlers/
│   │       ├── __tests__/
│   │       │   ├── forecast.test.mjs
│   │       │   └── language.test.mjs
│   │       ├── ai-forecast.ts
│   │       ├── analytics.ts
│   │       ├── cron-curate-factors.ts
│   │       ├── dynamic-factors.ts
│   │       ├── factor-analysis.ts
│   │       ├── forecast.ts
│   │       ├── health.ts
│   │       ├── prices.ts
│   │       ├── regional-analytics.ts
│   │       ├── regional-factors.ts
│   │       ├── regional-forecast.ts
│   │       └── solutions.ts
│   └── supabase/
│       ├── admin.ts
│       ├── config.ts
│       └── server.ts
├── sandbox-quickstart/
│   ├── .gitignore
│   ├── index.ts
│   ├── package.json
│   └── pnpm-lock.yaml
├── src/
│   ├── components/
│   │   ├── AboutSection.tsx
│   │   ├── AlertsPanel.tsx
│   │   ├── CorrelationSection.tsx
│   │   ├── CurrencySelector.tsx
│   │   ├── Dashboard.tsx
│   │   ├── FactorsSection.tsx
│   │   ├── Footer.tsx
│   │   ├── ForecastTool.tsx
│   │   ├── Hero.tsx
│   │   ├── icons.tsx
│   │   ├── Logo.tsx
│   │   ├── MarketIndexStrip.tsx
│   │   ├── Navbar.tsx
│   │   ├── RegionalEvaluation.tsx
│   │   ├── Reveal.tsx
│   │   ├── SettingsMenu.tsx
│   │   ├── SolutionsSection.tsx
│   │   ├── Ticker.tsx
│   │   └── VercelAnalytics.tsx
│   ├── context/
│   │   ├── CurrencyContext.tsx
│   │   ├── FontContext.tsx
│   │   ├── ThemeContext.tsx
│   │   └── UnitContext.tsx
│   ├── hook/
│   │   ├── useFlash.ts
│   │   └── useLiveMarket.ts
│   ├── i18n/
│   │   ├── alerts.ts
│   │   ├── dictionaries.ts
│   │   ├── LanguageContext.tsx
│   │   ├── regionText.ts
│   │   └── withLang.ts
│   ├── lib/
│   │   ├── __tests__/
│   │   │   └── correlation.test.mjs
│   │   ├── correlation.ts
│   │   ├── currencies.ts
│   │   ├── events.ts
│   │   ├── fonts.ts
│   │   ├── markdown.ts
│   │   ├── model.ts
│   │   ├── truncate.ts
│   │   └── units.ts
│   └── utils/
│       └── cn.ts
├── supabase/
│   └── migrations/
│       └── 202611280001_price_alerts.sql
├── tests/
│   ├── e2e/
│   │   └── alerts.mjs
│   └── fixtures/
│       └── supabase.mjs
├── .env.example
├── .gitignore
├── AGENT_PROMPT.md
├── LICENSE
├── next.config.ts
├── package-lock.json
├── package.json
├── pnpm-lock.yaml
├── postcss.config.mjs
├── PRICES_PIPELINE_REPORT.md
├── proxy.ts
├── README.md
├── tsconfig.json
└── vercel.json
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
| `TINYFISH_KEY_1` … `TINYFISH_KEY_5` | Required | TinyFish search/fetch API keys used to gather and scrape market evidence. Without them the app still runs and serves deterministic fallback data. |
| `KILO_GATEWAY_KEY_1` … `KILO_GATEWAY_KEY_5` | Required | Kilo Gateway keys used for price extraction, factor curation, solution generation and forecasting. Also accepts bare `KILO_GATEWAY_KEY`. |
| `FUEL_BASE_DIESEL_PRICE` | Optional | Override the base diesel price for fuel-levy calculations. |
| `FUEL_FACTOR` | Optional | Override the fuel levy factor. |
| `GRID_LOSS_FACTOR` | Optional | Override the electricity grid-loss factor. |
| `WATER_SCARCITY_MULTIPLIER` | Optional | Override the water scarcity multiplier. |
| `UPSTASH_REDIS_REST_URL` / `UPSTASH_REDIS_REST_TOKEN` | Optional | Upstash Redis REST credentials for a shared cache across serverless instances. `REDIS_URL` / `REDIS_TOKEN` are accepted as aliases. Without Redis an in-memory per-instance cache is used. |
| `NEXT_PUBLIC_SUPABASE_URL` | Required for alerts | Supabase project URL (public). |
| `NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY` | One public key required for alerts | Preferred public API key; the legacy `NEXT_PUBLIC_SUPABASE_ANON_KEY` is accepted instead. |
| `NEXT_PUBLIC_SUPABASE_ANON_KEY` | Alternative | Legacy public anon key; used when the publishable key is unset. |
| `SUPABASE_SERVICE_ROLE_KEY` | Required for evaluation | **Server-only** Supabase service-role key. Never expose it or prefix with `NEXT_PUBLIC_`. |
| `NEXT_PUBLIC_SITE_URL` | Required for deployed magic links; recommended for email | Canonical app origin, such as `https://your-app.example`. Allowed Supabase redirect: `<origin>/auth/callback`. |
| `CRON_SECRET` | Required for scheduled alerts | Random bearer secret for `/api/cron/evaluate-alerts`. Vercel supplies the Authorization header automatically. |
| `RESEND_API_KEY` | Optional (email alerts) | Server-only Resend credential; independent of Supabase Auth email/SMTP settings. |
| `ALERT_EMAIL_FROM` | Optional (email alerts) | Sender on a verified Resend domain, e.g. `TecnoIndicator <alerts@your-domain.example>`. Both email variables are needed; otherwise use in-app alerts. |

The public market dashboard degrades gracefully to benchmark defaults without market keys, and health reports `onlineModelConnected: false`. Alerts require the separate Supabase setup above; unconfigured alert mutations return 503, unauthenticated mutations return 401, and the new cron returns 401 without its secret. No database changes or external deployment setup are performed automatically.

---

## ⌨️ Keyboard Shortcuts

- Press `/` (when focused on the page) to jump to the horizon slider.
