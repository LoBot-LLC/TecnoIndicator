import { test, before, after, beforeEach } from "node:test";
import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
import { PGlite } from "@electric-sql/pglite";

// Run the real migration against embedded PostgreSQL, including RLS and grants.
// auth.users/auth.uid stand in for Supabase Auth's managed schema only.
const db = new PGlite();
const OWNER = "11111111-1111-4111-8111-111111111111";
const OTHER = "22222222-2222-4222-8222-222222222222";
const year = new Date().getUTCFullYear();
before(async () => {
  await db.exec(`
    create role anon; create role authenticated; create role service_role bypassrls;
    create schema auth;
    create table auth.users(id uuid primary key,email text,email_confirmed_at timestamptz);
    create function auth.uid() returns uuid language sql stable as $$ select nullif(current_setting('request.jwt.claim.sub', true),'')::uuid $$;
    grant usage on schema auth, public to anon,authenticated,service_role;
    grant execute on function auth.uid() to anon,authenticated,service_role;
    insert into auth.users values ('${OWNER}','owner@example.com',now()),('${OTHER}','other@example.com',now());
  `);
  await db.exec(await readFile(new URL("../../../supabase/migrations/202611280001_price_alerts.sql", import.meta.url), "utf8"));
});
beforeEach(async () => { await db.exec("truncate public.price_alert_events,public.price_alerts cascade"); await db.query("update auth.users set email=$1,email_confirmed_at=now() where id=$2", ["owner@example.com", OWNER]); });
after(async () => { await db.close(); });

const asUser = (uid, fn, role = "authenticated") => db.transaction(async (tx) => {
  await tx.exec(`set local role ${role}`);
  await tx.query("select set_config('request.jwt.claim.sub',$1,true)", [uid || ""]);
  return fn(tx);
});
const createRule = (uid = OWNER, email = false) => asUser(uid, async (tx) => {
  const result = await tx.query(`insert into public.price_alerts(commodity,region,band,comparison,threshold,year_start,year_end,email_enabled)
    values ('oil','asia','avg','above',100,$1,$2,$3) returning *`, [year, year + 2, email]);
  return result.rows[0];
});
const evaluate = async (rule, match = true, revision = rule.revision, checked = new Date().toISOString()) => {
  const result = await asUser(null, (tx) => tx.query(`select public.record_price_alert_evaluation($1,$2,$3,$3,$4,$5,'model') as id`,
    [rule.id, revision, checked, match ? year + 1 : null, match ? 120 : null]), "service_role");
  return result.rows[0].id;
};
const advance = async (id) => db.query("update public.price_alerts set last_checked_at = now() - interval '2 minutes',last_forecast_at = now() - interval '2 minutes' where id = $1", [id]);

test("RLS isolates reads, writes and deletes; evaluation/recipient/state columns are private", async () => {
  const rule = await createRule();
  assert.equal(rule.user_id, OWNER);
  await asUser(OTHER, async (tx) => {
    assert.deepEqual((await tx.query("select * from public.price_alerts")).rows, []);
    assert.equal((await tx.query("update public.price_alerts set enabled = false where id = $1 returning id", [rule.id])).rows.length, 0);
    assert.equal((await tx.query("delete from public.price_alerts where id = $1 returning id", [rule.id])).rows.length, 0);
  });
  await assert.rejects(asUser(OWNER, (tx) => tx.query("update public.price_alerts set condition_met = true where id = $1", [rule.id])), /permission denied/);
  await assert.rejects(asUser(OWNER, (tx) => tx.query("update public.price_alerts set user_id = $1 where id = $2", [OTHER, rule.id])), /permission denied/);
  await assert.rejects(asUser(OTHER, (tx) => tx.query("select public.record_price_alert_evaluation($1,1,now(),now(),$2,120,'model')", [rule.id, year])), /permission denied/);
  await assert.rejects(asUser(null, (tx) => tx.exec("select * from public.price_alerts"), "anon"), /permission denied/);
  await evaluate(rule);
  await asUser(OTHER, async (tx) => {
    assert.deepEqual((await tx.query("select id,payload from public.price_alert_events")).rows, []);
    assert.equal((await tx.query("update public.price_alert_events set read_at=now() returning id")).rows.length, 0);
  });
  await assert.rejects(asUser(OWNER, (tx) => tx.query("select email_to from public.price_alert_events")), /permission denied/);
  await assert.rejects(asUser(OWNER, (tx) => tx.query("update public.price_alert_events set email_status='sent'")), /permission denied/);
  await asUser(OWNER, async (tx) => { assert.equal((await tx.query("update public.price_alert_events set read_at=now() returning id")).rows.length, 1); });
});

test("atomic edge-trigger latch: first hit, no duplicates, clear, then recross", async () => {
  const rule = await createRule();
  assert.ok(await evaluate(rule));
  assert.equal(await evaluate(rule), null);
  await advance(rule.id);
  assert.equal(await evaluate(rule), null);
  await advance(rule.id);
  assert.equal(await evaluate(rule, false), null);
  await advance(rule.id);
  assert.ok(await evaluate(rule));
  assert.equal((await db.query("select count(*)::int as n from public.price_alert_events")).rows[0].n, 2);
  const payload = (await db.query("select payload from public.price_alert_events limit 1")).rows[0].payload;
  assert.equal(payload.commodity, "oil"); assert.equal(payload.threshold, 100); assert.equal(payload.value, 120);
});

test("edits increment revision; stale, out-of-order and disabled evaluations do not create events", async () => {
  const rule = await createRule();
  await asUser(OWNER, (tx) => tx.query("update public.price_alerts set threshold=110 where id=$1", [rule.id]));
  assert.equal(await evaluate(rule), null);
  const fresh = (await db.query("select * from public.price_alerts where id=$1", [rule.id])).rows[0];
  assert.equal(Number(fresh.revision), Number(rule.revision) + 1);
  assert.ok(await evaluate(fresh));
  const older = new Date(Date.now() - 240000).toISOString();
  assert.equal(await evaluate(fresh, false, fresh.revision, older), null);
  assert.equal((await db.query("select condition_met from public.price_alerts where id=$1", [rule.id])).rows[0].condition_met, true);
  await asUser(OWNER, (tx) => tx.query("update public.price_alerts set enabled=false where id=$1", [rule.id]));
  assert.equal(await evaluate(fresh), null);
});

test("database enforces the 50-rule quota, valid years, and finite thresholds", async () => {
  for (let i = 0; i < 50; i++) await createRule();
  await assert.rejects(createRule(), /alert_limit/);
  await createRule(OTHER); // Quota is per owner.
  await asUser(OWNER, (tx) => tx.exec("delete from public.price_alerts"));
  await createRule();
  for (const threshold of ["'NaN'::float8", "'Infinity'::float8", "-1", "0"]) {
    await assert.rejects(asUser(OWNER, (tx) => tx.exec(`update public.price_alerts set threshold=${threshold}`)), /check constraint/);
  }
  await assert.rejects(asUser(OWNER, (tx) => tx.query("update public.price_alerts set year_end=$1", [year + 11])), /invalid_year_range|check constraint/);
});

test("outbox leases prevent duplicate claims; failures retry and stale leases cannot finish", async () => {
  const rule = await createRule(OWNER, true);
  const eventId = await evaluate(rule);
  const claimed = (await db.query("select * from public.claim_price_alert_emails(20)")).rows;
  assert.equal(claimed.length, 1); assert.equal(claimed[0].email_to, "owner@example.com");
  assert.equal((await db.query("select * from public.claim_price_alert_emails(20)")).rows.length, 0);
  await db.query("select public.finish_price_alert_email($1,$2,false)", [eventId, claimed[0].lease_token]);
  assert.equal((await db.query("select email_status from public.price_alert_events")).rows[0].email_status, "pending");
  await db.exec("update public.price_alert_events set next_attempt_at=now()-interval '1 minute'");
  const retry = (await db.query("select * from public.claim_price_alert_emails(20)")).rows[0];
  assert.equal(retry.id, eventId); assert.notEqual(retry.lease_token, claimed[0].lease_token);
  await db.query("select public.finish_price_alert_email($1,$2,true)", [eventId, claimed[0].lease_token]);
  assert.equal((await db.query("select email_status from public.price_alert_events")).rows[0].email_status, "sending");
  await db.query("select public.finish_price_alert_email($1,$2,true)", [eventId, retry.lease_token]);
  assert.equal((await db.query("select email_status from public.price_alert_events")).rows[0].email_status, "sent");
});

test("edited/paused/deleted rules cancel pending email; old jobs expire before idempotency expires", async () => {
  const rule = await createRule(OWNER, true);
  await evaluate(rule);
  await asUser(OWNER, (tx) => tx.query("update public.price_alerts set enabled=false where id=$1", [rule.id]));
  assert.equal((await db.query("select * from public.claim_price_alert_emails(20)")).rows.length, 0);
  assert.equal((await db.query("select email_status from public.price_alert_events")).rows[0].email_status, "skipped");
  const other = await createRule(OTHER, true);
  await evaluate(other);
  await db.exec("update public.price_alert_events set created_at=now()-interval '24 hours' where email_status='pending'");
  assert.equal((await db.query("select * from public.claim_price_alert_emails(20)")).rows.length, 0);
  assert.equal((await db.query("select email_status from public.price_alert_events where user_id=$1", [OTHER])).rows[0].email_status, "expired");
  await asUser(OWNER, (tx) => tx.query("delete from public.price_alerts where id=$1", [rule.id]));
  assert.equal((await db.query("select count(*)::int as n from public.price_alert_events where user_id=$1", [OWNER])).rows[0].n, 0);
});

test("email is skipped if the verified account recipient changes before delivery", async () => {
  const rule = await createRule(OWNER, true);
  await evaluate(rule);
  await db.query("update auth.users set email=$1 where id=$2", ["changed@example.com", OWNER]);
  assert.equal((await db.query("select * from public.claim_price_alert_emails(20)")).rows.length, 0);
  assert.equal((await db.query("select email_status from public.price_alert_events")).rows[0].email_status, "skipped");
});

test("outbox has a finite retry cap and recovers expired worker leases", async () => {
  const rule = await createRule(OWNER, true);
  await evaluate(rule);
  let last;
  for (let i = 0; i < 5; i++) {
    last = (await db.query("select * from public.claim_price_alert_emails(20)")).rows[0];
    assert.ok(last);
    if (i < 4) {
      // Simulate a crashed worker: no completion RPC, so the lease expires.
      await db.exec("update public.price_alert_events set lease_until=now()-interval '1 minute'");
    }
  }
  await db.query("select public.finish_price_alert_email($1,$2,false)", [last.id, last.lease_token]);
  assert.equal((await db.query("select email_status from public.price_alert_events")).rows[0].email_status, "failed");
  assert.equal((await db.query("select * from public.claim_price_alert_emails(20)")).rows.length, 0);
});

test("a budget-deferred email lease is released without consuming a delivery attempt", async () => {
  const rule = await createRule(OWNER, true);
  await evaluate(rule);
  const job = (await db.query("select * from public.claim_price_alert_emails(20)")).rows[0];
  await db.query("select public.finish_price_alert_email($1,$2,null)", [job.id, job.lease_token]);
  const row = (await db.query("select email_attempts,email_status,lease_token from public.price_alert_events")).rows[0];
  assert.equal(row.email_attempts, 0); assert.equal(row.email_status, "pending"); assert.equal(row.lease_token, null);
});
