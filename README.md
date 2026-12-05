## 🛠️ Tech Stack

### Frontend
- **Next.js 16.4.6** (App Router) — React framework with server components
- **React / React DOM 19.2.6** — UI library (concurrent features)
- **TypeScript 5.9.3** (`@types/node` 22.19.17, `@types/react` 19.2.7, `@types/react-dom` 19.2.3) — Static type checking across the entire codebase
- **Tailwind CSS 4.1.17** (`tailwindcss` + `@tailwindcss/postcss`) — Utility-first styling; dark mode via `@custom-variant dark` (`.dark` class strategy)
- **Chart.js 4.5.1** — Interactive data visualization (used directly, no React wrapper); mobile pinch-to-zoom, horizontal pan across the 10-year horizon, and tap-to-show-tooltip implemented as a self-contained plugin in `src/components/ForecastTool.tsx` — no external zoom dependency required
- **Region Detail** (`app/region/[regionId]/page.tsx`) — Next.js 16 client route that resolves the route param with `useParams` (never a `regionId` prop) and validates it against the five continents plus `global`. In **global** scope it fetches **Factors** from `/api/dynamic-factors`, **Analytics** from `/api/analytics`, and **Forecast** from `/api/forecast?region=global` (unwrapping the `.bands` envelope). On a **continent** it reads the unwrapped `/api/regional-factors`, `/api/regional-analytics`, and `/api/regional-forecast` payloads for that region. Renders a three-commodity (oil/electricity/water) Chart.js bar chart whose `beforeDraw` plugin paints the panel background so PNG exports are opaque; and builds CSV/Markdown exports from the loaded 11-year series. Unknown segments render a localized invalid-region state without calling the regional APIs. If live factor curation is unavailable, the deterministic static fallbacks are kept (rather than filtered to an empty list) so the Factors section never blanks during an outage.
- **lucide-react 1.55.0** — Clean, consistent icon system
- **clsx 2.1.1** + **tailwind-merge 3.4.0** — Conditional className utilities
- **flags 4.3.1** — Feature flag / feature gating support
- **@vercel/analytics 1.6.1 + @vercel/speed-insights 2.0.0** — Production analytics & performance
- **Workers Builds** — Cloudflare-native preview deployments that automatically generate preview URLs for every PR and comment them on the pull request. Configured in `.github/workflows/cloudflare-preview.yml` with `pull_request_target` trigger for fork PR write permissions.

### Backend / API Layer
- **Next.js Route Handlers** (`app/api/*`) — Serverless API endpoints
- **Node.js (latest LTS)** — Runtime environment for Next.js on Vercel or Cloudflare Workers. Type definitions are pinned to `@types/node` 22.19.17. GitHub Actions uses `node-version: '*'` to track the latest stable release instead of the legacy `latest` alias, which can resolve to an alpha build. Strict `tsconfig.json` (`strict`, `noUnusedLocals`, bundler module resolution, `@/*` → `src/*`).
- **Kilo AI Gateway** — OpenAI-compatible inference API at `api.kilo.ai/api/gateway` (price extraction, factor curation, solutions, forecasting)
- **TinyFish API** — Search and scrape API for price data and factor explanations
- **Supabase** — Real-time database and authentication for price alerts and user activity tracking
- **Cloudflare Workers** — Edge runtime for deploying the Next.js application with OpenNext adapter

### Deployment
- **Cloudflare Workers Builds** — Native Git integration that creates preview deployments for every PR branch and automatically comments the preview URL on the pull request. Configured in `.github/workflows/cloudflare-preview.yml`.
- **OpenNext Cloudflare adapter** — Bridges Next.js to Cloudflare Workers, enabling serverless deployment with custom environments and bindings.
- **Wrangler** — Cloudflare's CLI tool for managing Workers, versions, and previews (v4.171.0)