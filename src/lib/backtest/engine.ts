/**
 * Pure, deterministic backtesting engine for alert thresholds and rolling
 * trend forecasts. Client- and server-safe: no IO, no randomness, no external
 * dependencies.
 */
import type { CommodityId, RegionId } from "../model";
import { computeSeriesStats, type SeriesStats } from "./history";
import {
  BacktestValidationError,
  type BacktestAnnualPoint,
  type BacktestDirection,
  type BacktestMetrics,
  type BacktestRequest,
  type BacktestResult,
  type BacktestStrategy,
  type BacktestTimelinePoint,
  type HistoryPoint,
} from "./types";

const COMMODITY_IDS: readonly CommodityId[] = ["oil", "electricity", "water"];
const REGION_IDS: readonly RegionId[] = [
  "global",
  "asia",
  "europe",
  "africa",
  "americas",
  "oceania",
];

const DEFAULTS = {
  region: "global" as RegionId,
  strategy: "alert" as BacktestStrategy,
  direction: "above" as BacktestDirection,
  horizonMonths: 6,
  lookbackMonths: 12,
};

const FORECAST_DAMPING = 0.85;
const FORECAST_DRIFT_CAP = 0.05; // max monthly log drift
const SIGNAL_DEADBAND = 0.005; // 0.5%

const UNITS: Record<CommodityId, string> = {
  oil: "USD/bbl",
  electricity: "USD/MWh",
  water: "USD/m³",
};

function round(value: number, digits: number): number {
  const p = Math.pow(10, digits);
  return Math.round(value * p) / p;
}

function round4(value: number): number {
  return round(value, 4);
}

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === "object" && value !== null && !Array.isArray(value);
}

function formatNumber(value: number, digits = 4): string {
  if (!Number.isFinite(value)) return "N/A";
  const fixed = value.toFixed(digits);
  const trimmed = fixed.replace(/\.?0+$/, "");
  return trimmed === "" || trimmed === "-0" ? "0" : trimmed;
}

function formatPct(value: number | null): string {
  if (value === null || !Number.isFinite(value)) return "N/A";
  return `${formatNumber(value, 2)}%`;
}

function parseOptionalYear(value: unknown, field: string): number | undefined {
  if (value === undefined || value === null) return undefined;
  if (
    typeof value !== "number" ||
    !Number.isInteger(value) ||
    value < 1900 ||
    value > 2100
  ) {
    throw new BacktestValidationError(
      field,
      `${field} must be an integer between 1900 and 2100`,
    );
  }
  return value;
}

function parseOptionalThreshold(value: unknown): number | undefined {
  if (value === undefined || value === null) return undefined;
  if (typeof value !== "number" || !Number.isFinite(value) || value <= 0) {
    throw new BacktestValidationError(
      "threshold",
      "threshold must be a finite number greater than 0",
    );
  }
  return value;
}

function parseIntInRange(
  value: unknown,
  field: string,
  fallback: number,
  min: number,
  max: number,
): number {
  if (value === undefined || value === null) return fallback;
  if (
    typeof value !== "number" ||
    !Number.isInteger(value) ||
    value < min ||
    value > max
  ) {
    throw new BacktestValidationError(
      field,
      `${field} must be an integer between ${min} and ${max}`,
    );
  }
  return value;
}

/** Validate and normalize a raw backtest request. */
export function validateBacktestRequest(raw: unknown): BacktestRequest {
  if (!isRecord(raw)) {
    throw new BacktestValidationError("request", "Backtest request must be an object");
  }

  const commodity = raw.commodity;
  if (
    typeof commodity !== "string" ||
    !(COMMODITY_IDS as readonly string[]).includes(commodity)
  ) {
    throw new BacktestValidationError(
      "commodity",
      "commodity must be one of oil, electricity, water",
    );
  }

  const regionRaw = raw.region ?? DEFAULTS.region;
  if (
    typeof regionRaw !== "string" ||
    !(REGION_IDS as readonly string[]).includes(regionRaw)
  ) {
    throw new BacktestValidationError(
      "region",
      "region must be one of global, asia, europe, africa, americas, oceania",
    );
  }

  const strategyRaw = raw.strategy ?? DEFAULTS.strategy;
  if (strategyRaw !== "alert" && strategyRaw !== "forecast") {
    throw new BacktestValidationError("strategy", "strategy must be alert or forecast");
  }
  const strategy: BacktestStrategy = strategyRaw;

  const directionRaw = raw.direction ?? DEFAULTS.direction;
  if (directionRaw !== "above" && directionRaw !== "below") {
    throw new BacktestValidationError("direction", "direction must be above or below");
  }
  const direction: BacktestDirection = directionRaw;

  const threshold = parseOptionalThreshold(raw.threshold);
  if (strategy === "alert" && threshold === undefined) {
    throw new BacktestValidationError(
      "threshold",
      "threshold is required for the alert strategy",
    );
  }

  const yearFrom = parseOptionalYear(raw.yearFrom, "yearFrom");
  const yearTo = parseOptionalYear(raw.yearTo, "yearTo");
  if (yearFrom !== undefined && yearTo !== undefined && yearFrom > yearTo) {
    throw new BacktestValidationError("yearFrom", "yearFrom must be less than or equal to yearTo");
  }

  const horizonMonths = parseIntInRange(
    raw.horizonMonths,
    "horizonMonths",
    DEFAULTS.horizonMonths,
    1,
    24,
  );
  const lookbackMonths = parseIntInRange(
    raw.lookbackMonths,
    "lookbackMonths",
    DEFAULTS.lookbackMonths,
    3,
    60,
  );

  const request: BacktestRequest = {
    commodity: commodity as CommodityId,
    region: regionRaw as RegionId,
    strategy,
    direction,
    horizonMonths,
    lookbackMonths,
  };
  if (threshold !== undefined) request.threshold = threshold;
  if (yearFrom !== undefined) request.yearFrom = yearFrom;
  if (yearTo !== undefined) request.yearTo = yearTo;
  return request;
}

function normalizeSeries(series: HistoryPoint[]): HistoryPoint[] {
  const byPeriod = new Map<string, HistoryPoint>();
  for (const point of series) {
    byPeriod.set(point.period, point);
  }
  return [...byPeriod.values()].sort((a, b) =>
    a.period < b.period ? -1 : a.period > b.period ? 1 : 0,
  );
}

function filterByYears(series: HistoryPoint[], config: BacktestRequest): HistoryPoint[] {
  if (config.yearFrom === undefined && config.yearTo === undefined) return series;
  return series.filter((point) => {
    const year = Number(point.period.slice(0, 4));
    if (!Number.isFinite(year)) return false;
    if (config.yearFrom !== undefined && year < config.yearFrom) return false;
    if (config.yearTo !== undefined && year > config.yearTo) return false;
    return true;
  });
}

function emptySeriesStats(): SeriesStats {
  return {
    avgPrice: 0,
    minPrice: 0,
    maxPrice: 0,
    annualizedVolatilityPct: 0,
    maxDrawdownPct: 0,
    buyHoldReturnPct: 0,
  };
}

function computeMaxDrawdownPct(values: number[]): number {
  if (values.length === 0) return 0;
  let peak = values[0];
  let maxDD = 0;
  for (const value of values) {
    if (value > peak) peak = value;
    if (peak > 0) {
      const dd = ((peak - value) / peak) * 100;
      if (dd > maxDD) maxDD = dd;
    }
  }
  return round4(maxDD);
}

function prepareSeries(
  series: HistoryPoint[],
  config: BacktestRequest,
): HistoryPoint[] {
  const normalized = normalizeSeries(Array.isArray(series) ? series : []);
  const filtered = filterByYears(normalized, config);
  return filtered;
}

/* ------------------------------------------------------------------ */
/* Alert threshold strategy                                           */
/* ------------------------------------------------------------------ */

export function backtestAlertThreshold(
  series: HistoryPoint[],
  configInput: BacktestRequest,
): BacktestResult {
  const config = validateBacktestRequest(configInput);
  const points = prepareSeries(series, config);
  const threshold = config.threshold as number;
  const direction = config.direction ?? "above";

  const satisfies = (price: number): boolean =>
    direction === "above" ? price >= threshold : price <= threshold;

  const n = points.length;
  const fired: boolean[] = new Array(n);
  const hit: boolean[] = new Array(n);
  for (let i = 0; i < n; i++) {
    fired[i] = satisfies(points[i].price);
    hit[i] = fired[i] && i + 1 < n && satisfies(points[i + 1].price);
  }

  let fires = 0;
  let hits = 0;
  const timeline: BacktestTimelinePoint[] = points.map((point, i) => {
    if (fired[i]) fires += 1;
    if (hit[i]) hits += 1;
    return {
      period: point.period,
      actual: point.price,
      forecast: null,
      signal: null,
      alertFired: fired[i],
      equity: null,
    };
  });

  const rawHitRate = fires > 0 ? hits / fires : null;
  const hitRate = rawHitRate === null ? null : round4(rawHitRate);
  const falseAlarmRate = rawHitRate === null ? null : round4(1 - rawHitRate);

  const stats = n > 0 ? computeSeriesStats(points) : emptySeriesStats();

  const annualMap = new Map<
    number,
    { sum: number; count: number; fires: number; hits: number }
  >();
  for (let i = 0; i < n; i++) {
    const year = Number(points[i].period.slice(0, 4));
    let entry = annualMap.get(year);
    if (!entry) {
      entry = { sum: 0, count: 0, fires: 0, hits: 0 };
      annualMap.set(year, entry);
    }
    entry.sum += points[i].price;
    entry.count += 1;
    if (fired[i]) entry.fires += 1;
    if (hit[i]) entry.hits += 1;
  }
  const annual: BacktestAnnualPoint[] = [...annualMap.entries()]
    .sort((a, b) => a[0] - b[0])
    .map(([year, entry]) => ({
      year,
      avgActual: round4(entry.sum / entry.count),
      avgForecast: null,
      alertFires: entry.fires,
      hitRate: entry.fires > 0 ? round4(entry.hits / entry.fires) : null,
    }));

  const metrics: BacktestMetrics = {
    observations: n,
    hitRate,
    falseAlarmRate,
    mae: null,
    mape: null,
    rmse: null,
    bias: null,
    directionalAccuracy: null,
    strategyReturnPct: null,
    buyHoldReturnPct: stats.buyHoldReturnPct,
    maxDrawdownPct: stats.maxDrawdownPct,
    avgPrice: stats.avgPrice,
    minPrice: stats.minPrice,
    maxPrice: stats.maxPrice,
    annualizedVolatilityPct: stats.annualizedVolatilityPct,
  };

  const years = Math.max(1, Math.round((n - 1) / 12));
  const unit = UNITS[config.commodity];
  const persistence = hitRate === null ? "N/A" : `${Math.round(hitRate * 100)}%`;
  const summary =
    `Alert ${direction} ${formatNumber(threshold)} ${unit} would have fired ` +
    `${fires} time${fires === 1 ? "" : "s"} over ${years} year${years === 1 ? "" : "s"} ` +
    `with a ${persistence} persistence rate.`;

  return {
    request: config,
    strategy: "alert",
    metrics,
    timeline,
    annual,
    summary,
  };
}

/* ------------------------------------------------------------------ */
/* Rolling forecast strategy                                          */
/* ------------------------------------------------------------------ */

/**
 * Forecast the average price over the next `horizon` months from a trailing
 * lookback window: a blended damped linear log-trend + trailing CAGR.
 */
function forecastAveragePrice(window: number[], horizon: number): number {
  const length = window.length;
  const logs = window.map((price) => Math.log(Math.max(price, 1e-9)));

  let meanY = 0;
  for (const value of logs) meanY += value;
  meanY /= length;

  const meanX = (length - 1) / 2;
  let numerator = 0;
  let denominator = 0;
  for (let j = 0; j < length; j++) {
    const dx = j - meanX;
    numerator += dx * (logs[j] - meanY);
    denominator += dx * dx;
  }
  const trendSlope = denominator > 0 ? numerator / denominator : 0; // monthly log slope
  const cagrSlope =
    length > 1 && window[0] > 0 && window[length - 1] > 0
      ? Math.log(window[length - 1] / window[0]) / (length - 1)
      : 0;

  let drift = 0.5 * trendSlope + 0.5 * cagrSlope;
  drift = Math.max(-FORECAST_DRIFT_CAP, Math.min(FORECAST_DRIFT_CAP, drift));

  // Damped cumulative drift averaged over the next `horizon` months.
  let cumulative = 0;
  let sumCumulative = 0;
  let phiPower = 1;
  for (let h = 1; h <= horizon; h++) {
    phiPower *= FORECAST_DAMPING;
    cumulative += drift * phiPower;
    sumCumulative += cumulative;
  }
  const avgLogForecast = logs[length - 1] + sumCumulative / horizon;
  return Math.exp(avgLogForecast);
}

export function backtestForecastStrategy(
  series: HistoryPoint[],
  configInput: BacktestRequest,
): BacktestResult {
  const config = validateBacktestRequest(configInput);
  const points = prepareSeries(series, config);
  const n = points.length;
  const lookback = config.lookbackMonths ?? DEFAULTS.lookbackMonths;
  const horizon = config.horizonMonths ?? DEFAULTS.horizonMonths;

  const forecasts: (number | null)[] = new Array(n).fill(null);
  const signals: ("long" | "short" | "flat" | null)[] = new Array(n).fill(null);

  for (let t = lookback; t < n; t++) {
    const window = points.slice(t - lookback, t).map((p) => p.price);
    const forecastRaw = forecastAveragePrice(window, horizon);
    const forecast = round4(forecastRaw);
    forecasts[t] = forecast;
    const current = points[t].price;
    const ratio = forecastRaw / current - 1;
    signals[t] =
      ratio > SIGNAL_DEADBAND ? "long" : ratio < -SIGNAL_DEADBAND ? "short" : "flat";
  }

  // Compounded strategy equity: signal at t applies to the next-month return.
  const equity: number[] = new Array(n);
  if (n > 0) equity[0] = 1;
  for (let t = 1; t < n; t++) {
    const prevSignal = signals[t - 1];
    const position = prevSignal === "long" ? 1 : prevSignal === "short" ? -1 : 0;
    const prevPrice = points[t - 1].price;
    const nextReturn = prevPrice > 0 ? points[t].price / prevPrice - 1 : 0;
    equity[t] = equity[t - 1] * (1 + position * nextReturn);
  }

  // Evaluate forecasts against the mean actual price over the following horizon.
  let evaluated = 0;
  let absErrorSum = 0;
  let absPctErrorSum = 0;
  let squaredErrorSum = 0;
  let biasSum = 0;
  let dirHits = 0;
  let dirCount = 0;
  const annualDir = new Map<number, { hits: number; count: number }>();

  for (let t = lookback; t + horizon < n; t++) {
    const forecast = forecasts[t];
    if (forecast === null) continue;
    let actualSum = 0;
    for (let h = 1; h <= horizon; h++) {
      actualSum += points[t + h].price;
    }
    const actualFuture = actualSum / horizon;
    const current = points[t].price;
    const error = forecast - actualFuture;
    absErrorSum += Math.abs(error);
    absPctErrorSum += actualFuture > 0 ? Math.abs(error) / actualFuture : 0;
    squaredErrorSum += error * error;
    biasSum += error;
    evaluated += 1;

    const correct = Math.sign(forecast - current) === Math.sign(actualFuture - current);
    if (correct) dirHits += 1;
    dirCount += 1;

    const year = Number(points[t].period.slice(0, 4));
    let entry = annualDir.get(year);
    if (!entry) {
      entry = { hits: 0, count: 0 };
      annualDir.set(year, entry);
    }
    if (correct) entry.hits += 1;
    entry.count += 1;
  }

  const mae = evaluated > 0 ? round4(absErrorSum / evaluated) : null;
  const mape = evaluated > 0 ? round4((absPctErrorSum / evaluated) * 100) : null;
  const rmse = evaluated > 0 ? round4(Math.sqrt(squaredErrorSum / evaluated)) : null;
  const bias = evaluated > 0 ? round4(biasSum / evaluated) : null;
  const directionalAccuracy = dirCount > 0 ? round4(dirHits / dirCount) : null;

  const stats = n > 0 ? computeSeriesStats(points) : emptySeriesStats();
  const strategyReturnPct = n > 0 ? round4((equity[n - 1] - 1) * 100) : 0;
  const strategyDrawdownPct = computeMaxDrawdownPct(equity);

  const timeline: BacktestTimelinePoint[] = points.map((point, i) => ({
    period: point.period,
    actual: point.price,
    forecast: forecasts[i],
    signal: signals[i],
    alertFired: false,
    equity: n > 0 ? round(equity[i], 6) : null,
  }));

  const annualMap = new Map<number, { sum: number; count: number; fcSum: number; fcCount: number }>();
  for (let i = 0; i < n; i++) {
    const year = Number(points[i].period.slice(0, 4));
    let entry = annualMap.get(year);
    if (!entry) {
      entry = { sum: 0, count: 0, fcSum: 0, fcCount: 0 };
      annualMap.set(year, entry);
    }
    entry.sum += points[i].price;
    entry.count += 1;
    if (forecasts[i] !== null) {
      entry.fcSum += forecasts[i] as number;
      entry.fcCount += 1;
    }
  }
  const annual: BacktestAnnualPoint[] = [...annualMap.entries()]
    .sort((a, b) => a[0] - b[0])
    .map(([year, entry]) => {
      const dir = annualDir.get(year);
      return {
        year,
        avgActual: round4(entry.sum / entry.count),
        avgForecast: entry.fcCount > 0 ? round4(entry.fcSum / entry.fcCount) : null,
        alertFires: 0,
        hitRate: dir && dir.count > 0 ? round4(dir.hits / dir.count) : null,
      };
    });

  const metrics: BacktestMetrics = {
    observations: n,
    hitRate: null,
    falseAlarmRate: null,
    mae,
    mape,
    rmse,
    bias,
    directionalAccuracy,
    strategyReturnPct,
    buyHoldReturnPct: stats.buyHoldReturnPct,
    maxDrawdownPct: strategyDrawdownPct,
    avgPrice: stats.avgPrice,
    minPrice: stats.minPrice,
    maxPrice: stats.maxPrice,
    annualizedVolatilityPct: stats.annualizedVolatilityPct,
  };

  const unit = UNITS[config.commodity];
  const accuracyText =
    directionalAccuracy === null ? "N/A" : `${Math.round(directionalAccuracy * 100)}%`;
  const summary =
    `Forecast strategy (${horizon}-month horizon, ${lookback}-month lookback) over ` +
    `${n} months: ${accuracyText} directional accuracy, ` +
    `MAE ${mae === null ? "N/A" : `${formatNumber(mae)} ${unit}`}, ` +
    `strategy return ${formatPct(strategyReturnPct)} vs buy-and-hold ` +
    `${formatPct(stats.buyHoldReturnPct)}.`;

  return {
    request: config,
    strategy: "forecast",
    metrics,
    timeline,
    annual,
    summary,
  };
}

/* ------------------------------------------------------------------ */
/* Dispatch + export helpers                                          */
/* ------------------------------------------------------------------ */

export function runBacktest(request: BacktestRequest, series: HistoryPoint[]): BacktestResult {
  const config = validateBacktestRequest(request);
  if (!Array.isArray(series) || series.length < 2) {
    throw new BacktestValidationError("series", "series must contain at least 2 points");
  }
  if (config.strategy === "alert") {
    return backtestAlertThreshold(series, config);
  }
  return backtestForecastStrategy(series, config);
}

const CSV_HEADER = "period,actual,forecast,signal,alertFired,equity";

export function backtestToCsv(result: BacktestResult): string {
  const rows = result.timeline.map((point) => {
    const forecast = point.forecast === null ? "" : String(point.forecast);
    const signal = point.signal === null ? "" : point.signal;
    const equity = point.equity === null ? "" : String(point.equity);
    return [
      point.period,
      String(point.actual),
      forecast,
      signal,
      point.alertFired ? "true" : "false",
      equity,
    ].join(",");
  });
  return [CSV_HEADER, ...rows].join("\n");
}

export function formatBacktestMetrics(result: BacktestResult): string {
  const m = result.metrics;
  const lines: string[] = [];
  lines.push(`### Backtest — ${result.strategy}`);
  lines.push(result.summary);
  lines.push("");
  lines.push(`- Observations: ${m.observations}`);
  lines.push(`- Avg / Min / Max: ${m.avgPrice} / ${m.minPrice} / ${m.maxPrice}`);
  lines.push(`- Annualized volatility: ${formatPct(m.annualizedVolatilityPct)}`);
  lines.push(`- Max drawdown: ${formatPct(m.maxDrawdownPct)}`);
  lines.push(`- Buy & hold return: ${formatPct(m.buyHoldReturnPct)}`);
  if (m.hitRate !== null) lines.push(`- Hit rate: ${formatPct(m.hitRate * 100)}`);
  if (m.falseAlarmRate !== null) {
    lines.push(`- False alarm rate: ${formatPct(m.falseAlarmRate * 100)}`);
  }
  if (m.directionalAccuracy !== null) {
    lines.push(`- Directional accuracy: ${formatPct(m.directionalAccuracy * 100)}`);
  }
  if (m.strategyReturnPct !== null) {
    lines.push(`- Strategy return: ${formatPct(m.strategyReturnPct)}`);
  }
  if (m.mae !== null) lines.push(`- MAE: ${m.mae}`);
  if (m.mape !== null) lines.push(`- MAPE: ${formatPct(m.mape)}`);
  if (m.rmse !== null) lines.push(`- RMSE: ${m.rmse}`);
  if (m.bias !== null) lines.push(`- Bias: ${m.bias}`);
  return lines.join("\n");
}
