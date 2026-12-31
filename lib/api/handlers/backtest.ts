/**
 * Server-only API handler layer for historical price series and backtests.
 * Wraps the pure backtest engine with data loading (Supabase live rows merged
 * over the deterministic historical model) and never throws to the route layer.
 */
import {
  backtestToCsv,
  runBacktest,
  validateBacktestRequest,
} from "../../../src/lib/backtest/engine";
import {
  generateHistoricalSeries,
  mergeHistoryWithLive,
} from "../../../src/lib/backtest/history";
import {
  BacktestValidationError,
  type BacktestResult,
  type CommodityId,
  type HistoryPoint,
  type RegionId,
} from "../../../src/lib/backtest/types";
import { readPriceHistory } from "./price-history";

export const BACKTEST_COMMODITIES: readonly CommodityId[] = [
  "oil",
  "electricity",
  "water",
];
export const BACKTEST_REGIONS: readonly RegionId[] = [
  "global",
  "asia",
  "europe",
  "africa",
  "americas",
  "oceania",
];

function firstParam(searchParams: URLSearchParams, keys: string[]): string | null {
  for (const key of keys) {
    const value = searchParams.get(key);
    if (value !== null && value.trim() !== "") return value.trim();
  }
  return null;
}

function toNumber(raw: string | null): number | undefined {
  if (raw === null) return undefined;
  const value = Number(raw);
  return Number.isNaN(value) ? Number.NaN : value;
}

function normalizeEnum(raw: string | null): string | undefined {
  return raw === null ? undefined : raw.toLowerCase();
}

/**
 * Maps URL query params for a backtest run to the raw request object accepted
 * by `validateBacktestRequest`. Numeric fields are converted to numbers; empty
 * or missing params are omitted so engine defaults apply.
 */
export function parseBacktestQuery(
  searchParams: URLSearchParams,
): Record<string, unknown> {
  const raw: Record<string, unknown> = {};

  const commodity = normalizeEnum(firstParam(searchParams, ["commodity"]));
  if (commodity !== undefined) raw.commodity = commodity;

  const region = normalizeEnum(firstParam(searchParams, ["region"]));
  if (region !== undefined) raw.region = region;

  const strategy = normalizeEnum(firstParam(searchParams, ["strategy"]));
  if (strategy !== undefined) raw.strategy = strategy;

  const direction = normalizeEnum(firstParam(searchParams, ["direction"]));
  if (direction !== undefined) raw.direction = direction;

  const threshold = toNumber(firstParam(searchParams, ["threshold"]));
  if (threshold !== undefined) raw.threshold = threshold;

  const yearFrom = toNumber(firstParam(searchParams, ["yearFrom", "year_from"]));
  if (yearFrom !== undefined) raw.yearFrom = yearFrom;

  const yearTo = toNumber(firstParam(searchParams, ["yearTo", "year_to"]));
  if (yearTo !== undefined) raw.yearTo = yearTo;

  const horizonMonths = toNumber(
    firstParam(searchParams, ["horizonMonths", "horizon"]),
  );
  if (horizonMonths !== undefined) raw.horizonMonths = horizonMonths;

  const lookbackMonths = toNumber(
    firstParam(searchParams, ["lookbackMonths", "lookback"]),
  );
  if (lookbackMonths !== undefined) raw.lookbackMonths = lookbackMonths;

  return raw;
}

/**
 * Maps URL query params for `/api/history` to `{ commodity, region, from, to }`.
 * Empty or missing params are omitted.
 */
export function parseHistoryQuery(
  searchParams: URLSearchParams,
): Record<string, unknown> {
  const raw: Record<string, unknown> = {};

  const commodity = normalizeEnum(firstParam(searchParams, ["commodity"]));
  if (commodity !== undefined) raw.commodity = commodity;

  const region = normalizeEnum(firstParam(searchParams, ["region"]));
  if (region !== undefined) raw.region = region;

  const from = firstParam(searchParams, ["from"]);
  if (from !== null) raw.from = from;

  const to = firstParam(searchParams, ["to"]);
  if (to !== null) raw.to = to;

  return raw;
}

export interface HistorySeriesResult {
  commodity: CommodityId;
  region: RegionId;
  points: HistoryPoint[];
  dataSource: "supabase" | "historical_model";
  count: number;
  from: string | null;
  to: string | null;
  error?: string;
}

/**
 * Loads a monthly price history for one commodity/region: the deterministic
 * 10-year model series with any live Supabase rows merged over matching periods.
 * Never throws; missing Supabase env or an out-of-request-scope `cookies()`
 * call degrades gracefully to the model series.
 */
export async function getHistorySeries(input: {
  commodity: CommodityId;
  region: RegionId;
  from?: string;
  to?: string;
}): Promise<HistorySeriesResult> {
  const { commodity, region, from, to } = input;

  const base = generateHistoricalSeries(commodity, region);
  let live: HistoryPoint[] = [];
  let error: string | undefined;

  try {
    const liveResult = await readPriceHistory(commodity, region);
    if (liveResult.points.length > 0) live = liveResult.points;
    if (liveResult.error) error = liveResult.error;
  } catch (e) {
    // Typically `cookies()` called outside a Next.js request context in unit
    // tests; fall back to the deterministic model series.
    error = e instanceof Error ? e.message : String(e);
    live = [];
  }

  const merged = live.length > 0 ? mergeHistoryWithLive(base, live) : base;
  const filtered = merged.filter((point) => {
    if (from !== undefined && point.period < from) return false;
    if (to !== undefined && point.period > to) return false;
    return true;
  });

  const result: HistorySeriesResult = {
    commodity,
    region,
    points: filtered,
    dataSource: live.length > 0 ? "supabase" : "historical_model",
    count: filtered.length,
    from: filtered.length > 0 ? filtered[0].period : null,
    to: filtered.length > 0 ? filtered[filtered.length - 1].period : null,
  };
  if (error) result.error = error;
  return result;
}

export type BacktestHandlerFailure = {
  ok: false;
  status: number;
  error: { code: string; message: string; field?: string };
};

export type BacktestHandlerSuccess = {
  ok: true;
  result: BacktestResult;
  dataSource: "supabase" | "historical_model";
  csv: string;
};

/**
 * Validates and executes a backtest request end to end. Never throws; returns
 * either a success payload or a failure envelope mirroring the HTTP status.
 */
export async function runBacktestRequest(
  raw: unknown,
): Promise<BacktestHandlerSuccess | BacktestHandlerFailure> {
  let request;
  try {
    request = validateBacktestRequest(raw);
  } catch (e) {
    if (e instanceof BacktestValidationError) {
      return {
        ok: false,
        status: 400,
        error: { code: "validation_error", message: e.message, field: e.field },
      };
    }
    console.error("runBacktestRequest validation error:", e);
    return {
      ok: false,
      status: 500,
      error: { code: "backtest_failed", message: "Failed to validate backtest request" },
    };
  }

  try {
    const series = await getHistorySeries({
      commodity: request.commodity,
      region: request.region,
    });
    const result = runBacktest(request, series.points);
    return {
      ok: true,
      result,
      dataSource: series.dataSource,
      csv: backtestToCsv(result),
    };
  } catch (e) {
    if (e instanceof BacktestValidationError) {
      return {
        ok: false,
        status: 400,
        error: { code: "validation_error", message: e.message, field: e.field },
      };
    }
    console.error("runBacktestRequest error:", e);
    return {
      ok: false,
      status: 500,
      error: { code: "backtest_failed", message: "Failed to run backtest" },
    };
  }
}
