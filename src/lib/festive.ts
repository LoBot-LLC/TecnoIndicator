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
  webgl: { desktop: 90, mobile: 50 },
  canvas2d: { desktop: 60, mobile: 32 },
  webglGentle: { desktop: 60, mobile: 36 },
  canvas2dGentle: { desktop: 36, mobile: 24 },
} as const;

export const DPR_CAPS = {
  webgl: 1.5,
  canvas2d: 1,
  webglGentle: 1.25,
} as const;

export function isFestiveMode(mode: string): mode is FestiveTheme {
  return mode === "cny" || mode === "christmas";
}

/** True when a WebGL renderer string indicates software rasterization. */
export function isSoftwareRenderer(renderer: string): boolean {
  return /swiftshader|llvmpipe|softpipe|software|basic render|microsoft basic|warp|offscreen|angle \(google, vulkan/i.test(
    renderer,
  );
}

/**
 * Hardware-accelerated WebGL capability probe. Rejects contexts that fall back
 * to software renderers (SwiftShader/llvmpipe/WARP) and releases the probe
 * context immediately.
 */
export function supportsWebGL(): boolean {
  if (typeof window === "undefined" || typeof document === "undefined") return false;
  try {
    const canvas = document.createElement("canvas");
    const opts: WebGLContextAttributes = { failIfMajorPerformanceCaveat: true };
    const gl: WebGLRenderingContext | WebGL2RenderingContext | null =
      canvas.getContext("webgl2", opts) ?? canvas.getContext("webgl", opts);
    if (!gl) return false;

    let renderer = "";
    try {
      const info = gl.getExtension("WEBGL_debug_renderer_info");
      renderer = String(
        info
          ? gl.getParameter(info.UNMASKED_RENDERER_WEBGL)
          : gl.getParameter(gl.RENDERER),
      );
    } catch {
      renderer = "";
    }

    const lose = gl.getExtension("WEBGL_lose_context");
    if (isSoftwareRenderer(renderer)) {
      lose?.loseContext();
      return false;
    }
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
  mode: "webgl" | "canvas2d";
  particleCount: number;
  dprCap: number;
  gentle: boolean;
}

/**
 * Pick the cheapest rendering path that still looks intentional. Motion ALWAYS
 * runs: reduced-motion users get a `gentle` mode that slows amplitudes/speeds
 * and lowers density, but never freezes the scene. WebGL → three scene,
 * otherwise 2D canvas.
 */
export function resolveFestiveQuality({
  webgl,
  reducedMotion,
  mobile,
}: FestiveQualityOptions): FestiveQuality {
  if (webgl) {
    if (reducedMotion) {
      return {
        mode: "webgl",
        particleCount: mobile
          ? PARTICLE_COUNTS.webglGentle.mobile
          : PARTICLE_COUNTS.webglGentle.desktop,
        dprCap: DPR_CAPS.webglGentle,
        gentle: true,
      };
    }
    return {
      mode: "webgl",
      particleCount: mobile ? PARTICLE_COUNTS.webgl.mobile : PARTICLE_COUNTS.webgl.desktop,
      dprCap: DPR_CAPS.webgl,
      gentle: false,
    };
  }
  if (reducedMotion) {
    return {
      mode: "canvas2d",
      particleCount: mobile
        ? PARTICLE_COUNTS.canvas2dGentle.mobile
        : PARTICLE_COUNTS.canvas2dGentle.desktop,
      dprCap: DPR_CAPS.canvas2d,
      gentle: true,
    };
  }
  return {
    mode: "canvas2d",
    particleCount: mobile
      ? PARTICLE_COUNTS.canvas2d.mobile
      : PARTICLE_COUNTS.canvas2d.desktop,
    dprCap: DPR_CAPS.canvas2d,
    gentle: false,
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
