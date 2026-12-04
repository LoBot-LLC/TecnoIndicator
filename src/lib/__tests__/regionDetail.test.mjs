// Region detail pure-logic tests.
// Run from the repo root:
//   npx --yes tsx --test src/lib/__tests__/regionDetail.test.mjs
import { describe, it } from "node:test";
import assert from "node:assert/strict";
import {
  CONTINENT_IDS,
  buildRegionalForecastCSV,
  buildRegionalForecastMarkdownTable,
  escapeCSVField,
  forecastToEvaluation,
  resolveContinentId,
} from "../regionDetail.ts";
import { generateForecast, regionById } from "../model.ts";

const AFRICA_SPOTS = {
  oil: regionById("africa").bases.oil,
  electricity: regionById("africa").bases.electricity,
  water: regionById("africa").bases.water,
};

/** Realistic 11-year regional forecast, shaped like /api/regional-forecast. */
const AFRICA_POINTS = generateForecast(AFRICA_SPOTS, 10, 0, "africa").map((point) => ({
  region: "africa",
  year: point.year,
  label: point.label,
  oil: point.oil,
  electricity: point.electricity,
  water: point.water,
}));

describe("resolveContinentId", () => {
  it("accepts every supported continent", () => {
    for (const id of CONTINENT_IDS) {
      assert.strictEqual(resolveContinentId(id), id);
    }
  });

  it("normalises casing and surrounding whitespace", () => {
    assert.strictEqual(resolveContinentId(" Africa "), "africa");
    assert.strictEqual(resolveContinentId("EUROPE"), "europe");
  });

  it("accepts the first entry of an array route param", () => {
    assert.strictEqual(resolveContinentId(["europe", "asia"]), "europe");
  });

  it("accepts 'global' as a supported id", () => {
    assert.strictEqual(resolveContinentId("global"), "global");
  });

  it("rejects unknown, empty and undefined params", () => {
    assert.strictEqual(resolveContinentId("mars"), null);
    assert.strictEqual(resolveContinentId(""), null);
    assert.strictEqual(resolveContinentId([]), null);
    assert.strictEqual(resolveContinentId(undefined), null);
  });
});

describe("forecastToEvaluation", () => {
  const evaluation = forecastToEvaluation(AFRICA_POINTS, "africa");
  const first = AFRICA_POINTS[0];
  const last = AFRICA_POINTS[AFRICA_POINTS.length - 1];

  it("uses the region profile and the first point as spots", () => {
    assert.strictEqual(evaluation.region.id, "africa");
    assert.strictEqual(evaluation.spots.oil, first.oil.avg);
    assert.strictEqual(evaluation.spots.electricity, first.electricity.avg);
    assert.strictEqual(evaluation.spots.water, first.water.avg);
    assert.ok(evaluation.spots.oil > 0);
    assert.ok(evaluation.spots.electricity > 0);
    assert.ok(evaluation.spots.water > 0);
  });

  it("uses the last point band as the horizon (never all zero)", () => {
    assert.deepStrictEqual(evaluation.horizon.oil, last.oil);
    assert.deepStrictEqual(evaluation.horizon.electricity, last.electricity);
    assert.deepStrictEqual(evaluation.horizon.water, last.water);
    assert.ok(evaluation.horizon.oil.avg > 0);
    assert.ok(evaluation.horizon.electricity.avg > 0);
    assert.ok(evaluation.horizon.water.avg > 0);
  });

  it("computes a non-zero delta and finite vs-global comparison", () => {
    for (const id of ["oil", "electricity", "water"]) {
      assert.ok(Number.isFinite(evaluation.deltaPct[id]));
      assert.ok(Number.isFinite(evaluation.vsGlobalPct[id]));
      assert.notStrictEqual(evaluation.deltaPct[id], 0, `${id} delta should be non-zero`);
      assert.notStrictEqual(evaluation.vsGlobalPct[id], 0, `${id} vs-global should be non-zero`);
    }
  });

  it("derives a bounded score and an outlook", () => {
    assert.ok(evaluation.score >= 5 && evaluation.score <= 98);
    assert.ok(["bullish", "neutral", "bearish"].includes(evaluation.outlook));
  });

  it("returns a neutral all-zero evaluation when there are no points", () => {
    const empty = forecastToEvaluation([], "africa");
    assert.strictEqual(empty.outlook, "neutral");
    assert.strictEqual(empty.horizon.oil.avg, 0);
  });
});

describe("buildRegionalForecastCSV", () => {
  const csv = buildRegionalForecastCSV(AFRICA_POINTS, "africa");

  it("contains the stable header and one row per point", () => {
    assert.ok(
      csv.includes(
        "Year,Oil Avg,Oil Min,Oil Max,Electricity Avg,Electricity Min,Electricity Max,Water Avg,Water Min,Water Max",
      ),
    );
    const dataRows = csv.split("\r\n").filter((line) => /^\d{4},/.test(line));
    assert.strictEqual(dataRows.length, 11);
  });

  it("includes region and year metadata in a leading comment line", () => {
    assert.ok(csv.startsWith("# Region: Africa (africa); Years:"));
  });

  it("escapes commas, quotes and newlines per RFC 4180", () => {
    assert.strictEqual(escapeCSVField("plain"), "plain");
    assert.strictEqual(escapeCSVField("a,b"), '"a,b"');
    assert.strictEqual(escapeCSVField('a"b'), '"a""b"');
    assert.strictEqual(escapeCSVField("a\nb"), '"a\nb"');
    assert.strictEqual(escapeCSVField(42), "42");
  });

  it("accepts a localized region profile too", () => {
    const profile = { ...regionById("africa"), name: "Afrique" };
    const localized = buildRegionalForecastCSV(AFRICA_POINTS, profile);
    assert.ok(localized.startsWith("# Region: Afrique (africa);"));
  });
});

describe("buildRegionalForecastMarkdownTable", () => {
  const table = buildRegionalForecastMarkdownTable(AFRICA_POINTS);

  it("has the heading, a GFM header and one row per year", () => {
    assert.ok(table.startsWith("## Forecast series"));
    assert.ok(table.includes("| Year | Oil Avg | Oil Min | Oil Max |"));
    assert.ok(table.includes("| ---: | ---: | ---: | ---: |"));
    const yearRows = table.split("\n").filter((line) => /^\| \d{4} \|/.test(line));
    assert.strictEqual(yearRows.length, 11);
  });
});
