import { createClient as createSupabaseClient } from "@supabase/supabase-js";
import { createClient } from "../../supabase/server";
import type { CommodityId, RegionId } from "../_shared/types";
import type { HistoryPoint } from "./price-history-ingest";

export interface PriceHistoryRow {
  commodity: CommodityId;
  region: RegionId;
  period: string;
  price: number;
  unit: string;
  source: string;
  source_series?: string | null;
}

export interface PriceHistoryIngestRunInput {
  startedAt?: string;
  finishedAt?: string;
  status: "ok" | "partial" | "error";
  rowsWritten: number;
  summary?: Record<string, unknown>;
  error?: string | null;
}

const COMMODITIES: CommodityId[] = ["oil", "electricity", "water"];
const REGION_IDS: RegionId[] = ["global", "asia", "europe", "africa", "americas", "oceania"];
const DEFAULT_UNITS: Record<CommodityId, string> = {
  oil: "USD/bbl",
  electricity: "USD/MWh",
  water: "USD/m³",
};
const UPSERT_BATCH_SIZE = 500;

function normalizePeriod(raw: unknown): string | null {
  if (typeof raw !== "string") return null;
  const m = /^(\d{4})-(\d{2})-(\d{2})$/.exec(raw.trim());
  if (!m) return null;
  const month = Number(m[2]);
  const day = Number(m[3]);
  if (!Number.isInteger(month) || month < 1 || month > 12) return null;
  if (day !== 1) return null;
  return `${m[1]}-${m[2]}-01`;
}

/**
 * Pure validation/normalization for price_history rows:
 * - commodity in (oil, electricity, water)
 * - region defaults to 'global' and must be a known RegionId
 * - period must be a valid 'YYYY-MM-DD' whose day is 01 (first of month)
 * - price must be a finite number > 0
 * - unit/source default to sensible values; source_series is null when absent
 * Deduplicates by the table's primary key (last row wins) and drops invalid rows.
 */
export function normalizePriceHistoryRows(raw: unknown[]): PriceHistoryRow[] {
  if (!Array.isArray(raw)) return [];
  const byKey = new Map<string, PriceHistoryRow>();

  for (const item of raw) {
    if (typeof item !== "object" || item === null) continue;
    const r = item as Record<string, unknown>;

    const commodityRaw = typeof r.commodity === "string" ? r.commodity.trim().toLowerCase() : "";
    if (!COMMODITIES.includes(commodityRaw as CommodityId)) continue;
    const commodity = commodityRaw as CommodityId;

    const regionRaw =
      typeof r.region === "string" && r.region.trim() ? r.region.trim().toLowerCase() : "global";
    if (!REGION_IDS.includes(regionRaw as RegionId)) continue;
    const region = regionRaw as RegionId;

    const period = normalizePeriod(r.period);
    if (!period) continue;

    const price =
      typeof r.price === "number"
        ? r.price
        : typeof r.price === "string" && r.price.trim()
          ? Number(r.price)
          : Number.NaN;
    if (!Number.isFinite(price) || price <= 0) continue;

    const unit =
      typeof r.unit === "string" && r.unit.trim() ? r.unit.trim() : DEFAULT_UNITS[commodity];
    const source =
      typeof r.source === "string" && r.source.trim() ? r.source.trim().toLowerCase() : "seed";

    const seriesSource =
      typeof r.source_series === "string" && r.source_series.trim()
        ? r.source_series.trim()
        : typeof r.sourceSeries === "string" && r.sourceSeries.trim()
          ? r.sourceSeries.trim()
          : null;

    const row: PriceHistoryRow = {
      commodity,
      region,
      period,
      price,
      unit,
      source,
      source_series: seriesSource,
    };
    byKey.set(`${row.commodity}|${row.region}|${row.period}|${row.source}`, row);
  }

  return [...byKey.values()].sort(
    (a, b) =>
      a.commodity.localeCompare(b.commodity) ||
      a.region.localeCompare(b.region) ||
      a.period.localeCompare(b.period) ||
      a.source.localeCompare(b.source),
  );
}

function chunk<T>(items: T[], size: number): T[][] {
  const out: T[][] = [];
  for (let i = 0; i < items.length; i += size) out.push(items.slice(i, i + size));
  return out;
}

function errorMessage(e: unknown): string {
  return e instanceof Error ? e.message : String(e);
}

/**
 * Reads monthly history points for one commodity/region, ascending by period.
 * Never throws; missing env, invalid input, query errors and zero rows all
 * degrade to `{ points: [], source: 'none', ... }`.
 */
export async function readPriceHistory(
  commodity: CommodityId,
  region: RegionId,
  opts?: { from?: string; to?: string },
): Promise<{ points: HistoryPoint[]; source: "supabase" | "none"; error?: string }> {
  if (!COMMODITIES.includes(commodity) || !REGION_IDS.includes(region)) {
    return { points: [], source: "none", error: "invalid_query" };
  }
  try {
    const supabase = await createClient();
    if (!supabase) return { points: [], source: "none", error: "supabase_not_configured" };

    let query = supabase
      .from("price_history")
      .select("period, price, source, source_series")
      .eq("commodity", commodity)
      .eq("region", region)
      .order("period", { ascending: true });
    if (opts?.from) query = query.gte("period", opts.from);
    if (opts?.to) query = query.lte("period", opts.to);

    const { data, error } = await query;
    if (error) return { points: [], source: "none", error: error.message };

    const points: HistoryPoint[] = [];
    for (const raw of (data ?? []) as Array<Record<string, unknown>>) {
      const periodRaw = typeof raw.period === "string" ? raw.period : "";
      const period = normalizePeriod(periodRaw);
      if (!period) continue;
      const price =
        typeof raw.price === "number" ? raw.price : Number(raw.price);
      if (!Number.isFinite(price)) continue;
      const source = typeof raw.source === "string" ? raw.source : "unknown";
      const sourceSeries =
        typeof raw.source_series === "string" && raw.source_series.trim()
          ? raw.source_series.trim()
          : undefined;
      points.push(
        sourceSeries
          ? { period, price, source, sourceSeries }
          : { period, price, source },
      );
    }
    points.sort((a, b) => a.period.localeCompare(b.period));
    if (points.length === 0) return { points: [], source: "none" };
    return { points, source: "supabase" };
  } catch (e) {
    return { points: [], source: "none", error: errorMessage(e) };
  }
}

async function upsertWithServiceRole(
  rows: PriceHistoryRow[],
  url: string,
  serviceRoleKey: string,
): Promise<{ written: number; error?: string }> {
  const admin = createSupabaseClient(url, serviceRoleKey, {
    auth: { persistSession: false },
  });
  let written = 0;
  for (const batch of chunk(rows, UPSERT_BATCH_SIZE)) {
    const { error } = await admin
      .from("price_history")
      .upsert(batch, { onConflict: "commodity,region,period,source" });
    if (error) return { written, error: error.message };
    written += batch.length;
  }
  return { written };
}

async function upsertWithAnonRpc(
  rows: PriceHistoryRow[],
): Promise<{ written: number; error?: string }> {
  const supabase = await createClient();
  if (!supabase) return { written: 0, error: "supabase_not_configured" };
  let written = 0;
  for (const batch of chunk(rows, UPSERT_BATCH_SIZE)) {
    const { data, error } = await supabase.rpc("upsert_price_history", { p_rows: batch });
    if (error) return { written, error: error.message };
    written += typeof data === "number" ? data : batch.length;
  }
  return { written };
}

/**
 * Validates/normalizes rows then upserts them in batches of 500.
 * Uses SUPABASE_SERVICE_ROLE_KEY when present; otherwise tries the SECURITY
 * DEFINER RPC with the anon server client and degrades to `{ written: 0, error }`
 * when RLS/permissions reject it. Never throws.
 */
export async function writePriceHistoryRows(
  rows: unknown[],
): Promise<{ written: number; error?: string }> {
  try {
    const normalized = normalizePriceHistoryRows(rows);
    if (normalized.length === 0) return { written: 0 };

    const url = process.env.NEXT_PUBLIC_SUPABASE_URL;
    const serviceRoleKey = process.env.SUPABASE_SERVICE_ROLE_KEY;
    if (url && serviceRoleKey) {
      return await upsertWithServiceRole(normalized, url, serviceRoleKey);
    }
    return await upsertWithAnonRpc(normalized);
  } catch (e) {
    return { written: 0, error: errorMessage(e) };
  }
}

/** Alias used by the ingestion layer. */
export const persistPriceHistoryRows = writePriceHistoryRows;

/** Returns the newest stored period for a commodity/region, or null. Never throws. */
export async function readLatestPriceHistoryPeriod(
  commodity: CommodityId,
  region: RegionId,
): Promise<string | null> {
  if (!COMMODITIES.includes(commodity) || !REGION_IDS.includes(region)) return null;
  try {
    const supabase = await createClient();
    if (!supabase) return null;
    const { data, error } = await supabase
      .from("price_history")
      .select("period")
      .eq("commodity", commodity)
      .eq("region", region)
      .order("period", { ascending: false })
      .limit(1);
    if (error || !data || data.length === 0) return null;
    const raw = data[0] as Record<string, unknown>;
    return typeof raw.period === "string" ? normalizePeriod(raw.period) : null;
  } catch {
    return null;
  }
}

/**
 * Logs an ingestion run into price_history_ingest_runs when possible (service
 * role key path; otherwise best-effort anon insert which RLS may reject).
 * Never throws.
 */
export async function recordPriceHistoryIngestRun(
  run: PriceHistoryIngestRunInput,
): Promise<boolean> {
  try {
    const now = new Date().toISOString();
    const payload = {
      started_at: run.startedAt ?? now,
      finished_at: run.finishedAt ?? now,
      status: run.status,
      rows_written: run.rowsWritten,
      summary: run.summary ?? null,
      error: run.error ?? null,
    };
    const url = process.env.NEXT_PUBLIC_SUPABASE_URL;
    const serviceRoleKey = process.env.SUPABASE_SERVICE_ROLE_KEY;
    if (url && serviceRoleKey) {
      const admin = createSupabaseClient(url, serviceRoleKey, {
        auth: { persistSession: false },
      });
      const { error } = await admin.from("price_history_ingest_runs").insert(payload);
      return !error;
    }
    const supabase = await createClient();
    if (!supabase) return false;
    const { error } = await supabase.from("price_history_ingest_runs").insert(payload);
    return !error;
  } catch {
    return false;
  }
}
