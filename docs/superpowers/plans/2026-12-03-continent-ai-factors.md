# Continent-Scoped AI Factors ("Evaluate 5 world regions" → "AI Factors") Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use the task blocks below, one subagent per task, in task order. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** For each of the 5 continents (asia, europe, africa, americas, oceania), TinyFish searches the web for URLs whose content is relevant to that continent, Kilo Gateway models analyze the price reasons from exactly those URLs, and the "AI Factors" section of "Evaluate 5 world regions" displays **at most 8 dynamic reasons** for that continent.

**Architecture:** Backend first: TinyFish search gains geo-targeting (`location` country code), region-tailored `purpose`, and region-relevant domain expansion, all driven by a new `REGION_SEARCH_META` table in `regions.ts`; `factor-analysis.ts` then filters candidate URLs through `isContinentRelevant()` before scraping and before sending them to Kilo, the regional Kilo system prompt is told to derive reasons only from the supplied continent-relevant URLs and to return at most 8 factors, and the factor window/payload is hard-capped at `FACTOR_COUNT` (8). Frontend then defensively caps the rendered AI Factors grid at 8 per continent. README is regenerated last (tech stack + full project structure) and the whole repo is verified (typecheck + unit tests + build) before the coordinator commits.

**Tech Stack:** Next.js 16.4.6 App Router + React 19 (TypeScript 5.9.3, `strict`), TinyFish Search/Fetch API (`api.search.tinyfish.ai` / `api.fetch.tinyfish.ai`), Kilo Gateway OpenAI-compatible inference (`api.kilo.ai/api/gateway`), Node test runner via `npx tsx --test`.

**Spec (user requirement, verbatim):** "inside the 'Evaluate 5 world regions' --> 'AI Factors' section, for each continent (asia, europe, africa, oceania and the americas), tinyfish shall search the web URLs whose content is relevant to that continent so that kilo gateway AI models analyze the reasons from these URLs and display at most 8 dynamic reasons for that continent."

## Global Constraints

- Work only on branch `kilo/modular-band-zei`. Do NOT create/switch branches. Do NOT commit or push — the coordinator commits after full verification.
- No new npm dependencies. `tsconfig.json` is `strict` with `noUnusedLocals` and `noUnusedParameters` — every new import/variable must be used.
- Every command timeout ≤ 210 s (3 min 30 s). If `npm run build` cannot finish in that window, run it in the background and report its final output.
- Global scope (`/api/dynamic-factors`) behavior must remain unchanged apart from the shared 8-factor cap (which matches today's `FACTOR_COUNT = 8` behavior).
- Preserve all existing quality gates (`validateExplanationQuality`, `clauseQualityCheck`, `sanitizeExplanation`, `validateAndRepairWindow`) — the feature adds *relevance selection*, not looser validation.
- Tests are pure-logic `.test.mjs` files run with `npx tsx --test <path>`; they import `.ts` files directly (see `lib/api/handlers/__tests__/language.test.mjs` for the pattern). No network calls in tests.
- Do not edit files owned by another task (ownership listed per task).

## Review Focus

1. **Relevance filter starves the pipeline** — if `filterContinentRelevant` removes every candidate (ThinFish returns only global wires for an obscure query), the pipeline must fall back to the unfiltered reputable+recent list with a warning, never return zero candidates early. Test: a candidate list with zero continent matches still yields the unfiltered list through the documented fallback (asserted in Task 2's test via `filterContinentRelevant` + explicit fallback helper if introduced).
2. **Global scope regression** — `GLOBAL_QUERIES` path must not receive `location`, region domains, or the regional prompt. Verified by `npm run typecheck` + code review of the `scope === "global"` branches.
3. **Stale cache windows > 8** — a window written by an older deployment could hold more than 8 factors; the payload cap in `toFactorsPayload` must still cap it. Test: `toFactorsPayload` with 12 factors returns 8 (Task 2 test).
4. **`tinyfishSearch` signature change** — the existing key-probe call `buildSearchUrl("test", 1)` and all current `tinyfishSearch(query, { … })` callers must keep compiling. Verified by `npm run typecheck`.
5. **Strict-mode hygiene** — new exports (`REGION_SEARCH_META`, `isContinentRelevant`, `filterContinentRelevant`) must all be consumed or tested so `noUnusedLocals` stays green. Verified by `npm run typecheck`.

---

### Task 1: Region search metadata + TinyFish geo-targeting — subagent "region-search"

**Files:**
- Modify: `lib/api/_shared/regions.ts`
- Modify: `lib/api/_shared/tinyfishRouter.ts`
- Create: `lib/api/_shared/__tests__/regions.test.mjs`

**Interfaces (exact — Task 2 consumes these):**

```ts
// lib/api/_shared/regions.ts
export interface RegionSearchMeta {
  /** ISO 3166-1 alpha-2 country code used as the TinyFish search `location` geo-bias. */
  location: string;
  /** Case-insensitive, non-alphanumeric-bounded phrases marking content relevance. */
  relevanceKeywords: string[];
  /** Reputable region-relevant hostnames merged into TinyFish `include_domains`. */
  domains: string[];
}
export const REGION_SEARCH_META: Record<Region, RegionSearchMeta>;
export function isContinentRelevant(text: string, region: Region): boolean;

// lib/api/_shared/tinyfishRouter.ts — tinyfishSearch options gains:
//   options.location?: string   → appended as the `location` query param
```

- [ ] **Step 1: Write the failing test** — create `lib/api/_shared/__tests__/regions.test.mjs`:

```js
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
```

- [ ] **Step 2: Run the test to verify it fails**

Run: `npx tsx --test lib/api/_shared/__tests__/regions.test.mjs` — expected: FAIL (`REGION_SEARCH_META` not exported).

- [ ] **Step 3: Implement `REGION_SEARCH_META` + `isContinentRelevant` in `lib/api/_shared/regions.ts`**

Exact values (design decisions — do not substitute):

| region | location | keywords (≥8 shown; add more of the same style freely) | domains |
|---|---|---|---|
| asia | `SG` | asia, asian, china, chinese, india, indian, japan, japanese, korea, south korea, asean, indonesia, vietnam, thailand, malaysia, singapore, pakistan, bangladesh, saudi arabia, saudi, uae, emirates, gulf, middle east, opec, iran, iraq, qatar, kuwait, oman | scmp.com, channelnewsasia.com, straitstimes.com, nikkei.com, thehindu.com, business-standard.com |
| europe | `GB` | europe, european, eu, united kingdom, britain, british, uk, germany, german, france, french, russia, russian, norway, netherlands, dutch, italy, spain, poland, nordic, baltic, benelux, brussels | ft.com, theguardian.com, dw.com, euractiv.com, politico.eu |
| africa | `NG` | africa, african, nigeria, nigerian, angola, angolan, egypt, egyptian, kenya, south africa, ghana, sahel, ethiopia, morocco, algeria, tanzania, sub-saharan, libya, gabon, congo, ivory coast, zambia, zimbabwe | allafrica.com, premiumtimesng.com, businessday.ng, african.business, engineeringnews.co.za |
| americas | `US` | america, american, united states, u.s., usa, canada, canadian, mexico, mexican, brazil, brazilian, latin america, latino, colombia, chile, peru, argentina, venezuela, ecuador, wti, permian, henry hub, texas, california | wsj.com, mercopress.com, bnamericas.com |
| oceania | `AU` | oceania, australia, australian, new zealand, queensland, nsw, victoria, sydney, melbourne, brisbane, perth, aemo, tasmania, new south wales, pacific, fiji, papua new guinea | abc.net.au, afr.com, nzherald.co.nz, reneweconomy.com.au, interest.co.nz |

`isContinentRelevant(text, region)` algorithm: return `false` for empty/whitespace text; lowercase the haystack; a keyword matches when `haystack.indexOf(keyword.toLowerCase()) >= 0` **and** the character immediately before the match (if any) is not `[a-z0-9]` **and** the character immediately after (if any) is not `[a-z0-9]`. Return `true` on the first matching keyword. (This boundary rule is what makes `eu` match "EU ETS" but not "eucalyptus".)

- [ ] **Step 4: Run the test to verify it passes** — `npx tsx --test lib/api/_shared/__tests__/regions.test.mjs` → PASS.

- [ ] **Step 5: Add `location` support to TinyFish search in `lib/api/_shared/tinyfishRouter.ts`**

1. `buildSearchUrl(query, limit, purpose?, recencyMinutes?, includeDomains?, location?)` — add the 6th parameter; when `location` is a non-empty string, `params.set("location", location)`. The existing probe call `buildSearchUrl("test", 1)` stays as-is.
2. `tinyfishSearch` options type gains `location?: string`.
3. Include `options.location ?? ""` in the search cache key.
4. Pass `options.location` into `buildSearchUrl` in the request.
5. **Remove the `regionPrefix` query mutation** (`const regionPrefix = region !== "global" ? `[${region}] ` : ""` and its use in the query string) — the bracket prefix pollutes the actual web query; queries are already continent-scoped text and `options.region` remains for cache keying only. Delete the now-unused `regionPrefix`/`region` locals so `noUnusedLocals` stays green.

- [ ] **Step 6: Verify** — run both:
  - `npx tsx --test lib/api/_shared/__tests__/regions.test.mjs` → PASS
  - `npm run typecheck` → PASS (caller sites unchanged, signature only widened)

---

### Task 2: Continent-relevant curation + Kilo prompt + 8-factor cap — subagent "regional-curation" (starts after Task 1)

**Files:**
- Modify: `lib/api/handlers/factor-analysis.ts`
- Create: `lib/api/handlers/__tests__/regionalFactors.test.mjs`

**Interfaces:**
- Consumes (from Task 1 — read `lib/api/_shared/regions.ts` first to confirm): `REGION_SEARCH_META`, `isContinentRelevant`, `REGION_LABELS`, and the widened `tinyfishRouter.tinyfishSearch(query, { location, … })`.
- Produces: `export function filterContinentRelevant<T extends { url: string; title?: string; snippet?: string }>(candidates: T[], region: Region): T[]` in `factor-analysis.ts`.

**The task owns `factor-analysis.ts` exclusively — do not touch `regions.ts`, `tinyfishRouter.ts`, or any component.**

- [ ] **Step 1: Write the failing test** — create `lib/api/handlers/__tests__/regionalFactors.test.mjs`:

```js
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
```

- [ ] **Step 2: Run the test to verify it fails** — `npx tsx --test lib/api/handlers/__tests__/regionalFactors.test.mjs` → FAIL (`filterContinentRelevant` not exported; `toFactorsPayload` returns 12).

- [ ] **Step 3: Implement `filterContinentRelevant`** in `factor-analysis.ts` (near the other exported helpers): map-filter the candidates on `isContinentRelevant(\`${c.title ?? ""} ${c.snippet ?? ""} ${c.url}\`, region)`, preserving order.

- [ ] **Step 4: Enforce the at-most-8 cap in `toFactorsPayload`** — return `factors.slice(0, FACTOR_COUNT)` (and derive `count` from the capped array). This is the payload-level guarantee for every route (global + regional), covering stale cached windows.

- [ ] **Step 5: Run the test to verify it passes** — `npx tsx --test lib/api/handlers/__tests__/regionalFactors.test.mjs` → PASS.

- [ ] **Step 6: Wire continent-relevant search into `runFactorAnalysis` (regional scopes only)**

Inside the `try` block, for `scope !== "global"`:

1. `const meta = REGION_SEARCH_META[region]` (`region` is non-null there) and
   `const regionPurpose = \`Find recent URLs whose content is relevant to ${REGION_LABELS[region]} and explains why oil, electricity, or water prices are moving in ${REGION_LABELS[region]}.\``
2. Search options become:
   ```ts
   {
     limit: 8,
     region,
     recencyMinutes: 10080,
     includeDomains: [...FACTOR_SEARCH_DOMAINS, ...meta.domains],
     location: meta.location,
     purpose: regionPurpose,
   }
   ```
   The global path keeps its current options exactly (no `location`, no region domains, no new purpose).
3. Apply relevance selection after `allResults` is assembled (both the domain-restricted pass and the unrestricted retry): for regional scopes compute `const relevant = filterContinentRelevant(allResults, region)`; use `relevant` when `relevant.length > 0`, otherwise keep `allResults` and `console.warn` a fallback line (`Factor analysis: no continent-relevant candidates for scope "${scope}"; using unfiltered recent results`). Then run the existing reputable/recent filtering on whichever list won.
4. Scrape purpose for regional scopes gains one sentence: ` Its content must be relevant to ${REGION_LABELS[region]}.` (append to the existing purpose string).

- [ ] **Step 7: Update `SYSTEM_PROMPT_REGIONAL(regionName)`** — insert into the prompt (keep everything else intact):

```
=== REGIONAL RELEVANCE (MANDATORY) ===
- Every candidate URL below was collected by a web search scoped to ${regionName}; every reason you output MUST be derived from facts stated in those candidate URLs.
- Every reason MUST be relevant to ${regionName} — it must describe a concrete oil, electricity, or water price driver affecting ${regionName} (local supply, demand, grid, tariff, drought, policy, or trade explicitly linked to ${regionName}).
- NEVER use a candidate whose content is not relevant to ${regionName}.
- Return AT MOST EIGHT factors (fewer is fine when fewer valid reasons exist).
```

- [ ] **Step 8: Verify** — run:
  - `npx tsx --test lib/api/handlers/__tests__/regionalFactors.test.mjs` → PASS
  - `npx tsx --test lib/api/handlers/__tests__/language.test.mjs` → PASS (regression: shared imports still resolve)
  - `npm run typecheck` → PASS

---

### Task 3: Frontend "AI Factors" cap at 8 — subagent "ai-factors-ui" (parallel with Task 1)

**Files:**
- Modify: `src/components/RegionalEvaluation.tsx`
- Inspect/modify: `app/region/[regionId]/page.tsx` (only if it renders a regional factor list)

**Interfaces:** consumes the API payload as-is; no server changes.

- [ ] **Step 1: Cap the rendered list** — in `RegionalEvaluation.tsx`, the `activeRegionalFactors` computation (currently `.filter((f) => isHttpUrl(f.source))`) gains a `.slice(0, MAX_AI_FACTORS)` with a module-level `const MAX_AI_FACTORS = 8;` and a comment: *server caps the window too; this is the display guarantee that the "AI Factors" section shows at most 8 dynamic reasons per continent*. The count badge (`t("regionalEvaluation.factorsCount", { count: activeRegionalFactors.length })`) then reflects the capped count automatically.

- [ ] **Step 2: Check `app/region/[regionId]/page.tsx`** — if it maps over the regional factors list for display, apply the same `.slice(0, 8)` cap there; if it only passes data through to a component already capped, leave it alone.

- [ ] **Step 3: Verify** — `npm run typecheck` → PASS. Visually confirm by code reading that the grid at `RegionalEvaluation.tsx` (~line 1062) maps the capped array only. (Do not run a dev server; the coordinator does end-to-end verification.)

---

### Task 4: README refresh + full-repo verification — subagent "readme-verify" (starts after Tasks 1–3)

**Files:**
- Modify: `README.md`
- Allowed: trivial compile/test fixes anywhere **only if verification surfaces them** (nothing else).

- [ ] **Step 1: Regenerate the Project Structure tree** — glob the actual repo (excluding `node_modules`, `.next`, `.git`) and update the `## 📁 Project Structure` block so every current file/dir is listed, including at least: `docs/superpowers/plans/2026-12-03-continent-ai-factors.md`, `lib/api/_shared/__tests__/regions.test.mjs`, `lib/api/handlers/__tests__/regionalFactors.test.mjs`, plus any files Tasks 1–3 added. Remove entries that no longer exist.

- [ ] **Step 2: Update feature documentation in README.md**
  - `## ✨ Features` — extend the "Regional Intelligence" bullet (or add a bullet): per-continent AI Factors — TinyFish geo-targeted search (`location` + region-tailored `purpose` + region-relevant domains), continent-relevance filtering of candidate URLs (`isContinentRelevant` / `REGION_SEARCH_META`), Kilo Gateway reasons derived only from those continent-relevant URLs, **at most 8 dynamic reasons per continent** (server cap via `toFactorsPayload` + display cap in `RegionalEvaluation`).
  - `## ⚙️ Factor Curation Pipeline` — document the new regional search parameters and relevance filter step, and the ≤8 cap.
  - `## 🛠️ Tech Stack` — add: TinyFish Search API geo-targeting (`location`, `purpose`, `include_domains`, `recency_minutes`) and the region search metadata module.
  - `### Tests` block — add the two new commands:
    `npx tsx --test lib/api/_shared/__tests__/regions.test.mjs`
    `npx tsx --test lib/api/handlers/__tests__/regionalFactors.test.mjs`
  - API endpoints table row for `/api/regional-factors?region=` — mention "≤8 continent-relevant curated factors".

- [ ] **Step 3: Run the full verification suite** (each command ≤ 210 s; use background + tail if needed):
  1. `npm run typecheck` → must PASS
  2. All tests:
     - `npx tsx --test src/lib/__tests__/correlation.test.mjs`
     - `npx tsx --test lib/api/handlers/__tests__/language.test.mjs`
     - `npx tsx --test lib/api/handlers/__tests__/forecast.test.mjs`
     - `npx tsx --test lib/api/handlers/__tests__/alerts.test.mjs`
     - `npx tsx --test lib/api/_shared/__tests__/regions.test.mjs`
     - `npx tsx --test lib/api/handlers/__tests__/regionalFactors.test.mjs`
  3. `npm run build` → must PASS
- [ ] **Step 4: Fix any doc-side drift found; if a code fix is needed and is trivial (type error, test assertion), make it and re-run the affected command. If anything non-trivial fails, report it back with the exact error instead of improvising.**
- [ ] **Step 5: Report** — final message must list: commands run + pass/fail, files changed, and any residual risk. Do NOT commit.

---

## Coordinator follow-up (main agent, after all 4 tasks)

1. Re-run typecheck + all 6 test files + build as a final integration check.
2. Update README if any file drifted after Task 4.
3. Commit all changes on `kilo/modular-band-zei` and push to the remote repo.
