/**
 * Deterministic 10-year monthly historical price series generator.
 *
 * Pure and isomorphic: no Date.now() randomness beyond the explicit endDate
 * default, no IO, no external dependencies. A seeded PRNG keyed by
 * commodity+region makes every call deterministic for a fixed endDate.
 */
import { COMMODITIES, regionById } from "../model";
import type { CommodityId, RegionId } from "../model";
import type { HistoryPoint } from "./types";

export const HISTORY_MONTHS = 120;
export const HISTORY_YEARS = 10;

function round4(value: number): number {
  return Math.round(value * 10000) / 10000;
}

function clamp(value: number, lo: number, hi: number): number {
  return Math.min(hi, Math.max(lo, value));
}

function hashSeed(input: string): number {
  let h = 2166136261 >>> 0;
  for (let i = 0; i < input.length; i++) {
    h ^= input.charCodeAt(i);
    h = Math.imul(h, 16777619);
  }
  return h >>> 0;
}

function mulberry32(seed: number): () => number {
  let a = seed >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = a;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

function daysInMonth(year: number, monthIndex: number): number {
  return new Date(Date.UTC(year, monthIndex + 1, 0, 0, 0, 0, 0)).getUTCDate();
}

/**
 * Parse an endDate. Date-only strings are interpreted as the end of that day
 * (UTC) so `"2025-12-31"` includes December 2025 as a complete month.
 */
function parseEndDate(endDate: string | Date | undefined): Date {
  if (endDate === undefined) return new Date();
  if (typeof endDate === "string") {
    const match = /^(\d{4})-(\d{2})(?:-(\d{2}))?$/.exec(endDate.trim());
    if (match) {
      const year = Number(match[1]);
      const monthIndex = Number(match[2]) - 1;
      const day = match[3] ? Number(match[3]) : daysInMonth(year, monthIndex);
      return new Date(Date.UTC(year, monthIndex, day, 23, 59, 59, 999));
    }
    const parsed = new Date(endDate);
    return Number.isNaN(parsed.getTime()) ? new Date() : parsed;
  }
  return endDate;
}

/** Last complete UTC month on or before the cutoff date. */
function lastCompleteMonthIndex(endDate: string | Date | undefined): number {
  const cutoff = parseEndDate(endDate).getTime();
  const d = new Date(cutoff);
  let year = d.getUTCFullYear();
  let monthIndex = d.getUTCMonth();
  const monthEnd = Date.UTC(year, monthIndex + 1, 0, 23, 59, 59, 999);
  if (monthEnd > cutoff) {
    monthIndex -= 1;
    if (monthIndex < 0) {
      monthIndex = 11;
      year -= 1;
    }
  }
  return year * 12 + monthIndex;
}

function periodForIndex(index: number): string {
  const year = Math.floor(index / 12);
  const monthIndex = index % 12;
  return `${String(year).padStart(4, "0")}-${String(monthIndex + 1).padStart(2, "0")}-01`;
}

type Keyframe = readonly [number, number];

function monthIndexFor(year: number, month: number): number {
  return year * 12 + (month - 1);
}

/** Piecewise-linear multiplier over monthly indices. */
function keyframeValue(index: number, frames: readonly Keyframe[]): number {
  if (frames.length === 0) return 1;
  if (index <= frames[0][0]) return frames[0][1];
  if (index >= frames[frames.length - 1][0]) return frames[frames.length - 1][1];
  for (let i = 1; i < frames.length; i++) {
    const [x1, y1] = frames[i];
    const [x0, y0] = frames[i - 1];
    if (index <= x1) {
      const span = x1 - x0;
      if (span <= 0) return y1;
      const t = (index - x0) / span;
      return y0 + (y1 - y0) * t;
    }
  }
  return 1;
}

// 2020-03..2020-06 oil crash (-60% trough at 2020-04) then fast recovery.
const OIL_CRASH_2020: readonly Keyframe[] = [
  [monthIndexFor(2020, 1), 1],
  [monthIndexFor(2020, 2), 1],
  [monthIndexFor(2020, 3), 0.82],
  [monthIndexFor(2020, 4), 0.4],
  [monthIndexFor(2020, 5), 0.48],
  [monthIndexFor(2020, 6), 0.6],
  [monthIndexFor(2020, 8), 0.78],
  [monthIndexFor(2020, 10), 0.88],
  [monthIndexFor(2021, 1), 0.98],
  [monthIndexFor(2021, 4), 1],
];

// 2022 Brent spike (~+50% 2022-03..2022-06).
const OIL_SPIKE_2022: readonly Keyframe[] = [
  [monthIndexFor(2022, 1), 1],
  [monthIndexFor(2022, 3), 1.5],
  [monthIndexFor(2022, 6), 1.45],
  [monthIndexFor(2022, 9), 1.22],
  [monthIndexFor(2022, 12), 1.06],
  [monthIndexFor(2023, 4), 1],
];

// 2021-10..2022-12 European electricity/gas spike (+2x).
const EUROPE_POWER_SPIKE: readonly Keyframe[] = [
  [monthIndexFor(2021, 8), 1],
  [monthIndexFor(2021, 10), 2],
  [monthIndexFor(2022, 12), 2],
  [monthIndexFor(2023, 4), 1.2],
  [monthIndexFor(2023, 12), 1],
];

// 2022 / 2023 drought-driven water upticks in Africa and Oceania.
const WATER_DROUGHT: readonly Keyframe[] = [
  [monthIndexFor(2022, 4), 1],
  [monthIndexFor(2022, 7), 1.25],
  [monthIndexFor(2022, 11), 1.22],
  [monthIndexFor(2023, 2), 1.08],
  [monthIndexFor(2023, 6), 1.28],
  [monthIndexFor(2023, 11), 1.22],
  [monthIndexFor(2024, 3), 1],
];

function shockFactor(commodity: CommodityId, region: RegionId, monthIndex: number): number {
  let factor = 1;
  if (commodity === "oil") {
    factor *= keyframeValue(monthIndex, OIL_CRASH_2020);
    factor *= keyframeValue(monthIndex, OIL_SPIKE_2022);
  } else if (commodity === "electricity" && region === "europe") {
    factor *= keyframeValue(monthIndex, EUROPE_POWER_SPIKE);
  } else if (commodity === "water" && (region === "africa" || region === "oceania")) {
    factor *= keyframeValue(monthIndex, WATER_DROUGHT);
  }
  return factor;
}

export interface HistoricalSeriesOptions {
  months?: number;
  endDate?: string | Date;
}

/**
 * Generate a deterministic monthly series ending at the last complete month on
 * or before `endDate` (default: now). Anchored to the regional model base.
 */
export function generateHistoricalSeries(
  commodity: CommodityId,
  region: RegionId,
  opts: HistoricalSeriesOptions = {},
): HistoryPoint[] {
  const months = Math.max(1, Math.floor(opts.months ?? HISTORY_MONTHS));
  const profile = regionById(region);
  const meta = COMMODITIES.find((c) => c.id === commodity) ?? COMMODITIES[0];
  const base = profile.bases[commodity] ?? meta.base;
  const cagr = meta.cagr + (profile.cagrAdj[commodity] ?? 0);
  const vol = clamp(meta.maxVol + (profile.volAdj[commodity] ?? 0), 0.12, 0.55);

  const rng = mulberry32(hashSeed(`${commodity}:${region}`));
  const anchor = 0.99 + rng() * 0.02; // final point within ±1% of base
  const targetBase = base * anchor;

  const endIndex = lastCompleteMonthIndex(opts.endDate);
  const startIndex = endIndex - (months - 1);

  const seasonalAmp =
    commodity === "electricity" ? meta.cycleAmp * 1.3 : commodity === "water" ? meta.cycleAmp : meta.cycleAmp * 0.7;
  const seasonalPhase = commodity === "oil" ? 0.6 : commodity === "electricity" ? 1.9 : 3.1;

  const raw: number[] = new Array(months);
  let ar = 0;
  const noiseSigma = vol * 0.11;
  for (let i = 0; i < months; i++) {
    const monthIndex = startIndex + i;
    const monthOfYear = ((monthIndex % 12) + 12) % 12;
    const white = (rng() * 2 - 1) * noiseSigma;
    ar = 0.6 * ar + white;
    const trend = cagr * ((i - (months - 1)) / 12);
    const seasonal = seasonalAmp * Math.sin((2 * Math.PI * (monthOfYear + 0.5)) / 12 + seasonalPhase);
    const shock = shockFactor(commodity, region, monthIndex);
    const value = Math.exp(trend + ar + seasonal) * shock;
    raw[i] = value;
  }

  // Anchor the final point near the model base by scaling the whole path.
  const lastRaw = raw[months - 1] || 1;
  const scale = targetBase / lastRaw;

  const points: HistoryPoint[] = [];
  for (let i = 0; i < months; i++) {
    const price = Math.max(round4(raw[i] * scale), 0.0001);
    points.push({
      period: periodForIndex(startIndex + i),
      price,
      source: "synthetic-historical",
    });
  }
  return points;
}

/** Merge two ascending series; live points override same-period base points. */
export function mergeHistoryWithLive(base: HistoryPoint[], live: HistoryPoint[]): HistoryPoint[] {
  const byPeriod = new Map<string, HistoryPoint>();
  for (const point of base) {
    byPeriod.set(point.period, point);
  }
  for (const point of live) {
    byPeriod.set(point.period, point);
  }
  return [...byPeriod.values()].sort((a, b) => (a.period < b.period ? -1 : a.period > b.period ? 1 : 0));
}

export interface SeriesStats {
  avgPrice: number;
  minPrice: number;
  maxPrice: number;
  annualizedVolatilityPct: number;
  maxDrawdownPct: number;
  buyHoldReturnPct: number;
}

/** Summary statistics over a monthly price series. */
export function computeSeriesStats(points: HistoryPoint[]): SeriesStats {
  if (points.length === 0) {
    return {
      avgPrice: 0,
      minPrice: 0,
      maxPrice: 0,
      annualizedVolatilityPct: 0,
      maxDrawdownPct: 0,
      buyHoldReturnPct: 0,
    };
  }

  const prices = points.map((p) => p.price);
  let sum = 0;
  let minPrice = prices[0];
  let maxPrice = prices[0];
  let peak = prices[0];
  let maxDrawdown = 0;
  for (const price of prices) {
    sum += price;
    if (price < minPrice) minPrice = price;
    if (price > maxPrice) maxPrice = price;
    if (price > peak) peak = price;
    if (peak > 0) {
      const dd = ((peak - price) / peak) * 100;
      if (dd > maxDrawdown) maxDrawdown = dd;
    }
  }
  const avgPrice = sum / prices.length;

  const returns: number[] = [];
  for (let i = 1; i < prices.length; i++) {
    if (prices[i - 1] > 0) returns.push(prices[i] / prices[i - 1] - 1);
  }
  let annualizedVolatilityPct = 0;
  if (returns.length >= 2) {
    const mean = returns.reduce((a, b) => a + b, 0) / returns.length;
    let variance = 0;
    for (const r of returns) variance += (r - mean) * (r - mean);
    variance /= returns.length - 1;
    annualizedVolatilityPct = Math.sqrt(variance) * Math.sqrt(12) * 100;
  }

  const first = prices[0];
  const last = prices[prices.length - 1];
  const buyHoldReturnPct = first > 0 ? (last / first - 1) * 100 : 0;

  return {
    avgPrice: round4(avgPrice),
    minPrice: round4(minPrice),
    maxPrice: round4(maxPrice),
    annualizedVolatilityPct: round4(annualizedVolatilityPct),
    maxDrawdownPct: round4(maxDrawdown),
    buyHoldReturnPct: round4(buyHoldReturnPct),
  };
}
