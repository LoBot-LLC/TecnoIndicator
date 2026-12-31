---
name: signal-horizon-redesign
description: Verified rules for keeping TecnoIndicator visually consistent with LoBot-LLC/homepage ("Signal Horizon") — self-hosted fonts, palette tokens, reading-layer scrims, glass surfaces and gradient-type survival rules. Use whenever changing fonts, colours, surfaces, atmosphere or motion in this repo.
---

# Skill: Signal Horizon redesign (verified)

Source of truth: `LoBot-LLC/homepage` — `src/app/fonts.css`,
`src/app/globals.css`, `src/app/layout.tsx`. Port the CSS/DOM readability
architecture; do **not** port the three.js world engine into this data
dashboard (no WebGL dependency — see `docs/SUBAGENT_PLAN.md` Agent 3).

## 1. Fonts — self-hosted, never a CDN (verified fix)

- Import in `app/fonts.css` (imported before `globals.css` in layout):
  `@fontsource-variable/bricolage-grotesque/opsz.css` (display),
  `@fontsource-variable/geist` (sans), `@fontsource-variable/geist-mono`
  (labels), `@fontsource/instrument-serif/400.css` + `400-italic.css`.
- Family names are `"Bricolage Grotesque Variable"`, `"Geist Variable"`,
  `"Geist Mono Variable"`, `"Instrument Serif"`. Wire them as Tailwind
  v4 `--font-sans/--font-display/--font-mono/--font-serif` in `@theme`.
- **Verified pitfall:** the old runtime loader in `FontContext` injected
  `fonts.googleapis.com` links and the layout preconnected to Google.
  Both are removed. The font picker (`src/lib/fonts.ts`) now offers only
  self-hosted system families; `FontContext` sets CSS variables only.
  Legacy stored keys (e.g. `inter`, `space-grotesk`) must fall back to
  the default instead of breaking — `getFont()` guarantees this.
- Audit: `grep -rn "googleapis\|Inter\|Space Grotesk" app src` → no hits
  (except changelog comments).

## 2. Tokens — channel form for scrims (verified)

- Homepage palette: brand teal scale anchored `--color-brand-400:
  #2dd4bf`, `--color-ember: #fb7185`, `--color-signal: #22d3ee`;
  ink scale `#04060b…#16242f`; mist `#f6fbfa…`.
- Page vars come in pairs: `--page` (hex) **and** `--page-rgb`
  (space-separated channels). Scrims must use `rgb(var(--page-rgb) / α)`.
  `color-mix()` scrims get transpiled to opaque fallbacks in some
  pipelines and hide the atmosphere — never use them for scrims.
  Assert `--page-rgb` equals `--page`'s channels (`scripts/readability.test.mjs`).
- Alpha floors (asserted): `--surface` ≥0.80 dark / ≥0.86 light —
  panels over a live background must be surfaces, not tints.
- `--ink-mute` must clear WCAG 2.2 AA (≥4.5:1) on `--page` *and*
  `--page-2` in both themes: light `#587379`, dark `#7d9aa0`.
- Legacy classes (`bg-base`, `bg-panel`, `border-line`, `border-line-strong`,
  `text-slate-50…900`, `text-oil/elec/water`, `bg-panel-2`) are kept as
  aliases pointing at the new vars so existing components re-skin
  centrally. Change the token, not 200 call sites.

## 3. Reading layer — architecture, not screenshots (verified)

Layer order, bottom → top: `.atmosphere` (z 0) → `.reading-layer__base/
__column/__edge` (z 2, inside a fixed stage) → `.vignette` (z 1) +
`.grain` (z 2) → `main` (z 10) → navbar (z 50) → settings portals.

- Grain/vignette sit **under** content. Grain over headlines destroys
  legibility for zero benefit.
- `.reading-layer__base`: vertical wash, strong top/bottom, weak middle.
- `.reading-layer__column`: horizontal page-solid gradient under the
  left copy column on desktop; gentle vertical band below `lg`.
- `.reading-text`: halo via `text-shadow` in page-rgb only.
- `.reading-sheet`: feathered `::before` sheet for long-form columns.
- `@media (prefers-contrast: more)`: raise scrim alphas to ~0.94–0.96,
  drop text-shadow and backdrop-filter. This is the one place hiding
  the atmosphere is correct.
- `@media (prefers-reduced-motion: reduce)`: reveal/marquee/pulse/
  float animations off, content fully visible.

## 4. Gradient type — two survival rules (verified, homepage globals.css)

1. Longhands only: `background-image` + `background-clip: text`.
   **Never** the `background` shorthand (resets the clip) and re-declare
   the clip in every theme override.
2. **Never** `filter` on the element (Chromium clips glyphs at the
   layer edge). Transparent fill only inside
   `@supports (background-clip: text)`.
3. Light-theme stops must clear 5:1 on `--page`: dark pastels
   (`#5eead4…`) measure ~1.4:1 on light — re-stop to
   `#0f766e/#0e7490/#047857/#115e59` under `html:not(.dark)`.

## 5. Type craft

- `.font-display`: Bricolage, 700, `letter-spacing:-0.032em`,
  `line-height:0.95`, `text-wrap:balance`, `hanging-punctuation:first last`.
  Larger steps: `.display-xl/.display-lg/.display-md` clamps.
- `.serif-accent`: exactly one italic Instrument Serif word inside a
  grotesque headline — the anti-template move. Use sparingly (hero H1).
- `.eyebrow`: Geist Mono, 0.6875rem, `0.24em` tracking, with a 1.75rem
  hairline `::before`. Body: Geist, `letter-spacing:-0.005em`,
  `tabular-nums lining-nums` (dashboard numerals must not jitter).

## 6. Verification (run all before claiming done)

```bash
pnpm install --frozen-lockfile   # or pnpm install
pnpm typecheck
pnpm test                        # unit: lib/api + src/lib
pnpm test:e2e                    # node --test e2e/*.test.mjs
pnpm build                       # production build
node scripts/readability.test.mjs  # token/alpha/channel sync guard
grep -rn "googleapis\|Space Grotesk" app src   # must be empty
```

Node note: `package.json` declares `engines.node: 26.x`; older Node
(here 22) still installs/builds with warnings — do not "fix" engines
as part of a UI task.

## 7. Verified-fix log (2026 Signal Horizon redesign)

- **Google Fonts fully removed.** Layout preconnects + stylesheet and
  `FontContext` runtime `<link>` injection deleted; fonts self-host via
  Fontsource (`app/fonts.css`). Guard: `scripts/readability.test.mjs`
  greps `app/`+`src/` code for `fonts.googleapis|fonts.gstatic` and the
  retired `"Inter"` / `Space Grotesk` families — must stay empty.
- **Chart.js fonts were still naming retired families** (`ForecastTool`,
  `RegionalEvaluation` axis/tooltip fonts: `"Inter"`, `"Space Grotesk"`).
  With the CDN gone they silently fell back to system sans. Verified fix:
  `"Geist Variable"` for axes/tooltips, `"Bricolage Grotesque Variable"`
  for the chart title font. Caught by the readability guard, not by eye.
- **Logo wordmark invisible in light mode.** `Logo` variant="lobot"
  hardcoded `text-white` (footer on light surface = white-on-white).
  Fixed to `text-slate-900 dark:text-white`.
- **`.glass` vs Tailwind utilities:** unlayered custom CSS (`.glass`,
  `.eyebrow`, `.font-display`) outranks layered utilities regardless of
  specificity — e.g. `border-x-0`/`hover:border-*` utilities will *not*
  override `.glass`. Use `bg-[var(--surface)]` utilities or unlayered
  rules deliberately; don't fight the cascade.
- **Legacy slate inversion kept on purpose.** Components rely on the
  dark-mode slate inversion (`dark:text-slate-500` = muted on dark).
  The redesign re-points the tokens (mist/ink hues, same luminance
  order) instead of rewriting every `dark:` class.
- **Water accent unified to homepage `--color-signal` `#22d3ee`**
  (was sky `#38bdf8` in `--color-water` and 8 hardcoded copies incl.
  `COMMODITIES` in `src/lib/model.ts` and Chart.js datasets).
- **Absolutely-positioned badges overlap their siblings (verified fix).**
  The hero snapshot card's "Model runs 100% in-browser…" pill used
  `absolute -bottom-3 left-6` inside the card's relative `.tilt-inner`.
  Absolutely-positioned elements leave normal flow — neighbours act as
  if they don't exist — so the pill painted straight over the Water row
  (its `USD/m³` unit was partially covered). Verified fix: keep such
  notes **static in flow** below the rows (`mt-4 flex` wrapper + inline
  pill span); the card grows to fit and nothing can be covered. Audit:
  `grep -rn "absolute -bottom" src app` must stay empty; confirm the
  served HTML (`curl localhost:3100/`) has no `-bottom-3` badge class.
- **Floating header dropdowns convolute the UI (verified fix).** The
  navbar Export menu was an absolutely-positioned glass card
  (`absolute right-0 mt-2 w-52`) floating over page content — it competed
  for the same screen space as the hero and visually detached from its
  trigger. Verified fix: a **non-modal disclosure** (WAI APG pattern) —
  the toggle carries `aria-expanded` + `aria-controls="export-actions"`,
  and the actions render as a slim **in-flow bar inside the sticky
  header** (`#export-actions`, `.export-bar-in` entrance, compact pills).
  The header grows; nothing overlays content. Escape closes and returns
  focus to the toggle; pointer-down outside the header, nav-link clicks,
  and choosing an action close it. Audit: no `absolute right-0` dropdown
  may remain in `Navbar.tsx`; served HTML must contain
  `aria-controls="export-actions"` and zero `glass absolute` menus.
  Same lesson as the badge fix above: in-flow beats absolute in headers.
- **Correction — Export must be an anchored dropdown (verified fix,
  supersedes the in-flow bar above).** Product feedback: the in-flow
  header bar was the wrong format; the PNG/CSV/MD options belong in a
  dropdown attached to the Export button. Verified implementation: the
  toggle sits in a `relative` wrapper; the menu is
  `absolute right-0 top-full mt-2 w-56 origin-top-right` glass with
  compact `p-1.5` items and a `.export-menu-in` entrance (fade +
  translateY(-4px) scale(.98), expo easing, reduced-motion safe).
  Semantics kept from the disclosure research: `aria-expanded` +
  `aria-controls="export-menu"`, items are real buttons next in DOM
  order (Tab flows toggle → items), Escape closes and returns focus to
  the toggle, outside-pointer-down / nav-link click / item choice
  closes. Lessons that still hold from the original complaint: keep it
  compact (w-56, py-2.5 items), attached (top-full of the trigger, not
  detached), and dismissible — a dropdown, but one that never reads as
  a floating panel. Audit: no `export-actions`/`export-bar-in` strings
  may remain; served HTML carries `aria-controls="export-menu"`.
- **Anchored dropdown must still be minimal (verified amendment).**
  Even an attached dropdown reads as "competing for space" if it's big
  or lingers in the sticky header. Current verified sizing: `w-48`,
  `mt-1.5`, `rounded-xl p-1 shadow-lg`, items `px-2.5 py-2 text-[13px]`
  with 14px icons and `whitespace-nowrap` (fits EN/ES/VI labels without
  wrapping) — ~105px tall vs ~136px before. Dismissal stays deliberate
  (research: click-opened menus must not auto-close on mouse-leave —
  it interrupts mid-selection), but two deliberate signals were added:
  **scrolling** closes it, and **Tabbing focus out** of the
  toggle+menu wrapper closes it (`onBlur` + `relatedTarget` check).
  Escape still returns focus to the toggle. Audit: menu classes in the
  built chunk read `mt-1.5 w-48 … rounded-xl p-1 shadow-lg`.
- **Correction 2 — Export format is the in-flow bar (verified fix,
  supersedes the anchored-dropdown entries above).** Latest product
  direction: any dropdown anchored to the button still competes for
  screen space over the hero; the required format is the **in-flow
  bar** — the sticky header itself expands (`#export-actions`,
  `.export-bar-in` entrance) and page content is pushed down, so
  nothing ever overlays anything (APG disclosure: panel in page flow
  vs panel opening over content). Current verified implementation:
  toggle keeps `aria-expanded` + `aria-controls="export-actions"` +
  Escape-returns-focus; bar holds a mono `Export` label and compact
  pills (`px-3 py-1.5 text-[13px]`, 14px icons, `whitespace-nowrap`).
  Dismissal: outside-click (header ref), Escape, tabbing focus out of
  the header, nav-link click, item choice. The dropdown-era
  scroll-close was removed — in a sticky in-flow bar it would collapse
  the header mid-scroll for no benefit. Audit: no `export-menu` /
  `absolute right-0` strings may remain in Navbar/globals; served HTML
  carries `aria-controls="export-actions"`, built CSS carries
  `.export-bar-in`. Format history: floating dropdown → in-flow bar →
  anchored dropdown → compact dropdown → **in-flow bar (current)**;
  follow the latest product direction, keep the compact sizing and
  deliberate dismissal either way.

## 8. SEO & metadata system (verified)

External skill utilized: **optimise-seo** (`mblode/agent-skills`, via
skills.sh — <https://www.skills.sh/mblode/agent-skills/optimise-seo>).
Applied from it: (a) allowed surface = `metadata`/`generateMetadata`,
JSON-LD, `app/sitemap.ts`, `app/robots.ts`, error pages; (b) read the
**bundled** Next docs matching the installed version
(`node_modules/next/dist/docs/01-app/...`) before coding metadata/OG
work; (c) verify with **served-page evidence**, not just build success.

System (verified by curl on the production build):

- **Generator utility:** `src/lib/metadata.ts` — `buildMetadata(input)`
  (unique title/description/canonical, Open Graph, Twitter
  `summary_large_image`, robots incl. `googleBot` max-image-preview)
  and `rootMetadata()` (`metadataBase` + title template
  `%s | TecnoIndicator`). Root layout uses it; JSON-LD Organization/
  WebSite scripts and the homepage `SoftwareApplication` schema are
  unchanged.
- **Client pages can't carry metadata.** `/` and `/region/[regionId]`
  are `"use client"` — metadata lives in server layouts:
  `app/layout.tsx` (home) and `app/region/[regionId]/layout.tsx`
  (`generateMetadata`, `params: Promise<...>` in Next 16) producing
  e.g. `<title>Africa Forecasts | TecnoIndicator</title>` with the
  region blurb as description. Unknown regions get a "Region not
  found" title instead of crashing.
- **Social images are file conventions, not `openGraph.images`:**
  `app/opengraph-image.tsx` + `app/twitter-image.tsx` and per-region
  variants render 1200×630 cards via the shared Satori renderer in
  `app/_og/og-image.tsx` (deep-space palette, solid translucent discs
  — no gradients in Satori). When metadata omits `images`, Next injects
  absolute URLs resolved through `metadataBase`.
- **Verified pitfall:** `generateImageMetadata` items require an `id`
  on *every* item — including during build page-data collection when
  `params` may be empty. Our per-region image therefore uses a static
  `alt` export instead (the region name is rendered into the image).
- **404** has its own server page + metadata (`app/not-found.tsx`,
  "Page not found | TecnoIndicator", no canonical).
- **Sitemap** lists the home anchors (`/#forecast` etc. — there are no
  standalone `/forecast` routes; only `/api/forecast`) plus every real
  `/region/{global,americas,europe,asia,africa,oceania}` route.
- **Audit (must all hold after `pnpm build` + `pnpm start`):**
  `curl -s localhost:3100/` shows title/description/canonical/
  `og:image`/`twitter:card`; `/region/africa` shows the templated
  title + regional `og:image`; `/opengraph-image` and
  `/region/africa/opengraph-image` return `200 image/png`;
  `/sitemap.xml` contains all six `/region/...` URLs.

## 9. Supabase Postgres best practices (installed skill)

External skill utilized: **supabase-postgres-best-practices** — installed from
skills.sh (<https://skills.sh/supabase/agent-skills/supabase-postgres-best-practices>).

- **Install command:**
  `npx skills add https://github.com/supabase/agent-skills --skill supabase-postgres-best-practices`
- **Local path:** `.agents/skills/supabase-postgres-best-practices/` (tracked
  in `skills-lock.json`; source `supabase/agent-skills`).
- **When to use:** load/read it before any SQL, schema, RLS, index, trigger,
  migration or data-ingestion change that touches Postgres/Supabase in this
  repo (including `supabase/schema.sql` and the `price_history` ingest path).

Rules applied in this repo (`supabase/schema.sql` + price-history handlers):

- **Composite primary key includes the partition column** — `price_history`
  uses `primary key (commodity, region, period, source)` (no serial id) so
  TimescaleDB can convert it into a hypertable partitioned on `period`
  (`create_hypertable(..., if_not_exists => true, migrate_data => true)`
  inside a guarded `do $$` block that no-ops on plain Postgres/Supabase).
- **Indexes match query shapes** — covering/ordered read indexes on
  `(commodity, region, period desc)` and `(period desc)`; alerts keep
  user-key and partial-active indexes.
- **RLS** — wrap auth helper calls as `(select ...)` in policies (snapshot
  once per statement instead of per row). Market data gets public
  read-only `SELECT` policies for `anon, authenticated`; no write policies
  exist for client roles. Ingest-run rows have RLS enabled with no anon
  policies.
- **SECURITY DEFINER wiring** — `upsert_price_history(jsonb)` sets
  `search_path = ''`, schema-qualifies every identifier (`public.price_history`,
  `public.upsert_price_history`), revokes execute from `public, anon,
  authenticated`, and grants execute to `service_role` only.
- **Atomic upserts** — `insert ... on conflict (commodity, region, period,
  source) do update set ...`, preserving idempotent re-ingests.
- **Types** — `timestamptz` for timestamps, `numeric(14,4)` for prices,
  `date` with a `extract(day from period) = 1` check for monthly periods.
- **Batch inserts** — ingest writes in chunks of 500 rows per RPC call to stay
  within statement/payload limits.

### Backtesting & historical price series

- **Data flow:** Supabase `price_history` → `readPriceHistory()` →
  `getHistorySeries()` merges live rows over the deterministic 10-year model
  series (`generateHistoricalSeries` / `mergeHistoryWithLive`) → pure engine
  (`runBacktest` / `validateBacktestRequest` / `backtestToCsv`) →
  `/api/backtest`, `/api/history`, `/api/cron/ingest-prices`.
- **UI:** `BacktestPanel` (`src/components/BacktestPanel.tsx`) renders the
  `#backtest` section — form controls (commodity, region, alert threshold or
  forecast horizon, year range, saved-alert presets from `useAlerts`), empty
  state, summary + metric cards, annual table, Chart.js timeline, accessible
  timeline table and CSV export. The hook `useBacktest`
  (`src/hook/useBacktest.ts`) POSTs to `/api/backtest`, falls back to the
  local pure engine (dataSource `local_model`) on API/network failure, and
  exposes `downloadBacktestCsv`.
- **i18n:** all `backtest.*` and `nav.backtest` keys exist in `en`, `es`, `vi`
  in `src/i18n/dictionaries.ts`; every new key must be added to all three.
- **Tests:** `src/lib/__tests__/backtest.test.mjs` (engine, history,
  validation, CSV), `lib/api/handlers/__tests__/backtest.test.mjs` (query
  parsing, handler envelope, history series), and
  `lib/api/handlers/__tests__/priceHistory.test.mjs` (EIA/World Bank parsers,
  URL builders, row normalization). Run `pnpm test`.
