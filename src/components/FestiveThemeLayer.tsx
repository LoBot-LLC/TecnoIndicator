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
import type * as ThreeTypes from "three";

type ThreeNS = typeof import("three");
type Gsap = typeof import("gsap").gsap;

interface Engine {
  destroy: () => void;
  setPointer?: (clientX: number, clientY: number) => void;
  burst?: (clientX: number, clientY: number) => void;
}

interface Fx {
  pulse: number;
  bounce: number;
}

interface BuiltScene {
  root: ThreeTypes.Group;
  update: (dt: number, elapsed: number, pointer: { x: number; y: number }) => void;
  onBurst: () => void;
  dispose: () => void;
}

/* ------------------------------------------------------------------ *
 *  DOM decoration animations (GSAP owns lantern sway, ornament/bell
 *  twinkle and the entrance fade). CSS keyframes own only unrelated
 *  elements so no property is animated by two systems.
 * ------------------------------------------------------------------ */
function setupDomAnimations(gsap: Gsap, root: HTMLElement): { revert: () => void } {
  return gsap.context(() => {
    const deco = root.querySelectorAll(".festive-deco");
    if (deco.length > 0) {
      gsap.from(deco, { opacity: 0, duration: 0.9, ease: "power2.out", stagger: 0.07 });
    }

    root.querySelectorAll(".festive-lantern").forEach((el, i) => {
      gsap.to(el, {
        rotation: i % 2 === 0 ? 2.4 : -2.4,
        duration: 3.4 + (i % 4) * 0.45,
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
          duration: 1.1 + (i % 5) * 0.28,
          ease: "sine.inOut",
          repeat: -1,
          yoyo: true,
          delay: (i % 7) * 0.17,
        });
        return;
      }
      gsap.to(el, {
        opacity: 0.35,
        scale: 0.86,
        duration: 1.1 + (i % 5) * 0.28,
        ease: "sine.inOut",
        repeat: -1,
        yoyo: true,
        delay: (i % 7) * 0.17,
      });
    });

    root.querySelectorAll(".festive-xmas-bell").forEach((el, i) => {
      gsap.to(el, {
        rotation: i % 2 === 0 ? 5 : -5,
        duration: 2.2 + i * 0.3,
        ease: "sine.inOut",
        repeat: -1,
        yoyo: true,
        transformOrigin: "top center",
      });
    });
  }, root);
}

/* ------------------------------------------------------------------ *
 *  WebGL scene — CNY: low-poly golden lantern, orbiting coins and red
 *  envelopes, gold particle field. Christmas: low-poly pine, star,
 *  ornaments, gift boxes, snow field.
 * ------------------------------------------------------------------ */
function buildCnyScene(
  THREE: ThreeNS,
  gsap: Gsap | null,
  particleCount: number,
  mobile: boolean,
  fx: Fx,
): BuiltScene {
  const geometries = new Set<ThreeTypes.BufferGeometry>();
  const materials = new Set<ThreeTypes.Material>();
  const trackGeo = <T extends ThreeTypes.BufferGeometry>(g: T): T => {
    geometries.add(g);
    return g;
  };
  const trackMat = <T extends ThreeTypes.Material>(m: T): T => {
    materials.add(m);
    return m;
  };

  const root = new THREE.Group();
  root.position.set(mobile ? 0 : 1.85, 0.05, 0);
  root.scale.setScalar(mobile ? 0.82 : 1);
  const rootBaseY = root.position.y;

  const bob = new THREE.Group();
  root.add(bob);
  const lantern = new THREE.Group();
  lantern.rotation.z = -0.1;
  bob.add(lantern);

  const coreMat = trackMat(
    new THREE.MeshStandardMaterial({
      color: 0xd81b3c,
      emissive: 0xc4123a,
      emissiveIntensity: 0.55,
      roughness: 0.42,
      metalness: 0.12,
      flatShading: true,
    }),
  );
  const goldMat = trackMat(
    new THREE.MeshStandardMaterial({
      color: 0xf3c05a,
      emissive: 0x6b4a12,
      emissiveIntensity: 0.35,
      roughness: 0.28,
      metalness: 0.85,
      flatShading: true,
    }),
  );

  const core = new THREE.Mesh(trackGeo(new THREE.IcosahedronGeometry(0.68, 1)), coreMat);
  core.scale.set(1, 0.86, 1);
  lantern.add(core);

  const capGeo = trackGeo(new THREE.CylinderGeometry(0.34, 0.4, 0.16, 12));
  const topCap = new THREE.Mesh(capGeo, goldMat);
  topCap.position.y = 0.66;
  lantern.add(topCap);
  const bottomCap = new THREE.Mesh(capGeo, goldMat);
  bottomCap.position.y = -0.66;
  bottomCap.rotation.x = Math.PI;
  lantern.add(bottomCap);
  const knot = new THREE.Mesh(trackGeo(new THREE.SphereGeometry(0.1, 8, 6)), goldMat);
  knot.position.y = -0.77;
  lantern.add(knot);
  const tassel = new THREE.Mesh(trackGeo(new THREE.CylinderGeometry(0.045, 0.11, 0.62, 6)), goldMat);
  tassel.position.y = -1.09;
  lantern.add(tassel);

  const glowLight = new THREE.PointLight(0xff4d6d, 26, 9, 2);
  glowLight.position.set(0, 0, 0.4);
  root.add(glowLight);
  const goldLight = new THREE.PointLight(0xffc65c, 12, 8, 2);
  goldLight.position.set(1.4, 1.2, 1.2);
  root.add(goldLight);

  const orbit = new THREE.Group();
  orbit.rotation.x = 0.32;
  root.add(orbit);
  const coinGeo = trackGeo(new THREE.CylinderGeometry(0.16, 0.16, 0.04, 12));
  const envelopeGeo = trackGeo(new THREE.BoxGeometry(0.18, 0.24, 0.035));
  const envelopeMat = trackMat(
    new THREE.MeshStandardMaterial({
      color: 0xb3122f,
      emissive: 0x3a040c,
      emissiveIntensity: 0.4,
      roughness: 0.55,
      metalness: 0.15,
      flatShading: true,
    }),
  );

  interface Orbiter {
    mesh: ThreeTypes.Mesh;
    radius: number;
    speed: number;
    phase: number;
    y: number;
  }
  const orbiters: Orbiter[] = [];
  for (let i = 0; i < 6; i++) {
    const coin = new THREE.Mesh(coinGeo, goldMat);
    coin.rotation.x = Math.PI / 2;
    orbit.add(coin);
    orbiters.push({
      mesh: coin,
      radius: 1.2 + (i % 3) * 0.28,
      speed: 0.42 + (i % 2) * 0.18,
      phase: (i / 6) * Math.PI * 2,
      y: ((i % 3) - 1) * 0.55,
    });
  }
  for (let i = 0; i < 3; i++) {
    const envelope = new THREE.Mesh(envelopeGeo, envelopeMat);
    orbit.add(envelope);
    orbiters.push({
      mesh: envelope,
      radius: 1.55 + i * 0.14,
      speed: -0.3 - i * 0.06,
      phase: (i / 3) * Math.PI * 2 + 0.6,
      y: (i - 1) * 0.62,
    });
  }

  const pGeo = trackGeo(new THREE.BufferGeometry());
  const positions = new Float32Array(particleCount * 3);
  const rng = createSeededRandom(20260129);
  for (let i = 0; i < particleCount; i++) {
    positions[i * 3] = (rng() - 0.5) * 9.5;
    positions[i * 3 + 1] = (rng() - 0.5) * 6.5;
    positions[i * 3 + 2] = (rng() - 0.5) * 4.5;
  }
  pGeo.setAttribute("position", new THREE.BufferAttribute(positions, 3));
  const pMat = trackMat(
    new THREE.PointsMaterial({
      color: 0xf3c05a,
      size: 0.055,
      transparent: true,
      opacity: 0.8,
      depthWrite: false,
      sizeAttenuation: true,
    }),
  );
  const points = new THREE.Points(pGeo, pMat);
  points.position.x = -root.position.x;
  root.add(points);

  const ringGeo = trackGeo(new THREE.RingGeometry(0.55, 0.62, 36));
  interface Ring {
    mesh: ThreeTypes.Mesh;
    mat: ThreeTypes.MeshBasicMaterial;
    age: number;
    life: number;
  }
  const rings: Ring[] = [];
  const spawnRing = (delay: number) => {
    const mat = new THREE.MeshBasicMaterial({
      color: 0xf3c05a,
      transparent: true,
      opacity: 0.85,
      side: THREE.DoubleSide,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
    });
    const mesh = new THREE.Mesh(ringGeo, mat);
    mesh.position.z = 0.12;
    mesh.visible = false;
    root.add(mesh);
    rings.push({ mesh, mat, age: delay, life: 0.85 });
  };

  const update = (dt: number, elapsed: number, pointer: { x: number; y: number }) => {
    root.rotation.y = elapsed * 0.16 + pointer.x * 0.34;
    root.rotation.x = pointer.y * 0.16;
    // Gentle idle float keeps the whole scene alive even at rest.
    root.position.y = rootBaseY + Math.sin(elapsed * 0.5) * 0.12;
    bob.position.y = Math.sin(elapsed * 0.9) * 0.08;
    lantern.rotation.z = -0.1 + Math.sin(elapsed * 0.7) * 0.06;
    lantern.scale.setScalar(1 + fx.pulse * 0.07);
    coreMat.emissiveIntensity = 0.55 + fx.pulse * 1.15;
    glowLight.intensity = 26 + fx.pulse * 34;

    orbit.rotation.z = Math.sin(elapsed * 0.3) * 0.08;
    for (const o of orbiters) {
      const a = o.phase + elapsed * o.speed;
      o.mesh.position.set(
        Math.cos(a) * o.radius,
        o.y + Math.sin(elapsed * 0.8 + o.phase) * 0.14,
        Math.sin(a) * o.radius,
      );
      o.mesh.rotation.y = a * 1.6;
    }
    points.rotation.y = elapsed * 0.04;
    points.position.y = Math.sin(elapsed * 0.22) * 0.35;

    for (let i = rings.length - 1; i >= 0; i--) {
      const r = rings[i];
      r.age += dt;
      if (r.age < 0) continue;
      const t = r.age / r.life;
      if (t >= 1) {
        root.remove(r.mesh);
        r.mat.dispose();
        rings.splice(i, 1);
        continue;
      }
      r.mesh.visible = true;
      r.mesh.scale.setScalar(0.8 + t * 5.4);
      r.mat.opacity = (1 - t) * 0.8;
    }
  };

  const onBurst = () => {
    if (gsap) {
      gsap.to(fx, { pulse: 1, duration: 0.18, yoyo: true, repeat: 1, ease: "power2.out", overwrite: "auto" });
    } else {
      fx.pulse = 1;
    }
    spawnRing(0);
    spawnRing(-0.14);
  };

  return {
    root,
    update,
    onBurst,
    dispose: () => {
      for (const r of rings) {
        root.remove(r.mesh);
        r.mat.dispose();
      }
      rings.length = 0;
      for (const g of geometries) g.dispose();
      for (const m of materials) m.dispose();
    },
  };
}

function buildChristmasScene(
  THREE: ThreeNS,
  gsap: Gsap | null,
  particleCount: number,
  mobile: boolean,
  fx: Fx,
): BuiltScene {
  const geometries = new Set<ThreeTypes.BufferGeometry>();
  const materials = new Set<ThreeTypes.Material>();
  const trackGeo = <T extends ThreeTypes.BufferGeometry>(g: T): T => {
    geometries.add(g);
    return g;
  };
  const trackMat = <T extends ThreeTypes.Material>(m: T): T => {
    materials.add(m);
    return m;
  };

  const root = new THREE.Group();
  root.position.set(mobile ? 0 : 1.75, mobile ? -0.15 : -0.3, 0);
  root.scale.setScalar(mobile ? 0.8 : 1);
  const rootBaseY = root.position.y;

  const tree = new THREE.Group();
  root.add(tree);

  const trunkMat = trackMat(
    new THREE.MeshStandardMaterial({ color: 0x5a3a22, roughness: 0.85, metalness: 0.05, flatShading: true }),
  );
  const pineMatA = trackMat(
    new THREE.MeshStandardMaterial({ color: 0x1f6f4a, roughness: 0.78, metalness: 0.05, flatShading: true }),
  );
  const pineMatB = trackMat(
    new THREE.MeshStandardMaterial({ color: 0x2f9e6e, roughness: 0.72, metalness: 0.05, flatShading: true }),
  );

  const trunk = new THREE.Mesh(trackGeo(new THREE.CylinderGeometry(0.16, 0.22, 0.55, 8)), trunkMat);
  trunk.position.y = 0.22;
  tree.add(trunk);

  const cone1 = new THREE.Mesh(trackGeo(new THREE.ConeGeometry(1.08, 1.2, 9, 1)), pineMatA);
  cone1.position.y = 0.95;
  cone1.rotation.y = 0.2;
  tree.add(cone1);
  const cone2 = new THREE.Mesh(trackGeo(new THREE.ConeGeometry(0.84, 1.05, 9, 1)), pineMatB);
  cone2.position.y = 1.62;
  cone2.rotation.y = 0.55;
  tree.add(cone2);
  const cone3 = new THREE.Mesh(trackGeo(new THREE.ConeGeometry(0.6, 0.9, 9, 1)), pineMatA);
  cone3.position.y = 2.22;
  cone3.rotation.y = 0.1;
  tree.add(cone3);

  const ornGeo = trackGeo(new THREE.SphereGeometry(0.08, 8, 6));
  const ornMats = [
    trackMat(
      new THREE.MeshStandardMaterial({
        color: 0xe05252,
        emissive: 0x5a1010,
        emissiveIntensity: 0.5,
        roughness: 0.3,
        metalness: 0.35,
      }),
    ),
    trackMat(
      new THREE.MeshStandardMaterial({
        color: 0xf3c05a,
        emissive: 0x6b4a12,
        emissiveIntensity: 0.45,
        roughness: 0.25,
        metalness: 0.6,
      }),
    ),
    trackMat(
      new THREE.MeshStandardMaterial({
        color: 0xeaf7f1,
        emissive: 0x3e6b5a,
        emissiveIntensity: 0.45,
        roughness: 0.3,
        metalness: 0.2,
      }),
    ),
  ];
  const levels = [
    { y: 0.75, r: 0.78 },
    { y: 1.02, r: 0.58 },
    { y: 1.38, r: 0.66 },
    { y: 1.68, r: 0.45 },
    { y: 1.98, r: 0.5 },
    { y: 2.22, r: 0.36 },
  ];
  const ornaments: Array<{ mesh: ThreeTypes.Mesh; phase: number }> = [];
  for (let i = 0; i < 9; i++) {
    const level = levels[i % levels.length];
    const angle = i * 2.39996 + 0.4;
    const mesh = new THREE.Mesh(ornGeo, ornMats[i % ornMats.length]);
    mesh.position.set(Math.cos(angle) * level.r, level.y, Math.sin(angle) * level.r);
    tree.add(mesh);
    ornaments.push({ mesh, phase: i * 1.37 });
  }

  const starSpin = new THREE.Group();
  starSpin.position.y = 2.86;
  root.add(starSpin);
  const starMat = trackMat(
    new THREE.MeshStandardMaterial({
      color: 0xf7e6a6,
      emissive: 0xf2c94c,
      emissiveIntensity: 1.1,
      roughness: 0.3,
      metalness: 0.5,
      flatShading: true,
    }),
  );
  const starGeo = trackGeo(new THREE.OctahedronGeometry(0.2, 0));
  const starA = new THREE.Mesh(starGeo, starMat);
  starA.scale.set(0.82, 1.3, 0.52);
  starSpin.add(starA);
  const starB = new THREE.Mesh(starGeo, starMat);
  starB.scale.set(1.15, 0.72, 0.42);
  starB.rotation.z = Math.PI / 2;
  starSpin.add(starB);

  const starLight = new THREE.PointLight(0xffd27a, 20, 10, 2);
  starLight.position.set(0, 2.75, 0.7);
  root.add(starLight);
  const greenLight = new THREE.PointLight(0x2f9e6e, 12, 10, 2);
  greenLight.position.set(-1.8, 0.6, 1.8);
  root.add(greenLight);

  const gifts: Array<{ group: ThreeTypes.Group; baseY: number }> = [];
  const ribbonMat = trackMat(
    new THREE.MeshStandardMaterial({
      color: 0xf3c05a,
      emissive: 0x6b4a12,
      emissiveIntensity: 0.35,
      roughness: 0.3,
      metalness: 0.6,
      flatShading: true,
    }),
  );
  const giftSpecs: Array<{ size: [number, number, number]; pos: [number, number, number]; color: number }> = [
    { size: [0.46, 0.38, 0.42], pos: [-1.0, 0.19, 0.55], color: 0xc9384a },
    { size: [0.36, 0.3, 0.34], pos: [0.95, 0.15, 0.62], color: 0x2f9e6e },
  ];
  for (const spec of giftSpecs) {
    const group = new THREE.Group();
    group.position.set(spec.pos[0], spec.pos[1], spec.pos[2]);
    const boxMat = trackMat(
      new THREE.MeshStandardMaterial({
        color: spec.color,
        roughness: 0.55,
        metalness: 0.1,
        flatShading: true,
      }),
    );
    const box = new THREE.Mesh(
      trackGeo(new THREE.BoxGeometry(spec.size[0], spec.size[1], spec.size[2])),
      boxMat,
    );
    group.add(box);
    const ribbonA = new THREE.Mesh(
      trackGeo(new THREE.BoxGeometry(spec.size[0] + 0.02, spec.size[1] + 0.03, 0.07)),
      ribbonMat,
    );
    group.add(ribbonA);
    const ribbonB = new THREE.Mesh(
      trackGeo(new THREE.BoxGeometry(0.07, spec.size[1] + 0.03, spec.size[2] + 0.02)),
      ribbonMat,
    );
    group.add(ribbonB);
    const bow = new THREE.Mesh(trackGeo(new THREE.OctahedronGeometry(0.09, 0)), ribbonMat);
    bow.position.y = spec.size[1] / 2 + 0.07;
    group.add(bow);
    root.add(group);
    gifts.push({ group, baseY: spec.pos[1] });
  }

  const pGeo = trackGeo(new THREE.BufferGeometry());
  const positions = new Float32Array(particleCount * 3);
  const rng = createSeededRandom(20251225);
  for (let i = 0; i < particleCount; i++) {
    positions[i * 3] = (rng() - 0.5) * 10;
    positions[i * 3 + 1] = (rng() - 0.5) * 6.5;
    positions[i * 3 + 2] = (rng() - 0.5) * 4.5;
  }
  pGeo.setAttribute("position", new THREE.BufferAttribute(positions, 3));
  const pMat = trackMat(
    new THREE.PointsMaterial({
      color: 0xeaf7f1,
      size: 0.065,
      transparent: true,
      opacity: 0.85,
      depthWrite: false,
      sizeAttenuation: true,
    }),
  );
  const snow = new THREE.Points(pGeo, pMat);
  snow.position.x = -root.position.x;
  root.add(snow);

  const update = (_dt: number, elapsed: number, pointer: { x: number; y: number }) => {
    root.rotation.y = elapsed * 0.15 + pointer.x * 0.34;
    root.rotation.x = pointer.y * 0.12;
    // Gentle idle float keeps the whole scene alive even at rest.
    root.position.y = rootBaseY + Math.sin(elapsed * 0.5) * 0.09;
    tree.rotation.z = Math.sin(elapsed * 0.55) * 0.025;
    starSpin.rotation.y = elapsed * 0.8;
    const pulseScale = 1 + fx.pulse * 0.5;
    starSpin.scale.setScalar(pulseScale);
    starLight.intensity = 20 + fx.pulse * 30;

    for (const g of gifts) {
      g.group.position.y = g.baseY + fx.bounce * 0.38;
    }
    for (const o of ornaments) {
      o.mesh.scale.setScalar(1 + Math.sin(elapsed * 2 + o.phase) * 0.12);
    }
    snow.rotation.y = -elapsed * 0.05;
    snow.position.y = Math.sin(elapsed * 0.22) * 0.35;
  };

  const onBurst = () => {
    if (gsap) {
      gsap.to(fx, { pulse: 1, duration: 0.22, yoyo: true, repeat: 1, ease: "power2.out", overwrite: "auto" });
      gsap.to(fx, { bounce: 1, duration: 0.3, yoyo: true, repeat: 1, ease: "power2.out", overwrite: "auto" });
    } else {
      fx.pulse = 1;
      fx.bounce = 1;
    }
  };

  return {
    root,
    update,
    onBurst,
    dispose: () => {
      for (const g of geometries) g.dispose();
      for (const m of materials) m.dispose();
    },
  };
}

interface ThreeEngineOptions {
  theme: FestiveTheme;
  canvas: HTMLCanvasElement;
  particleCount: number;
  dprCap: number;
  mobile: boolean;
  gsap: Gsap | null;
  onContextLost: () => void;
}

function createThreeEngine(THREE: ThreeNS, opts: ThreeEngineOptions): Engine {
  const { theme, canvas, particleCount, dprCap, mobile, gsap, onContextLost } = opts;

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
      ? buildCnyScene(THREE, gsap, particleCount, mobile, fx)
      : buildChristmasScene(THREE, gsap, particleCount, mobile, fx);
  scene.add(built.root);

  const pointer = { x: 0, y: 0, tx: 0, ty: 0 };
  let disposed = false;
  let raf = 0;
  let last = performance.now();
  let elapsed = 0;

  const frame = (now: number) => {
    raf = 0;
    if (disposed || document.hidden) return;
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
    raf = requestAnimationFrame(frame);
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
 *  Also serves calm mode under reduced motion: particles stay frozen
 *  at their seeded layout and only their opacity twinkles slowly.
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
  animate: boolean;
  /** Reduced-motion calm mode: no particle movement, opacity-only twinkle. */
  calm?: boolean;
}

function createCanvas2DEngine(opts: Canvas2DOptions): Engine {
  const { theme, canvas, particleCount, dprCap, animate } = opts;
  const calm = opts.calm === true;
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
    const baseVy0 = isCny ? (kind === 0 ? 14 + rng() * 22 : 4 + rng() * 8) : 10 + rng() * 26;
    // A small deterministic subset of CNY sparks rises instead of falling
    // so the animated field moves in multiple directions.
    const baseVy = isCny && kind === 1 && rng() < 0.2 ? -baseVy0 : baseVy0;
    const baseVx = (rng() - 0.5) * (isCny ? 16 : 8);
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

  // Calm mode: positions frozen, opacity-only twinkle (vestibular-safe).
  const drawCalm = (time: number) => {
    ctx.clearRect(0, 0, width, height);
    for (const p of particles) {
      ctx.globalAlpha = 0.35 + 0.35 * (0.5 + 0.5 * Math.sin(time * 0.9 + p.phase));
      drawShape(p);
    }
    ctx.globalAlpha = 1;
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
      const sway = theme === "christmas" ? Math.sin(time * 0.7 + p.phase) * 10 : 0;
      p.x += (p.vx + sway) * dt;
      p.y += p.vy * dt;
      p.rot += p.spin * dt;
      if (p.y > height + 20) {
        p.y = -20;
        p.x = rng() * width;
      } else if (p.y < -40) {
        p.y = height + 10;
      }
      if (p.x > width + 30) p.x = -30;
      else if (p.x < -30) p.x = width + 30;
    }

    for (let i = bursts.length - 1; i >= 0; i--) {
      const b = bursts[i];
      b.life -= dt;
      if (b.life <= 0) {
        bursts.splice(i, 1);
        continue;
      }
      b.vy += 50 * dt;
      b.vx *= 1 - Math.min(1, dt * 0.9);
      b.x += b.vx * dt;
      b.y += b.vy * dt;
    }
    for (let i = rings.length - 1; i >= 0; i--) {
      rings[i].age += dt;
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

  function frame(now: number) {
    raf = 0;
    if (disposed || document.hidden) return;
    const dt = Math.min(0.05, Math.max(0, (now - last) / 1000));
    last = now;
    elapsed += dt;
    update(dt, elapsed);
    draw(elapsed);
    raf = requestAnimationFrame(frame);
  }

  // Calm mode: RAF still runs (so visibility pausing stays uniform) but draws
  // are throttled to ~120ms and only change alpha — particles never move.
  const CALM_DRAW_INTERVAL = 120;
  let lastDraw = 0;
  let calmTime = 0;

  function calmFrame(now: number) {
    raf = 0;
    if (disposed || document.hidden) return;
    calmTime = now / 1000;
    if (now - lastDraw >= CALM_DRAW_INTERVAL) {
      lastDraw = now;
      drawCalm(calmTime);
    }
    raf = requestAnimationFrame(calmFrame);
  }

  const onResize = () => {
    resize();
    if (calm) drawCalm(calmTime);
    else if (!animate) draw(0);
  };

  resize();
  window.addEventListener("resize", onResize, { passive: true });

  if (calm) {
    document.addEventListener("visibilitychange", onVisibility);
    if (!document.hidden) {
      lastDraw = performance.now() - CALM_DRAW_INTERVAL;
      raf = requestAnimationFrame(calmFrame);
    }
  } else if (animate) {
    document.addEventListener("visibilitychange", onVisibility);
    if (!document.hidden) {
      last = performance.now();
      raf = requestAnimationFrame(frame);
    }
  } else {
    draw(0);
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
      if (!animate) draw(0);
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
  // Calm mode (reduced motion): DOM decorations twinkle via CSS opacity only.
  const [calm, setCalm] = useState(false);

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
    setCalm(quality.mode === "calm");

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
      if (quality.mode !== "calm") {
        try {
          const mod = await import("gsap");
          gsap = mod.gsap;
        } catch {
          gsap = null;
        }
        if (cancelled) return;
        if (gsap) gsapCtx = setupDomAnimations(gsap, root);
      }

      if (quality.mode === "calm") {
        // Reduced motion: no gsap/three, no pointer listeners — only the
        // frozen-layout 2D canvas with its opacity-only twinkle loop.
        engine = createCanvas2DEngine({
          theme,
          canvas,
          particleCount: quality.particleCount,
          dprCap: 1,
          animate: false,
          calm: true,
        });
        return;
      }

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
          particleCount: mobile ? 32 : 60,
          dprCap: 1,
          animate: true,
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
      className={`festive-layer festive-layer--${active}${calm ? " festive-calm" : ""} pointer-events-none fixed inset-0 z-[5] overflow-hidden`}
      aria-hidden="true"
      data-festive={active}
    >
      <canvas key={`${active}-${use2d ? "2d" : "gl"}`} ref={canvasRef} className="festive-canvas" />
      {active === "cny" ? <CnyDecorations /> : <ChristmasDecorations />}
    </div>
  );
}
