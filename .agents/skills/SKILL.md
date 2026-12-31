---
name: tecnoindicator-agent-skills
description: Index of agent skills installed for the TecnoIndicator repo — when to load each one and how they were installed.
---

# Installed agent skills — TecnoIndicator

Skills are installed into `.agents/skills/<name>/` and pinned in
`skills-lock.json`. Load (or read the relevant `rules/` files of) a skill
before working on the area it covers. UI/design rules specific to this repo
live in `.github/skills/SKILL.md`.

## 1. vercel-react-best-practices

React/Next.js performance rules from Vercel Engineering (70 rules across
8 categories: eliminating waterfalls, bundle size, server-side performance,
client data fetching, re-render optimization, rendering performance,
JavaScript performance, advanced patterns).

- **Source:** <https://skills.sh/vercel-labs/agent-skills/vercel-react-best-practices>
- **Install:**
  `npx skills add https://github.com/vercel-labs/agent-skills --skill vercel-react-best-practices`
- **Local path:** `.agents/skills/vercel-react-best-practices/`
  (`SKILL.md` index, `REFERENCE.md`, `rules/*.md` per rule).
- **When to load:** writing, reviewing or refactoring React/Next.js
  components, data fetching, bundle or render-performance work — i.e. any
  change in `src/components/*`, `src/hook/*` or `app/**`.

Key rules most relevant to this repo:

- **Module-level constants & hoisted static JSX** — keep per-component
  constants (option lists, ticker rows, factor labels) at module scope and
  hoist static JSX out of components (`rendering-hoist-jsx`); applies to
  `src/components/*` such as `BacktestPanel` (`HORIZON_OPTIONS`),
  `MarketIndexStrip`, `ForecastTool`.
- **Avoid inline component definitions** (`rerender-no-inline-components`) —
  define child components at module level, not inside render bodies, so
  identity is stable across renders (dashboard panels re-render on live
  polling).
- **`rerender-lazy-state-init`** — pass a function to `useState` for
  expensive initial state instead of computing it inline every render.
- **`bundle-barrel-imports` awareness** — Chart.js must be imported
  piecewise (`chart.js/auto` or individual registers per chart file), not
  through broad barrel re-exports that pull the whole library into the
  dashboard chunk.
- **`server-parallel-fetching` / `async-parallel`** — in route handlers
  under `lib/api/handlers/*`, kick off independent fetches (Supabase reads,
  driver/factor calls) with `Promise.all` instead of awaiting sequentially.

## 2. supabase-postgres-best-practices

Supabase's Postgres best practices — schema design, RLS, indexes, locks,
data loading and monitoring. Mirrored in `.github/skills/SKILL.md` §9 with
the rules already applied to this repo.

- **Source:** <https://skills.sh/supabase/agent-skills/supabase-postgres-best-practices>
- **Install:**
  `npx skills add https://github.com/supabase/agent-skills --skill supabase-postgres-best-practices`
- **Local path:** previously `.agents/skills/supabase-postgres-best-practices/` — the vendored copy was removed from the repo; reinstall with the command above to restore it, and see `.github/skills/SKILL.md` §9 for the rules as applied in this repo.
  (`SKILL.md`, `references/*.md` per topic).
- **When to load:** any SQL/schema/RLS/index/trigger/migration change or
  data-ingestion work touching Postgres/Supabase — e.g. `supabase/schema.sql`
  and the `price_history` ingest path.

Key rules applied in this repo (`supabase/schema.sql` + ingest handlers):

- **Composite PK includes the partition column** — `price_history` PK is
  `(commodity, region, period, source)` so TimescaleDB can convert it to a
  hypertable partitioned on `period`.
- **RLS read-only policies** — public `SELECT` for `anon, authenticated` on
  market data; no client write policies anywhere.
- **SECURITY DEFINER + `set search_path = ''`** — `upsert_price_history(jsonb)`
  schema-qualifies every identifier, revokes execute from `public/anon/
  authenticated`, grants to `service_role` only.
- **Atomic upserts** — `insert ... on conflict (...) do update` keeps
  re-ingests idempotent; writes are batched at 500 rows per RPC call.
- **Proper data types** — `timestamptz` timestamps, `numeric(14,4)` prices,
  `date` monthly periods with a first-of-month check.

## Adding a new skill

1. Find the skill on <https://www.skills.sh>.
2. Install it: `npx skills add <repo-url> --skill <skill-name>` (pins to
   `skills-lock.json`, files land in `.agents/skills/<skill-name>/`).
3. Document it here: add a numbered section with source URL, install
   command, local path and when to load it.
4. If it adds UI/design rules for this repo, mirror the repo-specific
   guidance in `.github/skills/SKILL.md`.
