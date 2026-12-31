/**
 * Pure configuration and capability helpers for the festive theme layer
 * (Chinese New Year / Christmas). No DOM is touched at module import time.
 */

export type FestiveTheme = "cny" | "christmas";

export interface FestiveMeta {
  id: FestiveTheme;
  label: string;
  accent: string;
  accent2: string;
  accent3: string;
  bg: string;
  /** Warm/cool glow used for lights and particle highlights. */
  glow: string;
  /** Decorative scene pieces, also useful for labels/legends. */
  ornamentLabels: readonly string[];
}

export const THEME_META: Record<FestiveTheme, FestiveMeta> = {
  cny: {
    id: "cny",
    label: "Chinese New Year",
    accent: "#f3c05a",
    accent2: "#e11d48",
    accent3: "#ffd98a",
    bg: "#1a0505",
    glow: "#ff8a3d",
    ornamentLabels: ["Lantern", "Gold coin", "Red envelope", "Firework"],
  },
  christmas: {
    id: "christmas",
    label: "Christmas",
    accent: "#eaf7f1",
    accent2: "#2f9e6e",
    accent3: "#e05252",
    bg: "#04140f",
    glow: "#9ee6c4",
    ornamentLabels: ["Pine", "Star", "Ornament", "Gift"],
  },
};

export const PARTICLE_COUNTS = {
  desktop: { webgl: 90, canvas2d: 60 },
  mobile: { webgl: 50, canvas2d: 32 },
  calm: { desktop: 24, mobile: 16 },
} as const;

export const DPR_CAPS = {
  webgl: 1.5,
  canvas2d: 1,
} as const;

export function isFestiveMode(mode: string): mode is FestiveTheme {
  return mode === "cny" || mode === "christmas";
}

/** Safe WebGL capability probe; releases the test context immediately. */
export function supportsWebGL(): boolean {
  if (typeof window === "undefined" || typeof document === "undefined") return false;
  try {
    const canvas = document.createElement("canvas");
    const gl: WebGLRenderingContext | WebGL2RenderingContext | null =
      canvas.getContext("webgl2") ?? canvas.getContext("webgl");
    if (!gl) return false;
    const lose = gl.getExtension("WEBGL_lose_context");
    lose?.loseContext();
    return true;
  } catch {
    return false;
  }
}

export function prefersReducedMotion(): boolean {
  if (typeof window === "undefined" || typeof window.matchMedia !== "function") return false;
  try {
    return window.matchMedia("(prefers-reduced-motion: reduce)").matches;
  } catch {
    return false;
  }
}

export function isMobileViewport(): boolean {
  if (typeof window === "undefined" || typeof window.matchMedia !== "function") return false;
  try {
    return window.matchMedia("(max-width: 767px)").matches;
  } catch {
    return false;
  }
}

export interface FestiveQualityOptions {
  webgl: boolean;
  reducedMotion: boolean;
  mobile: boolean;
}

export interface FestiveQuality {
  mode: "webgl" | "canvas2d" | "calm";
  particleCount: number;
  dprCap: number;
}

/**
 * Pick the cheapest rendering path that still looks intentional:
 * reduced motion → calm mode (opacity-only twinkle, no spatial motion),
 * WebGL → three scene, otherwise 2D canvas.
 */
export function resolveFestiveQuality({
  webgl,
  reducedMotion,
  mobile,
}: FestiveQualityOptions): FestiveQuality {
  if (reducedMotion) {
    return {
      mode: "calm",
      particleCount: mobile ? PARTICLE_COUNTS.calm.mobile : PARTICLE_COUNTS.calm.desktop,
      dprCap: 1,
    };
  }
  if (webgl) {
    return {
      mode: "webgl",
      particleCount: mobile ? PARTICLE_COUNTS.mobile.webgl : PARTICLE_COUNTS.desktop.webgl,
      dprCap: DPR_CAPS.webgl,
    };
  }
  return {
    mode: "canvas2d",
    particleCount: mobile ? PARTICLE_COUNTS.mobile.canvas2d : PARTICLE_COUNTS.desktop.canvas2d,
    dprCap: DPR_CAPS.canvas2d,
  };
}

/** Small deterministic PRNG (mulberry32) so fallback particles are stable. */
export function createSeededRandom(seed: number): () => number {
  let state = seed >>> 0;
  return () => {
    state = (state + 0x6d2b79f5) >>> 0;
    let t = state;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}
