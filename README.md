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
- **Node.js latest LTS (v22)** — Runtime environment for Next.js on Vercel. Type definitions pinned to `@types/node` 22.19.17. GitHub Actions CI uses `node@22` stable LTS via `pnpm/action-setup@v4` with `cache: 'pnpm'` and `cache-dependency-path: pnpm-lock.yaml`, followed by `pnpm install --frozen-lockfile` before typecheck/test/build. Strict `tsconfig.json` (`strict`, `noUnusedLocals`, `noUnusedParameters`, bundler module resolution, `@/*` → `src/*`).
- **Kilo AI Gateway** — OpenAI-compatible inference API at `api.kilo.ai/api/gateway` (price extraction, factor curation, solutions, forecasting)
- **TinyFish API** — Search and scrape API for price data and factor explanations (up to 8 rotating keys)
- **Supabase** — Real-time database and authentication for price alerts and user activity tracking (PostgreSQL + RLS)
- **Upstash Redis** (optional) — Shared cache layer for API responses; falls back to in-memory per-instance cache

## ⚙️ Factor Curation Pipeline

- Runs daily at 02:00 UTC via `/api/cron/curate-factors` (vercel.json crons).
- Curates factors for oil (USD/bbl), electricity (USD/MWh), and water (USD/m³) across global + 5 regions (asia, europe, africa, americas, oceania).
- Produces up to 8 factor windows per scope, each with commodity, direction, magnitude, reason, source, confidence, bias, drift, timestamp; marked `aiCurated` true/false.
- On failure, falls back to deterministic static factor windows with generic reasons (`aiCurated: false`); per-scope errors are isolated so one scope never blocks others.
- Required env: `NEXT_PUBLIC_SUPABASE_URL`, `NEXT_PUBLIC_SUPABASE_ANON_KEY`. Optional: `FUEL_BASE_DIESEL_PRICE`, `FUEL_FACTOR`, `GRID_LOSS_FACTOR`, `WATER_SCARCITY_MULTIPLIER`.

### Testing
- **Node.js built-in test runner** (`node --test`) — Unit & integration tests in `lib/api/handlers/__tests__/`, `lib/api/_shared/__tests__/`, `src/lib/__tests__/`
- **Playwright 1.64.0** — E2E tests in `e2e/region-detail.test.mjs` with Chromium; validates region detail page rendering, API routing (global vs regional), PNG/CSV/Markdown exports, and mocked API responses

### Deployment & Infrastructure
- **GitHub Actions CI** (`.github/workflows/nextjs.yml` and `.github/workflows/nodejs.yml`) — Type-check, lint (if present), unit tests, Next.js build on every push/PR to `main`. Each workflow first sets up pnpm with `pnpm/action-setup@v4` (no explicit `version` input — the action reads `pnpm@10.11.1` from `package.json`'s `packageManager` field automatically) and Node.js with `actions/setup-node@v4` on `node@22` stable LTS (`cache: 'pnpm'`, `cache-dependency-path: pnpm-lock.yaml`), then runs `pnpm install --frozen-lockfile` to install dependencies before typecheck, test, and build. The install step fixes the earlier "node_modules missing / tsc: not found" failure. The workflows then run `pnpm run typecheck`, `pnpm run --if-present lint`, `pnpm test`, and `pnpm run build`. Note: `--if-present` is a pnpm flag and must appear **before** the script name (`pnpm run --if-present lint`) — placing it after the script name (`pnpm run typecheck --if-present`) forwards it to the underlying command and causes e.g. `error TS5023: Unknown compiler option '--if-present'`. Strict `tsconfig.json` (`strict`, `noUnusedLocals`, `noUnusedParameters`, bundler module resolution, `@/*` → `src/*`).
- **Vercel** — Primary deployment target; `vercel.json` configures function max durations (60–300s), cron schedules for factor curation and alert evaluation, and Git integration settings

### Developer Experience
- **pnpm 10.11.1** — Package manager (enforced via `packageManager` field in `package.json`)
- **tsx 4.23.15** — TypeScript execution for test scripts
- **Lint** — No lint script exists in `package.json`; CI uses `pnpm run --if-present lint` (correct pnpm flag placement) so the step is a no-op when no lint script is defined

---

## 📁 Project Structure

```
tecnoindicator/
├── .github/
│   ├── ISSUE_TEMPLATE/
│   └── workflows/
│       ├── nextjs.yml
│       └── nodejs.yml
├── app/
│   ├── api/  # 16 Route Handlers (serverless functions)
│   │   ├── ai-forecast/route.ts
│   │   ├── alerts/route.ts + evaluate/route.ts
│   │   ├── analytics/route.ts
│   │   ├── cron/curate-factors/route.ts + evaluate-alerts/route.ts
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
│   ├── globals.css
│   ├── layout.tsx
│   ├── page.tsx
│   └── region/[regionId]/page.tsx
├── e2e/
│   └── region-detail.test.mjs
├── lib/
│   ├── api/handlers/__tests__/
│   └── api/_shared/__tests__/
├── src/
│   └── lib/__tests__/
├── sandbox-quickstart/
├── package.json
├── pnpm-lock.yaml
├── tsconfig.json
├── vercel.json
└── next.config.ts
```