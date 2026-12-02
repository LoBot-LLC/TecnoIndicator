// LOCAL TEST FIXTURE ONLY. No real Supabase project or email is contacted.
// Start explicitly: node tests/fixtures/supabase.mjs
import { createServer } from "node:http";
import { readFile } from "node:fs/promises";
import { PGlite } from "@electric-sql/pglite";

const port = Number(process.env.ALERTS_FIXTURE_PORT || 54321);
const db = new PGlite();
const USER = "11111111-1111-4111-8111-111111111111";
const SERVICE = "test-service-role";
const user = { id: USER, aud: "authenticated", role: "authenticated", email: "alerts@example.com", email_confirmed_at: "2026-01-01T00:00:00Z", app_metadata: { provider: "email", providers: ["email"] }, user_metadata: {}, identities: [], created_at: "2026-01-01T00:00:00Z" };
await db.exec(`
  create role anon; create role authenticated; create role service_role bypassrls;
  create schema auth;
  create table auth.users(id uuid primary key,email text,email_confirmed_at timestamptz);
  create function auth.uid() returns uuid language sql stable as $$ select nullif(current_setting('request.jwt.claim.sub',true),'')::uuid $$;
  grant usage on schema auth,public to anon,authenticated,service_role;
  grant execute on function auth.uid() to anon,authenticated,service_role;
  insert into auth.users values ('${USER}','alerts@example.com',now());
`);
await db.exec(await readFile(new URL("../../supabase/migrations/202611280001_price_alerts.sql", import.meta.url), "utf8"));
const jwt = () => [
  { alg: "HS256", typ: "JWT" },
  { sub: USER, email: user.email, role: "authenticated", aud: "authenticated", iss: `http://127.0.0.1:${port}/auth/v1`, iat: Math.floor(Date.now() / 1000), exp: Math.floor(Date.now() / 1000) + 3600 },
].map((value) => Buffer.from(JSON.stringify(value)).toString("base64url")).concat("test-signature").join(".");
const identifier = (value) => {
  if (!/^[a-z_]+$/.test(value)) throw Error("invalid identifier");
  return `"${value}"`;
};

const server = createServer(async (req, res) => {
  const respond = (data, status = 200) => { res.writeHead(status, { "Content-Type": "application/json", "Cache-Control": "no-store" }); res.end(JSON.stringify(data)); };
  try {
    const url = new URL(req.url, `http://127.0.0.1:${port}`);
    let text = "";
    for await (const chunk of req) { text += chunk; if (text.length > 100000) throw Error("body too large"); }
    const body = text ? JSON.parse(text) : {};
    if (url.pathname === "/__test/reset") { await db.exec("truncate public.price_alert_events,public.price_alerts cascade"); return respond({ ok: true }); }
    if (url.pathname.startsWith("/auth/v1/")) {
      if (url.pathname.endsWith("/otp")) return respond({});
      if (url.pathname.endsWith("/verify") || url.pathname.endsWith("/token")) {
        if (url.pathname.endsWith("/verify") && body.token !== "123456") return respond({ message: "Invalid code" }, 400);
        return respond({ access_token: jwt(), refresh_token: "test-refresh", expires_in: 3600, token_type: "bearer", user });
      }
      if (url.pathname.endsWith("/logout")) return respond({});
      if (url.pathname.endsWith("/user") && (req.headers.authorization || "").startsWith("Bearer ey")) return respond(user);
      return respond({ message: "Unauthorized" }, 401);
    }
    if (!url.pathname.startsWith("/rest/v1/")) return respond({ message: "Not found" }, 404);
    const service = req.headers.authorization === `Bearer ${SERVICE}`;
    const uid = !service && (req.headers.authorization || "").startsWith("Bearer ey") ? USER : "";
    const result = await db.transaction(async (tx) => {
      await tx.exec(`set local role ${service ? "service_role" : uid ? "authenticated" : "anon"}`);
      await tx.query("select set_config('request.jwt.claim.sub',$1,true)", [uid]);
      if (url.pathname.includes("/rpc/")) {
        const name = url.pathname.split("/").at(-1);
        const signatures = {
          record_price_alert_evaluation: ["p_id", "p_revision", "p_checked_at", "p_forecast_at", "p_match_year", "p_match_value", "p_served_from"],
          claim_price_alert_emails: ["p_limit"], finish_price_alert_email: ["p_id", "p_lease", "p_sent"],
        };
        if (!signatures[name]) throw Error("Unknown RPC");
        const args = signatures[name];
        const columns = args.map((_, i) => `$${i + 1}`).join(",");
        const sql = name === "claim_price_alert_emails" ? `select * from public.${name}(${columns})` : `select public.${name}(${columns}) as result`;
        const data = await tx.query(sql, args.map((key) => body[key] ?? null));
        return name === "claim_price_alert_emails" ? data.rows : data.rows[0].result;
      }
      const name = url.pathname.split("/").at(-1);
      if (!["price_alerts", "price_alert_events"].includes(name)) throw Error("Unknown table");
      const table = `public.${name}`;
      const select = url.searchParams.get("select") || "*";
      const projection = select === "*" ? "*" : select.split(",").map(identifier).join(",");
      const params = [];
      const bind = (value) => { params.push(value); return `$${params.length}`; };
      let sql;
      if (req.method === "POST") {
        const keys = Object.keys(body);
        sql = `insert into ${table}(${keys.map(identifier).join(",")}) values (${keys.map((key) => bind(body[key])).join(",")})`;
      } else if (req.method === "PATCH") {
        sql = `update ${table} set ${Object.keys(body).map((key) => `${identifier(key)}=${bind(body[key])}`).join(",")}`;
      } else if (req.method === "DELETE") sql = `delete from ${table}`;
      else sql = `select ${projection} from ${table}`;
      const clauses = [];
      for (const [key, raw] of url.searchParams) {
        if (["select", "order", "limit", "or"].includes(key)) continue;
        const dot = raw.indexOf(".");
        const op = raw.slice(0, dot), value = raw.slice(dot + 1);
        const operator = { eq: "=", gte: ">=", lt: "<" }[op];
        if (!operator) throw Error("Unsupported test filter");
        clauses.push(`${identifier(key)}${operator}${bind(value)}`);
      }
      if (url.searchParams.has("or")) {
        const match = url.searchParams.get("or").match(/last_checked_at\.lt\.([^)]*)/);
        clauses.push(`(last_checked_at is null or last_checked_at < ${bind(match[1])})`);
      }
      if (clauses.length) sql += ` where ${clauses.join(" and ")}`;
      if (req.method === "GET" || req.method === "HEAD") {
        const order = url.searchParams.get("order");
        if (order) sql += " order by " + order.split(",").map((part) => {
          const [column, direction, nulls] = part.split(".");
          return `${identifier(column)} ${direction === "desc" ? "desc" : "asc"}${nulls === "nullsfirst" ? " nulls first" : ""}`;
        }).join(",");
        if (url.searchParams.has("limit")) sql += ` limit ${bind(Number(url.searchParams.get("limit")))}`;
      } else sql += ` returning ${projection}`;
      const data = (await tx.query(sql, params)).rows;
      return req.headers.accept?.includes("application/vnd.pgrst.object+json") ? data[0] ?? null : data;
    });
    respond(result);
  } catch (error) {
    console.error("Test fixture:", error.message);
    respond({ message: error.message, code: error.code || "TEST_ERROR" }, 400);
  }
});
server.listen(port, "0.0.0.0", () => console.log(`Supabase TEST FIXTURE listening on ${port}; fake OTP: 123456`));
for (const signal of ["SIGTERM", "SIGINT"]) process.on(signal, () => { server.close(); void db.close().finally(() => process.exit(0)); });
