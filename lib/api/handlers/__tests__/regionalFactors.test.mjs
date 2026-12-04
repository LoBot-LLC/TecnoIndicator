import { test } from "node:test";
import assert from "node:assert/strict";
import {
  buildFallbackFactors,
  filterContinentRelevant,
  filterStaticFallbacks,
  toFactorsPayload,
  validateAndRepairWindow,
} from "../factor-analysis.ts";

test("filterContinentRelevant keeps continent-relevant candidates only", () => {
  const candidates = [
    { url: "https://www.reuters.com/business/energy/china-oil-demand/", title: "China oil demand", snippet: "Refiners in China are raising runs." },
    { url: "https://www.reuters.com/business/energy/nordic-power-prices/", title: "Nordic power prices slide", snippet: "Hydropower output recovers across Norway." },
    { url: "https://example.com/africa/nigeria-terminal-outage", title: "Terminal outage", snippet: "Flows were suspended." },
  ];
  const asia = filterContinentRelevant(candidates, "asia");
  assert.equal(asia.length, 1);
  assert.match(asia[0].url, /china-oil-demand/);
  const africa = filterContinentRelevant(candidates, "africa");
  assert.equal(africa.length, 1);
  assert.match(africa[0].url, /nigeria-terminal-outage/);
});

test("toFactorsPayload caps the factor list at 8", () => {
  const factors = Array.from({ length: 12 }, (_, i) => ({
    id: `f-${i}`, name: `Factor ${i}`, category: "Market", commodities: ["oil"],
    explanation: `With oil at $73.07/bbl, reason number ${i} explains a concrete supply disruption affecting prices.`,
    direction: "up", magnitude: "High", source: "https://example.com/a", bias: "short",
    drift: {}, regions: ["africa"], scope: "africa", importanceScore: 70,
    createdAt: new Date().toISOString(), updatedAt: new Date().toISOString(),
  }));
  const payload = toFactorsPayload(factors, "africa", true);
  assert.equal(payload.factors.length, 8);
  assert.equal(payload.count, 8);
});

test("static fallbacks survive when they are the only available factors", () => {
  const fallback = buildFallbackFactors("africa");
  assert.ok(fallback.length > 0);
  const filtered = filterStaticFallbacks(fallback);
  assert.equal(filtered.length, fallback.length);
  assert.equal(toFactorsPayload(filtered, "africa", false).factors.length, fallback.length);
});

test("stale static fallbacks are dropped when live factors exist", () => {
  const live = {
    id: "live-1", name: "Live factor", category: "Market", commodities: ["oil"],
    explanation: "With oil at $73.07/bbl, refinery outages tightened regional supply.",
    direction: "up", magnitude: "High", source: "https://example.com/live", bias: "short",
    drift: {}, regions: ["africa"], scope: "africa", importanceScore: 80,
    createdAt: new Date().toISOString(), updatedAt: new Date().toISOString(),
  };
  const mixed = [...buildFallbackFactors("africa"), live];
  const filtered = filterStaticFallbacks(mixed);
  assert.deepEqual(filtered, [live]);
});

test("validateAndRepairWindow keeps static fallbacks when no live factors exist", async () => {
  const fallback = buildFallbackFactors("africa");
  const prices = {
    oil: { price: 75, unit: "USD/bbl", source: "test" },
    electricity: { price: 120, unit: "USD/MWh", source: "test" },
    water: { price: 3, unit: "USD/m3", source: "test" },
  };
  const repaired = await validateAndRepairWindow(fallback, prices);
  assert.equal(repaired.length, fallback.length);
});
