import { test } from "node:test";
import assert from "node:assert/strict";
import { REGIONS, REGION_SEARCH_META, isContinentRelevant } from "../regions.ts";

test("REGION_SEARCH_META covers every region with usable search metadata", () => {
  for (const r of REGIONS) {
    const m = REGION_SEARCH_META[r];
    assert.ok(m, `missing meta for ${r}`);
    assert.match(m.location, /^[A-Z]{2}$/);
    assert.ok(m.relevanceKeywords.length >= 8);
    assert.ok(m.domains.length >= 3);
  }
});

test("isContinentRelevant matches continent-specific content", () => {
  assert.equal(isContinentRelevant("China crude oil demand rises as refiners boost runs", "asia"), true);
  assert.equal(isContinentRelevant("EU ETS carbon price jumps past €80", "europe"), true);
  assert.equal(isContinentRelevant("Nigeria oil output slips on terminal outage", "africa"), true);
  assert.equal(isContinentRelevant("Henry Hub gas climbs on US cold snap", "americas"), true);
  assert.equal(isContinentRelevant("AEMO flags tight NEM supply this summer", "oceania"), true);
});

test("isContinentRelevant rejects content from other continents and word-boundary false positives", () => {
  assert.equal(isContinentRelevant("China crude oil demand rises", "europe"), false);
  assert.equal(isContinentRelevant("The eucalyptus harvest boomed", "europe"), false); // "eu" must be word-bounded
  assert.equal(isContinentRelevant("Generic market roundup with no place names", "africa"), false);
  assert.equal(isContinentRelevant("", "asia"), false);
});
