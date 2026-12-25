/**
 * Readability-token guard (run: `node scripts/readability.test.mjs`).
 *
 * Asserts the Signal Horizon token invariants from `.github/skills/SKILL.md`:
 *  - `--page-rgb` is the exact channel form of `--page` in both themes
 *    (scrims use `rgb(var(--page-rgb) / α)`; a drift here silently
 *    changes every scrim colour).
 *  - `--surface` alpha floors: ≥0.86 light, ≥0.80 dark (panels over the
 *    atmosphere must be surfaces, not tints).
 *  - `.glass` paints from `var(--surface)`; `.text-gradient` uses
 *    background-image longhands, no `background` shorthand, no `filter`.
 *  - No third-party font CDN and none of the retired families
 *    (Inter / Space Grotesk) anywhere in `app/` or `src/`.
 */
import assert from "node:assert/strict";
import { readFileSync, readdirSync, statSync } from "node:fs";
import { join } from "node:path";

const css = readFileSync(new URL("../app/globals.css", import.meta.url), "utf8");

function block(selector) {
  const i = css.indexOf(selector);
  assert.ok(i >= 0, `missing CSS block: ${selector}`);
  const open = css.indexOf("{", i);
  // brace-match (the .dark block and :root block contain no nested braces,
  // but .text-gradient rules sit near @supports — keep it simple/safe)
  let depth = 0;
  for (let j = open; j < css.length; j++) {
    if (css[j] === "{") depth++;
    if (css[j] === "}" && --depth === 0) return css.slice(open + 1, j);
  }
  throw new Error(`unclosed CSS block: ${selector}`);
}

function hexChannels(hex) {
  const m = /^#([0-9a-f]{6})$/i.exec(hex.trim());
  assert.ok(m, `not a #rrggbb colour: ${hex}`);
  const n = parseInt(m[1], 16);
  return `${(n >> 16) & 255} ${(n >> 8) & 255} ${n & 255}`;
}

function rgbaAlpha(value, label) {
  const m = /rgb\([^)]*\/\s*([\d.]+)\s*\)/.exec(value);
  assert.ok(m, `${label} is not an alpha rgb(): ${value}`);
  return parseFloat(m[1]);
}

for (const selector of [":root", "\n.dark {"]) {
  const b = block(selector);
  const page = /--page:\s*(#[0-9a-f]{6})/i.exec(b)?.[1];
  const rgb = /--page-rgb:\s*([\d ]+);/.exec(b)?.[1]?.trim().replace(/\s+/g, " ");
  assert.ok(page, `${selector}: --page missing`);
  assert.equal(rgb, hexChannels(page), `${selector}: --page-rgb "${rgb}" != channels of --page ${page}`);
  const surface = /--surface:\s*([^;]+);/.exec(b)?.[1];
  const floor = selector === ":root" ? 0.86 : 0.8;
  assert.ok(rgbaAlpha(surface, `${selector} --surface`) >= floor, `${selector}: --surface alpha below ${floor} floor`);
}

// .glass must paint from the token (single source for the alpha floor)
assert.match(block("\n.glass {"), /background:\s*var\(--surface\)/, ".glass must use var(--surface)");

// .text-gradient survival rules (skill §4): longhands only, no filter
const grad = block("\n.text-gradient {");
assert.match(grad, /background-image:\s*linear-gradient/, ".text-gradient needs background-image longhand");
assert.match(grad, /background-clip:\s*text/, ".text-gradient needs background-clip: text");
assert.doesNotMatch(grad, /(^|[^-])background\s*:/, ".text-gradient must not use the background shorthand");
assert.doesNotMatch(grad, /filter\s*:/, ".text-gradient must not use filter");
assert.match(css, /@supports \(background-clip: text\)/, "transparent fill must be @supports-guarded");

// Retired fonts / CDN audit over app/ + src/
const offenders = [];
function walk(dir) {
  for (const name of readdirSync(dir)) {
    const p = join(dir, name);
    if (statSync(p).isDirectory()) walk(p);
    else if (/\.(ts|tsx|css)$/.test(name)) {
      const text = readFileSync(p, "utf8");
      // Strip comments so historical mentions in prose don't trip the audit;
      // the code itself must stay clean.
      const code = text.replace(/\/\*[\s\S]*?\*\//g, "").replace(/\/\/.*$/gm, "");
      if (/fonts\.googleapis|fonts\.gstatic/.test(code)) offenders.push(`${p}: Google Fonts CDN`);
      if (/["']Inter["']|Space Grotesk/.test(code)) offenders.push(`${p}: retired Inter/Space Grotesk family`);
    }
  }
}
walk(new URL("../app", import.meta.url).pathname);
walk(new URL("../src", import.meta.url).pathname);
assert.deepEqual(offenders, [], `font audit failed:\n${offenders.join("\n")}`);

console.log("readability.test.mjs: all token, glass, gradient and font-audit checks passed");
