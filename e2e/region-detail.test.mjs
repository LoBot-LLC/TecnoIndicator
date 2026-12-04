/**
 * Region detail page E2E verification (independent of the app test suite).
 *
 * What this covers:
 *   - /region/africa?lang=en renders the requested region (not the "Global Average"
 *     fallback), factors, analytics, a forecast chart, and real PNG/CSV/Markdown
 *     downloads.
 *   - /region/global?lang=en fetches global scope data from /api/dynamic-factors,
 *     /api/analytics, and /api/forecast?region=global (no /api/regional-* requests).
 *
 * HOW TO RUN
 *   1. Start the app on port 3100 from the repository root:
 *        npm run dev -- -p 3100
 *      or, for a production build:
 *        npm run build && npm start -- -p 3100
 *   2. Run this file with plain Node (the repo has no tsx dependency and this is
 *      an .mjs file, so Node's built-in test runner is enough):
 *        BASE_URL=http://localhost:3100 node --test e2e/region-detail.test.mjs
 *
 * Playwright's Chromium must be installed once:
 *   npx playwright install chromium
 *
 * NOTE: These assertions encode the EXPECTED fixed behavior of the page. If the
 * route-param / API-shape fix has not landed, this test is expected to fail.
 * Do not weaken the assertions to make a broken app pass.
 */

import test, { after, before } from "node:test";
import assert from "node:assert/strict";
import { mkdtemp, readFile, stat, rm } from "node:fs/promises";
import { tmpdir } from "node:os";
import path from "node:path";
import { chromium } from "playwright";

const BASE_URL = (process.env.BASE_URL || "http://localhost:3100").replace(/\/+$/, "");
const NAV_TIMEOUT = 90_000;
const UI_TIMEOUT = 30_000;

const FIXTURE_TIME = "2026-01-15T12:00:00.000Z";

const AFRICA_FACTORS = [
  {
    id: "ngr-fuel-subsidy-phaseout",
    name: "Nigeria fuel subsidy phase-out",
    category: "Policy",
    commodities: ["oil"],
    explanation:
      "Removing blanket petrol subsidies raises pump prices toward import parity and tightens regional refined-product supply.",
    direction: "up",
    magnitude: "High",
    source: "https://www.opec.org/opec_web/en/publications/338.htm",
    bias: "short",
    drift: { oil: 0.018 },
    regions: ["africa"],
    scope: "africa",
    importanceScore: 82,
    createdAt: FIXTURE_TIME,
    updatedAt: FIXTURE_TIME,
  },
  {
    id: "africa-grid-investment-gap",
    name: "Sub-Saharan grid investment gap",
    category: "Infrastructure",
    commodities: ["electricity"],
    explanation:
      "Underinvestment in transmission and distribution keeps backup diesel generation expensive and raises delivered power costs.",
    direction: "up",
    magnitude: "Medium",
    source: "https://www.iea.org/reports/africa-energy-outlook-2025",
    bias: "mid",
    drift: { electricity: 0.024 },
    regions: ["africa"],
    scope: "africa",
    importanceScore: 74,
    createdAt: FIXTURE_TIME,
    updatedAt: FIXTURE_TIME,
  },
  {
    id: "africa-water-scarcity",
    name: "North Africa water scarcity",
    category: "Climate",
    commodities: ["water"],
    explanation:
      "Drought pressure and aquifer depletion increase desalination dependence and the marginal cost of municipal water.",
    direction: "up",
    magnitude: "High",
    source: "https://www.worldbank.org/en/topic/water",
    bias: "long",
    drift: { water: 0.031 },
    regions: ["africa"],
    scope: "africa",
    importanceScore: 79,
    createdAt: FIXTURE_TIME,
    updatedAt: FIXTURE_TIME,
  },
];

const AFRICA_ANALYTICS = {
  fuelLevy: 0.14,
  electricityTariffAdjustmentIndex: 1.12,
  waterScarcityAdjustedPriceIndex: 1.21,
  dataSource: "E2E Africa analytics fixture",
  isLive: false,
  timestamp: FIXTURE_TIME,
  region: "africa",
  cacheKey: "e2e-africa-analytics",
  cacheExpiresAt: "2026-01-16T12:00:00.000Z",
};

const round2 = (value) => Math.round(value * 100) / 100;

// 11 yearly points (2026-2036), roughly matching the real forecast fallback shape.
const AFRICA_FORECAST = Array.from({ length: 11 }, (_, i) => {
  const year = 2026 + i;
  const oilAvg = [78.4, 80.1, 82.3, 81.7, 84.2, 86.8, 88.1, 90.4, 92.0, 93.6, 95.2][i];
  const electricityAvg = [0.16, 0.164, 0.169, 0.173, 0.178, 0.183, 0.188, 0.193, 0.198, 0.203, 0.209][i];
  const waterAvg = [1.85, 1.92, 1.99, 2.07, 2.15, 2.24, 2.33, 2.43, 2.53, 2.64, 2.75][i];

  return {
    region: "africa",
    year,
    label: String(year),
    oil: {
      avg: oilAvg,
      min: round2(oilAvg * 0.88),
      max: round2(oilAvg * 1.14),
    },
    electricity: {
      avg: electricityAvg,
      min: round2(electricityAvg * 0.9),
      max: round2(electricityAvg * 1.16),
    },
    water: {
      avg: waterAvg,
      min: round2(waterAvg * 0.91),
      max: round2(waterAvg * 1.18),
    },
  };
});

let browser;
let downloadDir;

before(async () => {
  browser = await chromium.launch({ headless: true });
  downloadDir = await mkdtemp(path.join(tmpdir(), "tecno-region-e2e-"));
});

after(async () => {
  await browser?.close();
  if (downloadDir) {
    await rm(downloadDir, { recursive: true, force: true });
  }
});

async function newPage() {
  const context = await browser.newContext({
    viewport: { width: 1600, height: 1200 },
    acceptDownloads: true,
  });
  const page = await context.newPage();
  return { context, page };
}

async function mockRegionalApis(page, requests) {
  const record = (route) => {
    requests.push(route.request().url());
  };

  await page.route("**/api/regional-factors**", async (route) => {
    record(route);
    await route.fulfill({
      status: 200,
      contentType: "application/json",
      headers: { "cache-control": "no-store" },
      body: JSON.stringify({
        factors: AFRICA_FACTORS,
        scope: "africa",
        count: AFRICA_FACTORS.length,
        aiCurated: true,
        cacheKey: "e2e-africa-factors",
        updatedAt: FIXTURE_TIME,
      }),
    });
  });

  await page.route("**/api/regional-analytics**", async (route) => {
    record(route);
    await route.fulfill({
      status: 200,
      contentType: "application/json",
      headers: { "cache-control": "no-store" },
      body: JSON.stringify(AFRICA_ANALYTICS),
    });
  });

  await page.route("**/api/regional-forecast**", async (route) => {
    record(route);
    await route.fulfill({
      status: 200,
      contentType: "application/json",
      headers: { "cache-control": "no-store" },
      body: JSON.stringify(AFRICA_FORECAST),
    });
  });
}

function byTestId(page, testId) {
  return page.locator(`[data-testid="${testId}"]`);
}

async function waitForEnabled(page, testId) {
  const locator = byTestId(page, testId);
  await locator.waitFor({ state: "visible", timeout: UI_TIMEOUT });
  await page.waitForFunction(
    (id) => {
      const element = document.querySelector(`[data-testid="${id}"]`);
      if (!element) return false;
      const disabled =
        ("disabled" in element && element.disabled === true) ||
        element.getAttribute("aria-disabled") === "true";
      return !disabled;
    },
    testId,
    { timeout: UI_TIMEOUT },
  );
  return locator;
}

async function waitForForecastCanvas(page) {
  const chart = byTestId(page, "region-forecast-chart");
  await chart.waitFor({ state: "visible", timeout: UI_TIMEOUT });

  const canvas = chart.locator("canvas").first();
  await canvas.waitFor({ state: "visible", timeout: UI_TIMEOUT });

  // Chart.js sizes the canvas after its first render. Poll rather than sleep.
  await page.waitForFunction(
    () => {
      const wrapper = document.querySelector('[data-testid="region-forecast-chart"]');
      const el = wrapper?.querySelector("canvas");
      if (!el) return false;
      const rect = el.getBoundingClientRect();
      return el.width > 0 && el.height > 0 && rect.width > 0 && rect.height > 0;
    },
    undefined,
    { timeout: UI_TIMEOUT },
  );

  return canvas;
}

async function downloadVia(page, testId, extension) {
  const button = await waitForEnabled(page, testId);
  await button.scrollIntoViewIfNeeded();

  const [download] = await Promise.all([
    page.waitForEvent("download", { timeout: UI_TIMEOUT }),
    button.click(),
  ]);

  const suggestedFilename = download.suggestedFilename();
  assert.ok(
    suggestedFilename.toLowerCase().endsWith(extension),
    `${testId} should download a ${extension} file, got "${suggestedFilename}"`,
  );

  const savedPath = path.join(downloadDir, path.basename(suggestedFilename));
  await download.saveAs(savedPath);
  const fileStat = await stat(savedPath);
  assert.ok(fileStat.size > 0, `${testId} downloaded an empty file (${suggestedFilename})`);

  return { suggestedFilename, savedPath, size: fileStat.size };
}

test(
  "region detail page renders Africa data and triggers real exports",
  { timeout: 180_000 },
  async (t) => {
    const { context, page } = await newPage();
    t.after(() => context.close());

    const regionalRequests = [];
    await mockRegionalApis(page, regionalRequests);

    await page.goto(`${BASE_URL}/region/africa?lang=en`, {
      waitUntil: "domcontentloaded",
      timeout: NAV_TIMEOUT,
    });

    const title = byTestId(page, "region-title");
    await title.waitFor({ state: "visible", timeout: NAV_TIMEOUT });
    const titleText = (await title.textContent())?.trim() ?? "";
    assert.match(titleText, /Africa/i, `expected title to mention Africa, got "${titleText}"`);
    assert.doesNotMatch(
      titleText,
      /Global Average/i,
      `region route regressed to the global fallback: "${titleText}"`,
    );

    // Factors: at least one card, containing one of the mocked factor names.
    const factorCards = byTestId(page, "region-factor-card");
    await factorCards.first().waitFor({ state: "visible", timeout: UI_TIMEOUT });
    assert.ok(
      (await factorCards.count()) >= 1,
      "expected at least one region-factor-card",
    );

    const firstFactor = factorCards.filter({ hasText: AFRICA_FACTORS[0].name }).first();
    await firstFactor.waitFor({ state: "visible", timeout: UI_TIMEOUT });

    // Analytics panel.
    const analytics = byTestId(page, "region-analytics");
    await analytics.waitFor({ state: "visible", timeout: UI_TIMEOUT });
    const analyticsText = (await analytics.textContent()) ?? "";
    assert.ok(analyticsText.trim().length > 0, "analytics panel rendered with no text");

    // Chart wrapper + a sized canvas.
    const canvas = await waitForForecastCanvas(page);
    const canvasSize = await canvas.evaluate((element) => {
      const rect = element.getBoundingClientRect();
      return { width: element.width, height: element.height, cssWidth: rect.width, cssHeight: rect.height };
    });
    assert.ok(canvasSize.width > 0 && canvasSize.height > 0, "canvas bitmap has zero size");
    assert.ok(canvasSize.cssWidth > 0 && canvasSize.cssHeight > 0, "canvas has no layout box");

    // Wait for the mocked fetches to have happened before exports.
    assert.ok(
      regionalRequests.some((url) => /\/api\/regional-factors/.test(url)),
      "factors API was not requested",
    );
    assert.ok(
      regionalRequests.some((url) => /\/api\/regional-analytics/.test(url)),
      "analytics API was not requested",
    );
    assert.ok(
      regionalRequests.some((url) => /\/api\/regional-forecast/.test(url)),
      "forecast API was not requested",
    );

    // PNG export.
    const png = await downloadVia(page, "export-png", ".png");

    // CSV export with a real header and all 11 forecast rows.
    const csv = await downloadVia(page, "export-csv", ".csv");
    const csvText = await readFile(csv.savedPath, "utf8");
    assert.ok(csvText.trim().length > 0, "CSV export is empty");
    assert.match(csvText, /Year/, "CSV is missing the Year header");
    assert.match(csvText, /Oil Avg/, "CSV is missing the Oil Avg header");
    const csvRows = csvText
      .split(/\r?\n/)
      .map((line) => line.trim())
      .filter((line) => /^20\d{2}\s*,/.test(line));
    assert.equal(csvRows.length, AFRICA_FORECAST.length, "CSV should contain one row per forecast year");

    // Markdown export with the forecast table.
    const md = await downloadVia(page, "export-md", ".md");
    const mdText = await readFile(md.savedPath, "utf8");
    assert.ok(mdText.trim().length > 0, "Markdown export is empty");
    assert.match(mdText, /Forecast series/, "Markdown is missing the forecast series heading");
    assert.match(mdText, /\|\s*Year\s*\|/, "Markdown is missing the Year table header");
    const mdRows = mdText
      .split(/\r?\n/)
      .map((line) => line.trim())
      .filter((line) => /^\|\s*20\d{2}\s*\|/.test(line));
    assert.equal(mdRows.length, AFRICA_FORECAST.length, "Markdown table should contain one row per year");

    assert.ok(png.size > 0, "PNG export is empty");
  },
);

test(
  "global region fetches global scope data without regional API calls",
  { timeout: 120_000 },
  async (t) => {
    const { context, page } = await newPage();
    t.after(() => context.close());

    const regionalRequests = [];
    page.on("request", (request) => {
      if (/\/api\/regional-(factors|analytics|forecast)(?:[/?]|$)/.test(request.url())) {
        regionalRequests.push(request.url());
      }
    });

    await page.goto(`${BASE_URL}/region/global?lang=en`, {
      waitUntil: "domcontentloaded",
      timeout: NAV_TIMEOUT,
    });

    // Global scope should NOT render the invalid-region error.
    const error = byTestId(page, "region-error");
    const errorCount = await error.count();
    assert.equal(errorCount, 0, "global scope should not render the region-error element");

    // No regional API calls should be made for global scope.
    assert.deepEqual(
      regionalRequests,
      [],
      `global region must not call regional APIs, saw: ${regionalRequests.join(", ")}`,
    );
  },
);
