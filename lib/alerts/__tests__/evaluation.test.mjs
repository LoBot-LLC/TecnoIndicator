import { test } from "node:test";
import assert from "node:assert/strict";
import { evaluateAlert } from "../evaluate.ts";
import { parseAlertInput, isSameOrigin, isUuid } from "../validation.ts";
import { alertEmail, alertCopy } from "../../../src/i18n/alerts.ts";

export const currentYear = new Date().getUTCFullYear();
export const input = {
  commodity: "oil", region: "global", band: "avg", comparison: "above", threshold: 100,
  year_start: currentYear, year_end: currentYear + 2, enabled: true, email_enabled: false, language: "en",
};
export const rows = [80, 100, 120].map((price, i) => ({ year: currentYear + i, oil: { min: price - 10, avg: price, max: price + 10 } }));

test("strict above/below rules, each band and inclusive year bounds", () => {
  assert.deepEqual(evaluateAlert(input, rows), { covered: true, match: { year: currentYear + 2, value: 120 } });
  assert.deepEqual(evaluateAlert({ ...input, comparison: "below" }, rows).match, { year: currentYear, value: 80 });
  assert.equal(evaluateAlert({ ...input, year_start: currentYear + 1, year_end: currentYear + 1 }, rows).match, null);
  assert.deepEqual(evaluateAlert({ ...input, band: "max" }, rows).match, { year: currentYear + 1, value: 110 });
  assert.deepEqual(evaluateAlert({ ...input, band: "min", comparison: "below", threshold: 80 }, rows).match, { year: currentYear, value: 70 });
});

test("disabled, missing, malformed, duplicated or partial data cannot trigger or rearm", () => {
  for (const badRows of [null, {}, [], rows.slice(1), [...rows, rows[0]], [{ year: currentYear, oil: { min: NaN, avg: 120, max: 130 } }], rows.map((r) => ({ ...r, oil: { min: 500, avg: 100, max: 80 } }))]) {
    assert.equal(evaluateAlert(input, badRows).covered, false);
  }
  assert.equal(evaluateAlert({ ...input, enabled: false }, rows).covered, false);
  assert.equal(evaluateAlert({ ...input, commodity: "water" }, rows).covered, false);
});

test("input allowlist, finite positive thresholds and ten-year year-range validation", () => {
  assert.deepEqual(parseAlertInput(input), input);
  for (const threshold of [0, -1, NaN, Infinity, "100", 1e10]) assert.throws(() => parseAlertInput({ ...input, threshold }));
  for (const patch of [null, [], { user_id: "other" }, { email_to: "victim@example.com" }, { condition_met: true }, { revision: 100 }, { band: "all" }, { region: "mars" }, { language: "fr" }, { enabled: 1 }, { year_start: currentYear - 1 }, { year_end: currentYear + 11 }, { year_end: currentYear - 1 }, { year_start: currentYear + 0.1 }]) {
    assert.throws(() => parseAlertInput(patch === null || Array.isArray(patch) ? patch : { ...input, ...patch }));
  }
});

test("same-origin CSRF and UUID validation", () => {
  assert.equal(isSameOrigin(new Request("https://app.test/api/alerts", { headers: { origin: "https://app.test" } })), true);
  for (const origin of [undefined, "null", "https://evil.test", "http://app.test"]) assert.equal(isSameOrigin(new Request("https://app.test/api/alerts", { headers: origin ? { origin } : {} })), false);
  assert.ok(isUuid("11111111-1111-4111-8111-111111111111"));
  assert.ok(!isUuid("../../other"));
});

test("alert labels and plain-text emails localize to every supported language", () => {
  const keys = Object.keys(alertCopy.en).sort();
  for (const language of ["en", "es", "vi"]) {
    assert.deepEqual(Object.keys(alertCopy[language]).sort(), keys);
    const message = alertEmail({ ...input, language, year: currentYear + 1, value: 123, forecast_generated_at: "2026-11-28T00:00:00Z", served_from: "fallback" });
    assert.ok(message.subject.includes(alertCopy[language].oil));
    assert.ok(message.text.includes("123 USD/bbl"));
    assert.ok(message.text.includes(alertCopy[language].fallback));
    assert.ok(!message.text.includes("<script>"));
  }
});

test("CSRF validates the browser-facing Host behind a preview reverse proxy", () => {
  assert.equal(isSameOrigin(new Request("http://0.0.0.0:3000/api/alerts", {
    headers: { host: "3000-sandbox.e2b.app", origin: "https://3000-sandbox.e2b.app", "x-forwarded-proto": "https" },
  })), true);
  assert.equal(isSameOrigin(new Request("http://0.0.0.0:3000/api/alerts", {
    headers: { host: "app.test", origin: "https://attacker.test", "x-forwarded-proto": "https" },
  })), false);
});
