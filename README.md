# LoBot TecnoIndicator

Real-time 10-year forecasts for global **oil**, **electricity** and **water**
prices — interactive scenarios with confidence bands, five-region evaluation,
dynamic driver (factor) analysis, price-threshold alerts, and exportable
analytics (PNG / CSV / Markdown). Part of the LoBot LLC product family.

<img width="1984" height="992" alt="image" src="https://github.com/user-attachments/assets/9782c591-6ec5-4a5a-a633-91f82550ef0f" />

## Features

- **Live market feed** — Brent crude, electricity and water quotes with
  streaming refresh, per-commodity fetch controls and delta flashes.
- **10-year forecast tool** — three scenarios per commodity (low / average /
  high) on a Chart.js canvas, adjustable horizon, region switching,
  PNG / CSV / Markdown export.
- **Five-region evaluation** — Global, Americas, Europe, Africa and Oceania
  scored against regional drivers, with per-region detail pages
  (`/region/[regionId]`).
- **Dynamic factors** — AI-curated market drivers (policy, supply, climate…)
  polled from the API with offline fallbacks; correlation matrix between
  factors and commodities.
- **Generated solutions** — recommendations regenerated in real time when the
  underlying reason set changes.
- **Price alerts** — user-keyed threshold alerts evaluated on the factor
  poll cadence and by cron; Supabase-backed.
- **Historical price series & backtesting** — monthly oil / electricity /
  water history stored in Supabase (optional TimescaleDB hypertable) and
  ingested daily from EIA API v2 and World Bank indicators, with a
  deterministic 10-year model fallback. The **Backtest** section simulates
  alert thresholds or rolling forecast strategies over the past 10 years:
  hit / false-alarm rates, MAE / MAPE / RMSE, directional accuracy,
  strategy return vs buy-and-hold, drawdown, annual breakdown, Chart.js
  timeline and CSV export. The forecast strategy is evaluated rolling-origin
  with a **Forecast horizon** selector offering **1, 2, 3, 4, 6 or 12
  months** (the engine itself accepts any horizon of 1–24 months).
- **Personalisation** — light / dark / system plus **Chinese New Year** and
  **Christmas** festive Color themes, currency & unit conversion,
  multi-language UI, and a typeface picker with 9 self-hosted families:
  Signal Geist, Bricolage Display, Geist Mono, Instrument Serif, plus the
  award-winning Literata, Mona Sans, Roboto Flex, Sometype Mono, and Libre
  Franklin.
- **3D festive themes** — opt-in **Chinese New Year** (`cny`) and
  **Christmas** (`christmas`) Color themes with full-UI colour token remaps,
  external lantern / couplet / garland / ornament / snowbank decorations, and
  interactive Three.js + GSAP 3D scenes. The CNY environment layers a
  5-lantern string, a paifang gate arch, a koi pond, gold ingots and
  firecrackers on top of the lantern / coins / envelopes centerpiece; the
  Christmas environment adds a snow ground, snowman, candy canes, lampposts
  with a fairy-light garland and a flying sleigh to the tree / ornaments /
  gifts centerpiece. Every prop is procedural low-poly, instanced where
  repeated (≤ ~60 draw calls per scene), and continuously animated —
  rotation, orbit, bob, sway, spin, glides and light pulses (plus click
  interactions). When hardware acceleration is
  off or WebGL only exposes a software renderer, the app detects it via
  `failIfMajorPerformanceCaveat` + a software renderer denylist
  (SwiftShader / llvmpipe / WARP / Microsoft Basic Render) and switches to
  the fast animated Canvas 2D fallback. Reduced-motion users get a
  gentler-but-still-moving scene (slower motion, lower density, no frozen
  static frame).
- **Market index strip & ticker** — deterministic analytics tiles and a
  scrolling quote marquee.

## Tech stack

Exact versions live in [`package.json`](package.json) (`pnpm@10.11.1`).

| Layer | Technology |
| --- | --- |
| Framework | Next.js 16.4.6 (App Router, `app/`), React 19.2.6, React DOM 19.2.6 |
| Language | TypeScript 5.9.3 (`strict`, `noUnusedLocals/Parameters`) |
| Styling | Tailwind CSS 4.1.17 (`@tailwindcss/postcss`, CSS-first `@theme` in `app/globals.css`) |
| Fonts (self-hosted) | `@fontsource-variable/bricolage-grotesque` 6.0.0 (display), `@fontsource-variable/geist` 6.0.0 (sans), `@fontsource-variable/geist-mono` 6.0.0 (labels/mono), `@fontsource/instrument-serif` 6.0.0 (italic accent), `@fontsource-variable/literata` 6.0.3 (serif body/display option), `@fontsource-variable/mona-sans` 6.0.2 (sans option), `@fontsource-variable/roboto-flex` 6.0.2 (display option), `@fontsource-variable/libre-franklin` 6.0.2 (sans option), `@fontsource/sometype-mono` 6.0.1 (mono option) — imported in `app/fonts.css`; **no font CDN** |
| Charts | Chart.js 4.5.1 |
| 3D & motion | `three` ^0.188.0 + `gsap` ^3.15.1 (lazy-loaded client-only in the festive themes; software WebGL detection → Canvas 2D fallback; gentler still-animated mode under `prefers-reduced-motion`); dev `@types/three` ^0.188.0 |
| Icons | lucide-react ^1.45.0 |
| Backend/data | Supabase (`@supabase/ssr` ^0.12.7, `@supabase/supabase-js` ^2.120.0) for alerts and price history; optional Upstash Redis cache; TinyFish search/fetch and Kilo Gateway keys for AI curation |
| Historical data | Supabase Postgres `price_history` table — composite PK incl. `period`, partial/covering read indexes, RLS read-only for anon, service-role-only `upsert_price_history` RPC; optional TimescaleDB hypertable on `period` |
| Ingestion | Vercel cron `/api/cron/ingest-prices` daily at 04:00 UTC — EIA API v2 monthly Brent/WTI spot prices + World Bank indicators, batched atomic upserts (500 rows/batch) |
| Backtesting | Pure TypeScript engine in `src/lib/backtest/{types,history,engine}.ts` — shared by `/api/backtest`, `useBacktest` and the offline client fallback |
| Feature flags | `flags` ^4.3.1 |
| Utilities | `clsx` 2.1.1, `tailwind-merge` 3.4.0, `dotenv` ^18.0.7 |
| Tests | Node built-in test runner via `tsx` ^4.23.15 (unit), Playwright ^1.64.0 (e2e) |
| Deploy | Vercel (`vercel.json`, Fluid compute, iad1) **or** Cloudflare Workers via OpenNext (`@opennextjs/cloudflare` ^1.21.0, `wrangler` ^4.173.1, `open-next.config.ts`, `wrangler.toml`) |
| Runtime | Node `26.x` per `engines` (older Node 22 installs/builds with an engine warning) |

> Deliberate deviation from the homepage: the homepage renders a persistent
> three.js WebGL world. TecnoIndicator is a data dashboard, so it ports the
> homepage's CSS/DOM readability architecture (atmosphere → reading-layer
> scrims → glass surfaces) and only loads a WebGL engine (lazy, client-only
> `three` + `gsap`) when the user opts into one of the festive Color themes.
> Default light / dark / system themes ship no 3D runtime.

## Design system (Signal Horizon)

Defined in `app/globals.css` + `app/fonts.css`; rules and pitfalls are
documented as a reusable skill in [`.agents/skills/SKILL.md`](.agents/skills/SKILL.md).

- **Type** — Bricolage Grotesque Variable for display headlines
  (`.font-display`, `.display-xl/.lg/.md`), Geist Variable for UI text,
  Geist Mono Variable for eyebrow labels and numerals, Instrument Serif
  italic as the single accent word in a headline (`.serif-accent`).
  Additional self-hosted fonts (Literata, Mona Sans, Roboto Flex,
  Sometype Mono, Libre Franklin) are available via the font picker;
  the default Signal Horizon hierarchy remains Bricolage Grotesque /
  Geist / Geist Mono / Instrument Serif.
- **Palette** — brand teal scale anchored on `#2dd4bf`, ember `#fb7185`,
  signal cyan `#22d3ee`, deep-space ink ramp (`#04060b`…), mist ramp.
  Commodity accents: oil `#f5b840`, electricity `#2dd4bf`, water `#22d3ee`.
  Legacy utilities (`bg-base`, `bg-panel`, `border-line`, `text-slate-*`)
  are token aliases re-pointed at the new palette.
- **Reading layer** — fixed stack under the content:
  `.atmosphere` (z 0) → `.reading-layer` scrims (`__base`/`__column`/`__edge`,
  z 2) → `.vignette` + `.grain` (z 1–2) → content (z 10) → navbar (z 50).
  Scrims use the channel form `rgb(var(--page-rgb) / α)`; `--surface` alpha
  floors are 0.86 (light) / 0.80 (dark). `prefers-contrast: more` retires the
  atmosphere behind stronger scrims; `prefers-reduced-motion` disables
  non-essential animation.
- **Gradient type** — `.text-gradient` uses `background-image` longhands +
  `background-clip: text` only (never the `background` shorthand, never
  `filter`), transparent fill inside `@supports`, with light-theme stops
  re-stopped to ≥5:1.
- **Guard** — `node scripts/readability.test.mjs` asserts the `--page` /
  `--page-rgb` sync, surface alpha floors, gradient rules, and that no
  retired font family (Inter / Space Grotesk) or font CDN remains in code.
- **Hero snapshot card** — the "Model runs 100% in-browser…" note sits in
  normal flow below the commodity rows (never absolutely positioned), so it
  can never paint over the Water row; documented in
  [`.agents/skills/SKILL.md`](.agents/skills/SKILL.md) §7.
- **Navbar export bar** — the Export button is an accessible disclosure
  (`aria-expanded` / `aria-controls`, Escape returns focus) that expands a
  compact in-flow bar inside the sticky header with PNG / CSV / Markdown
  pill actions; the header grows and page content shifts down instead of
  anything overlaying it. Outside click, tabbing out, a nav-link click, or
  choosing an action dismisses it.

### Festive themes (Chinese New Year / Christmas)

Enable via **Settings → Fonts & themes → Color theme** (`Chinese New Year`
or `Christmas`). `ThemeContext` stores `cny` / `christmas` in
`localStorage` (`tecno.theme`), sets `.dark` plus `.theme-cny` /
`.theme-christmas` and `data-theme` on `<html>`; the inline bootstrap script
in `app/layout.tsx` applies the same classes before first paint to avoid a
light-mode flash. Token overrides live at the end of `app/globals.css`: each
festive block re-points the page / surface / ink / inverted slate ramps and
the teal/brand accents so every existing component re-skins without edits.
`app/festive.css` supplies the external decoration shapes and animations
(lanterns, couplets, ribbons, garlands, ornaments, bells, candy canes,
snowbank). Under `prefers-reduced-motion: reduce` every animation is kept
running but slowed (~2× duration) — never `animation: none` — and the layer
carries `.festive-gentle` for the gentler animated scene. Older
opacity-only `.festive-calm` / `.festive-twinkle-calm` rules were removed.

`FestiveThemeLayer` (`src/components/FestiveThemeLayer.tsx`) is a
client-only decorative layer (`z-[5]`, `pointer-events-none`,
`aria-hidden`) that sits under the z-10 content and never blocks the real
DOM or keyboard interaction. Pure helpers live in `src/lib/festive.ts`:
`isFestiveMode`, `supportsWebGL`, `isSoftwareRenderer`,
`prefersReducedMotion`, `isMobileViewport`, `resolveFestiveQuality`,
`THEME_META` and a seeded PRNG. Rendering path selection — the `mode` union
is `webgl | canvas2d` in `src/lib/festive.ts`; `resolveFestiveQuality`
returns `{ mode, particleCount, dprCap, gentle }` and never freezes:

- **WebGL** (`supportsWebGL()` true — probes with
  `failIfMajorPerformanceCaveat: true` and rejects software renderers via
  `isSoftwareRenderer` (SwiftShader / llvmpipe / softpipe / WARP / Microsoft
  Basic Render)) — Three.js scenes built by the self-contained modules
  `src/components/festive/cnyScene.ts` and
  `src/components/festive/christmasScene.ts` (lazy-loaded client-only, like
  `three` / `gsap`): CNY — centerpiece lantern, orbiting coins and
  envelopes, gold points, burst rings, a 5-lantern string with sagging
  catenary and emissive pulses, a paifang gate with gold shimmer trim, koi
  circling a rippling water disc, bobbing gold ingots and an instanced
  firecracker string with periodic flash; Christmas — tree, star,
  ornaments, gifts and snow, plus a snow ground disc, a wobbling snowman,
  striped candy canes, lampposts with breathing glow and a twinkling
  fairy-light garland and Santa's sleigh gliding a banked oval path — with
  GSAP pulses/interactions and lively idle motion: rotation/yaw, zoom/bob
  (`Math.sin` position), orbiting particles, star spin, sway and light
  pulses. DPR capped at 1.5, 90 desktop / 50 mobile particles; reduced motion
  gets `gentle: true` (speed ×0.55, DPR 1.25, 60 / 36 particles).
  The fallbacks are unchanged: hardware that fails the WebGL probe (or only
  exposes a software renderer) gets the Canvas 2D scene, and reduced-motion
  users still get a gently animated one — nothing freezes.
- **Canvas 2D fallback** (`supportsWebGL()` false, e.g. hardware acceleration
  off or software WebGL) — same motifs drawn on a 2D canvas with
  multi-directional drift/bursts and always-moving velocities; DPR capped at
  1 (desktop 60 / mobile 32 particles; reduced motion: 36 / 24 particles,
  `gentle: true`, speed ×0.55). A `webglcontextlost` event tears the WebGL
  scene down.
- **Reduced motion** — no frozen/calm mode: `gentle: true` slows WebGL and
  Canvas 2D speed (×0.55), lowers particle density and DPR caps, and
  `app/festive.css` roughly doubles animation durations while keeping
  decorations moving.
- The animation loops reschedule inside `try/catch/finally` so a single
  frame error cannot kill the rAF loop; the loop pauses on `document.hidden`
  (`visibilitychange`), and unmount disposes geometries, materials and the
  renderer and reverts the GSAP context.

Unit coverage: `src/lib/__tests__/festive.test.mjs` (9 tests) covers mode
detection, software-renderer rejection, theme metadata, quality resolution,
DPR/particle caps and seeded randomness.

## SEO & metadata

Every indexable route gets a unique title, meta description, canonical URL,
Open Graph and Twitter card from the central generator in
`src/lib/metadata.ts` (`buildMetadata` / `rootMetadata`), applied in server
layouts — the dashboard pages themselves are client components, so metadata
lives in `app/layout.tsx` (home defaults + `%s | TecnoIndicator` template)
and `app/region/[regionId]/layout.tsx` (`generateMetadata` per region).
Social images are generated 1200×630 cards via the `opengraph-image` /
`twitter-image` file conventions (`app/_og/og-image.tsx`), including
per-region variants. The 404 page (`app/not-found.tsx`) has its own title.

| Route | Title | Social image |
| --- | --- | --- |
| `/` | TecnoIndicator — Oil, Electricity & Water Price Forecasts | `/opengraph-image`, `/twitter-image` |
| `/region/[regionId]` | `{Region} Forecasts \| TecnoIndicator` | `/region/[regionId]/opengraph-image` (+ twitter) |
| 404 | Page not found \| TecnoIndicator | — |

Note: `/forecast`, `/solutions`, `/factors`, `/about` are in-page anchor
sections of the single-page dashboard (`/#forecast` etc.), covered by the
home metadata and listed in `sitemap.xml` alongside the real
`/region/[regionId]` routes. Verify any route with
`curl -s localhost:3000/region/africa | grep -o '<title>[^<]*</title>'`.

## Getting started

Requirements: Node 26.x (see `engines`; Node 22 works with a warning) and pnpm
10.11.1 (`corepack enable` picks it up via the `packageManager` field).

```bash
pnpm install
cp .env.example .env.local   # fill in the keys you need (see below)
pnpm dev                     # http://localhost:3000
```

Environment variables (see [`.env.example`](.env.example)): TinyFish keys
(`TINYFISH_KEY_1…8`), Kilo Gateway keys (`KILO_GATEWAY_KEY_1…7`), optional
Upstash Redis (`UPSTASH_REDIS_REST_URL/TOKEN`) or `REDIS_URL/REDIS_TOKEN`,
optional deterministic-analytics overrides (`FUEL_BASE_DIESEL_PRICE`,
`FUEL_FACTOR`, `GRID_LOSS_FACTOR`, `WATER_SCARCITY_MULTIPLIER`), and Supabase
(`NEXT_PUBLIC_SUPABASE_URL`, `NEXT_PUBLIC_SUPABASE_ANON_KEY`) for alerts and
price history. Optional `EIA_API_KEY` (free from
<https://www.eia.gov/opendata/>) supplies monthly EIA Brent/WTI spot series to
the ingest cron; without it, oil history falls back to deterministic
derivation. Optional `SUPABASE_SERVICE_ROLE_KEY` is used **only** by the
server-side price-history ingest cron to write into `price_history` /
`price_history_ingest_runs` — never expose it to the browser.
The app runs with a deterministic offline model when keys are absent, and the
backtest UI falls back to the local client engine if the API is unreachable.

## Scripts

| Command | What it does |
| --- | --- |
| `pnpm dev` | Next.js dev server |
| `pnpm build` | Production build |
| `pnpm start` | Start the production server |
| `pnpm typecheck` | `tsc --noEmit` (strict) |
| `pnpm test` | Unit tests — `tsx --test` over `lib/api/handlers/__tests__`, `lib/api/_shared/__tests__`, `src/lib/__tests__` (99 tests: 90 + 9 festive); includes the backtest, price-history and festive-theme suites (`src/lib/__tests__/backtest.test.mjs`, `src/lib/__tests__/festive.test.mjs` (9), `lib/api/handlers/__tests__/backtest.test.mjs`, `lib/api/handlers/__tests__/priceHistory.test.mjs`) |
| `pnpm test:e2e` | Playwright e2e (`e2e/region-detail.test.mjs`; needs the app running, `BASE_URL` env, Chromium installed) |
| `node scripts/readability.test.mjs` | Design-token / font-audit guard |
| `pnpm preview` / `pnpm deploy` / `pnpm upload` | OpenNext Cloudflare build + preview/deploy/upload |
| `pnpm cf-typegen` | Generate `cloudflare-env.d.ts` via Wrangler |

**Verify before pushing** (all must pass):

```bash
pnpm install && pnpm typecheck && pnpm test && pnpm build
node scripts/readability.test.mjs
```

## API routes

`app/api/**/route.ts` (thin routes delegating to `lib/api/handlers/*`):
`ai-forecast`, `alerts` (+ `alerts/evaluate`), `analytics`, `regional-analytics`,
`dynamic-factors`, `regional-factors`, `forecast`, `regional-forecast`,
`prices`, `rates`, `solutions`, `telemetry`, `health`, `backtest` (GET/POST run
or CSV), `history` (GET monthly price series), and crons `cron/curate-factors`
(daily 02:00 UTC), `cron/evaluate-alerts` (daily 03:00 UTC) and
`cron/ingest-prices` (daily 04:00 UTC) as configured in `vercel.json`.

## Historical data & backtesting

### Data sources and flow

1. **Supabase `price_history`** — monthly rows per `(commodity, region,
   period, source)` read through `readPriceHistory()` in
   `lib/api/handlers/price-history.ts` using the anon key (public SELECT).
2. **Deterministic 10-year model series** — `generateHistoricalSeries()` in
   `src/lib/backtest/history.ts` produces 120 seeded monthly points anchored
   to `regionById(region).bases[commodity]`, including historical shocks
   (2020 oil crash, 2022 oil spike, Europe power spike, Africa/Oceania water
   drought). It is always available offline and is the fallback when Supabase
   has no rows.
3. **Merge** — `mergeHistoryWithLive(base, live)` overlays Supabase rows over
   matching model periods so live history wins where present.
4. **Pure engine** — `runBacktest()` in `src/lib/backtest/engine.ts` is shared
   by `/api/backtest` and the browser hook `useBacktest()`
   (`/api/history` serves the series via `getHistorySeries()` in
   `lib/api/handlers/backtest.ts`), which falls back to the local engine
   (`dataSource: "local_model"`) if the
   API cannot be reached. For the forecast strategy it runs a rolling-origin
   evaluation over the 10-year history: the UI's Forecast horizon select
   offers 1, 2, 3, 4, 6 and 12 months, while the engine validates
   `horizonMonths` in the range 1–24 (default 6).

Daily ingestion (`/api/cron/ingest-prices`, 04:00 UTC in `vercel.json`) pulls
EIA API v2 monthly spot prices (`RBRTE` Brent, `RWTC` WTI) for oil and World
Bank indicators for electricity/water reference levels, normalizes them to
first-of-month periods and upserts them through the service-role path.
Without `EIA_API_KEY` or `SUPABASE_SERVICE_ROLE_KEY`, ingestion degrades
gracefully and the API keeps serving the deterministic model history.

### Table schema (`supabase/schema.sql`)

- `price_history` — `commodity`, `region`, `period` (`date`, day = 1),
  `price numeric(14,4)`, `unit`, `source`, `source_series`, `ingested_at
  timestamptz`; composite primary key `(commodity, region, period, source)`
  (includes the `period` partition column so TimescaleDB can convert it).
  Read indexes: `(commodity, region, period desc)` and `(period desc)`.
- `price_history_ingest_runs` — per-run observability (`started_at`,
  `finished_at`, `status`, `rows_written`, `summary`, `error`), service-role
  only with no anon policies.
- **RLS** — anon/authenticated get read-only `SELECT` on `price_history`; no
  write policies. Writes require the service-role key or the
  `upsert_price_history(jsonb)` RPC, which is `SECURITY DEFINER` with
  `set search_path = ''`, schema-qualified names, execute revoked from
  `public`/`anon`/`authenticated` and granted to `service_role`. It performs
  atomic `insert ... on conflict (...) do update` in batches of 500 rows.
- **TimescaleDB (optional)** — if the `timescaledb` extension is installed,
  the schema converts `price_history` into a hypertable partitioned on
  `period`; errors are swallowed so plain Postgres/Supabase remains safe.

### Cron setup and manual ingestion

Cron routes configured in `vercel.json`:

- `/api/cron/curate-factors` — daily 02:00 UTC
- `/api/cron/evaluate-alerts` — daily 03:00 UTC
- `/api/cron/ingest-prices` — daily 04:00 UTC

Trigger an ingest manually (GET or POST both work):

```bash
curl -X POST "$APP_URL/api/cron/ingest-prices"
```

The route returns an ingest summary (`ok`, `checked`, `written`, `series`,
optional `errors`), and writes a run row to `price_history_ingest_runs`.

### Backtest API examples

```bash
# Alert-threshold backtest over the last ten years
curl -X POST "$APP_URL/api/backtest" \
  -H 'Content-Type: application/json' \
  -d '{
    "commodity": "oil",
    "region": "global",
    "strategy": "alert",
    "direction": "above",
    "threshold": 100,
    "yearFrom": 2017,
    "yearTo": 2026
  }'

# Forecast strategy via query params, with CSV output
curl "$APP_URL/api/backtest?commodity=electricity&region=europe&strategy=forecast&horizonMonths=6&format=csv"

# Raw monthly history
curl "$APP_URL/api/history?commodity=oil&region=global&from=2016-01-01&to=2026-12-01"
```

Success response (`POST`/`GET` without `format=csv`):

```json
{
  "ok": true,
  "result": {
    "request": { "commodity": "oil", "region": "global", "strategy": "alert" },
    "strategy": "alert",
    "metrics": {
      "observations": 120,
      "hitRate": 0.62,
      "falseAlarmRate": 0.38,
      "buyHoldReturnPct": 12.4,
      "maxDrawdownPct": 44.1,
      "avgPrice": 96.2,
      "minPrice": 42.8,
      "maxPrice": 151.3,
      "annualizedVolatilityPct": 31.5
    },
    "timeline": [{ "period": "2017-01-01", "actual": 88.1, "alertFired": false }],
    "annual": [{ "year": 2017, "avgActual": 90.2, "avgForecast": null, "alertFires": 4, "hitRate": 0.5 }],
    "summary": "Alert above 100 USD/bbl would have fired ..."
  },
  "dataSource": "supabase",
  "count": 120
}
```

`dataSource` is `"supabase"` when live rows were merged in, otherwise
`"historical_model"`. Errors use
`{ "ok": false, "error": { "code": "validation_error", "message": "...", "field": "threshold" } }`
with HTTP 400 or 500. Passing `"format": "csv"` in the POST body or
`?format=csv` on the query returns `text/csv` (a `backtestToCsv` download).
`/api/history` returns
`{ ok: true, commodity, region, points: [{ period, price, source }], dataSource, count, from, to }`.

### Manual setup steps

1. Run `supabase/schema.sql` once in the Supabase SQL editor (idempotent —
   creates alerts, `price_history`, ingest runs, RLS policies, the upsert RPC
   and the optional hypertable conversion).
2. Set `NEXT_PUBLIC_SUPABASE_URL` + `NEXT_PUBLIC_SUPABASE_ANON_KEY` for reads,
   `SUPABASE_SERVICE_ROLE_KEY` for cron writes, and optionally `EIA_API_KEY`
   for official EIA oil series.
3. Trigger `curl -X POST "$APP_URL/api/cron/ingest-prices"` once to seed rows;
   subsequent runs happen daily at 04:00 UTC via Vercel cron.
4. Optional TimescaleDB: enable the extension in your Postgres/Supabase
   project and re-run the schema (the guarded `create_hypertable` block
   converts `price_history` on `period` if available).
5. The dashboard **Backtest** section (`#backtest`) runs immediately via
   `useBacktest()`; users can also load a saved alert as a preset. If the API
   is unavailable, results are computed locally from the 10-year model series.

## Project structure

```text
.
├── app/                          # Next.js App Router
│   ├── api/                      # Route handlers (see API routes above)
│   │   ├── ai-forecast/route.ts
│   │   ├── alerts/route.ts · alerts/evaluate/route.ts
│   │   ├── analytics/route.ts · regional-analytics/route.ts
│   │   ├── backtest/route.ts · history/route.ts
│   │   ├── cron/curate-factors/route.ts · cron/evaluate-alerts/route.ts
│   │   ├── cron/ingest-prices/route.ts
│   │   ├── dynamic-factors/route.ts · regional-factors/route.ts
│   │   ├── forecast/route.ts · regional-forecast/route.ts
│   │   ├── health/route.ts · prices/route.ts · rates/route.ts
│   │   ├── solutions/route.ts · telemetry/route.ts
│   ├── region/[regionId]/         # Regional detail route
│   │   ├── page.tsx               #   Chart, factors, exports (client)
│   │   ├── layout.tsx             #   Server layout: per-region generateMetadata
│   │   └── opengraph-image.tsx · twitter-image.tsx  # Per-region social cards
│   ├── _og/og-image.tsx          # Shared 1200×630 social-card renderer (next/og)
│   ├── opengraph-image.tsx · twitter-image.tsx      # Home social cards
│   ├── fonts.css                 # Self-hosted Fontsource imports (Signal Horizon type)
│   ├── festive.css               # Festive decoration shapes/animations (lanterns, couplets, garlands, snowbank)
│   ├── globals.css               # Tailwind 4 theme tokens, atmosphere/reading-layer, glass, motion, .theme-cny/.theme-christmas overrides
│   ├── layout.tsx                # Root layout: providers, atmosphere stage, festive layer, JSON-LD, favicon, root metadata
│   ├── not-found.tsx             # Branded 404 with its own metadata
│   ├── page.tsx                  # Home dashboard (live market, polling, sections)
│   ├── robots.ts · sitemap.ts
├── src/
│   ├── components/               # Navbar, Hero, Footer, Logo, Ticker,
│   │                             # ForecastTool, MarketIndexStrip, SolutionsSection,
│   │                             # FactorsSection, CorrelationSection,
│   │                             # RegionalEvaluation, AlertsPanel, BacktestPanel,
│   │                             # AboutSection, CurrencySelector, SettingsMenu,
│   │                             # FestiveThemeLayer (Three.js / GSAP / Canvas 2D),
│   │                             # Reveal, icons
│   │   ├── festive/              # Self-contained 3D scene builders (lazy-loaded)
│   │   │   ├── cnyScene.ts         # CNY: lantern string, paifang gate, koi pond,
│   │   │   │                       # ingots, firecrackers, coins/envelopes, bursts
│   │   │   └── christmasScene.ts   # Christmas: snow ground, snowman, candy canes,
│   │   │                           # lampposts, fairy-light garland, flying sleigh
│   │   ├── context/                  # ThemeContext, FontContext, CurrencyContext, UnitContext
│   ├── hook/                     # useLiveMarket, useAlerts, useBacktest, useFlash
│   ├── i18n/                     # LanguageContext, dictionaries, regionText, withLang
│   ├── lib/                      # model, fonts, metadata (SEO generator), correlation,
│   │   │                         # currencies, units, events, markdown, regionDetail,
│   │   │                         # truncate, alerts/userKey, backtest, festive helpers
│   │   ├── backtest/
│   │   │   ├── types.ts          # BacktestRequest/Result/metrics/validation error
│   │   │   ├── history.ts        # deterministic 10-year series, merge, stats
│   │   │   └── engine.ts         # pure alert + forecast backtest engine, CSV, formatter
│   │   └── __tests__/            # backtest.test.mjs, correlation.test.mjs, regionDetail.test.mjs,
│   │                             # festive.test.mjs
│   └── utils/cn.ts               # clsx + tailwind-merge helper
├── lib/
│   ├── api/_shared/              # cache, redis, http, regions, language/translate,
│   │                             # keylessRouter, kiloRouter, tinyfishRouter,
│   │                             # validation, deterministicAnalytics, userActivity (+ __tests__)
│   ├── api/handlers/             # forecast, ai-forecast, analytics, alerts,
│   │                             # dynamic/regional factors, solutions,
│   │                             # health, cron-curate-factors, factor-analysis,
│   │                             # price-history, price-history-ingest, backtest
│   │   └── __tests__/            # alerts, backtest, forecast, language, priceHistory,
│   │                             # regionalFactors
│   └── supabase/                 # client.ts, server.ts
├── e2e/region-detail.test.mjs    # Playwright region-page e2e (exports, API routing)
├── scripts/readability.test.mjs  # Design-token sync + retired-font/CDN guard
├── supabase/schema.sql           # Alerts + price history schema (optional TimescaleDB + upsert RPC)
├── public/_headers               # Cloudflare response headers
├── images/                       # Brand marks (LoBot logo / trademark SVGs, PNG)
├── .agents/
│   └── skills/
│       ├── SKILL.md                 # Repo skill index: frontend-design skill + TecnoIndicator application notes
│       ├── enhance-motion/          # Installed skills.sh motion/animation skill (kensaurus/skills)
│       ├── enhance-web-web3d/       # Installed skills.sh 3D / WebGL / GSAP motion skill (kensaurus/skills)
│       ├── frontend-design/         # Installed skills.sh visual/accessibility design skill
│       ├── immersive-3d-web/        # Installed skills.sh immersive WebGL scene skill (flaeren/immersive-3d-web)
│       └── vercel-react-best-practices/       # Installed skills.sh React/Next.js performance skill
├── .github/
│   ├── workflows/                # nextjs.yml, nodejs.yml
│   └── ISSUE_TEMPLATE/           # bug_report.md, feature_request.md
├── .env.example                  # All supported environment variables
├── skills-lock.json              # skills.sh install lockfile
├── AGENT_PROMPT.md               # Agent/subagent operating prompt for this repo
├── next.config.ts · postcss.config.mjs
├── open-next.config.ts · wrangler.toml   # Cloudflare OpenNext deployment
├── vercel.json                   # Vercel build/functions/crons
├── tsconfig.json · package.json · pnpm-lock.yaml
└── LICENSE                       # MIT
```

---

## 🤝 Contributing

We welcome contributions from everyone, including AI-generated and AI-assisted code.

### Our Standards

- Be respectful and inclusive.
- Provide constructive feedback.
- Focus on improving the project.

### Contribution Guidelines

- All contributions are welcome (features, bug fixes, documentation, design improvements, etc.).
- AI-generated / AI-assisted contributions are explicitly allowed, but you must rigorously test the codebase before pushing.
- Always run the site in multiple browsers and test responsiveness, the 3D scene on a low-end device, keyboard navigation and reduced-motion mode.
- Open a Pull Request with a clear description of changes.
- You are required to justify why your UI looks better and more consistent compared to the original one if your Pull Request changes the UI.
- Ensure your code passes `npm run typecheck`, `npm run lint` and `npm run build` before submitting.
- Reference any related issues.

Violations of this Code of Conduct may result in temporary or permanent bans from the project.

---

## 📄 License

**BSD 3-Clause License** — see [LICENSE](LICENSE) for details.

```
Copyright (c) 2026, LoBot LLC
```

---

## 🙏 Credits

**Author & Maintainer**
🤖 [LoBot LLC](https://github.com/LoBot-LLC)
