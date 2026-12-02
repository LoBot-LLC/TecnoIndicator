-- Apply once with Supabase CLI (`supabase db push`) or the SQL editor.
-- All evaluator/outbox mutations are atomic service-role-only RPCs.
begin;

create table public.price_alerts (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null default auth.uid() references auth.users(id) on delete cascade,
  commodity text not null check (commodity in ('oil','electricity','water')),
  region text not null check (region in ('global','asia','europe','africa','americas','oceania')),
  band text not null check (band in ('min','avg','max')),
  comparison text not null check (comparison in ('above','below')),
  threshold double precision not null check (threshold > 0 and threshold <= 1000000000),
  year_start integer not null check (year_start between 2000 and 2200),
  year_end integer not null check (year_end >= year_start and year_end <= year_start + 10),
  enabled boolean not null default true,
  email_enabled boolean not null default false,
  language text not null default 'en' check (language in ('en','es','vi')),
  revision bigint not null default 1,
  condition_met boolean not null default false,
  last_checked_at timestamptz,
  last_forecast_at timestamptz,
  last_triggered_at timestamptz,
  created_at timestamptz not null default now()
);
create index price_alerts_owner on public.price_alerts(user_id, created_at desc);
create index price_alerts_due on public.price_alerts(last_checked_at asc nulls first, id) where enabled;

create table public.price_alert_events (
  id uuid primary key default gen_random_uuid(),
  alert_id uuid not null references public.price_alerts(id) on delete cascade,
  user_id uuid not null references auth.users(id) on delete cascade,
  alert_revision bigint not null,
  payload jsonb not null,
  created_at timestamptz not null default now(),
  read_at timestamptz,
  email_status text not null check (email_status in ('skipped','pending','sending','sent','failed','expired')),
  -- No authenticated grants on recipient/lease columns.
  email_to text,
  email_attempts integer not null default 0,
  next_attempt_at timestamptz not null default now(),
  lease_token uuid,
  lease_until timestamptz
);
create index price_alert_events_owner on public.price_alert_events(user_id, created_at desc);
create index price_alert_events_outbox on public.price_alert_events(next_attempt_at) where email_status in ('pending','sending');

alter table public.price_alerts enable row level security;
alter table public.price_alert_events enable row level security;
revoke all on public.price_alerts, public.price_alert_events from anon, authenticated;
grant select on public.price_alerts to authenticated;
grant insert (commodity,region,band,comparison,threshold,year_start,year_end,enabled,email_enabled,language) on public.price_alerts to authenticated;
grant update (commodity,region,band,comparison,threshold,year_start,year_end,enabled,email_enabled,language) on public.price_alerts to authenticated;
grant delete on public.price_alerts to authenticated;
grant select (id,alert_id,user_id,alert_revision,payload,created_at,read_at,email_status) on public.price_alert_events to authenticated;
grant update (read_at) on public.price_alert_events to authenticated;
grant all on public.price_alerts, public.price_alert_events to service_role;

create policy alerts_select_own on public.price_alerts for select to authenticated using ((select auth.uid()) = user_id);
create policy alerts_insert_own on public.price_alerts for insert to authenticated with check ((select auth.uid()) = user_id);
create policy alerts_update_own on public.price_alerts for update to authenticated using ((select auth.uid()) = user_id) with check ((select auth.uid()) = user_id);
create policy alerts_delete_own on public.price_alerts for delete to authenticated using ((select auth.uid()) = user_id);
create policy events_select_own on public.price_alert_events for select to authenticated using ((select auth.uid()) = user_id);
create policy events_read_own on public.price_alert_events for update to authenticated using ((select auth.uid()) = user_id) with check ((select auth.uid()) = user_id);

-- Serialize owner quota checks, including direct authenticated Data API writes.
create function public.guard_price_alert() returns trigger language plpgsql security definer set search_path = '' as $$
declare current_year integer := extract(year from now() at time zone 'UTC');
begin
  if tg_op = 'INSERT' then
    perform pg_advisory_xact_lock(hashtextextended(new.user_id::text, 0));
    if (select count(*) from public.price_alerts where user_id = new.user_id) >= 50 then
      raise exception 'alert_limit' using errcode = '23514';
    end if;
  end if;
  if tg_op = 'INSERT' or
    row(new.commodity,new.region,new.band,new.comparison,new.threshold,new.year_start,new.year_end,new.enabled,new.email_enabled,new.language)
    is distinct from row(old.commodity,old.region,old.band,old.comparison,old.threshold,old.year_start,old.year_end,old.enabled,old.email_enabled,old.language) then
    if (tg_op = 'INSERT' and new.year_start < current_year) or
      (new.enabled and (new.year_end < current_year or new.year_end > current_year + 10)) then
      raise exception 'invalid_year_range' using errcode = '23514';
    end if;
    if tg_op = 'UPDATE' then
      new.revision := old.revision + 1;
      new.condition_met := false;
      new.last_checked_at := null;
      new.last_forecast_at := null;
    end if;
  end if;
  return new;
end;
$$;
create trigger guard_price_alert before insert or update on public.price_alerts for each row execute function public.guard_price_alert();
revoke all on function public.guard_price_alert() from public, anon, authenticated;

-- Snapshot, latch and durable notification are committed together under a row lock.
-- p_checked_at is captured BEFORE reading the rule/forecast, so older concurrent
-- evaluations cannot overwrite a newer accepted evaluation.
create function public.record_price_alert_evaluation(
  p_id uuid, p_revision bigint, p_checked_at timestamptz, p_forecast_at timestamptz,
  p_match_year integer, p_match_value double precision, p_served_from text
) returns uuid language plpgsql security definer set search_path = '' as $$
declare
  a public.price_alerts%rowtype;
  event_id uuid;
  recipient text;
  matched boolean := p_match_year is not null;
begin
  select * into a from public.price_alerts where id = p_id for update;
  if not found or not a.enabled or p_revision is null or a.revision <> p_revision then return null; end if;
  if p_checked_at is null or p_forecast_at is null or p_served_from is null or p_served_from not in ('model','fallback')
    or p_checked_at > now() + interval '1 minute' or p_forecast_at > now() + interval '1 minute' then
    raise exception 'invalid_evaluation';
  end if;
  if a.last_checked_at is not null and (p_checked_at <= a.last_checked_at or a.last_checked_at > now() - interval '60 seconds') then return null; end if;
  if a.last_forecast_at is not null and p_forecast_at < a.last_forecast_at then return null; end if;
  if matched and (p_match_year < a.year_start or p_match_year > a.year_end or p_match_value is null or p_match_value < 0 or p_match_value = 'NaN'::float8
    or p_match_value = 'Infinity'::float8 or p_match_value = '-Infinity'::float8
    or (a.comparison = 'above' and p_match_value <= a.threshold)
    or (a.comparison = 'below' and p_match_value >= a.threshold)) then raise exception 'invalid_match'; end if;
  if not matched and p_match_value is not null then raise exception 'invalid_match'; end if;
  if matched and not a.condition_met then
    if a.email_enabled then
      select email into recipient from auth.users where id = a.user_id and email_confirmed_at is not null;
    end if;
    insert into public.price_alert_events(alert_id,user_id,alert_revision,payload,email_status,email_to)
      values (a.id,a.user_id,a.revision,jsonb_build_object(
        'commodity',a.commodity,'region',a.region,'band',a.band,'comparison',a.comparison,'threshold',a.threshold,
        'year_start',a.year_start,'year_end',a.year_end,'email_enabled',a.email_enabled,'enabled',a.enabled,'language',a.language,
        'year',p_match_year,'value',p_match_value,'forecast_generated_at',p_forecast_at,'served_from',p_served_from
      ), case when recipient is null then 'skipped' else 'pending' end, recipient) returning id into event_id;
  end if;
  update public.price_alerts set condition_met = matched, last_checked_at = p_checked_at, last_forecast_at = p_forecast_at,
    last_triggered_at = case when event_id is not null then now() else last_triggered_at end where id = a.id;
  return event_id;
end;
$$;
revoke all on function public.record_price_alert_evaluation(uuid,bigint,timestamptz,timestamptz,integer,double precision,text) from public, anon, authenticated;
grant execute on function public.record_price_alert_evaluation(uuid,bigint,timestamptz,timestamptz,integer,double precision,text) to service_role;

-- A short lease protects overlapping cron executions. Do not retry after 23h:
-- Resend idempotency keys expire after 24h, and we prefer no duplicate email.
create function public.claim_price_alert_emails(p_limit integer default 20)
returns table(id uuid, email_to text, payload jsonb, lease_token uuid)
language plpgsql security definer set search_path = '' as $$
begin
  update public.price_alert_events e set email_status = 'expired'
    where e.email_status in ('pending','sending') and e.created_at < now() - interval '23 hours';
  update public.price_alert_events e set email_status = 'skipped'
    where e.email_status in ('pending','sending') and not exists (
      select 1 from public.price_alerts a join auth.users u on u.id = a.user_id
      where a.id = e.alert_id and a.enabled and a.email_enabled and a.revision = e.alert_revision
        and u.email_confirmed_at is not null and u.email = e.email_to
    );
  update public.price_alert_events e set email_status = 'failed'
    where e.email_status = 'sending' and e.lease_until < now() and e.email_attempts >= 5;
  return query
    with candidates as (
      select e.id from public.price_alert_events e where
        ((e.email_status = 'pending' and e.next_attempt_at <= now()) or
         (e.email_status = 'sending' and e.lease_until < now()))
        and e.email_attempts < 5
      order by e.created_at for update skip locked limit greatest(1,least(p_limit,50))
    )
    update public.price_alert_events e set email_status = 'sending', lease_token = gen_random_uuid(),
      lease_until = now() + interval '5 minutes', email_attempts = e.email_attempts + 1
    from candidates c where e.id = c.id
    returning e.id,e.email_to,e.payload,e.lease_token;
end;
$$;
revoke all on function public.claim_price_alert_emails(integer) from public, anon, authenticated;
grant execute on function public.claim_price_alert_emails(integer) to service_role;

create function public.finish_price_alert_email(p_id uuid,p_lease uuid,p_sent boolean)
returns void language plpgsql security definer set search_path = '' as $$
begin
  update public.price_alert_events set
    email_status = case when p_sent is null then 'pending' when p_sent then 'sent' when email_attempts >= 5 then 'failed' else 'pending' end,
    email_attempts = case when p_sent is null then greatest(0,email_attempts - 1) else email_attempts end,
    next_attempt_at = now() + interval '10 minutes', lease_until = null, lease_token = null
  where id = p_id and lease_token = p_lease and email_status = 'sending';
end;
$$;
revoke all on function public.finish_price_alert_email(uuid,uuid,boolean) from public, anon, authenticated;
grant execute on function public.finish_price_alert_email(uuid,uuid,boolean) to service_role;

commit;
