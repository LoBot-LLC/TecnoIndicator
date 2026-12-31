import { regionById } from "../../../src/lib/model";
import type { CommodityId, RegionId } from "../_shared/types";
import {
  persistPriceHistoryRows,
  recordPriceHistoryIngestRun,
  type PriceHistoryRow,
} from "./price-history";

export interface HistoryPoint {
  period: string;
  price: number;
  source: string;
  sourceSeries?: string;
}

export interface IngestSeriesInput {
  commodity: CommodityId;
  region: RegionId;
  unit: string;
  points: HistoryPoint[];
  source?: string;
  sourceSeries?: string;
}

export interface IngestResult {
  ok: boolean;
  checked: number;
  written: number;
  series: number;
  reason?: string;
  errors?: string[];
}

export const PRICE_REGIONS: RegionId[] = [
  "global",
  "asia",
  "europe",
  "africa",
  "americas",
  "oceania",
];
export const PRICE_COMMODITIES: CommodityId[] = ["oil", "electricity", "water"];

const UNITS: Record<CommodityId, string> = {
  oil: "USD/bbl",
  electricity: "USD/MWh",
  water: "USD/m³",
};

/** EIA spot series used as the base for each oil region (Brent for most, WTI for Americas). */
export const OIL_EIA_SERIES: Record<RegionId, string> = {
  global: "RBRTE",
  europe: "RBRTE",
  americas: "RWTC",
  asia: "RBRTE",
  africa: "RBRTE",
  oceania: "RBRTE",
};

/** Regions with a direct EIA benchmark; the others are derived from Brent by model ratios. */
const DIRECT_OIL_SERIES: Partial<Record<RegionId, "RBRTE" | "RWTC">> = {
  global: "RBRTE",
  europe: "RBRTE",
  americas: "RWTC",
};

const WORLD_BANK_COUNTRIES: Record<RegionId, string> = {
  global: "WLD",
  asia: "EAS",
  europe: "ECS",
  africa: "SSF",
  americas: "LCN",
  oceania: "AUS",
};

const WORLD_BANK_INDICATORS: Array<{ commodity: CommodityId; indicator: string }> = [
  { commodity: "electricity", indicator: "EG.USE.ELEC.KH.PC" },
  { commodity: "water", indicator: "EG.ELC.ACCS.ZS" },
];

const FETCH_TIMEOUT_MS = 15000;

function round4(value: number): number {
  return Math.round(value * 10000) / 10000;
}

function errorMessage(e: unknown): string {
  return e instanceof Error ? e.message : String(e);
}

function normalizePeriodString(raw: unknown): string | null {
  if (typeof raw !== "string") return null;
  const trimmed = raw.trim();
  const match = /^(\d{4})-(\d{2})(?:-(\d{2}))?$/.exec(trimmed);
  if (!match) return null;
  const year = Number(match[1]);
  const month = Number(match[2]);
  if (!Number.isInteger(year) || year < 1900 || year > 2200) return null;
  if (!Number.isInteger(month) || month < 1 || month > 12) return null;
  if (match[3] !== undefined) {
    const day = Number(match[3]);
    if (!Number.isInteger(day) || day < 1 || day > 31) return null;
  }
  return `${match[1]}-${match[2]}-01`;
}

/**
 * Pure parser for EIA API v2 spot price responses:
 * `{ response: { data: Array<{ period: string; value: number | string }> } }`.
 * Accepts 'YYYY-MM' and 'YYYY-MM-DD' periods, normalizes to first-of-month
 * 'YYYY-MM-DD', drops null/invalid/non-positive values, dedupes by period
 * (last wins) and sorts ascending.
 */
export function parseEiaSpotResponse(payload: unknown): HistoryPoint[] {
  if (typeof payload !== "object" || payload === null) return [];
  const response = (payload as Record<string, unknown>).response;
  if (typeof response !== "object" || response === null) return [];
  const data = (response as Record<string, unknown>).data;
  if (!Array.isArray(data)) return [];

  const byPeriod = new Map<string, HistoryPoint>();
  for (const item of data) {
    if (typeof item !== "object" || item === null) continue;
    const row = item as Record<string, unknown>;
    const period = normalizePeriodString(row.period);
    if (!period) continue;
    const rawValue = row.value;
    if (rawValue === null || rawValue === undefined || rawValue === "") continue;
    const price = typeof rawValue === "number" ? rawValue : Number(rawValue);
    if (!Number.isFinite(price) || price <= 0) continue;
    byPeriod.set(period, { period, price, source: "eia" });
  }

  return [...byPeriod.values()].sort((a, b) => a.period.localeCompare(b.period));
}

/**
 * Pure parser for World Bank indicator responses shaped `[meta, rows]` where
 * rows are `{ date: string; value: number | null }`. Normalizes to integer
 * years, drops null/invalid/non-positive values, dedupes and sorts ascending.
 */
export function parseWorldBankResponse(payload: unknown): Array<{ year: number; value: number }> {
  if (!Array.isArray(payload) || payload.length < 2) return [];
  const rows = payload[1];
  if (!Array.isArray(rows)) return [];

  const byYear = new Map<number, number>();
  for (const item of rows) {
    if (typeof item !== "object" || item === null) continue;
    const row = item as Record<string, unknown>;
    const dateRaw = typeof row.date === "string" ? row.date.trim() : "";
    if (!/^\d{4}$/.test(dateRaw)) continue;
    const year = Number(dateRaw);
    const valueRaw = row.value;
    if (valueRaw === null || valueRaw === undefined) continue;
    const value = typeof valueRaw === "number" ? valueRaw : Number(valueRaw);
    if (!Number.isFinite(value) || value <= 0) continue;
    byYear.set(year, value);
  }

  return [...byYear.entries()]
    .map(([year, value]) => ({ year, value }))
    .sort((a, b) => a.year - b.year);
}

export interface EiaUrlOptions {
  seriesId: string;
  apiKey: string;
  startYear: number;
  endYear: number;
}

/** Builds the EIA API v2 monthly spot-price request URL. */
export function buildEiaUrl(opts: EiaUrlOptions): string {
  const url = new URL("https://api.eia.gov/v2/petroleum/pri/spt/data/");
  url.searchParams.set("frequency", "monthly");
  url.searchParams.set("data[0]", "value");
  url.searchParams.append("facets[series][]", opts.seriesId);
  url.searchParams.set("start", `${opts.startYear}-01`);
  url.searchParams.set("end", `${opts.endYear}-12`);
  url.searchParams.set("sort[0][column]", "period");
  url.searchParams.set("sort[0][direction]", "asc");
  url.searchParams.set("length", "5000");
  url.searchParams.set("api_key", opts.apiKey);
  return url.toString();
}

/** Builds the keyless World Bank indicator request URL. */
export function buildWorldBankUrl(
  indicator: string,
  country: string,
  startYear: number,
  endYear: number,
): string {
  const safeIndicator = encodeURIComponent(indicator);
  const safeCountry = encodeURIComponent(country);
  return `https://api.worldbank.org/v2/country/${safeCountry}/indicator/${safeIndicator}?format=json&date=${startYear}:${endYear}&per_page=200`;
}

export interface EiaSeriesOptions {
  seriesId: string;
  startYear: number;
  endYear: number;
  apiKey?: string;
}

/**
 * Fetches an EIA monthly series. Uses EIA_API_KEY (or opts.apiKey); returns []
 * without throwing when the key is absent or the request/parsing fails.
 */
export async function fetchEiaSeries(opts: EiaSeriesOptions): Promise<HistoryPoint[]> {
  const apiKey = opts.apiKey ?? process.env.EIA_API_KEY;
  if (!apiKey) return [];
  try {
    const url = buildEiaUrl({
      seriesId: opts.seriesId,
      apiKey,
      startYear: opts.startYear,
      endYear: opts.endYear,
    });
    const res = await fetch(url, {
      signal: AbortSignal.timeout(FETCH_TIMEOUT_MS),
      headers: { accept: "application/json" },
    });
    if (!res.ok) return [];
    const payload: unknown = await res.json();
    return parseEiaSpotResponse(payload).map((p) => ({
      ...p,
      sourceSeries: opts.seriesId,
    }));
  } catch {
    return [];
  }
}

/**
 * Fetches a keyless World Bank annual indicator. Returns [] on any error.
 */
export async function fetchWorldBankIndicator(
  indicator: string,
  country: string,
  startYear: number,
  endYear: number,
): Promise<Array<{ year: number; value: number }>> {
  try {
    const url = buildWorldBankUrl(indicator, country, startYear, endYear);
    const res = await fetch(url, {
      signal: AbortSignal.timeout(FETCH_TIMEOUT_MS),
      headers: { accept: "application/json" },
    });
    if (!res.ok) return [];
    const payload: unknown = await res.json();
    return parseWorldBankResponse(payload);
  } catch {
    return [];
  }
}

function monthRange(startYear: number, endYear: number): string[] {
  const out: string[] = [];
  for (let y = startYear; y <= endYear; y++) {
    for (let m = 1; m <= 12; m++) {
      out.push(`${y}-${String(m).padStart(2, "0")}-01`);
    }
  }
  return out;
}

function monthIndex(period: string): number {
  const [y, m] = period.split("-").map(Number);
  return (Number.isFinite(y) ? y : 0) * 12 + (Number.isFinite(m) ? m - 1 : 0);
}

/**
 * Deterministic, smooth seasonal/decadal wave in roughly [-0.75, 0.75], derived
 * only from the normalized period so repeated runs produce identical prices.
 */
function deterministicWave(period: string): number {
  const idx = monthIndex(period);
  return Math.sin((idx * 2 * Math.PI) / 12) * 0.5 + Math.sin((idx * 2 * Math.PI) / 60) * 0.25;
}

/** Deterministic monthly series anchored to the model base price at the latest month. */
function buildDerivedSeries(opts: {
  commodity: CommodityId;
  region: RegionId;
  startYear: number;
  endYear: number;
  sourceSeries: string;
}): PriceHistoryRow[] {
  const profile = regionById(opts.region);
  const base = profile.bases[opts.commodity];
  const cagr = profile.cagrAdj[opts.commodity] ?? 0;
  const vol = profile.volAdj[opts.commodity] ?? 0;
  const months = monthRange(opts.startYear, opts.endYear);
  const total = months.length;
  return months.map((period, i) => {
    const yearsFromEnd = (i - (total - 1)) / 12;
    const trend = Math.pow(1 + cagr, yearsFromEnd);
    const wave = 1 + vol * deterministicWave(period);
    const price = Math.max(0.0001, base * trend * wave);
    return {
      commodity: opts.commodity,
      region: opts.region,
      period,
      price: round4(price),
      unit: UNITS[opts.commodity],
      source: "derived",
      source_series: opts.sourceSeries,
    };
  });
}

function directOilSeries(
  points: HistoryPoint[],
  region: RegionId,
  sourceSeries: string,
): PriceHistoryRow[] {
  return points
    .filter((p) => Number.isFinite(p.price) && p.price > 0)
    .map((p) => ({
      commodity: "oil" as const,
      region,
      period: p.period,
      price: round4(p.price),
      unit: UNITS.oil,
      source: "eia",
      source_series: p.sourceSeries ?? sourceSeries,
    }));
}

function scaledOilSeries(
  points: HistoryPoint[],
  region: RegionId,
  sourceSeries: string,
): PriceHistoryRow[] {
  const profile = regionById(region);
  const globalProfile = regionById("global");
  const ratio = profile.bases.oil / globalProfile.bases.oil;
  const vol = profile.volAdj.oil;
  return points
    .filter((p) => Number.isFinite(p.price) && p.price > 0)
    .map((p) => {
      const wave = 1 + vol * deterministicWave(p.period);
      const price = Math.max(0.0001, p.price * ratio * wave);
      return {
        commodity: "oil" as const,
        region,
        period: p.period,
        price: round4(price),
        unit: UNITS.oil,
        source: "derived",
        source_series: `${sourceSeries}:scaled`,
      };
    });
}

function interpolateAnnual(
  sorted: Array<{ year: number; value: number }>,
  t: number,
): number {
  const first = sorted[0];
  const last = sorted[sorted.length - 1];
  if (t <= first.year) return first.value;
  if (t >= last.year) return last.value;
  for (let i = 0; i < sorted.length - 1; i++) {
    const a = sorted[i];
    const b = sorted[i + 1];
    if (t >= a.year && t <= b.year && b.year > a.year) {
      const f = (t - a.year) / (b.year - a.year);
      return a.value + (b.value - a.value) * f;
    }
  }
  return last.value;
}

/**
 * Converts an annual World Bank proxy into monthly points and rescales it so the
 * latest month sits near the model base price for the region/commodity.
 */
function buildScaledWorldBankSeries(opts: {
  commodity: CommodityId;
  region: RegionId;
  annual: Array<{ year: number; value: number }>;
  startYear: number;
  endYear: number;
  indicator: string;
  country: string;
}): PriceHistoryRow[] {
  const sorted = [...opts.annual]
    .filter((a) => Number.isFinite(a.value) && a.value > 0)
    .sort((a, b) => a.year - b.year);
  if (sorted.length === 0) {
    return buildDerivedSeries({
      commodity: opts.commodity,
      region: opts.region,
      startYear: opts.startYear,
      endYear: opts.endYear,
      sourceSeries: "model:base",
    });
  }

  const profile = regionById(opts.region);
  const base = profile.bases[opts.commodity];
  const vol = profile.volAdj[opts.commodity] ?? 0;
  const months = monthRange(opts.startYear, opts.endYear);

  const raw = months.map((period) => {
    const [y, m] = period.split("-").map(Number);
    const t = (Number.isFinite(y) ? y : opts.startYear) + ((Number.isFinite(m) ? m : 1) - 0.5) / 12;
    return interpolateAnnual(sorted, t);
  });
  const lastRaw = raw[raw.length - 1] ?? 1;
  const scale = lastRaw > 0 ? base / lastRaw : 1;

  return months.map((period, i) => {
    const rawValue = (raw[i] ?? lastRaw) * scale;
    const wave = 1 + vol * 0.5 * deterministicWave(period);
    const price = Math.max(0.0001, rawValue * wave);
    return {
      commodity: opts.commodity,
      region: opts.region,
      period,
      price: round4(price),
      unit: UNITS[opts.commodity],
      source: "world_bank",
      source_series: `${opts.indicator}:${opts.country}`,
    };
  });
}

/**
 * Ingests monthly historical series for all 3 commodities × 6 regions.
 * Uses EIA when EIA_API_KEY is configured, keyless World Bank proxies for
 * electricity/water, and deterministic model-derived fallbacks whenever a
 * remote source is unavailable. Never throws.
 */
export async function ingestAllPriceHistory(
  opts: { startYear?: number; endYear?: number } = {},
): Promise<IngestResult> {
  const startedAt = new Date().toISOString();
  const currentYear = new Date().getFullYear();
  const endYear =
    typeof opts.endYear === "number" && Number.isInteger(opts.endYear) ? opts.endYear : currentYear;
  const startYear =
    typeof opts.startYear === "number" && Number.isInteger(opts.startYear)
      ? opts.startYear
      : currentYear - 10;

  const errors: string[] = [];
  const rows: PriceHistoryRow[] = [];
  const seriesKeys = new Set<string>();

  const addRows = (list: PriceHistoryRow[]) => {
    if (list.length === 0) return;
    rows.push(...list);
    const first = list[0];
    seriesKeys.add(`${first.commodity}:${first.region}:${first.source}`);
  };

  try {
    // --- Oil: EIA direct series + derived regional scaling -------------------
    const eiaKey = process.env.EIA_API_KEY;
    let brent: HistoryPoint[] = [];
    let wti: HistoryPoint[] = [];

    if (eiaKey) {
      const [brentPoints, wtiPoints] = await Promise.all([
        fetchEiaSeries({
          seriesId: OIL_EIA_SERIES.global,
          startYear,
          endYear,
          apiKey: eiaKey,
        }),
        fetchEiaSeries({
          seriesId: OIL_EIA_SERIES.americas,
          startYear,
          endYear,
          apiKey: eiaKey,
        }),
      ]);
      brent = brentPoints;
      wti = wtiPoints;
      if (brent.length === 0) errors.push("eia:RBRTE empty");
      if (wti.length === 0) errors.push("eia:RWTC empty");
    }

    for (const region of PRICE_REGIONS) {
      const direct = DIRECT_OIL_SERIES[region];
      if (direct === "RBRTE" && brent.length > 0) {
        addRows(directOilSeries(brent, region, "RBRTE"));
      } else if (direct === "RWTC" && wti.length > 0) {
        addRows(directOilSeries(wti, region, "RWTC"));
      } else if (!direct && brent.length > 0) {
        addRows(scaledOilSeries(brent, region, "RBRTE"));
      } else {
        addRows(
          buildDerivedSeries({
            commodity: "oil",
            region,
            startYear,
            endYear,
            sourceSeries: "model:oil_base",
          }),
        );
      }
    }

    // --- Electricity & water: World Bank proxies, scaled to model bases -------
    const wbResults = new Map<string, Array<{ year: number; value: number }>>();
    await Promise.all(
      PRICE_REGIONS.flatMap((region) =>
        WORLD_BANK_INDICATORS.map(async ({ indicator }) => {
          const country = WORLD_BANK_COUNTRIES[region];
          const data = await fetchWorldBankIndicator(indicator, country, startYear, endYear);
          wbResults.set(`${indicator}:${country}`, data);
        }),
      ),
    );

    for (const region of PRICE_REGIONS) {
      for (const { commodity, indicator } of WORLD_BANK_INDICATORS) {
        const country = WORLD_BANK_COUNTRIES[region];
        const annual = wbResults.get(`${indicator}:${country}`) ?? [];
        if (annual.length > 0) {
          addRows(
            buildScaledWorldBankSeries({
              commodity,
              region,
              annual,
              startYear,
              endYear,
              indicator,
              country,
            }),
          );
        } else {
          addRows(
            buildDerivedSeries({
              commodity,
              region,
              startYear,
              endYear,
              sourceSeries: "model:base",
            }),
          );
        }
      }
    }

    // --- Persist ------------------------------------------------------------
    let written = 0;
    let persistError: string | undefined;
    try {
      const persisted = await persistPriceHistoryRows(rows);
      written = persisted.written;
      persistError = persisted.error;
      if (persisted.error) errors.push(`persist:${persisted.error}`);
    } catch (e) {
      persistError = errorMessage(e);
      errors.push(`persist:${persistError}`);
    }

    const checked = rows.length;
    const series = seriesKeys.size;
    const ok = persistError === undefined && errors.length === 0 && checked > 0;
    const reason = ok
      ? undefined
      : persistError
        ? "persist_failed"
        : errors.length > 0
          ? "partial_sources"
          : "no_rows";

    const result: IngestResult = {
      ok,
      checked,
      written,
      series,
      ...(reason ? { reason } : {}),
      ...(errors.length > 0 ? { errors } : {}),
    };

    try {
      await recordPriceHistoryIngestRun({
        startedAt,
        finishedAt: new Date().toISOString(),
        status: ok ? "ok" : written > 0 ? "partial" : "error",
        rowsWritten: written,
        summary: {
          startYear,
          endYear,
          checked,
          series,
          eia: Boolean(eiaKey),
          errors: errors.slice(0, 10),
        },
        error: persistError ?? (errors.length > 0 ? errors.slice(0, 5).join("; ") : null),
      });
    } catch {
      // Observability logging is best-effort.
    }

    return result;
  } catch (e) {
    const message = errorMessage(e);
    try {
      await recordPriceHistoryIngestRun({
        startedAt,
        finishedAt: new Date().toISOString(),
        status: "error",
        rowsWritten: 0,
        summary: { startYear, endYear },
        error: message,
      });
    } catch {
      // Observability logging is best-effort.
    }
    return {
      ok: false,
      checked: 0,
      written: 0,
      series: 0,
      reason: "ingest_failed",
      errors: [message],
    };
  }
}
