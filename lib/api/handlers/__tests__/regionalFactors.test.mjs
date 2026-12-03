import { test } from "node:test";
import assert from "node:assert/strict";
import { filterContinentRelevant, toFactorsPayload } from "../factor-analysis.ts";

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
