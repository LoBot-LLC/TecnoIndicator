// Tests for the pure parsers/URL builders/normalization in
// lib/api/handlers/price-history-ingest.ts and price-history.ts.
// Run with: npx tsx --test lib/api/handlers/__tests__/priceHistory.test.mjs
import { test } from "node:test";
import assert from "node:assert/strict";
import {
  parseEiaSpotResponse,
  parseWorldBankResponse,
  buildEiaUrl,
  buildWorldBankUrl,
} from "../price-history-ingest.ts";
import { normalizePriceHistoryRows } from "../price-history.ts";

test("parseEiaSpotResponse normalizes periods, drops invalid values, dedupes and sorts", () => {
  const payload = {
    response: {
      data: [
        { period: "2024-03-15", value: "82.5" },
        { period: "2024-01", value: 75.2 },
        { period: "2024-02", value: null },
        { period: "2024-04", value: "not-a-number" },
        { period: "2024-05", value: 0 },
        { period: "2024-06", value: -3 },
        { period: "bad-period", value: 10 },
        { period: "2024-01", value: 76.25 },
      ],
    },
  };
  const points = parseEiaSpotResponse(payload);
  assert.deepEqual(points, [
    { period: "2024-01-01", price: 76.25, source: "eia" },
    { period: "2024-03-01", price: 82.5, source: "eia" },
  ]);
});

test("parseEiaSpotResponse tolerates malformed payloads", () => {
  assert.deepEqual(parseEiaSpotResponse(null), []);
  assert.deepEqual(parseEiaSpotResponse({}), []);
  assert.deepEqual(parseEiaSpotResponse({ response: { data: "nope" } }), []);
  assert.deepEqual(parseEiaSpotResponse({ response: { data: [null, 42] } }), []);
});

test("parseWorldBankResponse extracts years, drops null/invalid, dedupes and sorts", () => {
  const payload = [
    { page: 1 },
    [
      { date: "2022", value: 100.5 },
      { date: "2020", value: null },
      { date: "2021", value: "88" },
      { date: "2023", value: 0 },
      { date: "abc", value: 12 },
      { date: "2022", value: 101 },
    ],
  ];
  assert.deepEqual(parseWorldBankResponse(payload), [
    { year: 2021, value: 88 },
    { year: 2022, value: 101 },
  ]);
});

test("parseWorldBankResponse tolerates malformed payloads", () => {
  assert.deepEqual(parseWorldBankResponse(null), []);
  assert.deepEqual(parseWorldBankResponse([]), []);
  assert.deepEqual(parseWorldBankResponse([{ meta: true }, "nope"]), []);
});

test("buildEiaUrl includes required EIA v2 query parameters", () => {
  const url = new URL(
    buildEiaUrl({ seriesId: "RBRTE", apiKey: "KEY123", startYear: 2020, endYear: 2025 }),
  );
  assert.equal(url.origin + url.pathname, "https://api.eia.gov/v2/petroleum/pri/spt/data/");
  assert.equal(url.searchParams.get("frequency"), "monthly");
  assert.equal(url.searchParams.get("data[0]"), "value");
  assert.deepEqual(url.searchParams.getAll("facets[series][]"), ["RBRTE"]);
  assert.equal(url.searchParams.get("start"), "2020-01");
  assert.equal(url.searchParams.get("end"), "2025-12");
  assert.equal(url.searchParams.get("sort[0][column]"), "period");
  assert.equal(url.searchParams.get("sort[0][direction]"), "asc");
  assert.equal(url.searchParams.get("length"), "5000");
  assert.equal(url.searchParams.get("api_key"), "KEY123");
});

test("buildWorldBankUrl builds keyless indicator URL", () => {
  assert.equal(
    buildWorldBankUrl("EG.USE.ELEC.KH.PC", "WLD", 2015, 2025),
    "https://api.worldbank.org/v2/country/WLD/indicator/EG.USE.ELEC.KH.PC?format=json&date=2015:2025&per_page=200",
  );
});

test("normalizePriceHistoryRows validates, defaults and dedupes by primary key", () => {
  const rows = normalizePriceHistoryRows([
    { commodity: "oil", region: "global", period: "2024-01-01", price: 80, unit: "USD/bbl", source: "eia" },
    { commodity: "oil", region: "global", period: "2024-01-01", price: "81.5", source: "eia", source_series: "RBRTE" },
    { commodity: "OIL", period: "2024-02-01", price: 82, unit: "USD/bbl", source: "EIA" },
    { commodity: "gas", region: "global", period: "2024-01-01", price: 5, unit: "x", source: "seed" },
    { commodity: "water", region: "mars", period: "2024-01-01", price: 1, unit: "x", source: "seed" },
    { commodity: "water", region: "europe", period: "2024-01-15", price: 1, unit: "x", source: "seed" },
    { commodity: "water", region: "europe", period: "2024-13-01", price: 1, unit: "x", source: "seed" },
    { commodity: "electricity", region: "asia", period: "2024-03-01", price: 0, unit: "x", source: "seed" },
    { commodity: "electricity", region: "asia", period: "2024-03-01", price: -4, unit: "x", source: "seed" },
    { commodity: "electricity", region: "asia", period: "2024-03-01", price: "NaN", unit: "x", source: "seed" },
    null,
    "nope",
  ]);
  assert.deepEqual(rows, [
    {
      commodity: "oil",
      region: "global",
      period: "2024-01-01",
      price: 81.5,
      unit: "USD/bbl",
      source: "eia",
      source_series: "RBRTE",
    },
    {
      commodity: "oil",
      region: "global",
      period: "2024-02-01",
      price: 82,
      unit: "USD/bbl",
      source: "eia",
      source_series: null,
    },
  ]);
});

test("normalizePriceHistoryRows applies default region/unit/source", () => {
  const rows = normalizePriceHistoryRows([
    { commodity: "water", period: "2025-06-01", price: 2.5 },
  ]);
  assert.deepEqual(rows, [
    {
      commodity: "water",
      region: "global",
      period: "2025-06-01",
      price: 2.5,
      unit: "USD/m³",
      source: "seed",
      source_series: null,
    },
  ]);
});
