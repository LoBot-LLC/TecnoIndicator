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
