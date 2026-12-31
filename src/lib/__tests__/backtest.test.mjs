// Backtesting engine + deterministic historical series tests.
// Run with: npx tsx --test src/lib/__tests__/backtest.test.mjs
import { describe, it } from "node:test";
import assert from "node:assert/strict";
import {
  validateBacktestRequest,
  backtestAlertThreshold,
  backtestForecastStrategy,
  runBacktest,
  backtestToCsv,
  formatBacktestMetrics,
} from "../backtest/engine.ts";
import {
  HISTORY_MONTHS,
  HISTORY_YEARS,
  generateHistoricalSeries,
  mergeHistoryWithLive,
  computeSeriesStats,
} from "../backtest/history.ts";
import { BacktestValidationError } from "../backtest/types.ts";
import { regionById } from "../model.ts";

const COMMODITY_IDS = ["oil", "electricity", "water"];
const REGION_IDS = ["global", "asia", "europe", "africa", "americas", "oceania"];

function makeSeries(prices, startYear = 2020) {
  return prices.map((price, i) => ({
    period: `${startYear + Math.floor(i / 12)}-${String((i % 12) + 1).padStart(2, "0")}-01`,
    price,
  }));
}

describe("history generator", () => {
  it("exposes 120 months / 10 years constants", () => {
    assert.equal(HISTORY_MONTHS, 120);
    assert.equal(HISTORY_YEARS, 10);
  });

  it("is deterministic, positive, ascending, unique, rounded for every commodity x region", () => {
    for (const commodity of COMMODITY_IDS) {
      for (const region of REGION_IDS) {
        const a = generateHistoricalSeries(commodity, region, { endDate: "2026-01-15" });
        const b = generateHistoricalSeries(commodity, region, { endDate: "2026-01-15" });
        assert.equal(a.length, 120, `${commodity}/${region} length`);
        assert.deepEqual(a, b, `${commodity}/${region} deterministic`);
        assert.equal(a[a.length - 1].period, "2025-12-01");
        for (let i = 0; i < a.length; i++) {
          const p = a[i];
          assert.ok(Number.isFinite(p.price) && p.price > 0, `${commodity}/${region} positive`);
          assert.equal(Math.round(p.price * 10000) / 10000, p.price, "rounded to 4dp");
          if (i > 0) {
            assert.ok(p.period > a[i - 1].period, `${commodity}/${region} ascending`);
          }
        }
        const periods = new Set(a.map((p) => p.period));
        assert.equal(periods.size, 120, `${commodity}/${region} unique months`);
        const base = regionById(region).bases[commodity];
        const last = a[a.length - 1].price;
        const deviation = Math.abs(last - base) / base;
        assert.ok(deviation <= 0.4, `${commodity}/${region} ends near base (${last} vs ${base})`);
      }
    }
  });

  it("includes the major historical shocks", () => {
    const oil = generateHistoricalSeries("oil", "global", { endDate: "2026-01-15" });
    const byPeriod = new Map(oil.map((p) => [p.period, p.price]));
    const jan2020 = byPeriod.get("2020-01-01");
    const apr2020 = byPeriod.get("2020-04-01");
    assert.ok(apr2020 < jan2020 * 0.65, "oil crash trough ~-60%");

    const europePower = generateHistoricalSeries("electricity", "europe", { endDate: "2026-01-15" });
    const ep = new Map(europePower.map((p) => [p.period, p.price]));
    assert.ok(ep.get("2022-06-01") > ep.get("2021-06-01") * 1.3, "Europe power spike");

    const africaWater = generateHistoricalSeries("water", "africa", { endDate: "2026-01-15" });
    const aw = new Map(africaWater.map((p) => [p.period, p.price]));
    assert.ok(aw.get("2023-08-01") > aw.get("2021-08-01"), "Africa drought water uptick");
  });

  it("mergeHistoryWithLive overrides live points and sorts ascending", () => {
    const base = [
      { period: "2024-01-01", price: 1 },
      { period: "2024-03-01", price: 3 },
    ];
    const live = [
      { period: "2024-02-01", price: 2 },
      { period: "2024-01-01", price: 10 },
    ];
    const merged = mergeHistoryWithLive(base, live);
    assert.deepEqual(merged, [
      { period: "2024-01-01", price: 10 },
      { period: "2024-02-01", price: 2 },
      { period: "2024-03-01", price: 3 },
    ]);
  });

  it("computeSeriesStats computes avg/min/max/return/vol/drawdown", () => {
    const stats = computeSeriesStats(makeSeries([100, 120, 90, 110]));
    assert.equal(stats.avgPrice, 105);
    assert.equal(stats.minPrice, 90);
    assert.equal(stats.maxPrice, 120);
    assert.ok(Math.abs(stats.buyHoldReturnPct - 10) < 1e-9);
    assert.ok(stats.maxDrawdownPct > 24 && stats.maxDrawdownPct < 26);
    assert.ok(stats.annualizedVolatilityPct > 0);
  });
});

describe("alert backtest", () => {
  const series = makeSeries([100, 110, 130, 125, 90]);
  const baseConfig = {
    commodity: "oil",
    region: "global",
    strategy: "alert",
    direction: "above",
    threshold: 120,
  };

  it("computes hit and false-alarm math with next-month persistence", () => {
    const result = backtestAlertThreshold(series, baseConfig);
    // Fires at 130 (next 125 persists => hit) and 125 (next 90 fails => miss).
    assert.equal(result.metrics.observations, 5);
    assert.equal(result.metrics.hitRate, 0.5);
    assert.equal(result.metrics.falseAlarmRate, 0.5);
    assert.equal(result.metrics.mae, null);
    assert.equal(result.metrics.directionalAccuracy, null);
    assert.equal(result.metrics.strategyReturnPct, null);
    assert.equal(result.timeline.filter((p) => p.alertFired).length, 2);
    assert.equal(result.timeline[0].signal, null);
    assert.equal(result.timeline[0].forecast, null);
    assert.equal(result.timeline[0].equity, null);
    assert.equal(result.annual.length, 1);
    assert.equal(result.annual[0].year, 2020);
    assert.equal(result.annual[0].alertFires, 2);
    assert.equal(result.annual[0].hitRate, 0.5);
    assert.equal(result.annual[0].avgActual, 111);
    assert.match(result.summary, /fired 2 times/);
    assert.match(result.summary, /50%/);
  });

  it("supports below-direction thresholds", () => {
    const result = backtestAlertThreshold(series, { ...baseConfig, direction: "below", threshold: 100 });
    // Fires at 100 (next 110 fails) and at 90 (no next month => not a hit).
    assert.equal(result.metrics.hitRate, 0);
    assert.equal(result.metrics.falseAlarmRate, 1);
    assert.equal(result.timeline.filter((p) => p.alertFired).length, 2);
  });

  it("returns null hit rates when nothing fires", () => {
    const result = backtestAlertThreshold(series, { ...baseConfig, threshold: 1000 });
    assert.equal(result.metrics.hitRate, null);
    assert.equal(result.metrics.falseAlarmRate, null);
    assert.equal(result.annual[0].hitRate, null);
  });

  it("filters by year range", () => {
    const longSeries = makeSeries(
      Array.from({ length: 24 }, (_, i) => (i % 2 === 0 ? 100 : 200)),
      2020,
    );
    const result = backtestAlertThreshold(longSeries, {
      ...baseConfig,
      yearFrom: 2021,
      yearTo: 2021,
    });
    assert.equal(result.metrics.observations, 12);
    assert.equal(result.timeline[0].period, "2021-01-01");
    assert.equal(result.annual.length, 1);
    assert.equal(result.annual[0].year, 2021);
  });
});

describe("forecast backtest", () => {
  it("tracks a synthetic linear rising series with full directional accuracy", () => {
    const series = makeSeries(
      Array.from({ length: 48 }, (_, i) => 100 + 2 * i),
      2020,
    );
    const result = backtestForecastStrategy(series, {
      commodity: "oil",
      region: "global",
      strategy: "forecast",
      horizonMonths: 6,
      lookbackMonths: 12,
    });

    assert.equal(result.metrics.observations, 48);
    assert.equal(result.metrics.directionalAccuracy, 1);
    assert.ok(result.metrics.strategyReturnPct > 0, "strategy return positive");
    assert.ok(typeof result.metrics.mae === "number" && Number.isFinite(result.metrics.mae));
    assert.ok(typeof result.metrics.mape === "number" && result.metrics.mape > 0);
    assert.ok(typeof result.metrics.rmse === "number" && result.metrics.rmse >= result.metrics.mae);
    assert.equal(typeof result.metrics.bias, "number");
    assert.equal(result.metrics.hitRate, null);
    assert.equal(result.metrics.falseAlarmRate, null);
    assert.equal(result.timeline[0].equity, 1);
    assert.equal(result.timeline[0].forecast, null);
    assert.equal(result.timeline[12].signal, "long");
    assert.equal(result.timeline[12].forecast !== null, true);
    assert.ok(result.timeline.every((p) => p.alertFired === false));
    // Strategy only trades after the lookback, so it equals compounding long returns from t=12.
    let expectedEquity = 1;
    for (let t = 13; t < series.length; t++) {
      expectedEquity *= series[t].price / series[t - 1].price;
    }
    const expectedReturn = (expectedEquity - 1) * 100;
    assert.ok(Math.abs(result.metrics.strategyReturnPct - expectedReturn) < 0.01);
    assert.ok(result.metrics.mape !== null);
    assert.ok(result.annual.length >= 1);
    const annualWithForecast = result.annual.find((a) => a.year === 2022);
    assert.ok(annualWithForecast && annualWithForecast.avgForecast !== null);
  });

  it("produces short signals on a linearly falling series", () => {
    const series = makeSeries(
      Array.from({ length: 36 }, (_, i) => 200 - 3 * i),
      2020,
    );
    const result = backtestForecastStrategy(series, {
      commodity: "electricity",
      region: "europe",
      strategy: "forecast",
    });
    assert.ok(result.timeline.some((p) => p.signal === "short"));
    assert.ok(result.metrics.strategyReturnPct > 0, "short strategy profits on falling market");
  });
});

describe("validation and dispatch", () => {
  const valid = {
    commodity: "oil",
    region: "global",
    strategy: "alert",
    direction: "above",
    threshold: 120,
  };

  it("normalizes defaults", () => {
    const v = validateBacktestRequest({ commodity: "water", threshold: 3 });
    assert.equal(v.region, "global");
    assert.equal(v.strategy, "alert");
    assert.equal(v.direction, "above");
    assert.equal(v.horizonMonths, 6);
    assert.equal(v.lookbackMonths, 12);
  });

  it("rejects invalid payloads with BacktestValidationError", () => {
    assert.throws(() => validateBacktestRequest(null), BacktestValidationError);
    assert.throws(() => validateBacktestRequest("x"), BacktestValidationError);
    assert.throws(() => validateBacktestRequest({ ...valid, commodity: "gas" }), BacktestValidationError);
    assert.throws(() => validateBacktestRequest({ ...valid, region: "mars" }), BacktestValidationError);
    assert.throws(() => validateBacktestRequest({ ...valid, strategy: "magic" }), BacktestValidationError);
    assert.throws(() => validateBacktestRequest({ ...valid, direction: "sideways" }), BacktestValidationError);
    assert.throws(() => validateBacktestRequest({ ...valid, threshold: 0 }), BacktestValidationError);
    assert.throws(() => validateBacktestRequest({ ...valid, threshold: -5 }), BacktestValidationError);
    assert.throws(() => validateBacktestRequest({ ...valid, threshold: "120" }), BacktestValidationError);
    assert.throws(() => validateBacktestRequest({ ...valid, threshold: NaN }), BacktestValidationError);
    assert.throws(
      () => validateBacktestRequest({ commodity: "oil", strategy: "alert" }),
      BacktestValidationError,
    );
    assert.throws(
      () => validateBacktestRequest({ ...valid, yearFrom: 2025, yearTo: 2020 }),
      BacktestValidationError,
    );
    assert.throws(
      () => validateBacktestRequest({ ...valid, yearFrom: 1.5 }),
      BacktestValidationError,
    );
    assert.throws(() => validateBacktestRequest({ ...valid, horizonMonths: 0 }), BacktestValidationError);
    assert.throws(() => validateBacktestRequest({ ...valid, horizonMonths: 25 }), BacktestValidationError);
    assert.throws(() => validateBacktestRequest({ ...valid, lookbackMonths: 2 }), BacktestValidationError);
    assert.throws(() => validateBacktestRequest({ ...valid, lookbackMonths: 61 }), BacktestValidationError);
  });

  it("runBacktest dispatches and rejects short series", () => {
    const ok = runBacktest(valid, makeSeries([100, 130, 140]));
    assert.equal(ok.strategy, "alert");
    assert.throws(() => runBacktest(valid, []), BacktestValidationError);
    assert.throws(() => runBacktest(valid, makeSeries([100])), BacktestValidationError);
  });
});

describe("export helpers", () => {
  it("backtestToCsv emits header and one row per timeline point with \\n endings", () => {
    const result = runBacktest(
      { commodity: "oil", region: "global", strategy: "alert", direction: "above", threshold: 120 },
      makeSeries([100, 130, 140]),
    );
    const csv = backtestToCsv(result);
    assert.ok(!csv.includes("\r"));
    const lines = csv.split("\n");
    assert.equal(lines.length, 4);
    assert.equal(lines[0], "period,actual,forecast,signal,alertFired,equity");
    assert.equal(lines[1], "2020-01-01,100,,,false,");
    assert.equal(lines[2], "2020-02-01,130,,,true,");
  });

  it("backtestToCsv includes forecast, signal and equity columns for forecast strategy", () => {
    const series = makeSeries(Array.from({ length: 30 }, (_, i) => 100 + i));
    const result = runBacktest(
      { commodity: "oil", region: "global", strategy: "forecast" },
      series,
    );
    const lines = backtestToCsv(result).split("\n");
    assert.equal(lines.length, 31);
    // lines[0] is the header; lines[13] is timeline[12] (first forecastable month).
    assert.match(lines[13], /,112,11\d\.\d+,long,false,1(\.\d+)?$/, "forecast row populated");
    assert.equal(formatBacktestMetrics(result).includes("### Backtest"), true);
  });
});
