## 🛠️ Tech Stack

### Frontend
- **Next.js 16.4.6** (App Router) — React framework with server components
- **React / React DOM 19.2.6** — UI library (concurrent features)
- **TypeScript 5.9.3** (`@types/node` 22.19.17, `@types/react` 19.2.7, `@types/react-dom` 19.2.3) — Static type checking across the entire codebase
- **Tailwind CSS 4.1.17** (`tailwindcss` + `@tailwindcss/postcss`) — Utility-first styling; dark mode via `@custom-variant dark` (`.dark` class strategy) with custom theme tokens in `app/globals.css`
- **Chart.js 4.5.1** — Interactive data visualization (used directly, no React wrapper); mobile pinch-to-zoom, horizontal pan across the 10-year horizon, and tap-to-show-tooltip implemented as a self-contained plugin in `src/components/ForecastTool.tsx` — no external zoom dependency required
- **Region Detail** (`app/region/[regionId]/page.tsx`) — Next.js 16 client route that resolves the route param with `useParams` (never a `regionId` prop) and validates it against the five continents plus `global`. In **global** scope it fetches **Factors** from `/api/dynamic-factors`, **Analytics** from `/api/analytics`, and **Forecast** from `/api/forecast?region=global` (unwrapping the `.bands` envelope). On a **continent** it reads the unwrapped `/api/regional-factors`, `/api/regional-analytics`, and `/api/regional-forecast` payloads for that region. Renders a three-commodity (oil/electricity/water) Chart.js bar chart whose `beforeDraw` plugin paints the panel background so PNG exports are opaque; and builds CSV/Markdown exports from the loaded 11-year series. Unknown segments render a localized invalid-region state without calling the regional APIs. If live factor curation is unavailable, the deterministic static fallbacks are kept (rather than filtered to an empty list) so the Factors section never blanks during an outage.
- **lucide-react 1.45.0** — Clean, consistent icon system
- **clsx 2.1.1** + **tailwind-merge 3.4.0** — Conditional className utilities
- **flags 4.3.1** — Feature flag / feature gating support
- **@vercel/analytics 1.5.0 + @vercel/speed-insights 2.0.0** — Production analytics & performance
- **@vercel/sandbox 3.7.0** — Vercel Sandbox SDK (used in `sandbox-quickstart/`)
- **Workers Builds** — Cloudflare-native preview deployments that automatically generate preview URLs for every PR and comment them on the pull request. Configured in `.github/workflows/cloudflare-preview.yml` using a **secure split-job architecture**: build job runs on `pull_request`/`push` (no secrets, builds fork code safely), deploy job runs on `pull_request_target` (has secrets, deploys artifacts). Uses `opennextjs-cloudflare deploy` which creates the Worker on first deploy, enabling preview deployments for fork PRs.

### Backend / API Layer
- **Next.js Route Handlers** (`app/api/*`) — 16 serverless API endpoints:
  - `/api/ai-forecast` — AI-powered forecast generation
  - `/api/alerts` & `/api/alerts/evaluate` — Price threshold alert CRUD & evaluation
  - `/api/analytics` — Global analytics (fuel levy, tariff index, water scarcity index)
  - `/api/cron/curate-factors` — Scheduled AI factor curation (daily 02:00 UTC)
  - `/api/cron/evaluate-alerts` — Scheduled alert evaluation (daily 03:00 UTC)
  - `/api/dynamic-factors` — Live global factors with AI curation & grounding
  - `/api/forecast` — Global 11-year forecast with confidence bands
  - `/api/health` — Health check with AI model connectivity status
  - `/api/prices` — Live spot prices for oil, electricity, water
  - `/api/rates` — Exchange rate helpers
  - `/api/regional-analytics` — Per-region analytics
  - `/api/regional-factors` — Per-region factors (8 per region × 5 regions = 40 static + AI)
  - `/api/regional-forecast` — Per-region 11-year forecast
  - `/api/solutions` — AI-generated regional solutions/strategies
  - `/api/telemetry` — Real-time telemetry for live market data
- **Node.js (latest LTS)** — Runtime environment for Next.js on Vercel or Cloudflare Workers. Type definitions pinned to `@types/node` 22.19.17. GitHub Actions uses `node-version: '*'` to track the latest stable release instead of the legacy `latest` alias. Strict `tsconfig.json` (`strict`, `noUnusedLocals`, `noUnusedParameters`, bundler module resolution, `@/*` → `src/*`).
- **Kilo AI Gateway** — OpenAI-compatible inference API at `api.kilo.ai/api/gateway` (price extraction, factor curation, solutions, forecasting)
- **TinyFish API** — Search and scrape API for price data and factor explanations (up to 8 rotating keys)
- **Supabase** — Real-time database and authentication for price alerts and user activity tracking (PostgreSQL + RLS)
- **Cloudflare Workers** — Edge runtime for deploying the Next.js application with OpenNext adapter
- **Upstash Redis** (optional) — Shared cache layer for API responses; falls back to in-memory per-instance cache

### Development & Build Tooling
- **TypeScript Compiler (`tsc`)** — Strict type checking (`npm run typecheck` / `npm run build`)
- **tsx 4.23.15** (`tsx` dev dependency) — Runs the TypeScript-aware `.mjs` unit tests through Node's built-in test runner (`npm test`)
- **Node.js built-in test runner** — `node --test` backs both the `tsx --test` unit suite and the `node --test e2e/*.test.mjs` E2E command
- **Playwright 1.64.0** — Programmatic Chromium end-to-end tests in `e2e/` (`npm run test:e2e`) covering region detail rendering and PNG/CSV/Markdown downloads
- **PostCSS** — Tailwind CSS 4 processing pipeline
- **dotenv 18.0.7** — Local environment loading
- **@vercel/sandbox 3.7.0** — Used in the standalone `sandbox-quickstart/` dev environment

### Deployment & Infrastructure
- **Vercel** — Native Next.js hosting, edge functions, cron jobs
- **Vercel Cron** (`vercel.json`) — Nightly factor re-curation (`0 2 * * *` UTC)
- **Environment Variables** — Secure secret management (`.env.local` locally, Vercel dashboard in prod)
- **Package manager** — No `packageManager` field is declared in `package.json`; both `package-lock.json` and `pnpm-lock.yaml` are present in the repo.

---

## 🔧 Troubleshooting Cloudflare Workers Builds "stale API token" Error

### Root Cause
The error "The build token selected for this build has been deleted or rolled and cannot be used for this build" occurs in **Cloudflare Workers Builds** (Cloudflare's native Git integration CI), not in GitHub Actions. This is a credential issue in the Cloudflare dashboard.

### Dashboard Fix Steps
1. Go to **Cloudflare Dashboard** → **Workers & Pages** → select your Worker project
2. Click **Settings** → **Builds**
3. Under **API Token**, look for the **Builds API token** dropdown
4. If you see "stale" or deleted tokens, click **Create new token**
5. Select or create a new build token with proper permissions
6. Select the new token for the build configuration
7. Save and retry the build

### GitHub Actions vs. Workers Builds
- **GitHub Actions** (`.github/workflows/cloudflare-preview.yml`) is the source of truth for preview deployments
- **Workers Builds** is a separate Cloudflare-managed CI that connects via GitHub App
- Ensure Workers Builds is either:
  - Disabled (if GitHub Actions handles all previews), or
  - Has a valid build token configured

### Preventative Measures
- Regularly check Cloudflare Worker Builds API token status
- Keep GitHub Actions as the primary deployment mechanism for previews
- Document token rotation procedures in team wiki

---

## 📁 Project Structure

```
.
├── AGENT_PROMPT.md                       # Agent instructions
├── PRICES_PIPELINE_REPORT.md             # Pipeline documentation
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
│   ├── ISSUE_TEMPLATE/           # GitHub issue templates
│   └── workflows/
│       ├── ci.yml                # CI: typecheck, lint, test, build
│       ├── cloudflare-preview.yml# Preview deployments with --temporary fallback
│       └── cloudflare-production.yml # Production deployments
├── app/                          # Next.js App Router
│   ├── api/                      # 15 Route Handlers (serverless functions)
│   │   ├── ai-forecast/route.ts
│   │   ├── alerts/
│   │   │   ├── route.ts
│   │   │   └── evaluate/route.ts
│   │   ├── analytics/route.ts
│   │   ├── cron/
│   │   │   ├── curate-factors/route.ts
│   │   │   └── evaluate-alerts/route.ts
│   │   ├── dynamic-factors/route.ts
│   │   ├── forecast/route.ts
│   │   ├── health/route.ts
│   │   ├── prices/route.ts
│   │   ├── rates/route.ts
│   │   ├── regional-analytics/route.ts
│   │   ├── regional-factors/route.ts
│   │   ├── regional-forecast/route.ts
│   │   ├── solutions/route.ts
│   │   └── telemetry/route.ts
│   ├── globals.css               # Tailwind CSS custom variants & theme tokens
│   ├── layout.tsx                # Root layout with providers
│   └── page.tsx                  # Home page
├── e2e/                          # Playwright E2E tests
│   └── region-detail.test.mjs    # Region detail page E2E tests
├── lib/
│   ├── api/handlers/__tests__/   # API handler unit tests
│   ├── api/_shared/__tests__/    # Shared API test utilities
│   └── lib/__tests__/            # Library unit tests
├── open-next.config.ts           # OpenNext Cloudflare adapter configuration
├── package.json                  # Dependencies and scripts (pnpm 10.11.1)
├── pnpm-lock.yaml                # Lockfile
├── tsconfig.json                 # TypeScript strict configuration
├── vercel.json                   # Vercel deployment configuration
└── wrangler.jsonc                # Cloudflare Workers configuration
```
