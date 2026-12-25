/**
 * Self-hosted type system (Signal Horizon — see `app/fonts.css` and
 * `.github/skills/SKILL.md`). Every option maps onto the four
 * Fontsource variable families shipped with the app; there is no
 * runtime font CDN. Legacy stored keys (e.g. "inter", "space-grotesk")
 * fall back to the default via `getFont()`.
 */
export interface FontOption {
  key: string;
  name: string;
  /** Stack used for the settings preview line. */
  family: string;
  /** Applied to `--font-sans` (body/UI text). */
  sans: string;
  /** Applied to `--font-display` (headlines). */
  display: string;
}

const GEIST =
  '"Geist Variable", ui-sans-serif, system-ui, -apple-system, "Segoe UI", Roboto, "Helvetica Neue", Arial, sans-serif';
const BRICOLAGE =
  '"Bricolage Grotesque Variable", "Helvetica Now Display", ui-sans-serif, system-ui, sans-serif';
const GEIST_MONO =
  '"Geist Mono Variable", ui-monospace, "SFMono-Regular", "Cascadia Mono", Menlo, Consolas, monospace';
const INSTRUMENT_SERIF = '"Instrument Serif", "Iowan Old Style", "Times New Roman", serif';

export const FONTS: FontOption[] = [
  {
    key: "signal-geist",
    name: "Signal Geist",
    family: GEIST,
    sans: GEIST,
    display: BRICOLAGE,
  },
  {
    key: "bricolage-display",
    name: "Bricolage Display",
    family: BRICOLAGE,
    sans: BRICOLAGE,
    display: BRICOLAGE,
  },
  {
    key: "geist-mono",
    name: "Geist Mono",
    family: GEIST_MONO,
    sans: GEIST_MONO,
    display: BRICOLAGE,
  },
  {
    key: "instrument-serif",
    name: "Instrument Serif",
    family: INSTRUMENT_SERIF,
    sans: INSTRUMENT_SERIF,
    display: BRICOLAGE,
  },
];

export const DEFAULT_FONT_KEY = "signal-geist";

export function getFont(key: string): FontOption {
  return FONTS.find((f) => f.key === key) ?? FONTS[0];
}
