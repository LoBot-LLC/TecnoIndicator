# TecnoIndicator

**Real-time 10-year forecasts for global oil, water & electricity prices.**

A commodity price forecasting dashboard for **oil**, **electricity**, and **water** that delivers interactive 10-year forecasts with scenario analysis, regional breakdowns, and **AI-curated factor insights** — every factor grounded in live dashboard statistics and linked to the exact source URLs the AI analyzed. Built with **Next.js 16 (App Router)** and deployed on Vercel: the UI is a React 19 client application, while market data, AI curation, and forecasting live in Next.js route handlers under `app/api/`.

<image width="1984" height="992" alt="image" src="https://github.com/user-attachments/assets/ceaff96a-4022-4f32-9a8b-d194ffd9e484" />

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
- **Theming / Color theme** — Light / Dark / System modes, switchable from the Settings menu ("Color theme"). The choice is persisted in `localStorage` under `tecno.theme`; "System" follows `prefers-color-scheme`. The theme is applied via a `.dark` class on `<html>` plus an inline pre-hydration script in `app/layout.tsx` (no flash of the wrong theme), with Tailwind v4 dark mode wired through `@custom-variant dark (&:where(.dark, .dark *))` in `app/globals.css`.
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
- **About the model — Reason–price correlation** — New card documenting the Pearson-r methodology behind the Correlation matrix: how each websearch-fetched reason is turned into a contribution series and correlated against the live-anchored forecast path, and how the live spot prices from the **Live global feed** ground both series
- **🚀 New Feature: Price Threshold Alerts** — Users can set price thresholds per commodity, region, and forecast year range. When the forecast bands cross these thresholds, an in-app notification is triggered (persisted via Supabase + cron). Users can configure alerts for "price exceeds $X" or "drops below $Y" per commodity, region, and year range. Alerts render in a dedicated Alerts panel accessible from the Forecast page.

---

## 🚀 New Feature: Price Threshold Alerts

### Overview
Users can set price thresholds per commodity (oil, electricity, water), region (global/africa/asia/europe/americas/oceania), and forecast horizon year (1–10). Alerts trigger when the forecast min/max bands cross the configured threshold levels. Alerts are stored in Supabase and evaluated on every `/api/forecast` poll (every 2 minutes) or the daily cron job (02:00 UTC). Users receive in-app notifications in a dedicated **Alerts panel**.

### How to Configure Alerts
1. Open the **Forecast** page (homepage).
2. Click the **Create alert** button in the new Alerts panel section.
3. Fill in the form:
   - **Commodity**: Select oil, electricity, or water.
   - **Region**: Choose the forecast region (global or a specific region).
   - **Horizon year**: Select the forecast year (1–10).
   - **"Alert if price exceeds $"** : Enter a numeric upper threshold.
   - **"Alert if price drops below $"** : Enter a numeric lower threshold.
4. Click **Save alert**. The new alert appears in the Alerts panel.
5. To dismiss an alert, click the **Dismiss** button next to it.

### How Alerts Are Delivered
- **In-app**: The Alerts panel on the Forecast page shows active alerts. When the forecast poll (`/api/forecast` every 2 min) detects a crossing, the alert row is marked as "triggered" and a small indicator appears.
- **Persistent**: Alerts are stored in the `alert_rules` and `alert_events` tables in Supabase, surviving page reloads and browser restarts.
- **Cron**: The daily factor curation cron (`0 2 * * *` UTC) also evaluates alerts after refreshing factors. If bands cross thresholds overnight, the triggered event is recorded.
- **Email**: A future integration point — the `email_sent` flag in `alert_events` is available for Resend/SendGrid hooks.

### Technical Stack
- **Supabase** (SSR + `createServerClient` with `next/headers` cookies) — stores `alert_rules` and `alert_events` tables.
- **Next.js App Router** — `/api/alerts` route handles POST/PUT/GET/DELETE; `/api/forecast` piggybacks alert evaluation.
- **Tailwind CSS** — UI styling consistent with the rest of the app (teal/amber accents, dark mode).
- **i18n** (English, Español, Tiếng Việt) — All panel/form strings are translated.

### Files Modified/Added
- `src/lib/supabase.ts` — Supabase SSR client (new file, Agent 1).
- `supabase/migrations/20261120_initial_alerts.sql` — Database migration creating `alert_rules` and `alert_events` tables (Agent 1).
- `src/lib/alerts.ts` — Core alert evaluation logic (`evaluateAlerts()`) (Agent 2).
- `app/api/alerts/route.ts` — API endpoint with POST/PUT/GET/DELETE handlers (Agent 2).
- `lib/api/handlers/alerts.ts` — Backend handler functions (Agent 2).
- `src/i18n/dictionaries.ts` — 18 new `alert.*` i18n keys for all languages (Agent 3).
- `src/components/AlertsPanel.tsx` — Alerts panel component (Agent 3).
- `src/components/AlertRuleForm.tsx` — Alert configuration form (Agent 3).
- `src/components/ForecastTool.tsx` — Integrated panel + "Create alert" button (Agent 3).
- `lib/api/handlers/cron-curate-factors.ts` — Calls `runAlertEvaluationAfterCuration()` after factor curation (Agent 2).
- `lib/api/handlers/forecast.ts` — Calls `evaluateAlerts()` after building forecast envelope; returns `alertsTriggered` count (Agent 2).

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

---

## 🚀 How to Use

### Quick Start

1. Install the dependencies:

   ```bash
   npm install
   ```

2. Optionally copy the example environment file and fill in your API keys:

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
9. **New**: Click **Create alert** in the Alerts panel to set price thresholds. Configure alerts for "price exceeds $X" or "drops below $Y" per commodity, region, and year range. Alerts appear in the Alerts panel and are evaluated on every forecast poll.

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

### Tests

Pure-logic tests run with `tsx`:

```bash
npx tsx --test src/lib/__tests__/correlation.test.mjs
npx tsx --test lib/api/handlers/__tests__/language.test.mjs
npx tsx --test lib/api/handlers/__tests__/forecast.test.mjs
```

---

## 🛠️ Tech Stack

### Frontend
- **Next.js 16.4.3** (App Router) — React framework with server components
- **React / React DOM 19.2.6** — UI library (concurrent features)
- **TypeScript 5.9.3** — Static type checking across the entire codebase
- **Tailwind CSS 4.1.17** — Utility-first styling; dark mode via `@custom-variant dark (&:where(.dark, .dark *))` (`.dark` class strategy)
- **Chart.js 4.5.1** — Interactive data visualization (used directly, no React wrapper); mobile pinch-to-zoom, horizontal pan across the 10-year horizon, and tap-to-show-tooltip implemented as a self-contained plugin in `src/components/ForecastTool.tsx` — no external zoom dependency required
- **lucide-react 1.45.0** — Clean, consistent icon system
- **clsx 2.1.1** + **tailwind-merge 3.4.0** — Conditional className utilities
- **flags 4.3.1** — Feature flag / feature gating support
- **@vercel/analytics 1.5.0 + @vercel/speed-insights 2.0.0** — Production analytics & performance
- **@vercel/sandbox 3.7.0** — Used in the standalone `sandbox-quickstart/` dev environment

### Backend / API Layer
- **Next.js Route Handlers** (`app/api/*`) — Serverless API endpoints
- **Node.js 22** — Runtime environment (via Next.js on Vercel); strict `tsconfig.json` (`strict`, `noUnusedLocals`, bundler module resolution, `@/*` → `src/*`)
- **Kilo AI Gateway** — OpenAI-compatible inference API at `api.kilo.ai/api/gateway` (price extraction, factor curation, solutions, forecasting)
- **TinyFish API** — Live web research via `api.search.tinyfish.ai` (search with `include_domains` restriction and `recency_minutes` for both factor curation and the live-prices pipeline) and `api.fetch.tinyfish.ai` (single + batch URL scraping, up to 10 URLs per request via `tinyfishScrapeBatch`); each scrape uses `ttl: 0` for live (non-cached) fetches, returns markdown-format responses for clean downstream parsing, and carries a `purpose` statement to tailor extraction to price-relevance.
- **Live Prices Pipeline** (`lib/api/handlers/prices.ts`) — Per-commodity TinyFish search (`include_domains`, `recency_minutes`) → batch Fetch/Scrape (`ttl: 0`, markdown) → Kilo extraction → deterministic regex fallback, with per-commodity plausibility ranges, comma-aware number parsing, per-unit qualifier preference, annual-bill rejection, and USD/kWh → USD/MWh normalization. Three-tier degradation: Kilo → deterministic regex → static benchmark defaults.
- **Single-Source-of-Truth Live Flow** — `src/hook/useLiveMarket.ts` refreshes `liveQuotes` (price + source + asOf) on every fetch/poll, and the Hero "Market Snapshot" / live global feed renders those URL-sourced numbers (matching the Interactive price forecast cards) with no ad-hoc unit conversion.
- **In-memory cache** (`lib/api/_shared/cache.ts`) — Per-instance cache with TTLs, optionally backed by Upstash Redis REST (`lib/api/_shared/redis.ts`, no SDK dependency) for cross-instance sharing
- **Text utilities** (`lib/api/_shared/textUtils.ts`) — Shared `truncateAtWordBoundary` and `truncateAtSentenceBoundary` for word-safe truncation of factor explanations.
- **i18n** (English, Español, Tiếng Việt) — Custom client-side i118n in `src/i18n/` (dictionaries, `LanguageContext`, region text localization, `withLang` URL helper). Web-searched content (factor explanations, solutions) is translated via the Kilo AI Gateway (`lib/api/_shared/translate.ts`) with a translation cache in the shared cache layer; API routes accept a `lang` query parameter (`en` | `es` | `vi`, default `en`) parsed by `lib/api/_shared/language.ts`. See [Languages](#-languages).

### Data & Models (`src/lib/`)
- **Forecast Engine** (`model.ts`) — Client-side forecast computations, `FACTORS` / `REGIONAL_FACTORS` static fallbacks, commodity types, and scenario math
- **Correlation Math** (`correlation.ts`) — Pearson-r factor↔commodity series correlation (see [Correlation Matrix](#-correlation-matrix))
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
- **Playwright 1.64.0** — End-to-end testing (`playwright` dev dependency)
- **dotenv 18.0.7** — Local environment loading

### Deployment & Infrastructure
- **Vercel** — Native Next.js hosting, edge functions, cron jobs
- **Vercel Cron** (`vercel.json`) — Nightly factor re-curation (`0 2 * * *` UTC)
- **Environment Variables** — Secure secret management (`.env.local` locally, Vercel dashboard in prod)
- **Supabase** — SSR + `createServerClient` with `next/headers` cookies; stores `alert_rules` and `alert_events` tables for price-threshold alerts

### Project Structure

```
.
├── AGENT_PROMPT.md                       # Agent instructions (if present)
├── PRICES_PIPELINE_REPORT.md             # Pipeline documentation
├── app/                                  # Next.js App Router (frontend + API)
│   ├── api/                             # API route handlers (serverless functions)
│   │   ├── ai-forecast/route.ts         # 11-year global forecast band
│   │   ├── analytics/route.ts           # Global fuel/electricity/water indices
│   │   ├── cron/
│   │   │   └── curate-factors/route.ts  # Nightly AI factor re-curation (Vercel cron)
│   │   ├── dynamic-factors/route.ts     # 8 curated global price factors
│   │   ├── forecast/route.ts            # Public dashboard/BI forecast envelope (CORS/ETag/cache)
│   │   ├── health/route.ts              # Gateway/key/cache status
│   │   ├── prices/route.ts              # Live commodity spot prices via TinyFish search + batch scrape (ttl:0 for live fetches, maxDuration 120s)
│   │   ├── rates/route.ts               # Exchange rates for currency conversion
│   │   ├── regional-analytics/route.ts  # Regional fuel/electricity/water indices
│   │   ├── regional-factors/route.ts    # 8 curated factors for a region
│   │   ├── regional-forecast/route.ts   # 11-year region-specific forecast
│   │   ├── solutions/route.ts           # Up to 3 AI-curated strategy recommendations
│   │   ├── telemetry/route.ts           # Client-side analytics ingestion
│   │   └── alerts/route.ts              # NEW: Price threshold alerts (POST/GET/PUT/DELETE)
│   ├── globals.css                      # Global styles + Tailwind CSS 4 imports + @custom-variant dark
│   ├── layout.tsx                       # Root layout (providers, fonts, metadata, inline theme pre-hydration script)
│   ├── page.tsx                         # Main single-page application entry
│   ├── region/[regionId]/page.tsx       # Region detail page — factors, regional analytics, region-only forecast chart, PNG/CSV/Markdown export
│   ├── robots.ts                        # robots.txt generation
│   └── sitemap.ts                       # sitemap.xml generation
│
├── lib/                                  # Backend API implementation layer
│   └── api/
│       ├── handlers/                    # Endpoint business logic
│       │   ├── __tests__/
│       │   │   ├── forecast.test.mjs    # Forecast envelope unit tests
│       │   │   └── language.test.mjs    # `lang` parsing and translation tests
│       │   ├── ai-forecast.ts           # Forecast band generation
│       │   ├── analytics.ts             # Global indices computation
│       │   ├── alerts.ts                # NEW: Alert handler (validate/payload/CRUD)
│       │   ├── cron-curate-factors.ts   # Nightly curation job + alert evaluation
│       │   ├── dynamic-factors.ts       # Global factor curation
│       │   ├── factor-analysis.ts       # Factor curation pipeline (TinyFish → Kilo → grounding → cache)
│       │   ├── forecast.ts                # Public /api/forecast envelope (bands/factors/sources/meta, CSV, ETag)
│       │   ├── health.ts                # Health check implementation
│       │   ├── prices.ts                # Live prices: TinyFish search + batch scrape (ttl:0, markdown format) + Kilo extraction + fallbacks
│       │   ├── regional-analytics.ts    # Regional indices computation
│       │   ├── regional-factors.ts      # Regional factor curation
│       │   ├── regional-forecast.ts     # Regional forecast generation
│       │   ├── solutions.ts             # AI solution generation
│       │   └── _shared/                     # Cross-cutting utilities
│           ├── cache.ts                 # In-memory + optional Redis cache with TTLs
│           ├── deterministicAnalytics.ts# Fuel/grid/water math + getScopePriceDefaults
│           ├── http.ts                  # Constants, key utilities, shared HTTP helpers
│           ├── kiloRouter.ts            # Kilo Gateway model routing
│           ├── language.ts              # `lang` parsing (en|es|vi, default en) from query/body
│           ├── redis.ts                 # Upstash Redis client (optional)
│           ├── regions.ts               # Region definitions & metadata
│           ├── textUtils.ts             # Word/sentence-boundary truncation utilities
│           ├── translate.ts             # Best-effort Kilo Gateway translation of web-searched content (cached)
│           ├── tinyfishRouter.ts        # TinyFish search (+ include_domains) + single/batch scrape routing
│           ├── types.ts                 # Shared TypeScript interfaces
│           └── validation.ts            # Request validation helpers
│
├── src/                                  # Frontend source code
│   ├── components/                      # React UI components
│   │   ├── AboutSection.tsx             # Project description & mission — includes "Web-grounded factor correlation" and "Reason–price correlation" methodology cards
│   │   ├── AlertsPanel.tsx              # NEW: Alerts panel (shows active/dismissed/triggered alerts)
│   │   ├── AlertRuleForm.tsx            # NEW: Alert configuration form
│   │   ├── CorrelationSection.tsx       # NEW factor×commodity correlation heatmap + per-region breakdown
│   │   ├── CurrencySelector.tsx         # Multi-currency picker
│   │   ├── FactorsSection.tsx           # 8 dynamic factors grid
│   │   ├── Footer.tsx                   # Site footer
│   │   ├── ForecastTool.tsx             # Main prediction UI (slider, cards, chart, table); includes self-contained Chart.js mobile touch plugin (pinch-to-zoom, horizontal pan, tap-to-tooltip); now includes AlertsPanel + Create alert button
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
│   │   ├── VercelAnalytics.tsx          # Analytics consent + init
│   ├── context/                         # React Context providers
│   │   ├── CurrencyContext.tsx          # Currency state & formatting
│   │   ├── FontContext.tsx              # Font loading & selection
│   │   ├── ThemeContext.tsx             # Light/dark/system color theme (persisted to localStorage `tecno.theme`)
│   │   └── UnitContext.tsx              # Unit system (metric/imperial)
│   ├── hook/                            # Custom React hooks
│   │   ├── useFlash.ts                  # Toast/flash notifications
│   │   └── useLiveMarket.ts             # Live market data polling
│   ├── i18n/                            # Client i18n (English, Español, Tiếng Việt)
│   │   ├── dictionaries.ts              # Language codes + UI string dictionaries (includes 18 new `alert.*` keys)
│   │   ├── LanguageContext.tsx          # LanguageProvider / useLanguage (persisted to localStorage `tecno.language`)
│   │   ├── regionText.ts                # localizeRegion — translated region names, blurbs and drivers
│   │   └── withLang.ts                  # Appends `lang=` to API URLs
│   ├── lib/                             # Frontend business logic
│   │   ├── currencies.ts                # Currency codes, symbols, formatting
│   │   ├── correlation.ts               # Pearson-r series builders + matrix computation (derivedDrift fix for TinyFish factors)
│   │   ├── __tests__/                   # Correlation matrix pure-logic tests (15 tests, 6 suites; run via `npx tsx`)
│   │   │   └── correlation.test.mjs
│   │   ├── events.ts                    # Event bus for cross-component comms
│   │   ├── fonts.ts                     # Font definitions & loading
│   │   ├── markdown.ts                  # Markdown report generation
│   │   ├── model.ts                     # Forecast engine + static FACTORS/REGIONAL_FACTORS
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
├── .env.example                         # Environment variable template (now includes `NEXT_PUBLIC_SUPABASE_URL` and `NEXT_PUBLIC_SUPABASE_ANON_KEY`)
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
├── next-env.d.ts                        # Next.js TypeScript declarations
├── package.json                         # Root dependencies & scripts
├── package-lock.json                    # npm lockfile
├── pnpm-lock.yaml                       # pnpm lockfile
├── postcss.config.mjs                   # PostCSS + Tailwind CSS 4 config
├── README.md                            # This file
├── tsconfig.json                        # TypeScript configuration
├── tsconfig.tsbuildinfo                 # TypeScript incremental build info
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

Create a `.env.local` file (git-ignored) for local development. On Vercel, set these as project environment variables.

| Variable | Required | Purpose |
| --- | --- | --- |
| `TINYFISH_KEY_1` … `TINYFISH_KEY_5` | Required | TinyFish search/fetch API keys used to gather and scrape market evidence. Without them the app still runs and serves deterministic fallback data. |
| `KILO_GATEWAY_KEY_1` … `KILO_GATEWAY_KEY_5` | Required | Kilo Gateway keys used for price extraction, factor curation, solution generation and forecasting. Also accepts bare `KILO_GATEWAY_KEY`. |
| `FUEL_BASE_DIESEL_PRICE` | Optional | Override the base diesel price for fuel-levy calculations. |
| `FUEL_FACTOR` | Optional | Override the fuel levy factor. |
| `GRID_LOSS_FACTOR` | Optional | Override the electricity grid-loss factor. |
| `WATER_SCARCITY_MULTIPLIER` | Optional | Override the water scarcity multiplier. |
| `UPSTASH_REDIS_REST_URL` / `UPSTASH_REDIS_REST_TOKEN` | Optional | Upstash Redis REST credentials for a shared cache across serverless instances. `REDIS_URL` / `REDIS_TOKEN` are accepted as aliases. Without Redis an in-memory per-instance cache is used. |
| `NEXT_PUBLIC_SUPABASE_URL` | Required (new) | Supabase project URL for SSR client and alert persistence. |
| `NEXT_PUBLIC_SUPABASE_ANON_KEY` | Required (new) | Supabase anonymous public key for SSR client and alert persistence. |

The site degrades gracefully: with no keys configured every endpoint still returns a response, backed by public benchmark defaults, and the health endpoint reports `onlineModelConnected: false`.

---

## ⌨️ Keyboard Shortcuts

- Press `/` (when focused on the page) to jump to the horizon slider.