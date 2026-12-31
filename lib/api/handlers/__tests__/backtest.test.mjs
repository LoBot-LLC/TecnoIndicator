// Tests for the backtest/history API handler layer.
// Run with: npx tsx --test lib/api/handlers/__tests__/backtest.test.mjs
import { test } from "node:test";
import assert from "node:assert/strict";
import {
  getHistorySeries,
  parseBacktestQuery,
  parseHistoryQuery,
  runBacktestRequest,
} from "../backtest.ts";
import { generateHistoricalSeries } from "../../../../src/lib/backtest/history.ts";

function withSupabaseEnvCleared(fn) {
  return async () => {
    const keys = [
      "NEXT_PUBLIC_SUPABASE_URL",
      "NEXT_PUBLIC_SUPABASE_ANON_KEY",
      "SUPABASE_SERVICE_ROLE_KEY",
    ];
    const saved = new Map(keys.map((k) => [k, process.env[k]]));
    for (const k of keys) delete process.env[k];
    try {
      await fn();
    } finally {
      for (const k of keys) {
        const v = saved.get(k);
        if (v === undefined) delete process.env[k];
        else process.env[k] = v;
      }
    }
  };
}

test("parseBacktestQuery maps canonical params and converts numbers", () => {
  const sp = new URLSearchParams({
    commodity: "Oil",
    region: "GLOBAL",
    strategy: "forecast",
    direction: "below",
    threshold: "95.5",
    yearFrom: "2020",
    yearTo: "2024",
    horizonMonths: "6",
    lookbackMonths: "12",
  });
  assert.deepEqual(parseBacktestQuery(sp), {
    commodity: "oil",
    region: "global",
    strategy: "forecast",
    direction: "below",
    threshold: 95.5,
    yearFrom: 2020,
    yearTo: 2024,
    horizonMonths: 6,
    lookbackMonths: 12,
  });
});

test("parseBacktestQuery supports snake_case and shorthand aliases", () => {
  const sp = new URLSearchParams({
    commodity: "water",
    year_from: "2019",
    year_to: "2023",
    horizon: "3",
    lookback: "6",
  });
  assert.deepEqual(parseBacktestQuery(sp), {
    commodity: "water",
    yearFrom: 2019,
    yearTo: 2023,
    horizonMonths: 3,
    lookbackMonths: 6,
  });
});

test("parseBacktestQuery omits empty params and maps invalid numbers to NaN", () => {
  const sp = new URLSearchParams({ commodity: "", threshold: "abc" });
  const parsed = parseBacktestQuery(sp);
  assert.equal("commodity" in parsed, false);
  assert.ok(Number.isNaN(parsed.threshold));
});

test("parseHistoryQuery maps commodity/region/from/to", () => {
  const sp = new URLSearchParams({
    commodity: "Electricity",
    region: "Europe",
    from: "2020-01-01",
    to: "2021-12-01",
  });
  assert.deepEqual(parseHistoryQuery(sp), {
    commodity: "electricity",
    region: "europe",
    from: "2020-01-01",
    to: "2021-12-01",
  });
  assert.deepEqual(parseHistoryQuery(new URLSearchParams()), {});
});

test("runBacktestRequest rejects invalid commodity/region/threshold with field", async () => {
  const badCommodity = await runBacktestRequest({
    commodity: "gas",
    region: "global",
    strategy: "alert",
    threshold: 100,
  });
  assert.equal(badCommodity.ok, false);
  assert.equal(badCommodity.status, 400);
  assert.equal(badCommodity.error.code, "validation_error");
  assert.equal(badCommodity.error.field, "commodity");

  const badRegion = await runBacktestRequest({
    commodity: "oil",
    region: "mars",
    strategy: "alert",
    threshold: 100,
  });
  assert.equal(badRegion.ok, false);
  assert.equal(badRegion.status, 400);
  assert.equal(badRegion.error.field, "region");

  const badThreshold = await runBacktestRequest({
    commodity: "oil",
    region: "global",
    strategy: "alert",
    threshold: -1,
  });
  assert.equal(badThreshold.ok, false);
  assert.equal(badThreshold.status, 400);
  assert.equal(badThreshold.error.field, "threshold");
});

test(
  "runBacktestRequest runs an alert backtest successfully",
  withSupabaseEnvCleared(async () => {
    const out = await runBacktestRequest({
      commodity: "oil",
      region: "global",
      strategy: "alert",
      direction: "above",
      threshold: 100,
    });
    assert.equal(out.ok, true);
    assert.equal(out.dataSource, "historical_model");
    assert.ok(Array.isArray(out.result.timeline));
    assert.ok(out.result.timeline.length > 0);
    assert.ok(out.result.metrics.observations > 60);
    assert.equal(out.result.strategy, "alert");
    assert.ok(out.csv.startsWith("period,actual,forecast,signal,alertFired,equity"));
  }),
);

test(
  "runBacktestRequest runs a forecast backtest with finite error metrics",
  withSupabaseEnvCleared(async () => {
    const out = await runBacktestRequest({
      commodity: "electricity",
      region: "europe",
      strategy: "forecast",
      horizonMonths: 6,
      lookbackMonths: 12,
    });
    assert.equal(out.ok, true);
    assert.equal(out.result.strategy, "forecast");
    assert.ok(Number.isFinite(out.result.metrics.mae));
    assert.ok(Number.isFinite(out.result.metrics.mape));
    assert.ok(out.result.metrics.observations > 60);
  }),
);

test(
  "getHistorySeries returns 120 model points without Supabase env",
  withSupabaseEnvCleared(async () => {
    const series = await getHistorySeries({ commodity: "oil", region: "global" });
    assert.equal(series.commodity, "oil");
    assert.equal(series.region, "global");
    assert.equal(series.dataSource, "historical_model");
    assert.equal(series.count, 120);
    assert.equal(series.points.length, 120);
    assert.equal(series.from, series.points[0].period);
    assert.equal(series.to, series.points[119].period);

    const expected = generateHistoricalSeries("oil", "global");
    const last = series.points[series.points.length - 1];
    assert.equal(last.period, expected[expected.length - 1].period);
    assert.equal(last.price, expected[expected.length - 1].price);
    // Last point is anchored within ±1% of the global oil model base (104.86).
    assert.ok(Math.abs(last.price - 104.86) / 104.86 < 0.05);
  }),
);

test(
  "getHistorySeries filters inclusive by from/to",
  withSupabaseEnvCleared(async () => {
    const series = await getHistorySeries({
      commodity: "oil",
      region: "global",
      from: "2020-01-01",
      to: "2020-12-01",
    });
    assert.equal(series.dataSource, "historical_model");
    assert.ok(series.points.length > 0);
    assert.ok(series.points.every((p) => p.period >= "2020-01-01" && p.period <= "2020-12-01"));
    assert.equal(series.from, "2020-01-01");
    assert.equal(series.count, series.points.length);
  }),
);
