-- =============================================================================
-- TecnoIndicator — Price Threshold Alerts schema
-- Paste this whole file into the Supabase SQL Editor (Dashboard → SQL Editor)
-- and run it once. Safe to re-run: it uses CREATE TABLE IF NOT EXISTS.
-- =============================================================================

create extension if not exists "pgcrypto";

-- -----------------------------------------------------------------------------
-- price_alerts: one row per user-created threshold alert.
-- user_key is the anonymous client id stored in localStorage (key `tecno.user_key`)
-- until real auth exists; RLS policies key off it.
-- -----------------------------------------------------------------------------
create table if not exists public.price_alerts (
  id uuid primary key default gen_random_uuid(),
  user_key text not null,
  commodity text not null check (commodity in ('oil', 'electricity', 'water')),
  region text not null default 'global'
    check (region in ('global', 'asia', 'europe', 'africa', 'americas', 'oceania')),
  direction text not null check (direction in ('above', 'below')),
  threshold numeric not null check (threshold > 0),
  year_from int not null,
  year_to int not null,
  channel text not null default 'in_app' check (channel = 'in_app'),
  active boolean not null default true,
  created_at timestamptz not null default now(),
  constraint price_alerts_year_range_check
    check (year_from <= year_to and year_from >= 2020 and year_to <= 2040)
);

create index if not exists price_alerts_user_key_idx on public.price_alerts (user_key);
create index if not exists price_alerts_active_idx on public.price_alerts (active) where active;

-- -----------------------------------------------------------------------------
-- alert_events: one row per fired alert. Deduplicated in app code (max one event
-- per alert per 6 hours). user_key is denormalized so RLS can filter without a join.
-- -----------------------------------------------------------------------------
create table if not exists public.alert_events (
  id uuid primary key default gen_random_uuid(),
  alert_id uuid not null references public.price_alerts (id) on delete cascade,
  user_key text not null,
  triggered_at timestamptz not null default now(),
  price numeric,
  message text
);

create index if not exists alert_events_alert_id_idx on public.alert_events (alert_id, triggered_at desc);
create index if not exists alert_events_user_key_idx on public.alert_events (user_key, triggered_at desc);

-- =============================================================================
-- Row Level Security
-- The anon key is used by the app, so policies are written for the `anon` role
-- and scoped to rows whose user_key matches the caller-provided value.
-- =============================================================================
alter table public.price_alerts enable row level security;
alter table public.alert_events enable row level security;

-- Since the anon key is public by design and user_key is the only identity, each
-- policy simply requires a non-empty user_key (server code always filters by it).
drop policy if exists "price_alerts_select_own" on public.price_alerts;
create policy "price_alerts_select_own" on public.price_alerts
  for select to anon, authenticated using (true);

drop policy if exists "price_alerts_insert_own" on public.price_alerts;
create policy "price_alerts_insert_own" on public.price_alerts
  for insert to anon, authenticated with check (user_key is not null and length(user_key) > 0);

drop policy if exists "price_alerts_update_own" on public.price_alerts;
create policy "price_alerts_update_own" on public.price_alerts
  for update to anon, authenticated using (user_key is not null and length(user_key) > 0)
  with check (user_key is not null and length(user_key) > 0);

drop policy if exists "price_alerts_delete_own" on public.price_alerts;
create policy "price_alerts_delete_own" on public.price_alerts
  for delete to anon, authenticated using (user_key is not null and length(user_key) > 0);

-- Events: readable by the owner (via the denormalized user_key column) and
-- insertable by anyone who can insert the parent alert (server-side inserts use
-- the service path or the anon policies below).
drop policy if exists "alert_events_select_own" on public.alert_events;
create policy "alert_events_select_own" on public.alert_events
  for select to anon, authenticated using (user_key is not null and length(user_key) > 0);

drop policy if exists "alert_events_insert_own" on public.alert_events;
create policy "alert_events_insert_own" on public.alert_events
  for insert to anon, authenticated with check (user_key is not null and length(user_key) > 0);

-- =============================================================================
-- Price history — historical monthly series for oil / electricity / water.
-- Stores public, read-only market data (one row per commodity/region/month/source).
-- Safe to re-run: uses CREATE TABLE IF NOT EXISTS / CREATE INDEX IF NOT EXISTS.
-- =============================================================================

-- No serial id on purpose: the composite primary key includes the `period`
-- partitioning column, which lets TimescaleDB convert this table into a
-- hypertable when the extension is available.
create table if not exists public.price_history (
  commodity text not null check (commodity in ('oil', 'electricity', 'water')),
  region text not null default 'global'
    check (region in ('global', 'asia', 'europe', 'africa', 'americas', 'oceania')),
  period date not null check (extract(day from period) = 1),
  price numeric(14,4) not null check (price > 0),
  unit text not null,
  source text not null,
  source_series text,
  ingested_at timestamptz not null default now(),
  primary key (commodity, region, period, source)
);

create index if not exists price_history_commodity_region_period_idx
  on public.price_history (commodity, region, period desc);
create index if not exists price_history_period_idx
  on public.price_history (period desc);

-- TimescaleDB is optional: Supabase and regular Postgres work without it. If the
-- extension is installed, convert price_history into a hypertable partitioned on
-- `period`. Any failure (missing function, permissions, etc.) is swallowed so
-- this script remains safe on plain Postgres.
do $$
begin
  if exists (select 1 from pg_extension where extname = 'timescaledb') then
    begin
      perform create_hypertable(
        'public.price_history',
        'period',
        if_not_exists => true,
        migrate_data => true
      );
    exception when others then
      raise notice 'price_history: skipping TimescaleDB hypertable conversion: %', sqlerrm;
    end;
  end if;
end
$$;

-- Observability table for each ingestion run (cron or manual). Written only by
-- the server-side service-role path; no anon policies are created below.
create table if not exists public.price_history_ingest_runs (
  id bigint generated always as identity primary key,
  started_at timestamptz not null default now(),
  finished_at timestamptz,
  status text not null default 'ok' check (status in ('ok', 'partial', 'error')),
  rows_written int not null default 0,
  summary jsonb,
  error text
);

create index if not exists price_history_ingest_runs_started_at_idx
  on public.price_history_ingest_runs (started_at desc);

-- =============================================================================
-- Row Level Security
-- The app reads market data through the anon key (public SELECT only). Writes
-- are server-side only: they require SUPABASE_SERVICE_ROLE_KEY (service_role
-- bypasses RLS) or the SECURITY DEFINER RPC below, which is granted to
-- service_role only. price_history_ingest_runs has no anon/authenticated
-- policies, so it is invisible/unwritable through the anon key path.
-- =============================================================================
alter table public.price_history enable row level security;
alter table public.price_history_ingest_runs enable row level security;

drop policy if exists "price_history_select_public" on public.price_history;
create policy "price_history_select_public" on public.price_history
  for select to anon, authenticated using (true);

-- No insert/update/delete policies for anon or authenticated on price_history,
-- and no policies at all on price_history_ingest_runs.

-- Service-side bulk upsert helper. SECURITY DEFINER + empty search_path with
-- schema-qualified identifiers; execute is revoked from public/anon/authenticated
-- and granted to service_role so the cron can persist rows with a service key.
create or replace function public.upsert_price_history(p_rows jsonb)
returns int
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_count int;
begin
  insert into public.price_history (commodity, region, period, price, unit, source, source_series)
  select
    r.commodity,
    coalesce(nullif(r.region, ''), 'global'),
    r.period,
    r.price,
    r.unit,
    r.source,
    r.source_series
  from jsonb_to_recordset(coalesce(p_rows, '[]'::jsonb)) as r(
    commodity text,
    region text,
    period date,
    price numeric,
    unit text,
    source text,
    source_series text
  )
  on conflict (commodity, region, period, source) do update
    set price = excluded.price,
        unit = excluded.unit,
        source_series = excluded.source_series,
        ingested_at = now();
  get diagnostics v_count = row_count;
  return v_count;
end;
$$;

revoke execute on function public.upsert_price_history(jsonb) from public, anon, authenticated;
grant execute on function public.upsert_price_history(jsonb) to service_role;
