/**
 * Self-hosted type system (Signal Horizon — see `app/fonts.css` and
 * `.agents/skills/SKILL.md`). Every option maps onto one of the nine
 * Fontsource families shipped with the app; there is no runtime font
 * CDN. Legacy stored keys (e.g. "inter", "space-grotesk") fall back
 * to the default via `getFont()`.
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
const LITERATA =
  '"Literata Variable", ui-serif, system-serif, "Iowan Old Style", "Times New Roman", serif';
const MONA_SANS =
  '"Mona Sans Variable", ui-sans-serif, system-ui, -apple-system, "Segoe UI", Roboto, "Helvetica Neue", Arial, sans-serif';
const ROBOTO_FLEX =
  '"Roboto Flex Variable", ui-sans-serif, system-ui, -apple-system, "Segoe UI", Roboto, "Helvetica Neue", Arial, sans-serif';
const SOMETYPE_MONO =
  '"Sometype Mono", ui-monospace, "SFMono-Regular", "Cascadia Mono", Menlo, Consolas, monospace';
const LIBRE_FRANKLIN =
  '"Libre Franklin Variable", ui-sans-serif, system-ui, -apple-system, "Segoe UI", Roboto, "Helvetica Neue", Arial, sans-serif';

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
  {
    key: "literata",
    name: "Literata",
    family: LITERATA,
    sans: GEIST,
    display: LITERATA,
  },
  {
    key: "mona-sans",
    name: "Mona Sans",
    family: MONA_SANS,
    sans: MONA_SANS,
    display: MONA_SANS,
  },
  {
    key: "roboto-flex",
    name: "Roboto Flex",
    family: ROBOTO_FLEX,
    sans: ROBOTO_FLEX,
    display: ROBOTO_FLEX,
  },
  {
    key: "sometype-mono",
    name: "Sometype Mono",
    family: SOMETYPE_MONO,
    sans: SOMETYPE_MONO,
    display: BRICOLAGE,
  },
  {
    key: "libre-franklin",
    name: "Libre Franklin",
    family: LIBRE_FRANKLIN,
    sans: LIBRE_FRANKLIN,
    display: LIBRE_FRANKLIN,
  },
];

export const DEFAULT_FONT_KEY = "signal-geist";

export function getFont(key: string): FontOption {
  return FONTS.find((f) => f.key === key) ?? FONTS[0];
}
