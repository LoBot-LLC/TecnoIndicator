// Festive layer pure helper tests.
// Run with: npx tsx --test src/lib/__tests__/festive.test.mjs
import { describe, it } from "node:test";
import assert from "node:assert/strict";
import {
  THEME_META,
  isFestiveMode,
  resolveFestiveQuality,
  createSeededRandom,
} from "../festive.ts";

describe("isFestiveMode", () => {
  it("accepts cny and christmas only", () => {
    assert.equal(isFestiveMode("cny"), true);
    assert.equal(isFestiveMode("christmas"), true);
    for (const mode of ["light", "dark", "system", "", "CNY", "xmas", "noel"]) {
      assert.equal(isFestiveMode(mode), false, mode);
    }
  });
});

describe("THEME_META", () => {
  it("exposes required palette and labels for both themes", () => {
    assert.equal(THEME_META.cny.id, "cny");
    assert.equal(THEME_META.cny.accent, "#f3c05a");
    assert.equal(THEME_META.cny.accent2, "#e11d48");
    assert.equal(THEME_META.cny.bg, "#1a0505");
    assert.equal(THEME_META.christmas.id, "christmas");
    assert.equal(THEME_META.christmas.accent, "#eaf7f1");
    assert.equal(THEME_META.christmas.accent2, "#2f9e6e");
    assert.equal(THEME_META.christmas.accent3, "#e05252");
    assert.equal(THEME_META.christmas.bg, "#04140f");
    assert.ok(THEME_META.cny.label.length > 0);
    assert.ok(THEME_META.christmas.ornamentLabels.length > 0);
  });
});

describe("resolveFestiveQuality", () => {
  it("uses webgl with capped particles when webgl is available", () => {
    assert.deepEqual(resolveFestiveQuality({ webgl: true, reducedMotion: false, mobile: false }), {
      mode: "webgl",
      particleCount: 90,
      dprCap: 1.5,
    });
    assert.deepEqual(resolveFestiveQuality({ webgl: true, reducedMotion: false, mobile: true }), {
      mode: "webgl",
      particleCount: 50,
      dprCap: 1.5,
    });
  });

  it("falls back to canvas2d without webgl", () => {
    assert.deepEqual(resolveFestiveQuality({ webgl: false, reducedMotion: false, mobile: false }), {
      mode: "canvas2d",
      particleCount: 60,
      dprCap: 1,
    });
    assert.deepEqual(resolveFestiveQuality({ webgl: false, reducedMotion: false, mobile: true }), {
      mode: "canvas2d",
      particleCount: 32,
      dprCap: 1,
    });
  });

  it("uses calm mode with opacity-only twinkle particles under reduced motion", () => {
    assert.deepEqual(resolveFestiveQuality({ webgl: true, reducedMotion: true, mobile: false }), {
      mode: "calm",
      particleCount: 24,
      dprCap: 1,
    });
    assert.deepEqual(resolveFestiveQuality({ webgl: false, reducedMotion: true, mobile: false }), {
      mode: "calm",
      particleCount: 24,
      dprCap: 1,
    });
    assert.deepEqual(resolveFestiveQuality({ webgl: true, reducedMotion: true, mobile: true }), {
      mode: "calm",
      particleCount: 16,
      dprCap: 1,
    });
    assert.deepEqual(resolveFestiveQuality({ webgl: false, reducedMotion: true, mobile: true }), {
      mode: "calm",
      particleCount: 16,
      dprCap: 1,
    });
  });
});

describe("createSeededRandom", () => {
  it("returns deterministic values in [0, 1)", () => {
    const a = createSeededRandom(42);
    const b = createSeededRandom(42);
    for (let i = 0; i < 20; i++) {
      const value = a();
      assert.equal(value, b());
      assert.ok(value >= 0 && value < 1);
    }
    assert.notEqual(createSeededRandom(1)(), createSeededRandom(2)());
  });
});
