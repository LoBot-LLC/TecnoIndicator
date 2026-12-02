import type { SupabaseClient } from "@supabase/supabase-js";
import { createAdminClient, emailConfigured } from "../supabase/admin";
import { handleForecast } from "../api/handlers/forecast";
import { evaluateAlert } from "./evaluate";
import { ALERT_COLUMNS, type PriceAlert, type AlertPayload } from "./types";
import { alertEmail } from "../../src/i18n/alerts";

export interface ForecastSnapshot {
  bands: unknown;
  generatedAt: string;
  meta: { servedFrom: "model" | "fallback" };
}

/** Use exactly the canonical API forecast; never accept browser-submitted prices. */
export async function alertForecast(region: string): Promise<ForecastSnapshot> {
  const response = await handleForecast(new Request(`http://internal/api/forecast?region=${encodeURIComponent(region)}&horizon=10&lang=en`));
  if (!response.ok) throw new Error("forecast_unavailable");
  const snapshot = await response.json() as ForecastSnapshot;
  if (!Array.isArray(snapshot.bands) || !Number.isFinite(Date.parse(snapshot.generatedAt)) ||
    !["model", "fallback"].includes(snapshot.meta?.servedFrom)) throw new Error("forecast_unavailable");
  return snapshot;
}

export async function evaluateSavedAlerts(options: {
  userId?: string; region?: string; client?: SupabaseClient; forecast?: typeof alertForecast; now?: Date; budgetMs?: number;
} = {}) {
  const client = options.client ?? createAdminClient();
  if (!client) return { evaluated: 0, triggered: 0, errors: 0, deferred: 0, unavailable: true };
  const stopAt = Date.now() + (options.budgetMs ?? 10_000);
  const now = options.now ?? new Date();
  const year = now.getUTCFullYear();
  let query = client.from("price_alerts").select(ALERT_COLUMNS).eq("enabled", true)
    .gte("year_end", year).or(`last_checked_at.is.null,last_checked_at.lt.${new Date(now.getTime() - 60_000).toISOString()}`)
    .order("last_checked_at", { ascending: true, nullsFirst: true }).order("id").limit(options.userId ? 50 : 200);
  if (options.userId) query = query.eq("user_id", options.userId);
  if (options.region) query = query.eq("region", options.region);
  const { data, error } = await query;
  if (error) throw new Error("alerts_unavailable");
  const rules = (data ?? []) as unknown as PriceAlert[];
  const snapshots = new Map<string, Promise<ForecastSnapshot>>();
  const results = { evaluated: 0, triggered: 0, errors: 0, deferred: 0, unavailable: false };
  // Bounded batches avoid exhausting DB connections on a busy cron invocation.
  for (let i = 0; i < rules.length; i += 5) {
    if (Date.now() >= stopAt) { results.deferred = rules.length - i; break; }
    await Promise.all(rules.slice(i, i + 5).map(async (rule) => {
      try {
        if (!snapshots.has(rule.region)) snapshots.set(rule.region, (options.forecast ?? alertForecast)(rule.region));
        const snapshot = await snapshots.get(rule.region)!;
        // Past years roll out of the forecast. Continue watching remaining years.
        const evaluation = evaluateAlert({ ...rule, year_start: Math.max(rule.year_start, year) }, snapshot.bands);
        if (!evaluation.covered) { results.errors++; return; }
        const { data: eventId, error: writeError } = await client.rpc("record_price_alert_evaluation", {
          p_id: rule.id, p_revision: rule.revision, p_checked_at: now.toISOString(),
          p_forecast_at: snapshot.generatedAt, p_match_year: evaluation.match?.year ?? null,
          p_match_value: evaluation.match?.value ?? null, p_served_from: snapshot.meta.servedFrom,
        });
        if (writeError) throw writeError;
        results.evaluated++;
        if (eventId) results.triggered++;
      } catch { results.errors++; }
    }));
  }
  return results;
}

export interface EmailJob { id: string; email_to: string; payload: AlertPayload; lease_token: string }

/** Send plain text only; use one immutable provider idempotency key per event. */
export async function sendAlertEmail(job: EmailJob, fetcher: typeof fetch = fetch) {
  const key = process.env.RESEND_API_KEY;
  const from = process.env.ALERT_EMAIL_FROM;
  if (!key || !from) throw new Error("email_unavailable");
  const message = alertEmail(job.payload);
  const site = process.env.NEXT_PUBLIC_SITE_URL;
  const link = site ? `\n\n${new URL(site).origin}/#alerts` : "";
  const response = await fetcher("https://api.resend.com/emails", {
    method: "POST", signal: AbortSignal.timeout(10_000),
    headers: { Authorization: `Bearer ${key}`, "Content-Type": "application/json", "Idempotency-Key": `price-alert/${job.id}` },
    body: JSON.stringify({ from, to: [job.email_to], subject: message.subject, text: message.text + link }),
  });
  if (!response.ok) throw new Error("email_delivery_failed");
}

/** The durable outbox is retried by cron; no unawaited serverless background work. */
export async function deliverAlertEmails(options: { client?: SupabaseClient; send?: typeof sendAlertEmail; budgetMs?: number } = {}) {
  const client = options.client ?? createAdminClient();
  if (!client || !emailConfigured()) return { sent: 0, failed: 0, deferred: 0, unavailable: true };
  const stopAt = Date.now() + (options.budgetMs ?? 35_000);
  const { data, error } = await client.rpc("claim_price_alert_emails", { p_limit: 20 });
  if (error) throw new Error("email_outbox_unavailable");
  const results = { sent: 0, failed: 0, deferred: 0, unavailable: false };
  const jobs = (data ?? []) as EmailJob[];
  for (let i = 0; i < jobs.length; i++) {
    if (Date.now() >= stopAt) {
      // Release unsent jobs without consuming an attempt, retaining their keys.
      results.deferred = jobs.length - i;
      await Promise.all(jobs.slice(i).map((job) => client.rpc("finish_price_alert_email", {
        p_id: job.id, p_lease: job.lease_token, p_sent: null,
      })));
      break;
    }
    const job = jobs[i];
    if (i > 0) await new Promise((resolve) => setTimeout(resolve, 550));
    let sent = false;
    try { await (options.send ?? sendAlertEmail)(job); sent = true; } catch { /* Keep durable retries. */ }
    const result = await client.rpc("finish_price_alert_email", { p_id: job.id, p_lease: job.lease_token, p_sent: sent });
    if (result.error) { results.failed++; continue; }
    if (sent) results.sent++; else results.failed++;
  }
  return results;
}
