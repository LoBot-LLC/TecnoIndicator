// Tests for the pure validation/evaluation logic in lib/api/handlers/alerts.ts.
// Run with: npx tsx --test lib/api/handlers/__tests__/alerts.test.mjs
import { test } from "node:test";
import assert from "node:assert/strict";
import { validateAlertInput, AlertValidationError } from "../alerts.ts";

const valid = {
  user_key: "u1",
  commodity: "oil",
  region: "global",
  direction: "above",
  threshold: 120,
  year_from: 2026,
  year_to: 2030,
  channel: "in_app",
};

test("accepts a valid payload and normalizes defaults", () => {
  const v = validateAlertInput({ ...valid });
  assert.equal(v.user_key, "u1");
  assert.equal(v.region, "global");
  assert.equal(v.channel, "in_app");
  assert.equal(v.email, null);
  assert.equal(typeof v.threshold, "number");
});

test("rejects missing user_key", () =>
  assert.throws(() => validateAlertInput({ ...valid, user_key: "" }), AlertValidationError));

test("rejects unknown commodity/region/direction/channel", () => {
  assert.throws(() => validateAlertInput({ ...valid, commodity: "gas" }), AlertValidationError);
  assert.throws(() => validateAlertInput({ ...valid, region: "mars" }), AlertValidationError);
  assert.throws(() => validateAlertInput({ ...valid, direction: "sideways" }), AlertValidationError);
  assert.throws(() => validateAlertInput({ ...valid, channel: "sms" }), AlertValidationError);
});

test("rejects non-positive thresholds", () => {
  assert.throws(() => validateAlertInput({ ...valid, threshold: 0 }), AlertValidationError);
  assert.throws(() => validateAlertInput({ ...valid, threshold: -5 }), AlertValidationError);
  assert.throws(() => validateAlertInput({ ...valid, threshold: "abc" }), AlertValidationError);
});

test("year range bounds and ordering", () => {
  const now = new Date().getFullYear();
  const v = validateAlertInput({ ...valid, year_from: now, year_to: now + 10 });
  assert.equal(v.year_to, now + 10);
  assert.throws(() => validateAlertInput({ ...valid, year_from: now - 1 }), AlertValidationError);
  assert.throws(() => validateAlertInput({ ...valid, year_to: now + 11 }), AlertValidationError);
  assert.throws(() => validateAlertInput({ ...valid, year_to: 2024 }), AlertValidationError);
  assert.throws(() => validateAlertInput({ ...valid, year_from: 1.5 }), AlertValidationError);
});

test("email channel requires a valid email", () => {
  const v = validateAlertInput({ ...valid, channel: "email", email: "a@b.co" });
  assert.equal(v.email, "a@b.co");
  assert.throws(() => validateAlertInput({ ...valid, channel: "email" }), AlertValidationError);
  assert.throws(() => validateAlertInput({ ...valid, channel: "email", email: "nope" }), AlertValidationError);
});

test("rejects non-object bodies", () => {
  assert.throws(() => validateAlertInput(null), AlertValidationError);
  assert.throws(() => validateAlertInput("x"), AlertValidationError);
});
