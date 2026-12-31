"use client";

import { useEffect, useRef, useState } from "react";
import { useTheme } from "../context/ThemeContext";
import {
  THEME_META,
  createSeededRandom,
  isFestiveMode,
  isMobileViewport,
  prefersReducedMotion,
  resolveFestiveQuality,
  supportsWebGL,
  type FestiveTheme,
} from "../lib/festive";
import { buildCnyScene, type FestiveFx as CnyFx } from "./festive/cnyScene";
import { buildChristmasScene } from "./festive/christmasScene";

type ThreeNS = typeof import("three");
type Gsap = typeof import("gsap").gsap;

interface Engine {
  destroy: () => void;
  setPointer?: (clientX: number, clientY: number) => void;
  burst?: (clientX: number, clientY: number) => void;
}

// Local shape used by createThreeEngine; structurally identical to the
// modules' FestiveFx ({ pulse, bounce }), so TS accepts passing it through.
interface Fx extends CnyFx {}

/* ------------------------------------------------------------------ *
 *  DOM decoration animations (GSAP owns lantern sway, ornament/bell
 *  twinkle and the entrance fade). CSS keyframes own only unrelated
 *  elements so no property is animated by two systems.
 * ------------------------------------------------------------------ */
function setupDomAnimations(gsap: Gsap, root: HTMLElement, gentle: boolean): { revert: () => void } {
  // Reduced motion slows the DOM animations instead of freezing them.
  const stretch = gentle ? 1.6 : 1;
  return gsap.context(() => {
    const deco = root.querySelectorAll(".festive-deco");
    if (deco.length > 0) {
      gsap.from(deco, {
        opacity: 0,
        duration: 0.9 * stretch,
        ease: "power2.out",
        stagger: 0.07 * stretch,
      });
    }

    root.querySelectorAll(".festive-lantern").forEach((el, i) => {
      gsap.to(el, {
        rotation: i % 2 === 0 ? 2.4 : -2.4,
        duration: (3.4 + (i % 4) * 0.45) * stretch,
        ease: "sine.inOut",
        repeat: -1,
        yoyo: true,
        transformOrigin: "top center",
      });
    });

    root.querySelectorAll(".festive-twinkle").forEach((el, i) => {
      // Lantern glow breathes opacity only — scaling the shape looks wrong.
      if (el.classList.contains("festive-lantern__body")) {
        gsap.to(el, {
          opacity: 0.35,
          duration: (1.1 + (i % 5) * 0.28) * stretch,
          ease: "sine.inOut",
          repeat: -1,
          yoyo: true,
          delay: (i % 7) * 0.17 * stretch,
        });
        return;
      }
      gsap.to(el, {
        opacity: 0.35,
        scale: 0.86,
        duration: (1.1 + (i % 5) * 0.28) * stretch,
        ease: "sine.inOut",
        repeat: -1,
        yoyo: true,
        delay: (i % 7) * 0.17 * stretch,
      });
    });

    root.querySelectorAll(".festive-xmas-bell").forEach((el, i) => {
      gsap.to(el, {
        rotation: i % 2 === 0 ? 5 : -5,
        duration: (2.2 + i * 0.3) * stretch,
        ease: "sine.inOut",
        repeat: -1,
        yoyo: true,
        transformOrigin: "top center",
      });
    });
  }, root);
}


interface ThreeEngineOptions {
  theme: FestiveTheme;
  canvas: HTMLCanvasElement;
  particleCount: number;
  dprCap: number;
  mobile: boolean;
  gsap: Gsap | null;
  gentle: boolean;
  onContextLost: () => void;
}

function createThreeEngine(THREE: ThreeNS, opts: ThreeEngineOptions): Engine {
  const { theme, canvas, particleCount, dprCap, mobile, gsap, gentle, onContextLost } = opts;

  const renderer = new THREE.WebGLRenderer({
    canvas,
    alpha: true,
    antialias: false,
    powerPreference: "low-power",
  });
  renderer.setClearColor(0x000000, 0);
  renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, dprCap));

  let width = Math.max(1, window.innerWidth);
  let height = Math.max(1, window.innerHeight);
  renderer.setSize(width, height, false);

  const scene = new THREE.Scene();
  const camera = new THREE.PerspectiveCamera(42, width / height, 0.1, 60);
  camera.position.set(0, 0.2, 9.4);
  camera.lookAt(0, 0.15, 0);

  scene.add(new THREE.AmbientLight(theme === "cny" ? 0xffe2c4 : 0xdff7ee, 0.7));
  const dir = new THREE.DirectionalLight(0xffffff, 1.25);
  dir.position.set(3.5, 5.5, 6);
  scene.add(dir);

  const fx: Fx = { pulse: 0, bounce: 0 };
  const built =
    theme === "cny"
      ? buildCnyScene(THREE, gsap, particleCount, mobile, fx, gentle)
      : buildChristmasScene(THREE, gsap, particleCount, mobile, fx, gentle);
  scene.add(built.root);

  const pointer = { x: 0, y: 0, tx: 0, ty: 0 };
  let disposed = false;
  let raf = 0;
  let last = performance.now();
  let elapsed = 0;
  let warned = false;

  const frame = (now: number) => {
    raf = 0;
    if (disposed || document.hidden) return;
    try {
      const dt = Math.min(0.05, Math.max(0, (now - last) / 1000));
      last = now;
      elapsed += dt;
      const ease = Math.min(1, dt * 4.5);
      pointer.x += (pointer.tx - pointer.x) * ease;
      pointer.y += (pointer.ty - pointer.y) * ease;
      if (!gsap) {
        fx.pulse = Math.max(0, fx.pulse - dt * 3.2);
        fx.bounce = Math.max(0, fx.bounce - dt * 2.6);
      }
      built.update(dt, elapsed, pointer);
      renderer.render(scene, camera);
    } catch (error) {
      if (!warned) {
        warned = true;
        console.warn("[festive] WebGL frame failed; keeping loop alive", error);
      }
    } finally {
      if (!disposed && !document.hidden) raf = requestAnimationFrame(frame);
    }
  };

  const start = () => {
    if (disposed || raf || document.hidden) return;
    last = performance.now();
    raf = requestAnimationFrame(frame);
  };

  function onVisibility() {
    if (document.hidden) {
      if (raf) {
        cancelAnimationFrame(raf);
        raf = 0;
      }
    } else {
      start();
    }
  }

  function onResize() {
    width = Math.max(1, window.innerWidth);
    height = Math.max(1, window.innerHeight);
    camera.aspect = width / height;
    camera.updateProjectionMatrix();
    renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, dprCap));
    renderer.setSize(width, height, false);
  }

  function teardown() {
    if (disposed) return;
    disposed = true;
    if (raf) {
      cancelAnimationFrame(raf);
      raf = 0;
    }
    window.removeEventListener("resize", onResize);
    document.removeEventListener("visibilitychange", onVisibility);
    canvas.removeEventListener("webglcontextlost", onLost);
    if (gsap) gsap.killTweensOf(fx);
    built.dispose();
    renderer.dispose();
  }

  function onLost(event: Event) {
    event.preventDefault();
    if (disposed) return;
    teardown();
    onContextLost();
  }

  window.addEventListener("resize", onResize, { passive: true });
  document.addEventListener("visibilitychange", onVisibility);
  canvas.addEventListener("webglcontextlost", onLost, false);
  start();

  return {
    destroy: teardown,
    setPointer: (clientX, clientY) => {
      pointer.tx = (clientX / Math.max(1, window.innerWidth)) * 2 - 1;
      pointer.ty = (clientY / Math.max(1, window.innerHeight)) * 2 - 1;
    },
    burst: () => {
      built.onBurst();
    },
  };
}

/* ------------------------------------------------------------------ *
 *  Canvas 2D fallback — deterministic particle field + click bursts.
 *  Always animated; reduced motion only slows the whole field down.
 * ------------------------------------------------------------------ */
interface CanvasParticle {
  x: number;
  y: number;
  vx: number;
  vy: number;
  baseVx: number;
  baseVy: number;
  size: number;
  alpha: number;
  phase: number;
  spin: number;
  rot: number;
  kind: number;
  color: string;
}

interface BurstParticle {
  x: number;
  y: number;
  vx: number;
  vy: number;
  life: number;
  maxLife: number;
  size: number;
  color: string;
}

interface Ring2D {
  x: number;
  y: number;
  age: number;
  life: number;
  color: string;
}

interface Canvas2DOptions {
  theme: FestiveTheme;
  canvas: HTMLCanvasElement;
  particleCount: number;
  dprCap: number;
  gentle: boolean;
}

function createCanvas2DEngine(opts: Canvas2DOptions): Engine {
  const { theme, canvas, particleCount, dprCap, gentle } = opts;
  const speed = gentle ? 0.55 : 1;
  const maybeCtx = canvas.getContext("2d");
  if (!maybeCtx) return { destroy: () => {} };
  const ctx: CanvasRenderingContext2D = maybeCtx;

  const meta = THEME_META[theme];
  const rng = createSeededRandom(theme === "cny" ? 20260101 : 20251225);
  const palette =
    theme === "cny"
      ? [meta.accent, meta.accent3, meta.accent2, "#ffb347"]
      : [meta.accent, "#bfe8d5", meta.accent2, "#ffffff", meta.accent];

  let width = Math.max(1, window.innerWidth);
  let height = Math.max(1, window.innerHeight);
  let disposed = false;
  let raf = 0;
  let last = performance.now();
  let elapsed = 0;

  const particles: CanvasParticle[] = [];
  for (let i = 0; i < particleCount; i++) {
    const isCny = theme === "cny";
    let kind: number;
    if (isCny) {
      kind = rng() > 0.42 ? 0 : 1;
    } else {
      kind = rng() > 0.72 ? 1 : 0;
    }
    const baseVy0 = isCny
      ? kind === 0
        ? 20 + rng() * 26
        : 8 + rng() * 10
      : 18 + rng() * 26;
    // A small deterministic subset of CNY sparks rises instead of falling
    // so the animated field moves in multiple directions.
    const baseVy = isCny && kind === 1 && rng() < 0.2 ? -baseVy0 : baseVy0;
    const baseVx = (rng() - 0.5) * (isCny ? 22 : 10);
    const size = isCny ? (kind === 0 ? 2.5 + rng() * 3.5 : 1.1 + rng() * 1.8) : kind === 1 ? 3 + rng() * 3 : 1.2 + rng() * 2.4;
    particles.push({
      x: rng() * width,
      y: rng() * height,
      vx: baseVx,
      vy: baseVy,
      baseVx,
      baseVy,
      size,
      alpha: 0.35 + rng() * 0.5,
      phase: rng() * Math.PI * 2,
      spin: (rng() - 0.5) * 1.6,
      rot: rng() * Math.PI * 2,
      kind,
      color: palette[Math.floor(rng() * palette.length)],
    });
  }

  const pointer = { x: 0, y: 0, active: false };
  const bursts: BurstParticle[] = [];
  const rings: Ring2D[] = [];

  const resize = () => {
    width = Math.max(1, window.innerWidth);
    height = Math.max(1, window.innerHeight);
    const dpr = Math.min(window.devicePixelRatio || 1, dprCap);
    canvas.width = Math.max(1, Math.floor(width * dpr));
    canvas.height = Math.max(1, Math.floor(height * dpr));
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
  };

  const drawShape = (p: CanvasParticle) => {
    ctx.fillStyle = p.color;
    if (theme === "cny") {
      if (p.kind === 0) {
        ctx.save();
        ctx.translate(p.x, p.y);
        ctx.rotate(p.rot);
        ctx.fillRect(-p.size * 0.5, -p.size * 0.8, p.size, p.size * 1.6);
        ctx.restore();
      } else {
        ctx.beginPath();
        ctx.arc(p.x, p.y, p.size, 0, Math.PI * 2);
        ctx.fill();
      }
    } else if (p.kind === 1) {
      ctx.save();
      ctx.translate(p.x, p.y);
      ctx.rotate(p.rot);
      ctx.strokeStyle = p.color;
      ctx.lineWidth = 1;
      ctx.beginPath();
      for (let k = 0; k < 3; k++) {
        const a = (k * Math.PI) / 3;
        const dx = Math.cos(a) * p.size * 2;
        const dy = Math.sin(a) * p.size * 2;
        ctx.moveTo(dx, dy);
        ctx.lineTo(-dx, -dy);
      }
      ctx.stroke();
      ctx.restore();
    } else {
      ctx.beginPath();
      ctx.arc(p.x, p.y, p.size, 0, Math.PI * 2);
      ctx.fill();
    }
  };

  const drawParticle = (p: CanvasParticle, time: number) => {
    // Two slow sines (fast twinkle + horizontal sparkle variation) keep the
    // animated field shimmering even where particles barely move.
    ctx.globalAlpha =
      p.alpha *
      (0.75 + 0.25 * Math.sin(time * 1.8 + p.phase)) *
      (0.85 + 0.15 * Math.sin(time * 0.6 + p.phase * 1.7));
    drawShape(p);
  };

  const draw = (time: number) => {
    ctx.clearRect(0, 0, width, height);
    for (const p of particles) drawParticle(p, time);

    for (const b of bursts) {
      const alpha = Math.max(0, b.life / b.maxLife);
      ctx.globalAlpha = alpha;
      ctx.fillStyle = b.color;
      ctx.beginPath();
      ctx.arc(b.x, b.y, b.size * (0.6 + alpha * 0.6), 0, Math.PI * 2);
      ctx.fill();
    }

    for (const r of rings) {
      if (r.age < 0) continue;
      const t = Math.min(1, r.age / r.life);
      ctx.globalAlpha = (1 - t) * 0.7;
      ctx.strokeStyle = r.color;
      ctx.lineWidth = 2 * (1 - t) + 0.5;
      ctx.beginPath();
      ctx.arc(r.x, r.y, 10 + t * 90, 0, Math.PI * 2);
      ctx.stroke();
    }
    ctx.globalAlpha = 1;
  };

  const update = (dt: number, time: number) => {
    const radius = 120;
    const radius2 = radius * radius;
    for (const p of particles) {
      p.vx += (p.baseVx - p.vx) * Math.min(1, dt * 1.5);
      p.vy += (p.baseVy - p.vy) * Math.min(1, dt * 1.5);
      if (pointer.active) {
        const dx = p.x - pointer.x;
        const dy = p.y - pointer.y;
        const d2 = dx * dx + dy * dy;
        if (d2 > 0.01 && d2 < radius2) {
          const d = Math.sqrt(d2);
          const force = (1 - d / radius) * 260 * dt;
          p.vx += (dx / d) * force;
          p.vy += (dy / d) * force;
        }
      }
      const sway = theme === "christmas" ? Math.sin(time * 0.7 + p.phase) * 12 : 0;
      const step = dt * speed;
      p.x += (p.vx + sway) * step;
      p.y += p.vy * step;
      p.rot += p.spin * step;
      if (p.y > height + 20) {
        p.y = -20;
        p.x = rng() * width;
      } else if (p.y < -40) {
        p.y = height + 10;
      }
      if (p.x > width + 30) p.x = -30;
      else if (p.x < -30) p.x = width + 30;
    }

    const stepBurst = dt * speed;
    for (let i = bursts.length - 1; i >= 0; i--) {
      const b = bursts[i];
      b.life -= stepBurst;
      if (b.life <= 0) {
        bursts.splice(i, 1);
        continue;
      }
      b.vy += 50 * stepBurst;
      b.vx *= 1 - Math.min(1, stepBurst * 0.9);
      b.x += b.vx * stepBurst;
      b.y += b.vy * stepBurst;
    }
    for (let i = rings.length - 1; i >= 0; i--) {
      rings[i].age += stepBurst;
      if (rings[i].age >= rings[i].life) rings.splice(i, 1);
    }
  };

  function onVisibility() {
    if (document.hidden) {
      if (raf) {
        cancelAnimationFrame(raf);
        raf = 0;
      }
    } else if (!disposed && !raf) {
      last = performance.now();
      raf = requestAnimationFrame(frame);
    }
  }

  let warned = false;

  function frame(now: number) {
    raf = 0;
    if (disposed || document.hidden) return;
    try {
      const dt = Math.min(0.05, Math.max(0, (now - last) / 1000));
      last = now;
      elapsed += dt;
      update(dt, elapsed);
      draw(elapsed);
    } catch (error) {
      if (!warned) {
        warned = true;
        console.warn("[festive] Canvas 2D frame failed; keeping loop alive", error);
      }
    } finally {
      if (!disposed && !document.hidden) raf = requestAnimationFrame(frame);
    }
  }

  const onResize = () => {
    resize();
  };

  resize();
  window.addEventListener("resize", onResize, { passive: true });
  document.addEventListener("visibilitychange", onVisibility);
  if (!document.hidden) {
    last = performance.now();
    raf = requestAnimationFrame(frame);
  }

  return {
    destroy: () => {
      if (disposed) return;
      disposed = true;
      if (raf) {
        cancelAnimationFrame(raf);
        raf = 0;
      }
      window.removeEventListener("resize", onResize);
      document.removeEventListener("visibilitychange", onVisibility);
      ctx.clearRect(0, 0, width, height);
    },
    setPointer: (clientX, clientY) => {
      pointer.x = clientX;
      pointer.y = clientY;
      pointer.active = true;
    },
    burst: (clientX, clientY) => {
      if (bursts.length > 220) return;
      const count = theme === "cny" ? 26 : 18;
      for (let i = 0; i < count; i++) {
        const angle = (i / count) * Math.PI * 2 + rng() * 0.4;
        const speed = theme === "cny" ? 90 + rng() * 150 : 45 + rng() * 90;
        const maxLife = 0.55 + rng() * 0.6;
        bursts.push({
          x: clientX,
          y: clientY,
          vx: Math.cos(angle) * speed,
          vy: Math.sin(angle) * speed,
          life: maxLife,
          maxLife,
          size: theme === "cny" ? 1.4 + rng() * 2 : 1.8 + rng() * 2.6,
          color: palette[Math.floor(rng() * palette.length)],
        });
      }
      if (theme === "cny") {
        rings.push({ x: clientX, y: clientY, age: 0, life: 0.7, color: meta.accent });
        rings.push({ x: clientX, y: clientY, age: -0.1, life: 0.8, color: meta.accent3 });
      } else {
        rings.push({ x: clientX, y: clientY, age: 0, life: 0.55, color: meta.accent });
      }
    },
  };
}

/* ------------------------------------------------------------------ *
 *  DOM decorations
 * ------------------------------------------------------------------ */
function CnyDecorations() {
  return (
    <>
      <div className="festive-deco festive-cny-ribbon festive-cny-ribbon--top" />
      <div className="festive-deco festive-cny-ribbon festive-cny-ribbon--bottom" />
      <div className="festive-deco festive-cny-couplet festive-cny-couplet--left">
        <span className="festive-coin-glyph festive-twinkle" />
        <span className="festive-coin-glyph festive-twinkle" />
        <span className="festive-coin-glyph festive-twinkle" />
      </div>
      <div className="festive-deco festive-cny-couplet festive-cny-couplet--right">
        <span className="festive-coin-glyph festive-twinkle" />
        <span className="festive-coin-glyph festive-twinkle" />
        <span className="festive-coin-glyph festive-twinkle" />
      </div>
      <div className="festive-deco festive-cny-coin festive-twinkle festive-cny-coin--left" />
      <div className="festive-deco festive-cny-coin festive-twinkle festive-cny-coin--right" />
      <div className="festive-deco festive-cny-corner festive-cny-corner--left">
        <svg className="festive-cny-cloud" viewBox="0 0 170 74" fill="none" aria-hidden="true">
          <path
            d="M4 62 C18 62 24 50 36 50 C44 34 66 34 72 50 C82 42 98 44 102 58 C114 54 124 62 128 70"
            stroke="currentColor"
            strokeWidth="2.2"
            strokeLinecap="round"
          />
          <path
            d="M20 70 C30 66 34 58 44 58 C50 48 64 48 68 58 C76 54 86 56 88 64"
            stroke="currentColor"
            strokeWidth="1.4"
            strokeLinecap="round"
            opacity="0.7"
          />
          <circle cx="146" cy="52" r="12" stroke="currentColor" strokeWidth="2" />
          <rect x="141" y="47" width="10" height="10" rx="1" stroke="currentColor" strokeWidth="1.6" />
        </svg>
        <div className="festive-lantern festive-lantern--sm">
          <span className="festive-lantern__cord" />
          <span className="festive-lantern__cap" />
          <span className="festive-lantern__body festive-twinkle" />
          <span className="festive-lantern__cap festive-lantern__cap--bottom" />
          <span className="festive-lantern__tassel" />
        </div>
      </div>
      <div className="festive-deco festive-cny-corner festive-cny-corner--right">
        <svg className="festive-cny-cloud festive-cny-cloud--flip" viewBox="0 0 170 74" fill="none" aria-hidden="true">
          <path
            d="M4 62 C18 62 24 50 36 50 C44 34 66 34 72 50 C82 42 98 44 102 58 C114 54 124 62 128 70"
            stroke="currentColor"
            strokeWidth="2.2"
            strokeLinecap="round"
          />
          <path
            d="M20 70 C30 66 34 58 44 58 C50 48 64 48 68 58 C76 54 86 56 88 64"
            stroke="currentColor"
            strokeWidth="1.4"
            strokeLinecap="round"
            opacity="0.7"
          />
          <circle cx="146" cy="52" r="12" stroke="currentColor" strokeWidth="2" />
          <rect x="141" y="47" width="10" height="10" rx="1" stroke="currentColor" strokeWidth="1.6" />
        </svg>
        <div className="festive-lantern festive-lantern--lg">
          <span className="festive-lantern__cord" />
          <span className="festive-lantern__cap" />
          <span className="festive-lantern__body festive-twinkle" />
          <span className="festive-lantern__cap festive-lantern__cap--bottom" />
          <span className="festive-lantern__tassel" />
        </div>
        <div className="festive-lantern festive-lantern--med">
          <span className="festive-lantern__cord" />
          <span className="festive-lantern__cap" />
          <span className="festive-lantern__body festive-twinkle" />
          <span className="festive-lantern__cap festive-lantern__cap--bottom" />
          <span className="festive-lantern__tassel" />
        </div>
      </div>
    </>
  );
}

function PineGarland({ flip = false }: { flip?: boolean }) {
  return (
    <svg
      className={`festive-xmas-pine${flip ? " festive-xmas-pine--flip" : ""}`}
      viewBox="0 0 300 120"
      fill="none"
      aria-hidden="true"
    >
      <path
        className="festive-xmas-pine__base"
        d="M0 0 H300 V10 C286 28 266 38 246 42 C238 56 222 64 206 64 C196 78 178 84 162 82 C152 94 134 98 118 92 C112 100 98 102 86 96 C76 100 62 98 52 90 C40 90 28 82 20 70 C10 66 4 56 0 46 Z"
      />
      <path
        className="festive-xmas-pine__mid"
        d="M0 0 H300 V6 C282 22 264 28 248 28 C234 40 216 44 200 42 C186 52 170 54 154 50 C140 58 124 58 110 52 C94 56 78 52 64 46 C48 42 34 32 22 22 C14 16 6 10 0 8 Z"
      />
      <path
        className="festive-xmas-pine__snow"
        d="M0 0 H300 V7 C280 18 262 22 246 20 C232 28 214 30 198 26 C184 32 168 32 152 28 C138 32 122 30 108 26 C92 28 76 24 62 18 C46 16 32 10 20 6 C12 4 6 2 0 2 Z"
      />
    </svg>
  );
}

function ChristmasDecorations() {
  return (
    <>
      <div className="festive-deco festive-xmas-border festive-xmas-border--top" />
      <div className="festive-deco festive-xmas-border festive-xmas-border--bottom" />
      <div className="festive-deco festive-xmas-corner festive-xmas-corner--left">
        <PineGarland />
        <span className="festive-xmas-hang festive-xmas-hang--1">
          <span className="festive-xmas-hang__cord" />
          <span className="festive-twinkle festive-xmas-ornament festive-xmas-ornament--red" />
        </span>
        <span className="festive-xmas-hang festive-xmas-hang--2">
          <span className="festive-xmas-hang__cord" />
          <span className="festive-twinkle festive-xmas-ornament festive-xmas-ornament--gold" />
        </span>
        <span className="festive-xmas-bell">
          <span className="festive-xmas-bell__cord" />
          <svg viewBox="0 0 28 32" fill="none" aria-hidden="true">
            <path
              d="M14 3 C8 3 5 8 5 14 C5 20 3 23 2 25 H26 C25 23 23 20 23 14 C23 8 20 3 14 3 Z"
              fill="currentColor"
            />
            <circle cx="14" cy="28" r="3" fill="currentColor" />
          </svg>
        </span>
      </div>
      <div className="festive-deco festive-xmas-corner festive-xmas-corner--right">
        <PineGarland flip />
        <span className="festive-xmas-hang festive-xmas-hang--3">
          <span className="festive-xmas-hang__cord" />
          <span className="festive-twinkle festive-xmas-ornament festive-xmas-ornament--green" />
        </span>
        <span className="festive-xmas-hang festive-xmas-hang--4">
          <span className="festive-xmas-hang__cord" />
          <span className="festive-twinkle festive-xmas-ornament festive-xmas-ornament--white" />
        </span>
        <span className="festive-xmas-bell festive-xmas-bell--right">
          <span className="festive-xmas-bell__cord" />
          <svg viewBox="0 0 28 32" fill="none" aria-hidden="true">
            <path
              d="M14 3 C8 3 5 8 5 14 C5 20 3 23 2 25 H26 C25 23 23 20 23 14 C23 8 20 3 14 3 Z"
              fill="currentColor"
            />
            <circle cx="14" cy="28" r="3" fill="currentColor" />
          </svg>
        </span>
      </div>
      <svg className="festive-deco festive-xmas-cane festive-xmas-cane--left" viewBox="0 0 80 130" fill="none" aria-hidden="true">
        <path
          d="M24 130 C24 82 26 44 42 26 C56 10 74 20 72 42 C70 60 50 62 44 48"
          stroke="#c9384a"
          strokeWidth="11"
          strokeLinecap="round"
        />
        <path
          d="M24 130 C24 82 26 44 42 26 C56 10 74 20 72 42 C70 60 50 62 44 48"
          stroke="#eaf7f1"
          strokeWidth="11"
          strokeLinecap="round"
          strokeDasharray="7 11"
        />
      </svg>
      <svg className="festive-deco festive-xmas-cane festive-xmas-cane--right" viewBox="0 0 80 130" fill="none" aria-hidden="true">
        <path
          d="M56 130 C56 82 54 44 38 26 C24 10 6 20 8 42 C10 60 30 62 36 48"
          stroke="#c9384a"
          strokeWidth="11"
          strokeLinecap="round"
        />
        <path
          d="M56 130 C56 82 54 44 38 26 C24 10 6 20 8 42 C10 60 30 62 36 48"
          stroke="#eaf7f1"
          strokeWidth="11"
          strokeLinecap="round"
          strokeDasharray="7 11"
        />
      </svg>
      <div className="festive-deco festive-xmas-snowfall" aria-hidden="true">
        <span className="festive-snow-speck festive-twinkle" />
        <span className="festive-snow-speck festive-twinkle" />
        <span className="festive-snow-speck festive-twinkle" />
        <span className="festive-snow-speck festive-twinkle" />
        <span className="festive-snow-speck festive-twinkle" />
      </div>
      <svg className="festive-deco festive-xmas-snowbank" viewBox="0 0 1440 120" preserveAspectRatio="none" fill="none" aria-hidden="true">
        <path
          d="M0 78 C140 44 270 92 420 66 C560 42 690 86 840 64 C980 44 1120 90 1260 62 C1350 46 1410 58 1440 52 V120 H0 Z"
          fill="currentColor"
          opacity="0.16"
        />
        <path
          d="M0 98 C160 72 300 104 470 86 C640 68 760 102 930 84 C1090 68 1220 100 1360 82 C1400 77 1425 84 1440 80 V120 H0 Z"
          fill="currentColor"
          opacity="0.26"
        />
      </svg>
    </>
  );
}

/* ------------------------------------------------------------------ *
 *  Layer component
 * ------------------------------------------------------------------ */
export default function FestiveThemeLayer() {
  const { mode } = useTheme();
  const active: FestiveTheme | null = isFestiveMode(mode) ? mode : null;
  const rootRef = useRef<HTMLDivElement>(null);
  const canvasRef = useRef<HTMLCanvasElement>(null);
  // If WebGL is lost, remount a fresh canvas for the 2D path (a canvas that
  // has held a WebGL context can never hand out a 2D context).
  const [force2dFor, setForce2dFor] = useState<FestiveTheme | null>(null);
  const use2d = active !== null && force2dFor === active;
  // Gentle mode (reduced motion): same scene, slower motion; never frozen.
  const [gentle, setGentle] = useState(false);

  useEffect(() => {
    if (!active) return;
    const root = rootRef.current;
    const canvas = canvasRef.current;
    if (!root || !canvas) return;

    const theme = active;
    const reducedMotion = prefersReducedMotion();
    const mobile = isMobileViewport();
    const quality = resolveFestiveQuality({
      webgl: !use2d && supportsWebGL(),
      reducedMotion,
      mobile,
    });
    setGentle(quality.gentle);

    let cancelled = false;
    let engine: Engine | null = null;
    let gsapCtx: { revert: () => void } | null = null;

    const onPointerMove = (event: PointerEvent) => {
      engine?.setPointer?.(event.clientX, event.clientY);
    };
    const onPointerDown = (event: PointerEvent) => {
      if (event.button !== 0) return;
      engine?.burst?.(event.clientX, event.clientY);
    };

    const boot = async () => {
      let gsap: Gsap | null = null;
      try {
        const mod = await import("gsap");
        gsap = mod.gsap;
      } catch {
        gsap = null;
      }
      if (cancelled) return;
      if (gsap) gsapCtx = setupDomAnimations(gsap, root, quality.gentle);

      if (quality.mode === "webgl") {
        try {
          const THREE = await import("three");
          if (cancelled) return;
          engine = createThreeEngine(THREE, {
            theme,
            canvas,
            particleCount: quality.particleCount,
            dprCap: quality.dprCap,
            mobile,
            gsap,
            gentle: quality.gentle,
            onContextLost: () => {
              if (!cancelled) setForce2dFor(theme);
            },
          });
        } catch {
          if (!cancelled) setForce2dFor(theme);
          return;
        }
        if (cancelled) {
          engine?.destroy();
          engine = null;
          return;
        }
      }

      if (!engine) {
        engine = createCanvas2DEngine({
          theme,
          canvas,
          particleCount: quality.mode === "canvas2d" ? quality.particleCount : mobile ? 32 : 60,
          dprCap: 1,
          gentle: quality.gentle,
        });
      }

      window.addEventListener("pointermove", onPointerMove, { passive: true });
      window.addEventListener("pointerdown", onPointerDown, { passive: true });
    };

    void boot();

    return () => {
      cancelled = true;
      window.removeEventListener("pointermove", onPointerMove);
      window.removeEventListener("pointerdown", onPointerDown);
      engine?.destroy();
      engine = null;
      gsapCtx?.revert();
      gsapCtx = null;
    };
  }, [active, use2d]);

  if (!active) return null;

  return (
    <div
      ref={rootRef}
      className={`festive-layer festive-layer--${active}${gentle ? " festive-gentle" : ""} pointer-events-none fixed inset-0 z-[5] overflow-hidden`}
      aria-hidden="true"
      data-festive={active}
    >
      <canvas key={`${active}-${use2d ? "2d" : "gl"}`} ref={canvasRef} className="festive-canvas" />
      {active === "cny" ? <CnyDecorations /> : <ChristmasDecorations />}
    </div>
  );
}
