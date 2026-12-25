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
