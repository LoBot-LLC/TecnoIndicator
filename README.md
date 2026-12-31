# LoBot TecnoIndicator

Real-time 10-year forecasts for global **oil**, **electricity** and **water**
prices — interactive scenarios with confidence bands, five-region evaluation,
dynamic driver (factor) analysis, price-threshold alerts, and exportable
analytics (PNG / CSV / Markdown). Part of the LoBot LLC product family.

The UI follows the **"Signal Horizon"** design system of
[`LoBot-LLC/homepage`](https://github.com/LoBot-LLC/homepage): self-hosted
Bricolage Grotesque / Geist / Geist Mono / Instrument Serif type, a deep-space
teal palette, glass surfaces, and a layered reading surface between the
atmosphere and the words. See [Design system](#design-system-signal-horizon)
and [`.agents/skills/SKILL.md`](.agents/skills/SKILL.md).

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
- **Personalisation** — light / dark / system theme, currency & unit
  conversion, multi-language UI, and a typeface picker with 9 self-hosted
  families: Signal Geist, Bricolage Display, Geist Mono, Instrument Serif,
  plus the award-winning Literata, Mona Sans, Roboto Flex, Sometype Mono,
  and Libre Franklin.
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
| Icons | lucide-react ^1.45.0 |
| Backend/data | Supabase (`@supabase/ssr` ^0.12.7, `@supabase/supabase-js` ^2.120.0) for alerts; optional Upstash Redis cache; TinyFish search/fetch and Kilo Gateway keys for AI curation |
| Feature flags | `flags` ^4.3.1 |
| Utilities | `clsx` 2.1.1, `tailwind-merge` 3.4.0, `dotenv` ^18.0.7 |
| Tests | Node built-in test runner via `tsx` ^4.23.15 (unit), Playwright ^1.64.0 (e2e) |
| Deploy | Vercel (`vercel.json`, Fluid compute, iad1) **or** Cloudflare Workers via OpenNext (`@opennextjs/cloudflare` ^1.21.0, `wrangler` ^4.173.1, `open-next.config.ts`, `wrangler.toml`) |
| Runtime | Node `26.x` per `engines` (older Node 22 installs/builds with an engine warning) |

> Deliberate deviation from the homepage: the homepage renders a persistent
> three.js WebGL world. TecnoIndicator is a data dashboard, so it ports the
> homepage's CSS/DOM readability architecture (atmosphere → reading-layer
> scrims → glass surfaces) and **does not** bundle a WebGL engine.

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
(`NEXT_PUBLIC_SUPABASE_URL`, `NEXT_PUBLIC_SUPABASE_ANON_KEY`) for alerts.
The app runs with a deterministic offline model when keys are absent.

## Scripts

| Command | What it does |
| --- | --- |
| `pnpm dev` | Next.js dev server |
| `pnpm build` | Production build |
| `pnpm start` | Start the production server |
| `pnpm typecheck` | `tsc --noEmit` (strict) |
| `pnpm test` | Unit tests — `tsx --test` over `lib/api/handlers/__tests__`, `lib/api/_shared/__tests__`, `src/lib/__tests__` |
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
`prices`, `rates`, `solutions`, `telemetry`, `health`, and crons
`cron/curate-factors` (daily 02:00 UTC) and `cron/evaluate-alerts` (daily
03:00 UTC) as configured in `vercel.json`.

## Project structure

```text
.
├── app/                          # Next.js App Router
│   ├── api/                      # Route handlers (see API routes above)
│   │   ├── ai-forecast/route.ts
│   │   ├── alerts/route.ts · alerts/evaluate/route.ts
│   │   ├── analytics/route.ts · regional-analytics/route.ts
│   │   ├── cron/curate-factors/route.ts · cron/evaluate-alerts/route.ts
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
│   ├── globals.css               # Tailwind 4 theme tokens, atmosphere/reading-layer, glass, motion
│   ├── layout.tsx                # Root layout: providers, atmosphere stage, JSON-LD, favicon, root metadata
│   ├── not-found.tsx             # Branded 404 with its own metadata
│   ├── page.tsx                  # Home dashboard (live market, polling, sections)
│   ├── robots.ts · sitemap.ts
├── src/
│   ├── components/               # Navbar, Hero, Footer, Logo, Ticker,
│   │                             # ForecastTool, MarketIndexStrip, SolutionsSection,
│   │                             # FactorsSection, CorrelationSection,
│   │                             # RegionalEvaluation, AlertsPanel, AboutSection,
│   │                             # CurrencySelector, SettingsMenu, Reveal, icons
│   ├── context/                  # ThemeContext, FontContext, CurrencyContext, UnitContext
│   ├── hook/                     # useLiveMarket, useAlerts, useFlash
│   ├── i18n/                     # LanguageContext, dictionaries, regionText, withLang
│   ├── lib/                      # model, fonts, metadata (SEO generator), correlation,
│   │                             # currencies, units, events, markdown, regionDetail,
│   │                             # truncate, alerts/userKey (+ __tests__)
│   └── utils/cn.ts               # clsx + tailwind-merge helper
├── lib/
│   ├── api/_shared/              # cache, redis, http, regions, language/translate,
│   │                             # keylessRouter, kiloRouter, tinyfishRouter,
│   │                             # validation, deterministicAnalytics, userActivity (+ __tests__)
│   ├── api/handlers/             # forecast, ai-forecast, analytics, alerts,
│   │                             # dynamic/regional factors, solutions,
│   │                             # health, cron-curate-factors, factor-analysis (+ __tests__)
│   └── supabase/                 # client.ts, server.ts
├── e2e/region-detail.test.mjs    # Playwright region-page e2e (exports, API routing)
├── scripts/readability.test.mjs  # Design-token sync + retired-font/CDN guard
├── docs/SUBAGENT_PLAN.md         # Subagent foundation plan for the redesign workstreams
├── supabase/schema.sql           # Alerts schema
├── public/_headers               # Cloudflare response headers
├── images/                       # Brand marks (LoBot logo / trademark SVGs, PNG)
├── .github/
│   ├── workflows/                # nextjs.yml, nodejs.yml
│   └── ISSUE_TEMPLATE/           # bug_report.md, feature_request.md
├── .agents/
│   ├── skills/SKILL.md           # Signal Horizon + frontend-design skills
│   └── skills/frontend-design/SKILL.md
├── .env.example                  # All supported environment variables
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
