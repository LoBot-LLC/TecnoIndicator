import { test } from "node:test";
import assert from "node:assert/strict";
import { createAlertsHandler } from "../handlers.ts";
import { createAlertsCron, authorizedCron } from "../cron.ts";
import { createForecastAlertHandler } from "../forecast-hook.ts";
import { evaluateSavedAlerts, sendAlertEmail, deliverAlertEmails } from "../service.ts";

const YEAR = new Date().getUTCFullYear();
const ID = "11111111-1111-4111-8111-111111111111";
const rule = { id: ID, revision: 1, commodity: "oil", region: "asia", band: "avg", comparison: "above", threshold: 100, year_start: YEAR, year_end: YEAR, enabled: true, email_enabled: false, language: "en" };
const ready = { status: "ready", alerts: [], events: [], user: { id: ID, email: "user@example.com" }, emailAvailable: true };
const req = (method, body, origin = "https://app.test") => new Request("https://app.test/api/alerts", {
  method, headers: { ...(origin ? { origin } : {}), "Content-Type": "application/json" }, body: body === undefined ? undefined : JSON.stringify(body),
});
function setup(overrides = {}) {
  const operations = [];
  const query = {};
  for (const method of ["update", "insert", "delete", "eq", "select"]) query[method] = (...args) => { operations.push([method, ...args]); return query; };
  query.maybeSingle = async () => ({ data: { id: ID }, error: null });
  const client = { from: (table) => { operations.push(["from", table]); return query; } };
  const handler = createAlertsHandler({ configured: () => true, emailConfigured: () => true, context: async () => ({ client, user: { id: ID } }), snapshot: async () => ready, read: async () => ready, ...overrides });
  return { handler, operations, query };
}

test("CRUD is private/no-store, CSRF protected, authenticated, and owner-scoped", async () => {
  const { handler, operations } = setup();
  const get = await handler(req("GET"));
  assert.match(get.headers.get("cache-control"), /private, no-store/);
  assert.equal(get.headers.get("vary"), "Cookie");
  assert.equal((await handler(req("POST", {}, "https://evil.test"))).status, 403);
  assert.equal((await setup({ context: async () => null }).handler(req("POST", {}))).status, 401);
  assert.equal((await setup({ configured: () => false }).handler(req("POST", {}))).status, 503);
  const { id, revision, ...input } = rule;
  assert.equal((await handler(req("POST", input))).status, 200);
  const inserted = operations.find((op) => op[0] === "insert")[1];
  assert.ok(!("user_id" in inserted));
  assert.equal((await handler(req("PATCH", { enabled: false }), ID)).status, 200);
  assert.ok(operations.some((op) => op[0] === "eq" && op[1] === "user_id" && op[2] === ID));
  assert.equal((await handler(req("DELETE"), ID)).status, 200);
  assert.equal((await handler(req("PATCH"), ID, true)).status, 200);
  const updates = operations.filter((op) => op[0] === "update");
  assert.deepEqual(Object.keys(updates.at(-1)[1]), ["read_at"]);
  assert.equal((await handler(req("PATCH", {}), "bad-id")).status, 400);
});

test("mutations reject extra fields, invalid JSON, unavailable email, quota errors and missing rows", async () => {
  const { id, revision, ...input } = rule;
  const { handler, query } = setup();
  assert.equal((await handler(req("POST", { ...input, language: "x".repeat(9000) }))).status, 400);
  assert.equal((await handler(req("POST", { ...input, user_id: ID }))).status, 400);
  assert.equal((await handler(new Request("https://app.test/api/alerts", { method: "POST", headers: { origin: "https://app.test", "content-type": "application/json" }, body: "not json" }))).status, 400);
  assert.equal((await setup({ emailConfigured: () => false }).handler(req("POST", { ...input, email_enabled: true }))).status, 503);
  query.maybeSingle = async () => ({ data: null, error: null });
  assert.equal((await handler(req("DELETE"), ID)).status, 404);
  query.maybeSingle = async () => ({ data: null, error: { code: "23514", message: "alert_limit" } });
  assert.equal((await (await handler(req("POST", input))).json()).error, "alert_limit");
});

test("cron fails closed without its secret, rejects wrong bearer, and evaluates then drains outbox", async () => {
  assert.equal(authorizedCron(new Request("https://app.test"), ""), false);
  assert.equal(authorizedCron(new Request("https://app.test", { headers: { authorization: "Bearer wrong" } }), "secret"), false);
  assert.equal(authorizedCron(new Request("https://app.test", { headers: { authorization: "Bearer secret" } }), "secret"), true);
  const old = process.env.CRON_SECRET;
  process.env.CRON_SECRET = "secret";
  try {
    const calls = [];
    const handler = createAlertsCron({ configured: () => true, evaluate: async () => { calls.push("evaluate"); return { errors: 0 }; }, deliver: async () => { calls.push("deliver"); return { failed: 0 }; } });
    assert.equal((await handler(new Request("https://app.test"))).status, 401);
    assert.equal((await handler(new Request("https://app.test", { headers: { authorization: "Bearer secret" } }))).status, 200);
    assert.deepEqual(calls, ["evaluate", "deliver"]);
  } finally { if (old === undefined) delete process.env.CRON_SECRET; else process.env.CRON_SECRET = old; }
});

test("forecast hook evaluates authenticated cached/304 and partial-horizon requests without leaking user data", async () => {
  const calls = [];
  for (const status of [200, 304]) {
    const handler = createForecastAlertHandler({ configured: () => true, forecast: async () => new Response(status === 200 ? "{}" : null, { status, headers: { "cache-control": "public,max-age=300" } }), context: async () => ({ user: { id: ID } }), evaluate: async (opts) => { calls.push(opts); return { errors: 0 }; } });
    const response = await handler(new Request("https://app.test/api/forecast?region=asia&horizon=0&commodities=oil", { headers: { cookie: "sb-test=token" } }));
    assert.equal(response.status, status);
    assert.equal(response.headers.get("cache-control"), "private, no-store");
    assert.equal(response.headers.get("x-alert-evaluation"), "complete");
  }
  assert.deepEqual(calls, [{ userId: ID, region: "asia" }, { userId: ID, region: "asia" }]);
  const handler = createForecastAlertHandler({ configured: () => true, forecast: async () => new Response("{}"), context: async () => { throw Error("auth offline"); }, evaluate: async () => { throw Error("must not run"); } });
  const response = await handler(new Request("https://app.test/api/forecast", { headers: { cookie: "sb-test=token" } }));
  assert.equal(response.status, 200);
  assert.equal(response.headers.get("x-alert-evaluation"), "unavailable");
});

test("anonymous forecast behavior is unchanged and alert infrastructure is not touched", async () => {
  const handler = createForecastAlertHandler({ configured: () => true, forecast: async () => new Response("{}", { headers: { "cache-control": "public,max-age=300" } }), context: async () => { throw Error("not called"); }, evaluate: async () => { throw Error("not called"); } });
  const response = await handler(new Request("https://app.test/api/forecast"));
  assert.equal(response.headers.get("cache-control"), "public,max-age=300");
  assert.equal(response.headers.get("x-alert-evaluation"), null);
});

function evaluatorClient(rules) {
  const filters = [];
  const rpcCalls = [];
  const query = { then: (resolve) => Promise.resolve({ data: rules, error: null }).then(resolve) };
  for (const method of ["select", "eq", "gte", "or", "order", "limit"]) query[method] = (...args) => { filters.push([method, ...args]); return query; };
  return { client: { from: () => query, rpc: async (name, args) => { rpcCalls.push([name, args]); return { data: ID, error: null }; } }, filters, rpcCalls };
}

test("evaluator scopes owner/region, uses complete canonical forecasts once per region, and skips incomplete data", async () => {
  const { client, filters, rpcCalls } = evaluatorClient([rule, { ...rule, id: "second" }]);
  let calls = 0;
  const forecast = async () => { calls++; return { bands: [{ year: YEAR, oil: { min: 100, avg: 110, max: 120 } }], generatedAt: new Date().toISOString(), meta: { servedFrom: "fallback" } }; };
  const result = await evaluateSavedAlerts({ userId: ID, region: "asia", client, forecast });
  assert.equal(result.triggered, 2); assert.equal(calls, 1);
  assert.ok(filters.some((f) => f[0] === "eq" && f[1] === "user_id" && f[2] === ID));
  assert.ok(filters.some((f) => f[0] === "eq" && f[1] === "region" && f[2] === "asia"));
  assert.equal(rpcCalls[0][1].p_match_value, 110); assert.equal(rpcCalls[0][1].p_served_from, "fallback");
  rpcCalls.length = 0;
  await evaluateSavedAlerts({ client, forecast: async () => ({ bands: [], generatedAt: new Date().toISOString(), meta: { servedFrom: "model" } }) });
  assert.equal(rpcCalls.length, 0);
});

test("email uses immutable event idempotency key and verified outbox address; provider errors are retryable", async () => {
  const oldKey = process.env.RESEND_API_KEY, oldFrom = process.env.ALERT_EMAIL_FROM;
  process.env.RESEND_API_KEY = "test-key"; process.env.ALERT_EMAIL_FROM = "Alerts <alerts@example.com>";
  try {
    const job = { id: ID, email_to: "verified@example.com", lease_token: ID, payload: { ...rule, year: YEAR, value: 110, forecast_generated_at: new Date().toISOString(), served_from: "fallback" } };
    await sendAlertEmail(job, async (url, options) => {
      assert.equal(url, "https://api.resend.com/emails");
      assert.equal(options.headers["Idempotency-Key"], `price-alert/${ID}`);
      const body = JSON.parse(options.body);
      assert.deepEqual(body.to, ["verified@example.com"]);
      assert.equal(body.html, undefined); assert.ok(body.text.includes("110 USD/bbl"));
      return new Response("{}", { status: 200 });
    });
    await assert.rejects(sendAlertEmail(job, async () => new Response("{}", { status: 429 })), /email_delivery_failed/);
    const calls = [];
    const client = { rpc: async (name, params) => { calls.push([name, params]); return { data: name === "claim_price_alert_emails" ? [job] : null, error: null }; } };
    const result = await deliverAlertEmails({ client, send: async () => { throw Error("provider down"); } });
    assert.equal(result.failed, 1);
    assert.deepEqual(calls[1], ["finish_price_alert_email", { p_id: ID, p_lease: ID, p_sent: false }]);
  } finally {
    if (oldKey === undefined) delete process.env.RESEND_API_KEY; else process.env.RESEND_API_KEY = oldKey;
    if (oldFrom === undefined) delete process.env.ALERT_EMAIL_FROM; else process.env.ALERT_EMAIL_FROM = oldFrom;
  }
});
