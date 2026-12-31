/**
 * Standalone CNY festive 3D scene, extracted from FestiveThemeLayer so the
 * environment can grow independently. Mirrors the BuiltScene contract:
 * root / update(dt, elapsed, pointer) / onBurst / dispose. THREE and gsap are
 * injected so the module stays import-free until the integrator wires it.
 */
import type * as ThreeTypes from "three";

export interface FestiveFx {
  pulse: number;
  bounce: number;
}

export interface FestiveScene {
  root: ThreeTypes.Group;
  update: (dt: number, elapsed: number, pointer: { x: number; y: number }) => void;
  onBurst: () => void;
  dispose: () => void;
}

export function buildCnyScene(
  THREE: typeof import("three"),
  gsap: typeof import("gsap").gsap | null,
  particleCount: number,
  mobile: boolean,
  fx: FestiveFx,
  gentle: boolean,
): FestiveScene {
  const speed = gentle ? 0.55 : 1;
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

  const coreGeo = trackGeo(new THREE.IcosahedronGeometry(0.68, 1));
  const capGeo = trackGeo(new THREE.CylinderGeometry(0.34, 0.4, 0.16, 12));
  const knotGeo = trackGeo(new THREE.SphereGeometry(0.1, 8, 6));
  const tasselGeo = trackGeo(new THREE.CylinderGeometry(0.045, 0.11, 0.62, 6));

  const core = new THREE.Mesh(coreGeo, coreMat);
  core.scale.set(1, 0.86, 1);
  lantern.add(core);
  const topCap = new THREE.Mesh(capGeo, goldMat);
  topCap.position.y = 0.66;
  lantern.add(topCap);
  const bottomCap = new THREE.Mesh(capGeo, goldMat);
  bottomCap.position.y = -0.66;
  bottomCap.rotation.x = Math.PI;
  lantern.add(bottomCap);
  const knot = new THREE.Mesh(knotGeo, goldMat);
  knot.position.y = -0.77;
  lantern.add(knot);
  const tassel = new THREE.Mesh(tasselGeo, goldMat);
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
  const rng = mulberry32(20260129);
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

  /* ----------------------------- environment ----------------------------- */

  // Lantern string: 5 small lanterns on a sagging catenary across the upper
  // back. All share the centerpiece geometries; each body gets its own
  // material only so the emissive pulse can be phase-shifted per lantern.
  interface HangingLantern {
    group: ThreeTypes.Group;
    bodyMat: ThreeTypes.MeshStandardMaterial;
    swaySpeed: number;
    swayAmp: number;
    phase: number;
    glowSpeed: number;
  }
  const hangLanterns: HangingLantern[] = [];
  const hangAnchorY = 2.55;
  const hangZ = -2.7;
  const stringPositions: number[] = [];
  for (let i = 0; i < 5; i++) {
    const x = -2.2 + i * 1.1;
    // Sag: ends hang higher than the middle.
    const y = 2.05 - Math.pow(Math.abs(x) / 2.2, 2) * 0.5;
    const group = new THREE.Group();
    group.position.set(x, y, hangZ);
    const s = 0.4;
    const bodyMat = trackMat(
      new THREE.MeshStandardMaterial({
        color: 0xd81b3c,
        emissive: 0xc4123a,
        emissiveIntensity: 0.5,
        roughness: 0.42,
        metalness: 0.12,
        flatShading: true,
      }),
    );
    const body = new THREE.Mesh(coreGeo, bodyMat);
    body.scale.set(s, s * 0.86, s);
    group.add(body);
    const cap = new THREE.Mesh(capGeo, goldMat);
    cap.scale.setScalar(s);
    cap.position.y = 0.66 * s;
    group.add(cap);
    const tassel = new THREE.Mesh(tasselGeo, goldMat);
    tassel.scale.setScalar(s);
    tassel.position.y = -0.98 * s;
    group.add(tassel);
    root.add(group);
    hangLanterns.push({
      group,
      bodyMat,
      swaySpeed: 0.55 + i * 0.09,
      swayAmp: 0.07 + (i % 3) * 0.025,
      phase: i * 1.31,
      glowSpeed: 0.8 + (i % 4) * 0.17,
    });
    // One dark segment per lantern in a single LineSegments draw call.
    stringPositions.push(x, y + 0.3 * s, hangZ, x, hangAnchorY, hangZ);
  }
  const stringGeo = trackGeo(new THREE.BufferGeometry());
  stringGeo.setAttribute("position", new THREE.BufferAttribute(new Float32Array(stringPositions), 3));
  const stringLineMat = trackMat(new THREE.LineBasicMaterial({ color: 0x2a0808 }));
  const stringLine = new THREE.LineSegments(stringGeo, stringLineMat);
  root.add(stringLine);

  // Paifang gate at the back: static frame, only the gold trim shimmers.
  const gate = new THREE.Group();
  gate.position.set(0.9, -1.15, -3.1);
  gate.scale.setScalar(0.9);
  root.add(gate);
  const gateTrimMat = trackMat(
    new THREE.MeshStandardMaterial({
      color: 0xf3c05a,
      emissive: 0xffb84d,
      emissiveIntensity: 0.45,
      roughness: 0.3,
      metalness: 0.85,
      flatShading: true,
    }),
  );
  const columnGeo = trackGeo(new THREE.CylinderGeometry(0.09, 0.11, 1.6, 8));
  for (const sx of [-0.75, 0.75]) {
    const column = new THREE.Mesh(columnGeo, envelopeMat);
    column.position.set(sx, 0.8, 0);
    gate.add(column);
  }
  const beamGeo = trackGeo(new THREE.BoxGeometry(1.92, 0.14, 0.18));
  const beamLow = new THREE.Mesh(beamGeo, envelopeMat);
  beamLow.position.y = 1.28;
  gate.add(beamLow);
  const beamHigh = new THREE.Mesh(beamGeo, gateTrimMat);
  beamHigh.position.y = 1.52;
  gate.add(beamHigh);
  // 4-sided flattened cone reads as a hipped roof under flatShading.
  const roof = new THREE.Mesh(trackGeo(new THREE.ConeGeometry(1.0, 0.34, 4)), envelopeMat);
  roof.position.y = 1.76;
  roof.rotation.y = Math.PI / 4;
  roof.scale.set(1.25, 1, 0.9);
  gate.add(roof);
  const eaveGeo = trackGeo(new THREE.BoxGeometry(0.62, 0.05, 0.26));
  const eaveL = new THREE.Mesh(eaveGeo, gateTrimMat);
  eaveL.position.set(-0.66, 1.66, 0);
  eaveL.rotation.z = 0.42;
  gate.add(eaveL);
  const eaveR = new THREE.Mesh(eaveGeo, gateTrimMat);
  eaveR.position.set(0.66, 1.66, 0);
  eaveR.rotation.z = -0.42;
  gate.add(eaveR);

  // Koi pond hint under the centerpiece: translucent water disc + two koi.
  const waterMat = trackMat(
    new THREE.MeshStandardMaterial({
      color: 0x123c3c,
      emissive: 0x40121a,
      emissiveIntensity: 0.5,
      roughness: 0.25,
      metalness: 0.1,
      transparent: true,
      opacity: 0.35,
      depthWrite: false,
      flatShading: true,
    }),
  );
  const water = new THREE.Mesh(trackGeo(new THREE.CircleGeometry(1.75, 24)), waterMat);
  water.rotation.x = -Math.PI / 2;
  water.position.y = -1.72;
  root.add(water);
  const koiMat = trackMat(
    new THREE.MeshStandardMaterial({
      color: 0xff8a3d,
      emissive: 0xd1490f,
      emissiveIntensity: 0.65,
      roughness: 0.4,
      metalness: 0.15,
      flatShading: true,
    }),
  );
  const koiBodyGeo = trackGeo(new THREE.SphereGeometry(1, 8, 6));
  const koiTailGeo = trackGeo(new THREE.ConeGeometry(0.09, 0.2, 6));
  interface Koi {
    group: ThreeTypes.Group;
    tail: ThreeTypes.Mesh;
    radius: number;
    speed: number;
    phase: number;
    baseY: number;
  }
  const koi: Koi[] = [];
  const koiSpecs = [
    { radius: 1.05, speed: 0.5, phase: 0.4, baseY: -1.52 },
    { radius: 1.45, speed: -0.36, phase: 2.6, baseY: -1.44 },
  ];
  for (const spec of koiSpecs) {
    const group = new THREE.Group();
    const body = new THREE.Mesh(koiBodyGeo, koiMat);
    body.scale.set(0.16, 0.12, 0.36);
    group.add(body);
    const tail = new THREE.Mesh(koiTailGeo, koiMat);
    tail.position.z = 0.44;
    tail.rotation.x = Math.PI / 2;
    group.add(tail);
    root.add(group);
    koi.push({ group, tail, ...spec });
  }

  // Yuanbao ingots resting near the gate: squat scaled sphere + torus rim.
  const ingotBodyGeo = trackGeo(new THREE.SphereGeometry(0.14, 8, 6));
  const ingotRimGeo = trackGeo(new THREE.TorusGeometry(0.13, 0.035, 6, 12));
  interface Ingot {
    group: ThreeTypes.Group;
    baseY: number;
    phase: number;
    spin: number;
  }
  const ingots: Ingot[] = [];
  const ingotSpecs = [
    { x: 1.6, y: -1.42, z: -2.3, phase: 0 },
    { x: 2.1, y: -1.5, z: -2.75, phase: 1.7 },
    { x: 1.15, y: -1.5, z: -2.8, phase: 3.4 },
  ];
  for (const spec of ingotSpecs) {
    const group = new THREE.Group();
    group.position.set(spec.x, spec.y, spec.z);
    const body = new THREE.Mesh(ingotBodyGeo, goldMat);
    body.scale.set(1.4, 0.7, 1.0);
    group.add(body);
    const rim = new THREE.Mesh(ingotRimGeo, goldMat);
    rim.rotation.x = Math.PI / 2;
    rim.position.y = 0.07;
    rim.scale.set(1.3, 0.9, 1);
    group.add(rim);
    root.add(group);
    ingots.push({ group, baseY: spec.y, phase: spec.phase, spin: 0.22 + spec.phase * 0.05 });
  }

  // Firecracker string: crackers + gold bands as two InstancedMeshes; the
  // bottom cracker is separate so it alone can flash its emissive.
  const firecracker = new THREE.Group();
  firecracker.position.set(-2.4, 2.3, -1.9);
  root.add(firecracker);
  const crackerGeo = trackGeo(new THREE.CylinderGeometry(0.045, 0.045, 0.14, 6));
  const bandGeo = trackGeo(new THREE.CylinderGeometry(0.05, 0.05, 0.03, 6));
  const crackerCount = 8;
  const dummy = new THREE.Object3D();
  const crackers = new THREE.InstancedMesh(crackerGeo, envelopeMat, crackerCount - 1);
  const bands = new THREE.InstancedMesh(bandGeo, goldMat, crackerCount);
  for (let i = 0; i < crackerCount; i++) {
    const y = -0.14 - i * 0.17;
    if (i < crackerCount - 1) {
      dummy.position.set(0, y, 0);
      dummy.rotation.set(0, i * 0.5, 0);
      dummy.updateMatrix();
      crackers.setMatrixAt(i, dummy.matrix);
    }
    dummy.position.set(0, y + 0.085, 0);
    dummy.rotation.set(0, 0, 0);
    dummy.updateMatrix();
    bands.setMatrixAt(i, dummy.matrix);
  }
  firecracker.add(crackers, bands);
  const flashMat = trackMat(
    new THREE.MeshStandardMaterial({
      color: 0xd81b3c,
      emissive: 0xff5a2a,
      emissiveIntensity: 0.2,
      roughness: 0.45,
      metalness: 0.12,
      flatShading: true,
    }),
  );
  const flashCracker = new THREE.Mesh(crackerGeo, flashMat);
  flashCracker.position.y = -0.14 - (crackerCount - 1) * 0.17;
  firecracker.add(flashCracker);
  const cordGeo = trackGeo(new THREE.CylinderGeometry(0.008, 0.008, crackerCount * 0.17 + 0.2, 4));
  const cord = new THREE.Mesh(cordGeo, stringLineMat);
  cord.position.y = -((crackerCount * 0.17) / 2);
  firecracker.add(cord);
  let burstFlash = 0;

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
    root.rotation.y = elapsed * 0.34 * speed + pointer.x * 0.34;
    root.rotation.x = pointer.y * 0.16;
    root.rotation.z = Math.sin(elapsed * 0.4 * speed) * 0.04;
    // Idle float keeps the whole scene alive even at rest.
    root.position.y = rootBaseY + Math.sin(elapsed * 0.8 * speed) * 0.28;
    bob.position.y = Math.sin(elapsed * 0.9 * speed) * 0.08;
    lantern.rotation.z = -0.1 + Math.sin(elapsed * 0.9 * speed) * 0.14;
    lantern.scale.setScalar(1 + fx.pulse * 0.07);
    coreMat.emissiveIntensity = 0.55 + fx.pulse * 1.15;
    glowLight.intensity = 26 + fx.pulse * 34 + Math.sin(elapsed * 2.2) * 4;

    orbit.rotation.z = Math.sin(elapsed * 0.3 * speed) * 0.08;
    for (const o of orbiters) {
      const a = o.phase + elapsed * o.speed * speed * 1.7;
      o.mesh.position.set(
        Math.cos(a) * o.radius,
        o.y + Math.sin(elapsed * 0.8 * speed + o.phase) * 0.24,
        Math.sin(a) * o.radius,
      );
      o.mesh.rotation.y = a * 1.6;
    }
    points.rotation.y = elapsed * 0.12 * speed;
    points.position.y = Math.sin(elapsed * 0.22 * speed) * 0.55;

    for (const h of hangLanterns) {
      h.group.rotation.z = Math.sin(elapsed * h.swaySpeed * speed + h.phase) * h.swayAmp;
      h.bodyMat.emissiveIntensity = 0.5 + Math.sin(elapsed * h.glowSpeed * speed + h.phase) * 0.22;
    }

    // The gate only shimmers; the frame itself stays rigid.
    gateTrimMat.emissiveIntensity = 0.45 + Math.sin(elapsed * 0.5 * speed) * 0.12;

    for (const k of koi) {
      const a = k.phase + elapsed * k.speed * speed;
      k.group.position.set(Math.cos(a) * k.radius, k.baseY + Math.sin(elapsed * 0.9 * speed + k.phase) * 0.06, Math.sin(a) * k.radius);
      k.group.rotation.y = -a + Math.PI / 2;
      // Bank into the turn; reverse direction for the counter-rotating koi.
      k.group.rotation.z = Math.sign(k.speed) * 0.28 + Math.sin(elapsed * 0.7 * speed + k.phase) * 0.08;
      k.tail.rotation.y = Math.sin(elapsed * 5 * speed + k.phase) * 0.35;
    }

    water.scale.setScalar(1 + Math.sin(elapsed * 0.6 * speed) * 0.025);
    water.position.y = -1.72 + Math.sin(elapsed * 0.8 * speed) * 0.04;

    for (const ing of ingots) {
      ing.group.position.y = ing.baseY + Math.sin(elapsed * (0.8 + ing.phase * 0.1) * speed + ing.phase) * 0.05;
      ing.group.rotation.y = elapsed * ing.spin * speed;
    }

    firecracker.rotation.z = Math.sin(elapsed * 0.6 * speed) * 0.07;
    burstFlash = Math.max(0, burstFlash - dt * 2.4);
    const s = Math.sin(elapsed * 2.2 * speed);
    // Periodic flash: a sine threshold gates a short bright spike.
    const periodic = s > 0.82 ? (s - 0.82) / 0.18 : 0;
    flashMat.emissiveIntensity = 0.2 + periodic * 2.2 + burstFlash * 2.4;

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
    burstFlash = 1;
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

/** Local mulberry32 so this module stays independent of src/lib. */
function mulberry32(seed: number): () => number {
  let state = seed >>> 0;
  return () => {
    state = (state + 0x6d2b79f5) >>> 0;
    let t = state;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}
