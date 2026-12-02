# Plan: Price Threshold Alerts Feature

## Objective
Add per-commodity price-threshold alerts ("price exceeds $X" / "drops below $Y") for a chosen
commodity, region, and forecast year range. Alerts persist in Supabase, evaluate piggybacked on
the existing /api/forecast poll cycle (every 2 min) and via a Vercel cron, send email (Resend,
optional) and in-app notifications, and render in a dedicated Alerts panel on the main homepage
(same page as all other features).

## Architecture / shared contract (both subagents implement against THIS contract)

### Data (Supabase table `price_alerts`)
- id uuid pk default gen_random_uuid()
- user_key text not null (anonymous client id from localStorage, until auth exists)
- commodity text check in ('oil','electricity','water')
- region text default 'global' (global|asia|europe|africa|americas|oceania)
- direction text check in ('above','below')
- threshold numeric not null (>0)
- year_from int not null, year_to int not null (within current..current+10, from<=to)
- channel text check in ('in_app','email') default 'in_app'
- email text null (required when channel='email')
- active boolean default true
- created_at timestamptz default now()
- RLS enabled; policies allow anon insert/select/update/delete of own rows by user_key.

### Events table `alert_events`
- id uuid pk, alert_id uuid ref price_alerts(id) on delete cascade,
- triggered_at timestamptz default now(), price numeric, message text, delivered_email boolean
- RLS: read own by alert's user_key (via join) — simpler: also store user_key text column.

### Client identity
`src/lib/alerts/userKey.ts`: get/set localStorage key `tecno.user_key` (crypto.randomUUID()).

### API routes (handlers in lib/api/handlers/, routes in app/api/...)
- `app/api/alerts/route.ts` → GET ?user_key= (list alerts + recent events), POST (create, validated),
  DELETE ?id=&user_key= (soft delete → active=false or hard delete). Handler: lib/api/handlers/alerts.ts.
- `app/api/alerts/evaluate/route.ts` → POST ?user_key= : runs forecast bands (reuse forecast engine
  via lib/api/handlers/forecast.ts), checks every active alert for user_key; inserts alert_events
  (skip if an event already exists for same alert within last 6h); optionally sends email via
  Resend REST API (fetch https://api.resend.com/emails with RESEND_API_KEY, from EMAIL_FROM);
  returns { triggered: [...], checked: n }. Must gracefully no-op when Supabase env vars missing
  (return { ok: true, checked: 0, reason: "supabase_not_configured" }).
- `app/api/cron/evaluate-alerts/route.ts` → evaluates ALL active alerts (server-side), guarded by
  CRON_SECRET header check like existing cron; register in vercel.json crons: */15 * * * * (or hourly)
  with maxDuration 300.

### Supabase clients
- lib/supabase/server.ts — createServerClient from @supabase/ssr with cookies() (as user-supplied
  reference code, awaited).
- lib/supabase/client.ts — createBrowserClient for client components.
- supabase/schema.sql — full SQL (tables, RLS, policies) so user can paste into SQL Editor.

### Env vars (.env.example + README)
NEXT_PUBLIC_SUPABASE_URL, NEXT_PUBLIC_SUPABASE_ANON_KEY, RESEND_API_KEY (optional), EMAIL_FROM (optional), CRON_SECRET (optional).

### Frontend
- `src/components/AlertsPanel.tsx` — dedicated Alerts section on the homepage (app/page.tsx),
  same visual style as other sections. Contains: create-alert form (commodity, region, direction
  above/below, threshold, year range, channel in_app/email + email address, validation), list of
  alerts with delete/active toggle, and in-app notification list of triggered events.
- Piggyback on /api/forecast polling: in app/page.tsx (or a hook src/hook/useAlerts.ts), after each
  forecast poll (~2 min) POST /api/alerts/evaluate with user_key; on triggered events show toast/
  banner + refresh events list. Initial load: GET /api/alerts (SSR-friendly: panel fetches client-side;
  persistence is Supabase).
- Graceful degradation: when Supabase not configured, panel shows a setup hint; app must not crash.
- i18n: add strings to src/i18n/dictionaries.ts for en/es/vi (best-effort translations acceptable).

## Task split
1. **Agent A (backend)**: deps (@supabase/supabase-js, @supabase/ssr), lib/supabase/*, supabase/schema.sql,
   lib/api/handlers/alerts.ts + alert evaluation logic, app/api/alerts/*, app/api/cron/evaluate-alerts/*,
   vercel.json cron + maxDuration, .env.example.
2. **Agent B (frontend)**: userKey lib, src/components/AlertsPanel.tsx, src/hook/useAlerts.ts,
   wire into app/page.tsx, i18n dictionaries, styles consistent with existing sections.
3. **Agent C (integration & testing)**: typecheck, build, run dev server + smoke-test endpoints,
   run existing tests, fix integration bugs.
4. **Agent D (docs & ship)**: update README.md (features, tech stack, env vars, project structure,
   API endpoints, alerts section), final verification, commit & push to session branch.
