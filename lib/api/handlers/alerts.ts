import { generateForecast } from "../../../src/lib/model";
import { createClient } from "../../supabase/server";
import type { CommodityId, RegionId } from "../_shared/types";

export const ALERT_REGIONS: RegionId[] = ["global", "asia", "europe", "africa", "americas", "oceania"];
export const ALERT_COMMODITIES: CommodityId[] = ["oil", "electricity", "water"];
export const ALERT_DIRECTIONS = ["above", "below"] as const;
export const ALERT_CHANNELS = ["in_app", "email"] as const;
const DEDUPE_WINDOW_MS = 6 * 60 * 60 * 1000; // one event per alert per 6 hours

export type AlertDirection = (typeof ALERT_DIRECTIONS)[number];
export type AlertChannel = (typeof ALERT_CHANNELS)[number];

export interface PriceAlert {
  id: string;
  user_key: string;
  commodity: CommodityId;
  region: RegionId;
  direction: AlertDirection;
  threshold: number;
  year_from: number;
  year_to: number;
  channel: AlertChannel;
  email: string | null;
  active: boolean;
  created_at: string;
}

export interface AlertEvent {
  id: string;
  alert_id: string;
  user_key: string;
  triggered_at: string;
  price: number | null;
  message: string | null;
  delivered_email: boolean;
}

export class AlertValidationError extends Error {
  field: string;
  constructor(field: string, message: string) {
    super(message);
    this.field = field;
  }
}

const CURRENT_YEAR = new Date().getFullYear();
const EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

function requireSupabase() {
  if (!process.env.NEXT_PUBLIC_SUPABASE_URL || !process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY) return null;
  return createClient();
}


/** Validates and normalizes a create-alert payload. Throws AlertValidationError. */
export function validateAlertInput(raw: unknown): Omit<PriceAlert, "id" | "created_at" | "active"> {
  if (typeof raw !== "object" || raw === null) throw new AlertValidationError("body", "Body must be a JSON object");
  const b = raw as Record<string, unknown>;

  const userKey = typeof b.user_key === "string" ? b.user_key.trim() : "";
  if (!userKey) throw new AlertValidationError("user_key", "user_key is required");

  const commodity = typeof b.commodity === "string" ? b.commodity.trim().toLowerCase() : "";
  if (!ALERT_COMMODITIES.includes(commodity as CommodityId)) {
    throw new AlertValidationError("commodity", `commodity must be one of ${ALERT_COMMODITIES.join(", ")}`);
  }

  const region = (typeof b.region === "string" && b.region.trim().toLowerCase()) || "global";
  if (!ALERT_REGIONS.includes(region as RegionId)) {
    throw new AlertValidationError("region", `region must be one of ${ALERT_REGIONS.join(", ")}`);
  }

  const direction = typeof b.direction === "string" ? b.direction.trim().toLowerCase() : "";
  if (!ALERT_DIRECTIONS.includes(direction as AlertDirection)) {
    throw new AlertValidationError("direction", "direction must be 'above' or 'below'");
  }

  const threshold = typeof b.threshold === "number" ? b.threshold : Number(b.threshold);
  if (!Number.isFinite(threshold) || threshold <= 0) {
    throw new AlertValidationError("threshold", "threshold must be a finite number > 0");
  }

  const yearFrom = typeof b.year_from === "number" ? b.year_from : Number(b.year_from);
  const yearTo = typeof b.year_to === "number" ? b.year_to : Number(b.year_to);
  const maxY = CURRENT_YEAR + 10;
  for (const [field, y] of [["year_from", yearFrom], ["year_to", yearTo]] as const) {
    if (!Number.isInteger(y) || y < CURRENT_YEAR || y > maxY) {
      throw new AlertValidationError(field, `${field} must be an integer between ${CURRENT_YEAR} and ${maxY}`);
    }
  }
  if (yearFrom > yearTo) throw new AlertValidationError("year_from", "year_from must be <= year_to");

  const channel = (typeof b.channel === "string" && b.channel.trim().toLowerCase()) || "in_app";
  if (!ALERT_CHANNELS.includes(channel as AlertChannel)) {
    throw new AlertValidationError("channel", "channel must be 'in_app' or 'email'");
  }

  let email: string | null = null;
  if (channel === "email") {
    email = typeof b.email === "string" ? b.email.trim() : "";
    if (!email) throw new AlertValidationError("email", "email is required when channel is 'email'");
    if (!EMAIL_RE.test(email)) throw new AlertValidationError("email", "email is not a valid address");
  }

  return {
    user_key: userKey,
    commodity: commodity as CommodityId,
    region: region as RegionId,
    direction: direction as AlertDirection,
    threshold,
    year_from: yearFrom,
    year_to: yearTo,
    channel: channel as AlertChannel,
    email,
  };
}

export async function listAlerts(userKey: string): Promise<{ alerts: PriceAlert[]; events: AlertEvent[] }> {
  if (!userKey) return { alerts: [], events: [] };
  const supabase = await requireSupabase();
  if (!supabase) return { alerts: [], events: [] };

  const [{ data: alerts, error: aErr }, { data: events, error: eErr }] = await Promise.all([
    supabase.from("price_alerts").select("*").eq("user_key", userKey).order("created_at", { ascending: false }),
    supabase.from("alert_events").select("*").eq("user_key", userKey).order("triggered_at", { ascending: false }).limit(50),
  ]);
  if (aErr || eErr) {
    console.error("listAlerts error:", aErr?.message ?? eErr?.message);
    return { alerts: [], events: [] };
  }
  return { alerts: (alerts ?? []) as PriceAlert[], events: (events ?? []) as AlertEvent[] };
}

export async function createAlert(raw: unknown): Promise<PriceAlert> {
  const input = validateAlertInput(raw);
  const supabase = await requireSupabase();
  if (!supabase) throw new AlertValidationError("supabase", "supabase_not_configured");
  const { data, error } = await supabase
    .from("price_alerts")
    .insert({ ...input, active: true })
    .select()
    .single();
  if (error) throw new Error(error.message);
  return data as PriceAlert;
}

/** Hard-deletes the alert (cascade removes its events). */
export async function deleteAlert(id: string, userKey: string): Promise<boolean> {
  if (!id || !userKey) return false;
  const supabase = await requireSupabase();
  if (!supabase) return false;
  const { error, count } = await supabase
    .from("price_alerts")
    .delete({ count: "exact" })
    .eq("id", id)
    .eq("user_key", userKey);
  if (error) {
    console.error("deleteAlert error:", error.message);
    return false;
  }
  return (count ?? 0) > 0;
}

// ---------------------------------------------------------------------------
// Evaluation — reuses the forecast engine exactly like handlers/forecast.ts:
// scope price defaults → factor window → generateForecast, with the same
// fallback path if the model path throws.
// ---------------------------------------------------------------------------

interface BandLike { year: number; [commodity: string]: unknown }

async function buildBandsFor(region: RegionId): Promise<BandLike[]> {
  try {
    const { getScopePriceDefaults } = await import("../_shared/deterministicAnalytics");
    const { readFactorWindow } = await import("./factor-analysis");
    const defaults = getScopePriceDefaults(region as never) as unknown as Record<string, { price: number }>;
    const prices = { oil: defaults.oil?.price ?? 104.86, electricity: defaults.electricity?.price ?? 166, water: defaults.water?.price ?? 2.5 };
    const win = await readFactorWindow(region).catch(() => null);
    void win;
    return generateForecast(prices, 10, 0, region) as unknown as BandLike[];
  } catch {
    // Mirror forecast.ts fallback: flat ~3.8%/yr growth on the model region base.
    const { REGIONS } = await import("../../../src/lib/model");
    const profile = REGIONS.find(r => r.id === region) ?? REGIONS[0];
    const prices = { oil: profile.bases.oil, electricity: profile.bases.electricity, water: profile.bases.water };
    const pts: BandLike[] = [];
    for (let t = 0; t <= 10; t++) {
      const y = new Date().getFullYear() + t;
      pts.push({ year: y, oil: { avg: prices.oil * Math.pow(1.038, t) }, electricity: { avg: prices.electricity * Math.pow(1.046, t) }, water: { avg: prices.water * Math.pow(1.05, t) } });
    }
    return pts;
  }
}

function bandAvg(point: BandLike, commodity: CommodityId): number | null {
  const band = point[commodity] as { avg?: number } | undefined;
  return band && Number.isFinite(band.avg) ? (band.avg as number) : null;
}

const UNITS: Record<CommodityId, string> = { oil: "USD/bbl", electricity: "USD/MWh", water: "USD/m³" };

interface TriggeredAlert { alert: PriceAlert; price: number; year: number }

async function evaluateAlertList(alerts: PriceAlert[]): Promise<TriggeredAlert[]> {
  // Cache one band series per commodity+region across the batch.
  const bandCache = new Map<string, Promise<BandLike[]>>();
  const bands = (region: RegionId, commodity: CommodityId) => {
    const k = `${region}:${commodity}`;
    if (!bandCache.has(k)) bandCache.set(k, buildBandsFor(region));
    return bandCache.get(k)!;
  };

  const triggered: TriggeredAlert[] = [];
  for (const alert of alerts) {
    try {
      const series = await bands(alert.region, alert.commodity);
      let hit: TriggeredAlert | null = null;
      for (const point of series) {
        const year = Number(point.year);
        if (year < alert.year_from || year > alert.year_to) continue;
        const avg = bandAvg(point, alert.commodity);
        if (avg === null) continue;
        const isTrigger = alert.direction === "above" ? avg >= alert.threshold : avg <= alert.threshold;
        if (isTrigger) { hit = { alert, price: avg, year }; break; }
      }
      if (hit) triggered.push(hit);
    } catch (e) {
      console.error("evaluateAlertList error for alert", alert.id, String(e));
    }
  }
  return triggered;
}

function buildMessage(t: TriggeredAlert): string {
  const { alert, price, year } = t;
  const dir = alert.direction === "above" ? "rose to" : "fell to";
  return `${alert.commodity} price ${dir} ${price.toFixed(2)} ${UNITS[alert.commodity]} in ${year} (${alert.region}) — threshold ${alert.direction} ${alert.threshold} ${UNITS[alert.commodity]}`;
}

async function maybeSendEmail(alert: PriceAlert, message: string): Promise<boolean> {
  if (alert.channel !== "email" || !alert.email) return false;
  const apiKey = process.env.RESEND_API_KEY;
  if (!apiKey) return false;
  try {
    const res = await fetch("https://api.resend.com/emails", {
      method: "POST",
      headers: { Authorization: `Bearer ${apiKey}`, "Content-Type": "application/json" },
      body: JSON.stringify({
        from: process.env.EMAIL_FROM || "TecnoIndicator <onboarding@resend.dev>",
        to: [alert.email],
        subject: `TecnoIndicator alert: ${alert.commodity} ${alert.direction} ${alert.threshold}`,
        text: message,
      }),
    });
    if (!res.ok) {
      console.error("Resend send failed:", res.status, await res.text().catch(() => ""));
      return false;
    }
    return true;
  } catch (e) {
    console.error("Resend send error (ignored):", String(e));
    return false;
  }
}

async function insertEvents(triggered: TriggeredAlert[]): Promise<AlertEvent[]> {
  const supabase = await requireSupabase();
  if (!supabase || triggered.length === 0) return [];
  const inserted: AlertEvent[] = [];
  for (const t of triggered) {
    try {
      // Dedupe: skip if an event already exists for this alert within 6 hours.
      const since = new Date(Date.now() - DEDUPE_WINDOW_MS).toISOString();
      const { data: existing } = await supabase
        .from("alert_events")
        .select("id")
        .eq("alert_id", t.alert.id)
        .gte("triggered_at", since)
        .limit(1);
      if (existing && existing.length > 0) continue;

      const message = buildMessage(t);
      const delivered = await maybeSendEmail(t.alert, message);
      const { data, error } = await supabase
        .from("alert_events")
        .insert({
          alert_id: t.alert.id,
          user_key: t.alert.user_key,
          price: t.price,
          message,
          delivered_email: delivered,
        })
        .select()
        .single();
      if (error) {
        console.error("insert event error:", error.message);
        continue;
      }
      inserted.push(data as AlertEvent);
    } catch (e) {
      console.error("event insert failed (ignored):", String(e));
    }
  }
  return inserted;
}

const SUPABASE_NOT_CONFIGURED = { ok: true, checked: 0, triggered: [], reason: "supabase_not_configured" };

/** Evaluates all active alerts for one user. Never throws. */
export async function evaluateAlerts(userKey: string): Promise<{ ok: boolean; checked: number; triggered: Array<{ alertId: string; message: string; price: number }>; reason?: string }> {
  if (!userKey) return { ok: true, checked: 0, triggered: [] };
  const supabase = await requireSupabase();
  if (!supabase) return { ...SUPABASE_NOT_CONFIGURED };

  const { data: alerts, error } = await supabase
    .from("price_alerts")
    .select("*")
    .eq("user_key", userKey)
    .eq("active", true);
  if (error) {
    console.error("evaluateAlerts fetch error:", error.message);
    return { ok: true, checked: 0, triggered: [], reason: "fetch_failed" };
  }
  return runEvaluation((alerts ?? []) as PriceAlert[]);
}

/** Evaluates every active alert in the table (used by the cron route). Never throws. */
export async function evaluateAllAlerts(): Promise<{ ok: boolean; checked: number; triggered: Array<{ alertId: string; message: string; price: number }>; reason?: string }> {
  const supabase = await requireSupabase();
  if (!supabase) return { ...SUPABASE_NOT_CONFIGURED };

  const { data: alerts, error } = await supabase
    .from("price_alerts")
    .select("*")
    .eq("active", true);
  if (error) {
    console.error("evaluateAllAlerts fetch error:", error.message);
    return { ok: true, checked: 0, triggered: [], reason: "fetch_failed" };
  }
  return runEvaluation((alerts ?? []) as PriceAlert[]);
}

async function runEvaluation(alerts: PriceAlert[]): Promise<{ ok: boolean; checked: number; triggered: Array<{ alertId: string; message: string; price: number }>; reason?: string }> {
  if (alerts.length === 0) return { ok: true, checked: 0, triggered: [] };
  const triggered = await evaluateAlertList(alerts);
  await insertEvents(triggered);
  return {
    ok: true,
    checked: alerts.length,
    triggered: triggered.map(t => ({ alertId: t.alert.id, message: buildMessage(t), price: t.price })),
  };
}
