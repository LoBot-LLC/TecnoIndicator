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

### Testing
- **Node.js built-in test runner** (`node --test`) — Unit & integration tests in `lib/api/handlers/__tests__/`, `lib/api/_shared/__tests__/`, `src/lib/__tests__/`
- **Playwright 1.64.0** — E2E tests in `e2e/region-detail.test.mjs` with Chromium; validates region detail page rendering, API routing (global vs regional), PNG/CSV/Markdown exports, and mocked API responses

### Deployment & Infrastructure
- **GitHub Actions CI** (`.github/workflows/ci.yml`) — Type-check, lint (if present), unit tests, Next.js build on every push/PR to `main`
- **Cloudflare Preview Deploy** (`.github/workflows/cloudflare-preview.yml`) — Triggered on PRs and non-main pushes; **secure split-job architecture**: 1) `build` job (on `pull_request`/`push`) builds fork code without secrets, uploads `.open-next` artifacts; 2) `deploy` job (on `pull_request_target`) downloads artifacts, deploys with `CLOUDFLARE_API_TOKEN` secrets via `opennextjs-cloudflare deploy`; 3) `comment-on-pr` job posts preview URL to PR. Never checks out or runs fork code in privileged context.
- **Cloudflare Production Deploy** (`.github/workflows/cloudflare-production.yml`) — Triggered on push to `main`; deploys to production environment
- **OpenNext Cloudflare adapter** (`@opennextjs/cloudflare` 1.20.20) — Bridges Next.js to Cloudflare Workers with custom environments and bindings; configured via `open-next.config.ts` (buildCommand: `next build`)
- **Wrangler** 4.171.0 — Cloudflare's CLI for managing Workers, versions, previews, and type generation (`cf-typegen` script)
- **Vercel** — Alternative deployment target; `vercel.json` configures function max durations (60–300s), cron schedules for factor curation and alert evaluation, and Git integration settings

### Developer Experience
- **pnpm 10.11.1** — Package manager (enforced via `packageManager` field)
- **tsx 4.23.15** — TypeScript execution for test scripts
- **ESLint/Prettier** — Linting via `pnpm run --if-present lint` in CI

---

## 📁 Project Structure

```
tecnoindicator/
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
│   ├── region/
│   │   └── [regionId]/page.tsx   # Region detail page (global + 5 continents)
│   ├── globals.css               # Tailwind v4 + custom theme tokens
│   ├── layout.tsx                # Root layout with providers, SEO, fonts
│   ├── page.tsx                  # Home page (client component)
│   ├── robots.ts                 # Robots.txt generation
│   └── sitemap.ts                # Sitemap.xml generation
├── e2e/
│   └── region-detail.test.mjs    # Playwright E2E test (region pages, exports, API routing)
├── images/                       # Static images
├── lib/                          # Server-side library code
│   ├── api/
│   │   ├── handlers/             # 13 handler modules (one per API endpoint)
│   │   │   ├── __tests__/        # Unit tests for handlers
│   │   │   ├── ai-forecast.ts
│   │   │   ├── alerts.ts
│   │   │   ├── analytics.ts
│   │   │   ├── cron-curate-factors.ts
│   │   │   ├── dynamic-factors.ts
│   │   │   ├── factor-analysis.ts
│   │   │   ├── forecast.ts
│   │   │   ├── health.ts
│   │   │   ├── prices.ts
│   │   │   ├── regional-analytics.ts
│   │   │   ├── regional-factors.ts
│   │   │   ├── regional-forecast.ts
│   │   │   └── solutions.ts
│   │   └── _shared/              # Shared server utilities
│   │       ├── __tests__/
│   │       ├── cache.ts          # Upstash Redis + in-memory fallback
│   │       ├── deterministicAnalytics.ts
│   │       ├── http.ts           # HTTP helpers with retry/timeout
│   │       ├── kiloRouter.ts     # Kilo Gateway routing
│   │       ├── language.ts       # i18n utilities
│   │       ├── redis.ts          # Redis client
│   │       ├── regions.ts        # Region validation & normalization
│   │       ├── textUtils.ts
│   │       ├── tinyfishRouter.ts # TinyFish API routing
│   │       ├── translate.ts
│   │       ├── types.ts
│   │       ├── userActivity.ts
│   │       └── validation.ts
│   └── supabase/
│       ├── client.ts             # Browser Supabase client
│       └── server.ts             # Server Supabase client (RLS)
├── sandbox-quickstart/           # Standalone Vercel Sandbox demo
│   ├── index.ts
│   ├── package.json
│   └── pnpm-lock.yaml
├── src/                          # Client-side code (mapped to @/*)
│   ├── components/               # 17 React components
│   │   ├── AboutSection.tsx
│   │   ├── AlertsPanel.tsx
│   │   ├── CorrelationSection.tsx
│   │   ├── CurrencySelector.tsx
│   │   ├── FactorsSection.tsx
│   │   ├── Footer.tsx
│   │   ├── ForecastTool.tsx      # Chart.js with pinch/pan/zoom plugin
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
│   ├── context/                  # React Context providers
│   │   ├── CurrencyContext.tsx
│   │   ├── FontContext.tsx
│   │   ├── ThemeContext.tsx
│   │   └── UnitContext.tsx
│   ├── hook/                     # Custom React hooks
│   │   ├── useAlerts.ts
│   │   ├── useFlash.ts
│   │   └── useLiveMarket.ts
│   ├── i18n/                     # Internationalization
│   │   ├── dictionaries.ts
│   │   ├── LanguageContext.tsx
│   │   ├── regionText.ts
│   │   └── withLang.tsx
│   ├── lib/                      # Client utilities & model
│   │   ├── alerts/userKey.ts
│   │   ├── correlation.ts
│   │   ├── currencies.ts
│   │   ├── events.ts
│   │   ├── fonts.ts
│   │   ├── markdown.ts
│   │   ├── model.ts              # Core forecasting engine (1300+ lines)
│   │   ├── regionDetail.ts
│   │   ├── truncate.ts
│   │   ├── units.ts
│   │   └── __tests__/            # Client unit tests
│   └── utils/
│       └── cn.ts                 # clsx + tailwind-merge helper
├── supabase/
│   └── schema.sql                # Price alerts & events schema with RLS
├── .env.example                  # Environment variable template
├── .gitignore
├── AGENT_PROMPT.md
├── LICENSE
├── next.config.ts                # Next.js config (OpenNext dev init)
├── open-next.config.ts           # OpenNext Cloudflare config
├── package.json
├── pnpm-lock.yaml
├── postcss.config.mjs            # Tailwind v4 PostCSS plugin
├── PRICES_PIPELINE_REPORT.md
├── tsconfig.json                 # Strict TS, @/* → src/*
├── vercel.json                   # Vercel deployment config (crons, functions)
└── wrangler.jsonc                # Cloudflare Workers config (compat date 2026-12-05)
```

---

## 🔧 Key Implementation Details

### Forecasting Engine (`src/lib/model.ts`)
- **Client-side only** — no backend required for core forecasts
- **Formula**: `avg(t) = base × (1 + CAGR)^t × cycle(t) × factorAdjust(t)`
- **Bands**: `min/max(t) = avg(t) × (1 ± σ·√(t/10))`
- **12 global factors** + **40 regional factors** (8 per region × 5 continents) with drift vectors per commodity
- **Region profiles** with base prices, CAGR/volatility adjustments, oil markers, and structural drivers
- **Exports**: PNG (canvas), CSV (11-row forecast table), Markdown (formatted table)

### API Architecture
- **Shared utilities** in `lib/api/_shared/` for cache, HTTP, Kilo/TinyFish routing, validation, regions, language
- **Handler modules** in `lib/api/handlers/` — one per endpoint, testable in isolation
- **Deterministic fallbacks** — static analytics/factors used when AI curation unavailable
- **Caching** — Upstash Redis (optional) with in-memory per-instance fallback; TTL-based invalidation

### Internationalization
- **LanguageContext** — client-side locale state with `localStorage` persistence
- **Dictionaries** — en, es, vi (Vietnamese) with region-specific translations
- **URL-based** — `?lang=` query param propagated via `withLang` HOC

### Price Alerts (Supabase)
- **Schema**: `price_alerts` (threshold, commodity, region, direction, year range) + `alert_events` (fired alerts)
- **RLS policies** scoped to anonymous `user_key` (stored in localStorage)
- **Evaluation** — cron job + on-demand API checks forecast bands against thresholds
- **Deduplication** — max one event per alert per 6 hours

### CI/CD Pipeline
| Workflow | Trigger | Purpose |
|----------|---------|---------|
| `ci.yml` | push/PR to `main` | Typecheck, lint, unit tests, `next build` |
| `cloudflare-preview.yml` | PR, push (non-main) | **Build** (`pull_request`/`push`) → upload artifacts → **Deploy** (`pull_request_target`) with secrets → **Comment** on PR |
| `cloudflare-production.yml` | push to `main` | Build → `opennextjs-cloudflare deploy` to production |

---

## 🌍 Environment Variables (`.env.example`)

```bash
# TinyFish API (up to 8 keys, rotated on rate limits)
TINYFISH_KEY_1=... through TINYFISH_KEY_8=

# Kilo Gateway (up to 7 keys)
KILO_GATEWAY_KEY_1=... through KILO_GATEWAY_KEY_7=

# Optional: Upstash Redis (shared cache)
UPSTASH_REDIS_REST_URL=
UPSTASH_REDIS_REST_TOKEN=

# Optional: Deterministic analytics overrides
# FUEL_BASE_DIESEL_PRICE=3.42
# FUEL_FACTOR=0.08
# GRID_LOSS_FACTOR=1.08
# WATER_SCARCITY_MULTIPLIER=1.35

# Optional: Vercel Analytics
# VERCEL_WEB_ANALYTICS_ENDPOINT=

# Supabase (required for alerts)
NEXT_PUBLIC_SUPABASE_URL=
NEXT_PUBLIC_SUPABASE_ANON_KEY=
```

---

## 🚀 Getting Started

```bash
# Install dependencies
pnpm install

# Development server (Next.js)
pnpm dev

# Type-check
pnpm typecheck

# Run unit tests
pnpm test

# Run E2E tests (requires running dev server on port 3100)
BASE_URL=http://localhost:3100 pnpm test:e2e

# Build for Cloudflare
pnpm cloudflare-build

# Preview locally with Cloudflare Workers
pnpm preview

# Deploy to Cloudflare (production)
pnpm deploy

# Generate Cloudflare types
pnpm cf-typegen
```

---

## 📄 License

MIT — see [LICENSE](LICENSE) for details.