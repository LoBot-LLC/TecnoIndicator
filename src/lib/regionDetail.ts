/**
 * Pure helpers for the region detail route.
 *
 * The page is a client component, so everything here is deliberately free of
 * React and browser globals. Data-shape normalisation and export builders live
 * here so they can be unit-tested with the `tsx --test` runner.
 */

import {
  COMMODITIES,
  generateForecast,
  regionById,
  round,
  type CommodityId,
  type PriceBand,
  type RegionEvaluation,
  type RegionProfile,
} from "@/lib/model";

/** The continents accepted by the regional APIs, plus `"global"`. */
export const CONTINENT_IDS = ["global", "asia", "europe", "africa", "americas", "oceania"] as const;

export type ContinentId = (typeof CONTINENT_IDS)[number];

/**
 * A point returned by `GET /api/regional-forecast` (a bare
 * `RegionalForecastPoint[]`), typed locally to keep this module independent of
 * server-only code.
 */
export interface RegionalForecastPoint {
  region?: string;
  year: number;
  label?: string;
  oil: PriceBand;
  electricity: PriceBand;
  water: PriceBand;
}

const isContinentId = (value: string): value is ContinentId =>
  (CONTINENT_IDS as readonly string[]).includes(value);

/**
 * Normalise a Next.js route param into a supported continent.
 *
 * Next.js may hand back `string | string[] | undefined` depending on the catch
 * shape of the segment. `"global"` is now accepted; anything else resolves to
 * `null`, which the page treats as an invalid route and refuses to fetch.
 */
export function resolveContinentId(
  value: string | string[] | undefined,
): ContinentId | null {
  const candidate = Array.isArray(value) ? value[0] : value;
  if (typeof candidate !== "string") return null;
  const normalized = candidate.trim().toLowerCase();
  return isContinentId(normalized) ? normalized : null;
}

const zeroBand = (): PriceBand => ({ avg: 0, min: 0, max: 0 });

const zeroSpots = (): Record<CommodityId, number> => ({
  oil: 0,
  electricity: 0,
  water: 0,
});

const zeroBands = (): Record<CommodityId, PriceBand> => ({
  oil: zeroBand(),
  electricity: zeroBand(),
  water: zeroBand(),
});

const clamp = (value: number, lo: number, hi: number) =>
  Math.min(hi, Math.max(lo, value));

function band(input: PriceBand | undefined): PriceBand {
  const fallback = zeroBand();
  if (!input) return fallback;
  return {
    avg: Number.isFinite(input.avg) ? input.avg : 0,
    min: Number.isFinite(input.min) ? input.min : 0,
    max: Number.isFinite(input.max) ? input.max : 0,
  };
}

const pctChange = (from: number, to: number): number =>
  from === 0 ? 0 : ((to - from) / from) * 100;

/**
 * Convert a regional forecast series into the shape the Markdown export and
 * score card expect.
 *
 * Spots come from the first point, the horizon band from the last point, and
 * the "vs global" comparison is computed by unscaling the regional spot back
 * to global equivalents and running the shared global model for the same
 * horizon. Unlike the old page-level stub, this never produces a zero horizon
 * when points exist.
 */
export function forecastToEvaluation(
  points: RegionalForecastPoint[],
  regionId: ContinentId,
): RegionEvaluation {
  const region = regionById(regionId);
  const first = points[0];
  const last = points[points.length - 1];

  if (!first || !last) {
    return {
      region,
      spots: zeroSpots(),
      horizon: zeroBands(),
      deltaPct: zeroSpots(),
      vsGlobalPct: zeroSpots(),
      score: 50,
      outlook: "neutral",
    };
  }

  const spots: Record<CommodityId, number> = {
    oil: band(first.oil).avg,
    electricity: band(first.electricity).avg,
    water: band(first.water).avg,
  };
  const horizon: Record<CommodityId, PriceBand> = {
    oil: band(last.oil),
    electricity: band(last.electricity),
    water: band(last.water),
  };

  const deltaPct = zeroSpots();
  for (const commodity of COMMODITIES) {
    deltaPct[commodity.id] = pctChange(spots[commodity.id], horizon[commodity.id].avg);
  }

  // `generateForecast` scales a global price into a regional marker with
  // `region.bases[c] / commodity.base`; invert that to recover the global spot.
  const globalPrices = zeroSpots();
  for (const commodity of COMMODITIES) {
    const ratio = region.bases[commodity.id] / commodity.base;
    globalPrices[commodity.id] = ratio === 0 ? spots[commodity.id] : spots[commodity.id] / ratio;
  }
  const globalPoints = generateForecast(
    globalPrices,
    Math.max(0, points.length - 1),
    0,
    "global",
  );
  const globalLast = globalPoints[globalPoints.length - 1] ?? globalPoints[0];

  const vsGlobalPct = zeroSpots();
  for (const commodity of COMMODITIES) {
    const globalAvg = globalLast?.[commodity.id]?.avg ?? 0;
    vsGlobalPct[commodity.id] = pctChange(globalAvg, horizon[commodity.id].avg);
  }

  // Mirrors `evaluateRegions` in `@/lib/model`.
  const powerGap = -vsGlobalPct.electricity;
  const waterGap = -vsGlobalPct.water;
  const oilStability = 100 - Math.min(40, Math.abs(deltaPct.oil));
  const score = clamp(
    round(50 + powerGap * 0.35 + waterGap * 0.25 + (oilStability - 70) * 0.4, 0),
    5,
    98,
  );

  const avgDelta = (deltaPct.oil + deltaPct.electricity + deltaPct.water) / 3;
  const outlook: RegionEvaluation["outlook"] =
    avgDelta > 12 ? "bullish" : avgDelta < 4 ? "bearish" : "neutral";

  return {
    region,
    spots,
    horizon,
    deltaPct,
    vsGlobalPct,
    score,
    outlook,
  };
}

/**
 * RFC 4180 field escaping. Values containing a comma, double quote, CR or LF
 * are wrapped in double quotes and embedded quotes are doubled.
 */
export function escapeCSVField(value: string | number): string {
  const text = String(value);
  return /[",\r\n]/.test(text) ? `"${text.replace(/"/g, '""')}"` : text;
}

const csvRow = (values: Array<string | number>): string =>
  values.map(escapeCSVField).join(",");

const FORECAST_CSV_HEADER = [
  "Year",
  "Oil Avg",
  "Oil Min",
  "Oil Max",
  "Electricity Avg",
  "Electricity Min",
  "Electricity Max",
  "Water Avg",
  "Water Min",
  "Water Max",
];

/**
 * Build the region forecast CSV: a leading metadata comment, the stable
 * header, then one row per forecast point. `region` may be an id or the
 * localized profile so the caller can use whichever it already has.
 */
export function buildRegionalForecastCSV(
  points: RegionalForecastPoint[],
  region: ContinentId | RegionProfile,
): string {
  const profile = typeof region === "string" ? regionById(region) : region;
  const startYear = points[0]?.year;
  const endYear = points[points.length - 1]?.year;
  const years =
    startYear !== undefined && endYear !== undefined ? `${startYear}-${endYear}` : "n/a";
  const metadata = `# Region: ${escapeCSVField(profile.name)} (${escapeCSVField(profile.id)}); Years: ${years}`;

  const rows = points.map((point) =>
    csvRow([
      point.year,
      point.oil.avg,
      point.oil.min,
      point.oil.max,
      point.electricity.avg,
      point.electricity.min,
      point.electricity.max,
      point.water.avg,
      point.water.min,
      point.water.max,
    ]),
  );

  return [metadata, csvRow(FORECAST_CSV_HEADER), ...rows].join("\r\n");
}

const escapeMarkdownCell = (value: string | number): string =>
  String(value)
    .replace(/\\/g, "\\\\")
    .replace(/\|/g, "\\|")
    .replace(/\r?\n/g, " ")
    .trim();

/** GFM table of the full forecast series, one row per year. */
export function buildRegionalForecastMarkdownTable(
  points: RegionalForecastPoint[],
): string {
  const headers = [...FORECAST_CSV_HEADER];
  const aligns = headers.map((_, index) => (index === 0 ? "---:" : "---:"));
  const rows = points.map((point) => [
    point.year,
    point.oil.avg,
    point.oil.min,
    point.oil.max,
    point.electricity.avg,
    point.electricity.min,
    point.electricity.max,
    point.water.avg,
    point.water.min,
    point.water.max,
  ]);

  return [
    "## Forecast series",
    "",
    `| ${headers.map(escapeMarkdownCell).join(" | ")} |`,
    `| ${aligns.join(" | ")} |`,
    ...rows.map((row) => `| ${row.map(escapeMarkdownCell).join(" | ")} |`),
  ].join("\n");
}
