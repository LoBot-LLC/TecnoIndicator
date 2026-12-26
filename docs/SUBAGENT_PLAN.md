# Subagent Plan — Signal Horizon UI/Font Redesign (Foundation)

> Foundation document for every task in this redesign. No workstream edits
> outside its ownership without re-reading this plan and the skill in
> `.github/skills/SKILL.md`. Target visual system: `LoBot-LLC/homepage`
> ("Signal Horizon"), verified by websearch + webfetch of that repo's
> `README.md`, `package.json`, `src/app/layout.tsx`, `src/app/fonts.css`
> and `src/app/globals.css`.

## Hard rules (all agents)

1. **Max 2 agents concurrently, 4 agents total.** Force-shut any excess.
   Sequence below never runs more than two workstreams at once.
2. **Skill obligation:** every agent reads `.github/skills/SKILL.md` first
   and applies its verified rules (self-hosted fonts, reading-layer
   scrims, `.text-gradient` longhands, glass alpha floors).
3. **Preserve functionality.** API routes, hooks, contexts' logic, i18n
   keys, data flow in `app/page.tsx` and `app/region/[regionId]/page.tsx`
   are out of scope except where a workstream explicitly owns them.
   No new i18n keys; reuse existing dictionary entries.
4. **No Google Fonts CDN.** Fonts are self-hosted via Fontsource variable
   packages (homepage `fonts.css`). `fonts.googleapis.com` must not appear
   in `app/`, `src/` or built HTML links.
5. **Test before remote.** `pnpm typecheck`, `pnpm test`, `pnpm test:e2e`
   (where runnable) and `pnpm build` must pass before any push.
6. **Never a local-only commit as the finish line** — changes are left for
   the remote branch push from the session branch
   `arena/f2c058b1-lobot-tecnoindicator` (Arena patch capture). Do not
   switch branches.

## Workstreams (4 agents, ≤2 concurrent)

### Agent 1 — Font + Token Foundation (runs FIRST, alone)
- Owns: `app/fonts.css` (new), `app/globals.css`, `app/layout.tsx`,
  `src/lib/fonts.ts`, `src/context/FontContext.tsx`.
- Deliver: Bricolage Grotesque Variable (display, `opsz.css`), Geist
  Variable (sans), Geist Mono Variable (labels/mono), Instrument Serif
  400 + italic (accent). Deps: `@fontsource-variable/*`,
  `@fontsource/instrument-serif`.
- Tokens: homepage `--theme` brand scale (`#2dd4bf` family), ink/mist,
  `--page/--page-2/--page-rgb/--ink/--ink-soft/--ink-mute/--edge/
  --edge-strong/--surface/--surface-2/--glow/--select`, light + `.dark`.
  Legacy utility names (`bg-base`, `bg-panel`, `border-line`,
  `text-slate-*`, `text-oil/elec/water`) are **re-pointed** to the new
  palette so every existing component re-skins without logic changes.
- Font picker: options map to the self-hosted system families only
  (Signal Geist / Bricolage Display / Instrument Serif / Geist Mono);
  no runtime CDN loading. Stored legacy keys migrate to default.
- Acceptance: `typecheck` passes; grep finds no `Inter`, `Space Grotesk`
  or `googleapis` in `app/`+`src/`; fonts render offline from
  `node_modules`.

### Agent 2 — Component Restyle (after A1; may run alongside A3-prep)
- Owns: `src/components/Navbar.tsx`, `Hero.tsx`, `Footer.tsx`,
  `Logo.tsx`, `Ticker.tsx`, and section components'
  headings/cards (`AboutSection`, `AlertsPanel`, `CorrelationSection`,
  `FactorsSection`, `ForecastTool`, `MarketIndexStrip`,
  `RegionalEvaluation`, `SolutionsSection`) — presentation classes only.
- Deliver: homepage language everywhere — `.glass`/`.glass-soft`
  surfaces, `.eyebrow` mono labels with hairline rule, `font-display`
  Bricolage headlines with one `.serif-accent` italic word,
  `.text-gradient` accent (longhands only), pill/radius rhythm,
  `reading-sheet`/`reading-text` where copy sits on atmosphere.
- Acceptance: no component logic/i18n-key changes; `typecheck` passes;
  headings use Bricolage, labels Geist Mono, numerals tabular.

### Agent 3 — Atmosphere + Motion Craft (after A1; ≤2 with A2)
- Owns: atmosphere layers in `app/layout.tsx` + `app/page.tsx` shell,
  `src/components/Reveal.tsx`, new `src/components/fx/` primitives if
  needed (cursor/smooth-scroll evaluated, not assumed), reduced-motion
  and `prefers-contrast` handling in `globals.css`.
- Deliver: fixed `.atmosphere` radial wash (teal/signal/emerald),
  under-content `.grain` + `.vignette` (never over headlines), a
  `.reading-layer` scrim stack (`__base`/`__column`/`__edge`) between
  atmosphere and content, expo reveal motion (`--ease-out-expo`),
  marquee/reveal/flash retained. **No WebGL/three dependency** — this
  app is a data dashboard; the homepage's CSS/DOM "lite" readability
  architecture is ported, its 3D world engine is not (documented
  deviation, see README).
- Acceptance: layer order atmosphere(0) → reading-layer(2) →
  vignette/grain(1–2) → main(10) → navbar(50); reduced-motion disables
  non-essential animation; contrast of `--ink-mute` ≥4.5:1 both themes.

### Agent 4 — Docs + Verification (LAST, alone)
- Owns: `README.md`, `.github/skills/SKILL.md`, this plan,
  `scripts/readability.test.mjs`-style guard if added.
- Deliver: README rewritten with latest tech stack + full file/dir
  structure; SKILL.md documenting every verified fix; full verification
  run (install, typecheck, unit tests, e2e tests, production build,
  grep audits for forbidden fonts/CDN, readability-token sync check).
- Acceptance: all checks green on a clean `pnpm install`; README stack
  matches `package.json` exactly; no local commit left as finish line.

## Dependency graph

```
A1 (fonts/tokens) ──► A2 (components) ──┐
                  └─► A3 (atmosphere) ──┴─► A4 (docs/verify)
```

A2 and A3 may overlap only after A1 lands; A4 starts only after A2+A3.

## Hotfix amendment — hero badge overlap (2026-12-25, follow-up)

Bug: the snapshot card's "Model runs 100% in-browser · Americas →
Oceania" pill (`absolute -bottom-3`) overlapped the Water commodity row.

| Order | Agent | Scope | Acceptance |
| --- | --- | --- | --- |
| 0 | Research | Websearch + webfetch Tailwind position semantics; read `.github/skills/SKILL.md` | Root cause confirmed: absolute = out of flow, siblings paint underneath |
| 1 | A1 Layout fix | `src/components/Hero.tsx` only — pill moved in-flow below rows (`mt-4`) | No `-bottom-*` badge remains (`grep` audit); no logic/i18n changes |
| 2 | A2 Verify | Typecheck, unit tests, readability guard, production build, served-HTML smoke test | All green; home + `/api/health` 200 |
| 3 | A3 Docs | This plan, `SKILL.md` §7 verified-fix log, `README.md` design note | Fix documented; stack/structure re-verified (unchanged) |

Same hard rules apply: ≤2 agents concurrent (this hotfix ran sequentially),
skill-first, functionality preserved, no local commit as the finish line.

## Hotfix amendment 2 — export dropdown overlay (2026-12-25, follow-up)

Bug: the navbar Export dropdown (PNG/CSV/MD) floated over page content,
competing for screen space and convoluting the header/hero UI.

| Order | Agent | Scope | Acceptance |
| --- | --- | --- | --- |
| 0 | Research | Websearch + webfetch APG disclosure pattern; read `.github/skills/SKILL.md` | Pattern chosen: non-modal disclosure, in-flow reveal, Escape returns focus |
| 1 | A1 Navbar rework | `src/components/Navbar.tsx` — remove absolute dropdown; toggle gains `aria-expanded`/`aria-controls`/focus-return; compact pill actions | No `absolute right-0` menu remains; export events unchanged |
| 2 | A2 Motion | `app/globals.css` — `.export-bar-in` keyframe + reduced-motion exclusion | Entrance uses `--ease-out-expo`; disabled under reduced motion |
| 3 | A3 Verify + docs | Typecheck, unit tests, readability guard, build, served-HTML smoke; `SKILL.md` §7, this plan, `README.md` note | All green; stack/structure re-verified (unchanged) |

Same hard rules apply: ≤2 agents concurrent (ran sequentially), skill-first,
functionality preserved, no local commit as the finish line.

## Hotfix amendment 4 — export dropdown convolution (2026-12-25, follow-up)

Bug (repeat report): even the anchored dropdown competes for screen
space and convolutes the UI. Format stays an anchored dropdown per
amendment 3; the fix is footprint + dismissal.

| Order | Agent | Scope | Acceptance |
| --- | --- | --- | --- |
| 0 | Research | Websearch + webfetch MDN Popover/light-dismiss + UX guidance on mouse-leave | Mouse-leave auto-close rejected (interruptive); deliberate dismissal only |
| 1 | A1 Navbar compact | `src/components/Navbar.tsx` — menu w-56→w-48, mt-2→mt-1.5, rounded-2xl/shadow-2xl→rounded-xl/shadow-lg, items py-2.5/text-sm→py-2/text-[13px] nowrap; close on scroll + on blur-out of wrapper | Menu ~105px tall; all locales fit unwrapped |
| 2 | A2 Verify | Typecheck, unit tests, readability guard, build, served-HTML smoke | All green; `mt-1.5 w-48 … shadow-lg` in built chunk |
| 3 | A3 Docs | `SKILL.md` §7 amendment, this plan, `README.md` bullet | Verified values recorded; stack/structure unchanged |

Same hard rules apply: ≤2 agents concurrent (ran sequentially), skill-first,
functionality preserved, no local commit as the finish line.

## Hotfix amendment 5 — export format: in-flow bar (2026-12-25, follow-up)

Latest product direction supersedes amendments 3–4: use the in-flow bar.
Any anchored dropdown still overlays the hero and competes for space.

| Order | Agent | Scope | Acceptance |
| --- | --- | --- | --- |
| 0 | Research | Websearch + webfetch APG disclosure (in-flow panel variant); read `.github/skills/SKILL.md` | Disclosure semantics retained (`aria-expanded`/`aria-controls`, Escape returns focus) |
| 1 | A1 Navbar rework | `src/components/Navbar.tsx` — remove anchored dropdown + scroll-close; standalone toggle + in-flow `#export-actions` bar with compact pills; tab-out closes via header `onBlur` | No `export-menu`/`absolute right-0` remains; export events unchanged |
| 2 | A2 Motion | `app/globals.css` — `.export-bar-in` replaces `.export-menu-in`; reduced-motion list updated | Expo entrance; disabled under reduced motion |
| 3 | A3 Verify + docs | Typecheck, unit tests, readability guard, build, served-HTML smoke; `SKILL.md` §7 correction 2, this plan, `README.md` bullet | All green; stack/structure re-verified (unchanged) |

Same hard rules apply: ≤2 agents concurrent (ran sequentially), skill-first,
functionality preserved, no local commit as the finish line.

## Hotfix amendment 3 — export format correction (2026-12-25, follow-up)

Product correction: amendment 2's in-flow header bar is the wrong format.
The PNG/CSV/MD options must be a dropdown attached to the Export button.

| Order | Agent | Scope | Acceptance |
| --- | --- | --- | --- |
| 0 | Research | Websearch + webfetch APG menu-button pattern; read `.github/skills/SKILL.md` | Anchored menu-button semantics; Escape returns focus |
| 1 | A1 Navbar rework | `src/components/Navbar.tsx` — remove in-flow bar; `relative` wrapper + `absolute right-0 top-full` glass dropdown (`#export-menu`, w-56, compact items) | No `export-actions` remains; toggle keeps `aria-expanded`/`aria-controls` + focus-return |
| 2 | A2 Motion | `app/globals.css` — `.export-menu-in` (fade/slide/scale from top-right) replaces `.export-bar-in`; reduced-motion exclusion updated | Entrance uses `--ease-out-expo`; disabled under reduced motion |
| 3 | A3 Verify + docs | Typecheck, unit tests, readability guard, build, served-HTML smoke; `SKILL.md` §7 correction, this plan, `README.md` note | All green; stack/structure re-verified (unchanged) |

Same hard rules apply: ≤2 agents concurrent (ran sequentially), skill-first,
functionality preserved, no local commit as the finish line.
