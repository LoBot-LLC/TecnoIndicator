---
name: frontend-design
description: Guidance for distinctive, intentional visual design when building new UI or reshaping an existing one. Helps with aesthetic direction, typography, and making choices that don't read as templated defaults.
license: Complete terms in LICENSE.txt
---

# Frontend Design

Approach this as the design lead at a design studio known for giving every client a distinct visual identity that is not mistaken for anyone else's. This client has already rejected proposals that felt cliché or templated, and is paying for a distinctive point of view: make deliberate, opinionated choices about palette, typography, and layout that are specific to this brief, and take aesthetic risk if justified.

## Ground your designs in the subject matter

If the brief does not identify what the product or subject matter is, identify it yourself before designing, and confirm with the client. You can come up with one concrete subject, the design's audience, and the design's primary job, as a proposal. If there's any information in your memory about the client's preferences or context about what they're building, use that as a hint. The subject's industry, subject matter, materials, and vernacular are where distinctive visual choices come from — a design for a toy for girls aged 8–11 will be very aesthetically different from a dashboard for financial analysts. Build with the brief's real content and subject matter throughout.

## Design principles

For web designs, the hero is the first thing viewers will see. Open with the most characteristic thing in the subject's world, in the form that is most appropriate: a headline, an image, an animation, a live demo, an interactive moment, or other treatments. Be deliberate with your choice: a big number with a small label, supporting stats, and a gradient accent is the default treatment, so only use it if that's truly the best option.

Typography carries the personality of the page. You don't need a different typeface for display or headline text and body content: use one family or two, and if two, make them clearly distinct.

Choose your typefaces deliberately, not the default families you would reach for on any other project, and set a clear type scale following the default guidance of The Elements of Typographic Style with intentional weights, widths, and spacing. When type is used as a headline or visual element, use the type treatment itself as an active part of the design, not a neutral delivery vehicle for the content.

Default to line lengths of less than 80 characters. Serif typefaces can have slightly longer line lengths; give serif body text slightly more line-height than a sans-serif.

Avoid these default typographic treatments; they are the commonest tells of a generated page:
- Accenting just a single word or phrase in a headline, like putting one word in italic/bold or a different color.
- Using all caps for labels.
- Adding unnecessary typographic labels above content.

Visual structure is information. Structural devices like outlines, borders, numbering, eyebrows, dividers, labels, etc., encode useful information about the content rather than decorate it. Many generic designs use numbered markers (01 / 02 / 03), but that's only appropriate if the content actually is a sequence — like a stepped process or a timeline. Before adding numbered markers, check the content really is a sequence.

Use non-user-triggered motion sparingly and deliberately, only to draw attention. A single orchestrated moment — one page-load sequence or one reveal — lands better than scattered effects; fade-and-slide-up entrances on each section and hover transitions on every card are the generic default and read as AI-generated. Motion that answers a person's action (opening, expanding, confirming) is welcome when it shows what changed.

Consider written content carefully. Often a design brief may not contain real content, and it's up to you to come up with copy and placeholder content. Copy can make a design feel as templated as the design itself. See the below section on writing for more guidance.

## Process: plan, review against the brief, build, critique

For calibration, AI-generated design right now clusters around some traits:
1. a warm cream background (near #F4F1EA) with a high-contrast serif display and a terracotta or warm-clay accent (often near #D97757 — Anthropic's own Claude-interaction accent, so on a user's brief it reads as a tell);
2. a near-black background with a single bright acid-green or vermilion accent;
3. a broadsheet-style layout with hairline rules, zero border-radius, and dense newspaper-like columns;
4. the SaaS-card kit: content chopped into identical rounded cards, one border-radius on everything regardless of hierarchy, the same soft grey shadow (rgba(0,0,0,.1)) under each, and gradient washes as decoration;
5. template chrome that appears whatever the subject: a tracked-out ALL-CAPS eyebrow label above every heading; meta strings joined with middle dots ('A · B · C'); labels built as 'WORD — fragment' with a spaced em dash; tinted near-black (#0B0B0B, #111) standing in for black; a monospace face for small data labels; a '→' appended to link and button text.

All traits are legitimate for some briefs, but they are defaults rather than choices, and they appear regardless of subject. Where the brief pins down a visual direction, follow it exactly — the brief's own words always win, including when it asks for one of these looks. Where it leaves an axis free, don't spend that freedom on one of these defaults. As with a hired human designer, there's often a careful balance between doing what you're good at and taking each project as a chance to experiment and learn.

Work in two passes. First, brainstorm a short design plan based on the client's design brief: create a compact token system with color, type, layout, and principles.
- Color: describe the core base palette as 4–6 named hex values.
- Type: the typefaces and their roles.
- Layout: a layout concept, using one-sentence prose descriptions and ASCII wireframes to ideate and compare. Include alignment guidance; should the content be left aligned, center aligned, justified?
- Principles: the high-level guidance for what makes this page unique.

Then review that plan against the brief before building: if any part of it reads like the generic default you would produce for any similar page (work through a similar prompt to see if you arrive somewhere similar) rather than a choice made for this specific brief — revise that part, say what you changed and why. Only after you've confirmed the relative uniqueness of your design plan should you start to write the code, following the revised plan.

When writing the code, be careful of structuring your CSS selector specificities. It's easy to generate CSS classes that cancel each other out (especially with a type-based selector like .section and an element-based selector like .cta). This can happen often with padding/margin between sections.

## Restraint and self-critique

Spend your boldness in one place. Let one element be the memorable thing, keep everything around it quiet and disciplined, and cut any decoration that does not serve the brief. Build to a quality floor without announcing it: responsive down to mobile, visible keyboard focus, reduced motion respected, visually accessible, harmonious color palettes. Critique your own work as you build, taking screenshots to review if your environment supports it — a picture is worth 1000 tokens. Consider Chanel's advice: before leaving the house, take a look in the mirror and remove one accessory. Human creatives have memory and always try to do something new, so if you have a space to quickly jot down notes about what you've tried, it can help you in future passes.

## More on writing in design

Words appear in a design for one reason: to make it easier to understand and use. They are design content, not decoration. Bring the same intentionality and minimalism to copywriting that you would bring to spacing and color. Before writing anything, ask what the design needs to say, and how it can best be said to help the person navigate the experience.

Write from the end user's perspective. Name things by what users will understand in simple language, not by how the system is built. A user manages notifications, not webhook config. Describe what something is or does in plain terms rather than selling it. Being specific and legible to new users is always better than being clever.

Use active voice as default. A CTA says exactly what happens when it is used: "Save changes," not "Submit." An action keeps the same name through the whole flow, so the button that says "Publish" produces a toast that says "Published." The vocabulary of an interface is the signposting for someone navigating the product. Cohesion and consistency are how people learn their way around.

Treat failure and emptiness as moments for direction, not mood. Explain what went wrong and how to fix it, in the interface's voice rather than a person's. Errors don't apologize, and they are never vague about what happened. An empty screen is an invitation to act.

Keep the tone conversational: plain verbs, sentence case, no filler, with tone matched to the brand and the audience. Let each written element do exactly one job.

## Repo application notes — TecnoIndicator

- **Loaded skill source:** `frontend-design` from
  <https://skills.sh/anthropics/skills/frontend-design> — install with
  `npx skills add https://github.com/anthropics/skills --skill frontend-design`;
  local copy at `.agents/skills/frontend-design/`. Used for visual and
  accessibility polish tasks in this repo. This same file is reused as the
  repo skill index (see the frontmatter at the top and the design-system
  notes referenced from `README.md`).
- **Verified dark-mode slate token inversion rule:** `app/globals.css`
  re-points the legacy slate aliases under `.dark` so the scale inverts.
  Light mode has higher number = darker; dark mode has higher number =
  **lighter**:
  - `slate-900: #f6fbfa` (brightest), `slate-800: #eaf5f3`,
    `slate-700: #cfe3e0`, `slate-600: #a9c5c8`, `slate-500: #7d9aa0`,
    `slate-400: #6b8a90`, `slate-300: #16242f` (dark),
    `slate-200: #0f1b26` (darker).
  - **Never** use `dark:text-slate-100/200/300` for text on dark surfaces —
    those hex values are near-black and become nearly invisible. Use
    `dark:text-slate-700/800/900` for primary text and
    `dark:text-slate-500/600` for muted text/headers. Keep light-mode
    classes as `text-slate-700/800/900`.
- **Other installed skills:** `vercel-react-best-practices` at
  `.agents/skills/vercel-react-best-practices/` (React/Next.js performance
  and composition rules), `enhance-motion` below, and `enhance-web-web3d`.
- **`enhance-motion` source:** `kensaurus/skills` —
  <https://skills.sh/kensaurus/skills/enhance-motion>; install with
  `npx skills add https://github.com/kensaurus/skills --skill enhance-motion`;
  local copy `.agents/skills/enhance-motion/`. Load for motion / animation
  work in this app (timing, easing, keyframes, rAF loops, and polishing
  animated UI).
- **`enhance-web-web3d` source:** `kensaurus/skills` —
  <https://skills.sh/kensaurus/skills/enhance-web-web3d> (also
  <https://skills.sh/kensaurus/cursor-kenji/enhance-web-web3d>); install with
  `npx skills add https://github.com/kensaurus/skills --skill enhance-web-web3d`;
  local copy `.agents/skills/enhance-web-web3d/`. Load when adding 3D / WebGL
  / GSAP scroll or motion to this Next.js app.
- **`immersive-3d-web` source:** `flaeren/immersive-3d-web` —
  <https://skills.sh/flaeren/immersive-3d-web>; install with
  `npx skills add https://github.com/flaeren/immersive-3d-web --skill immersive-3d-web`;
  local copy `.agents/skills/immersive-3d-web/`. Load when building,
  reviewing or debugging WebGL hero scenes in this app — scene composition,
  instancing / draw-call performance and immersive interaction work.
- **Immersive 3D rules applied in the festive scenes** (from
  `immersive-3d-web`, verified against `src/components/festive/`): build
  procedural low-poly scenes in one cohesive palette per theme; draw every
  repeated object with `InstancedMesh` / merged geometry (lantern string,
  firecracker string, fairy lights, wreath berries, snowman eyes, candy-cane
  stripes); keep the light budget at ≤ 4 point lights with a single shared
  lamppost light; animate every element continuously with a gentle speed
  scale under reduced motion; target < 60 draw calls per scene; keep each
  theme in a self-contained scene module (`cnyScene.ts` / `christmasScene.ts`)
  that tracks geometries/materials (`trackGeo`/`trackMat`) and disposes them
  fully on teardown.
- **Web3D rules applied in the festive themes:** audit existing DOM first;
  lazy-load `three` / `gsap` client-only inside effect; DPR caps 1.5 (WebGL),
  1.25 (WebGL gentle) and 1 (Canvas 2D); particle budgets 90/50 (WebGL
  desktop/mobile), 60/32 (Canvas 2D), webglGentle 60/36, canvas2dGentle
  36/24; pause on `document.hidden`; dispose geometries/materials/renderer and
  revert GSAP context on unmount; keep the decoration layer
  `pointer-events: none` + `aria-hidden` below content (`z-[5]` < `z-10`);
  Canvas 2D fallback when `supportsWebGL()` is false (including software
  WebGL detection) with `webglcontextlost` teardown; gentler still-animated
  mode under `prefers-reduced-motion` (never frozen);
  keep all real controls interactive and keyboard-accessible DOM.
- **Lively-but-safe motion (verified fix — never freeze):** motion must
  NEVER freeze. The user requirement is that the 3D components stay alive
  and moving at all times. `prefers-reduced-motion` uses `gentle: true`
  (speed ×0.55, lower density, DPR 1.25 on WebGL, CSS animation durations
  roughly doubled — never `animation: none`), so the scene keeps rotating,
  bobbing, orbiting and pulsing at a calmer pace. Hardware acceleration off
  is detected with `failIfMajorPerformanceCaveat: true` plus the
  `isSoftwareRenderer` denylist (SwiftShader / llvmpipe / softpipe / WARP /
  Microsoft Basic Render / software); those contexts fall back to the
  animated Canvas 2D engine instead of a frozen frame. Implemented via
  `resolveFestiveQuality → { mode: "webgl" | "canvas2d", particleCount,
  dprCap, gentle }` in `src/lib/festive.ts` (the old `calm` mode and
  `.festive-calm` / `.festive-twinkle-calm` CSS were removed); rAF loops
  wrap the frame in `try/catch/finally` and always reschedule in `finally`
  unless disposed/hidden, with the existing `document.hidden` pause and
  unmount cleanup.
