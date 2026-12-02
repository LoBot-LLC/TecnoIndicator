# TecnoIndicator

**Real-time 10-year forecasts for global oil, water & electricity prices.**

A commodity price forecasting dashboard for **oil**, **electricity**, and **water** that delivers interactive 10-year forecasts with scenario analysis, regional breakdowns, and **AI-curated factor insights** — every factor grounded in live dashboard statistics and linked to the exact source URLs the AI analyzed. Built with **Next.js 16 (App Router)** and deployed on Vercel: the UI is a React 19 client application, while market data, AI curation, and forecasting live in Next.js route handlers under `app/api/`.

<image width="1984" height="992" alt="image" src="https://github.com/user-attachments/assets/ceaff96a-4022-4f32-9a8b-d194ffd9e484" />

A commodity price forecasting dashboard for **oil**, **electricity**, and **water** that delivers interactive 10-year forecasts with scenario analysis, regional breakdowns, and **AI-curated factor insights** — every factor grounded in live dashboard statistics and linked to the exact source URLs the AI analyzed. Built with **Next.js 16 (App Router)** and deployed on Vercel: the UI is a React 19 client application, while market data, AI curation, and forecasting live in Next.js route handlers under `app/api/`.

**Live demo:** [https://lobotllc.vercel.app](https://lobotllc.vercel.app)

## 🚀 New Feature: Price Threshold Alerts

### Overview
Users can set price thresholds per commodity (oil, electricity, water), region (global/africa/asia/europe/americas/oceania), and forecast horizon year (1–10). Alerts trigger ("price exceeds $X" or "drops below $Y") when forecast min/max bands cross these levels, persist via Supabase SSR + cron, and render in a dedicated Alerts panel — all on the same homepage as other features.

### How to Configure Alerts
1. Open the **Forecast** page (homepage).
2. Click the **Create alert** button in the new Alerts panel section.
3. Fill in the form:
   - **Commodity**: Select oil, electricity, or water.
   - **Region**: Choose the forecast region (global or a specific region).
   - **Horizon year**: Select the forecast year (1–10).
   - **\"Alert if price exceeds $\"**: Enter a numeric upper threshold.
   - **\"Alert if price drops below $\"**: Enter a numeric lower threshold.
4. Click **Save alert**. The new alert appears in the Alerts panel.
5. To dismiss an alert, click the **Dismiss** button next to it.

### How Alerts Are Delivered
- **In-app**: The Alerts panel on the Forecast page shows active alerts. When the forecast poll (`/api/forecast` every 2 min) detects a crossing, the alert row is marked as \"triggered\" and a small indicator appears.
- **Persistent**: Alerts are stored in the `alert_rules` and `alert_events` tables in Supabase, surviving page reloads and browser restarts.
- **Cron**: The daily factor curation cron (`0 2 * * *` UTC) also evaluates alerts after refreshing factors. If bands cross thresholds overnight, the triggered event is recorded.
- **Email**: A future integration point — the `email_sent` flag in `alert_events` is available for Resend/SendGrid hooks.

### Technical Stack
- **Supabase** (SSR + `createServerClient` with `next/headers` cookies) — stores `alert_rules` and `alert_events` tables.
- **Next.js App Router** — `/api/alerts` route handles POST/PUT/GET/DELETE; `/api/forecast` piggybacks alert evaluation.
- **Tailwind CSS** — UI styling consistent with the rest of the app (teal/amber accents, dark mode).
- **i18n** (English, Español, Tiếng Việt) — All panel/form strings are translated.

### Files Modified/Added
- `supabase/migrations/20261120_initial_alerts.sql` — Database migration creating `alert_rules` and `alert_events` tables.
- `src/lib/supabase.ts` — Supabase SSR client (`createClient()` per reference code).
- `src/lib/alerts.ts` — Core alert evaluation logic (`evaluateAlerts()`).
- `app/api/alerts/route.ts` — POST/GET/PUT/DELETE API endpoints.
- `lib/api/handlers/alerts.ts` — Backend handler functions with anonymous user support.
- `src/components/AlertsPanel.tsx` — Alerts panel component (shows active/dismissed/triggered alerts).
- `src/components/AlertRuleForm.tsx` — Alert configuration form (commodity, region, year, exceeds/drops below).
- `src/components/ForecastTool.tsx` — Integrated panel + \"Create alert\" button on homepage.
- `lib/api/handlers/cron-curate-factors.ts` — Calls `runAlertEvaluationAfterCuration()` after nightly factor curation.
- `lib/api/handlers/forecast.ts` — Calls `evaluateAlerts()` after building forecast envelope; returns `alertsTriggered` count.
- `README.md` — New \"Price Threshold Alerts\" section with docs, updated tech stack, and project structure.

### 🛠️ Tech Stack

**Frontend**
- **Next.js 16.4.6** (App Router) — React framework with server components
- **React / React DOM 19.2.6** — UI library (concurrent features)
- **TypeScript 5.9.3** — Static type checking across the entire codebase
- **Tailwind CSS 4.1.17** — Utility-first styling; dark mode via `@custom-variant dark (&:where(.dark, .dark *))` (`.dark` class strategy)
- **Chart.js 4.5.1** — Interactive data visualization (used directly, no React wrapper); mobile pinch-to-zoom, horizontal pan across the 10-year horizon, and tap-to-show-tooltip implemented as a self-contained plugin in `src/components/ForecastTool.tsx` — no external zoom dependency required
- **lucide-react 1.45.0** — Clean, consistent icon system
- **clsx 2.1.1** + **tailwind-merge 3.4.0** — Conditional className utilities
- **flags 4.3.1** — Feature flag / feature gating support
- **@vercel/analytics 1.5.0 + @vercel/speed-insights 2.0.0** — Production analytics & performance

**Backend / API Layer**
- **Next.js Route Handlers** (`app/api/*`) — Serverless API endpoints
- **Node.js 22** — Runtime environment (via Next.js on Vercel); strict `tsconfig.json` (`strict`, `noUnusedLocals`, bundler module resolution, `@/*` → `src/*`)
- **Kilo AI Gateway** — OpenAI-compatible inference API at `api.kilo.ai/api/gateway` (price extraction, factor curation, solution generation and forecasting)
- **TinyFish API** — Live web research via `api.search.tinyfish.ai` (search with `include_domains` restriction and `recency_minutes` for both factor curation and the live-prices pipeline) and `api.fetch.tinyfish.ai` (single + batch URL scraping, up to 10 URLs per request via `tinyfishScrapeBatch`); each scrape uses `ttl: 0` for live (non-cached) fetches, returns markdown-format responses for clean downstream parsing, and carries a `purpose` statement to tailor extraction to price-relevance.
- **Live Prices Pipeline** (`lib/api/handlers/prices.ts`) — Per-commodity TinyFish search (`include_domains`, `recency_minutes`) → batch Fetch/Scrape (`ttl: 0`, markdown) → Kilo extraction + fallbacks
- **Single-Source-of-Truth Live Flow** — `src/hook/useLiveMarket.ts` refreshes `liveQuotes` (price + source + asOf) on every fetch/poll, and the Hero \"Market Snapshot\" / live global feed renders those URL-sourced numbers (matching the Interactive price forecast cards) with no ad-hoc unit conversion.

**Data & Models (`src/lib/`)**
- **Forecast Engine** (`model.ts`) — Client-side forecast computations, `FACTORS` / `REGIONAL_FACTORS` static fallbacks, commodity types, and scenario math
- **Correlation Math** (`correlation.ts`) — Pearson-r factor↔commodity series correlation (see [Correlation Matrix](#-correlation-matrix))
- **Currency & Unit Conversion** (`currencies.ts`, `units.ts`) — Multi-currency support with real-time formatting
- **Markdown Report Generator** (`markdown.ts`) — Export forecasts as `.md` reports

**Deterministic Analytics (Backend)**
- **Fuel levy, grid loss, water scarcity calculations** (`lib/api/_shared/deterministicAnalytics.ts`)
- **Price grounding and cache utilities** (`lib/api/_shared/deterministicAnalytics.ts`)
- **Cache management** (`lib/api/_shared/cache.ts`) — In-memory + optional Upstash Redis with TTLs
- **Health checks** (`lib/api/handlers/health.ts`)
- **Environment & validation** (`lib/api/_shared/http.ts`, `lib/api/_shared/validation.ts`)

**Development & Build Tooling**
- **TypeScript Compiler (`tsc`)** — Strict type checking (`npm run typecheck` / `npm run build`)
- **PostCSS** — Tailwind CSS 4 processing pipeline
- **Playwright 1.64.0** — End-to-end testing (`playwright` dev dependency)
- **dotenv 18.0.7** — Local environment loading
- **npm ci** — Clean install for CI/CD (now properly syncs `package-lock.json`)

**Deployment & Infrastructure**
- **Vercel** — Native Next.js hosting, edge functions, cron jobs
- **Vercel Cron** (`vercel.json`) — Nightly factor re-curation (`0 2 * * *` UTC)
- **Environment Variables** — Secure secret management (`.env.local` locally, Vercel dashboard in prod)
- **Supabase** — SSR + `createServerClient` with `next/headers` cookies; stores `alert_rules` and `alert_events` tables for price-threshold alerts

**Project Structure**
```text
.
├── app/                     # Next.js App Router (frontend + API)
│   ├── api/                 # API route handlers (serverless functions)
│   │   ├── ai-forecast/route.ts         # 11-year global forecast band
│   │   ├── analytics/route.ts           # Global fuel/electricity/water indices
│   │   ├── cron/
│   │   │   └── curate-factors/route.ts  # Nightly AI factor re-curation (Vercel cron)
│   │   ├── dynamic-factors/route.ts     # 8 curated global price factors
│   │   ├── forecast/route.ts            # Public dashboard/BI forecast envelope (CORS/ETag/cache)
│   │   ├── health/route.ts              # Gateway/key/cache status
│   │   ├── prices/route.ts              # Live commodity spot prices via TinyFish search + batch scrape (ttl:0, maxDuration 120s)
│   │   ├── rates/route.ts               # Exchange rates for currency conversion
│   │   ├── regional-analytics/route.ts  # Regional fuel/electricity/water indices
│   │   ├── regional-factors/route.ts    # 8 curated factors for a region
│   │   ├── regional-forecast/route.ts   # 11-year region-specific forecast
│   │   ├── solutions/route.ts           # Up to 3 AI-curated strategy recommendations
│   │   └── telemetry/route.ts           # Client-side analytics ingestion
│   ├── region/[regionId]/page.tsx       # Region detail page — factors, regional analytics, region-only forecast chart, PNG/CSV/Markdown export
│   ├── globals.css                      # Global styles + Tailwind CSS 4 imports + @custom-variant dark
│   ├── layout.tsx                       # Root layout (providers, fonts, metadata, inline theme pre-hydration script)
│   ├── page.tsx                         # Main single-page application entry
│   └── robots.ts                        # robots.txt generation
│
├── lib/                     # Backend API implementation layer
│   └── api/
│       └── handlers/          # Endpoint business logic
│           ├── __tests__/
│           │   ├── forecast.test.mjs    # Forecast envelope unit tests
│           │   └── language.test.mjs    # `lang` parsing and translation tests
│           ├── ai-forecast.ts           # Forecast band generation
│           ├── analytics.ts             # Global indices computation
│           ├── alerts.ts                # NEW: Alert handler (validate/payload/CRUD)
│           ├── cron-curate-factors.ts   # Nightly curation job + alert evaluation
│           ├── dynamic-factors.ts       # Global factor curation
│           ├── factor-analysis.ts       # Factor curation pipeline (TinyFish → Kilo → grounding → cache)
│           ├── forecast.ts                # Public /api/forecast envelope (bands/factors/sources/meta, CSV, ETag)
│           ├── health.ts                # Health check implementation
│           ├── prices.ts                # Live prices: TinyFish search + batch scrape (ttl:0, markdown format) + Kilo extraction + fallbacks
│           ├── regional-analytics.ts    # Regional indices computation
│           ├── regional-factors.ts      # Regional factor curation
│           ├── regional-forecast.ts     # Regional forecast generation
│           └── _shared/                   # Cross-cutting utilities
│               ├── cache.ts                 # In-memory + optional Redis cache with TTLs
│               ├── deterministicAnalytics.ts# Fuel/grid/water math + getScopePriceDefaults
│               ├── http.ts                  # Constants, key utilities, shared HTTP helpers
│               ├── kiloRouter.ts            # Kilo Gateway model routing
│               ├── language.ts              # `lang` parsing (en|es|vi, default en) from query/body
│               ├── redis.ts                 # Upstash Redis client (optional)
│               ├── regions.ts               # Region definitions & metadata
│               ├── textUtils.ts             # Word/sentence-boundary truncation utilities
│               ├── translate.ts             # Best-effort Kilo Gateway translation of web-searched content (cached)
│               ├── tinyfishRouter.ts        # TinyFish search (+ include_domains) + single/batch scrape routing
│               └── types.ts                 # Shared TypeScript interfaces
│
├── src/                     # Frontend source code
│   ├── components/             # React UI components
│   │   ├── AlertsPanel.tsx    # NEW: Alerts panel (shows active/dismissed/triggered alerts)
│   │   ├── AlertRuleForm.tsx  # NEW: Alert configuration form
│   │   ├── CorrelationSection.tsx       # NEW factor×commodity correlation heatmap + per-region breakdown
│   │   ├── CurrencySelector.tsx         # Multi-currency picker
│   │   ├── FactorsSection.tsx           # NEW 8 dynamic factors grid
│   │   ├── Footer.tsx                   # Site footer
│   │   ├── ForecastTool.tsx             # Main prediction UI (slider, cards, chart, table); includes AlertsPanel + Create alert button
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
│   ├── context/                # React Context providers
│   │   ├── CurrencyContext.tsx          # Currency state & formatting
│   │   ├── FontContext.tsx              # Font loading & selection
│   │   ├── ThemeContext.tsx             # Light/dark/system color theme (persisted to localStorage `tecno.theme`)
│   │   └── UnitContext.tsx              # Unit system (metric/imperial)
│   ├── hook/                  # Custom React hooks
│   │   ├── useFlash.ts        # Toast/flash notifications
│   │   └── useLiveMarket.ts   # Live market data polling
│   ├── i18n/                  # Client i18n (English, Español, Tiếng Việt)
│   │   ├── dictionaries.ts              # Language codes + UI string dictionaries (includes 18 new `alert.*` keys)
│   │   ├── LanguageContext.tsx          # LanguageProvider / useLanguage (persisted to localStorage `tecno.language`)
│   │   └── withLang.ts                  # Appends `lang=` to API URLs
│   ├── lib/                   # Frontend business logic
│   │   ├── currencies.ts                # Currency codes, symbols, formatting
│   │   ├── correlation.ts               # Pearson-r series builders + matrix computation (derivedDrift fix for TinyFish factors)
│   │   ├── __tests__/           # Correlation matrix pure-logic tests (15 tests, 6 suites; run via `npx tsx`)
│   │   │   └── correlation.test.mjs
│   │   └── utils/               # Shared frontend utilities
│   │       └── cn.ts                        # clsx + tailwind-merge helper
│   └── utils/                 # Shared frontend utilities
│       └── cn.ts                        # clsx + tailwind-merge helper
│
├── images/                    # Brand assets
│   ├── lobotlogoonly.svg                # LoBot logo mark (SVG)
│   ├── lobottecnoindicator.svg          # TecnoIndicator waveform mark (SVG)
│   └── LoBot-Trademark.png              # LoBot brand wordmark (PNG)
│
├── sandbox-quickstart/        # Standalone dev sandbox (separate package.json)
│   ├── .gitignore
│   ├── index.ts
│   ├── package.json
│   └── pnpm-lock.yaml
│
├── .env.example                         # Environment variable template (now includes `NEXT_PUBLIC_SUPABASE_URL` and `NEXT_PUBLIC_SUPABASE_ANON_KEY`)
├── .github/
│   ├── ISSUE_TEMPLATE/
│   │   ├── bug_report.md                # Bug report template
│   │   └── feature_request.md           # Feature request template
│   └── workflows/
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

## 🛠️ Code of Conduct

We welcome contributions from everyone, including **AI-generated and AI-assisted code**.  
Be respectful and inclusive. Provide constructive feedback. Focus on improving the project.  
Open a Pull Request with a clear description of changes. Reference any related issues.

## 📄 License

This project is licensed under the **MIT License** — see the [LICENSE](LICENSE) file for details.

## 👤 Credits

**Author & Maintainer**  
[LoBot LLC](https://github.com/LoBot-LLC)

We would like to give special thanks to the open-source community for Tailwind CSS and Chart.js.

---

## 🔐 Environment variables

Create a `.env.local` file (git-ignored) for local development. On Vercel, set these as project environment variables.

| Variable | Required | Purpose |
|---|---|---|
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

## ⌨️ Keyboard Shortcuts

- Press `/` (when focused on the page) to jump to the horizon slider."}