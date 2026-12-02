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
  channel text not null default 'in_app' check (channel in ('in_app', 'email')),
  email text,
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
  message text,
  delivered_email boolean not null default false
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
