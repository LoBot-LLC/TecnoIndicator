/**
 * Procedural low-poly Christmas environment (self-contained; no imports from
 * FestiveThemeLayer). Builds the tree/star/ornament/gift/snow centerpiece plus
 * a surrounding village layer: snow ground, snowman, candy canes, lampposts
 * with a fairy-light garland + wreath, and Santa's sleigh on an oval flight.
 *
 * Draw-call budget: the centerpiece costs ~24 meshes; every repeated tiny part
 * (coal eyes, cane stripes, fairy lights, berries) is an InstancedMesh so the
 * whole scene stays under 60 draw calls with 3 point lights.
 */
import type * as ThreeTypes from "three";

export interface FestiveFx {
  pulse: number;
  bounce: number;
}

export interface FestiveScene {
  root: ThreeTypes.Group;
  update(dt: number, elapsed: number, pointer: { x: number; y: number }): void;
  onBurst(): void;
  dispose(): void;
}

type ThreeNS = typeof import("three");
type Gsap = typeof import("gsap").gsap;

/** Small deterministic PRNG so snow placement is stable across rebuilds. */
function mulberry32(seed: number): () => number {
  let a = seed >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

export function buildChristmasScene(
  THREE: ThreeNS,
  gsap: Gsap | null,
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
  root.position.set(mobile ? 0 : 1.75, mobile ? -0.15 : -0.3, 0);
  root.scale.setScalar(mobile ? 0.8 : 1);
  const rootBaseY = root.position.y;
  const rootBaseX = root.position.x;

  /* ------------------------------------------------------------------ *
   *  Centerpiece: tree, ornaments, star, gifts, snow (existing scene)  *
   * ------------------------------------------------------------------ */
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
  const ornaments: Array<{ mesh: ThreeTypes.Mesh; phase: number; baseY: number }> = [];
  for (let i = 0; i < 9; i++) {
    const level = levels[i % levels.length];
    const angle = i * 2.39996 + 0.4;
    const mesh = new THREE.Mesh(ornGeo, ornMats[i % ornMats.length]);
    mesh.position.set(Math.cos(angle) * level.r, level.y, Math.sin(angle) * level.r);
    tree.add(mesh);
    ornaments.push({ mesh, phase: i * 1.37, baseY: level.y });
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
    const box = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(spec.size[0], spec.size[1], spec.size[2])), boxMat);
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
  const rng = mulberry32(20251225);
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

  /* ------------------------------------------------------------------ *
   *  Environment: snow ground                                           *
   * ------------------------------------------------------------------ */
  const groundMat = trackMat(
    new THREE.MeshStandardMaterial({
      color: 0xdfeef2,
      emissive: 0x9ec8d8,
      emissiveIntensity: 0.08,
      roughness: 0.92,
      metalness: 0.02,
      flatShading: true,
    }),
  );
  const ground = new THREE.Mesh(trackGeo(new THREE.CylinderGeometry(4.6, 4.8, 0.14, 36)), groundMat);
  ground.position.y = -0.07;
  root.add(ground);

  /* ------------------------------------------------------------------ *
   *  Snowman                                                            *
   * ------------------------------------------------------------------ */
  const snowman = new THREE.Group();
  snowman.position.set(-2.1, 0, 0.85);
  root.add(snowman);

  const snowMat = trackMat(
    new THREE.MeshStandardMaterial({ color: 0xf2fbf7, roughness: 0.9, metalness: 0.02, flatShading: true }),
  );
  const coalMat = trackMat(
    new THREE.MeshStandardMaterial({ color: 0x141a18, roughness: 0.5, metalness: 0.1, flatShading: true }),
  );
  const carrotMat = trackMat(
    new THREE.MeshStandardMaterial({ color: 0xe0782a, roughness: 0.7, metalness: 0.05, flatShading: true }),
  );
  const scarfMat = trackMat(
    new THREE.MeshStandardMaterial({ color: 0xc9384a, roughness: 0.8, metalness: 0.05, flatShading: true }),
  );

  const bodySphereGeo = trackGeo(new THREE.SphereGeometry(0.4, 10, 8));
  const snowmanBody = new THREE.Mesh(bodySphereGeo, snowMat);
  snowmanBody.position.y = 0.34;
  snowman.add(snowmanBody);

  const headGroup = new THREE.Group();
  headGroup.position.y = 0.92;
  snowman.add(headGroup);
  const headSphereGeo = trackGeo(new THREE.SphereGeometry(0.26, 10, 8));
  headGroup.add(new THREE.Mesh(headSphereGeo, snowMat));
  const nose = new THREE.Mesh(trackGeo(new THREE.ConeGeometry(0.045, 0.24, 7)), carrotMat);
  nose.rotation.x = Math.PI / 2;
  nose.position.set(0, 0.02, 0.32);
  headGroup.add(nose);
  const eyeGeo = trackGeo(new THREE.SphereGeometry(0.028, 6, 5));
  const eyes = new THREE.InstancedMesh(eyeGeo, coalMat, 2);
  const eyeMatrix = new THREE.Matrix4();
  eyeMatrix.makeTranslation(-0.08, 0.08, 0.22);
  eyes.setMatrixAt(0, eyeMatrix);
  eyeMatrix.makeTranslation(0.08, 0.08, 0.22);
  eyes.setMatrixAt(1, eyeMatrix);
  headGroup.add(eyes);
  const hatCrown = new THREE.Mesh(trackGeo(new THREE.CylinderGeometry(0.16, 0.16, 0.22, 10)), coalMat);
  hatCrown.position.y = 0.34;
  headGroup.add(hatCrown);
  const hatBrim = new THREE.Mesh(trackGeo(new THREE.CylinderGeometry(0.27, 0.27, 0.035, 12)), coalMat);
  hatBrim.position.y = 0.22;
  headGroup.add(hatBrim);

  const scarf = new THREE.Mesh(trackGeo(new THREE.TorusGeometry(0.2, 0.06, 6, 14)), scarfMat);
  scarf.rotation.x = Math.PI / 2;
  scarf.position.y = 0.72;
  snowman.add(scarf);
  const scarfTail = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(0.1, 0.3, 0.05)), scarfMat);
  scarfTail.position.set(0.14, 0.55, 0.2);
  scarfTail.rotation.z = 0.18;
  snowman.add(scarfTail);

  const armGeo = trackGeo(new THREE.CylinderGeometry(0.02, 0.028, 0.55, 5));
  const armL = new THREE.Mesh(armGeo, trunkMat);
  armL.position.set(-0.42, 0.5, 0);
  armL.rotation.z = 1.05;
  snowman.add(armL);
  const armR = new THREE.Mesh(armGeo, trunkMat);
  armR.position.set(0.42, 0.5, 0);
  armR.rotation.z = -1.05;
  snowman.add(armR);

  /* ------------------------------------------------------------------ *
   *  Candy canes (white staff + half-torus hook + red ring stripes)     *
   * ------------------------------------------------------------------ */
  const caneWhiteMat = trackMat(
    new THREE.MeshStandardMaterial({ color: 0xf6fbf9, roughness: 0.45, metalness: 0.1, flatShading: true }),
  );
  const hollyRedMat = trackMat(
    new THREE.MeshStandardMaterial({
      color: 0xe05252,
      emissive: 0x4a0d0d,
      emissiveIntensity: 0.3,
      roughness: 0.4,
      metalness: 0.15,
      flatShading: true,
    }),
  );
  const caneStaffGeo = trackGeo(new THREE.CylinderGeometry(0.05, 0.05, 0.85, 7));
  const caneHookGeo = trackGeo(new THREE.TorusGeometry(0.14, 0.05, 6, 12, Math.PI));
  const caneStripeGeo = trackGeo(new THREE.CylinderGeometry(0.062, 0.062, 0.09, 7));
  const canes: Array<{ group: ThreeTypes.Group; baseRotZ: number; phase: number }> = [];
  const caneSpecs: Array<{ pos: [number, number, number]; tilt: number }> = [
    { pos: [1.6, 0, 1.3], tilt: 0.16 },
    { pos: [2.2, 0, -0.35], tilt: -0.12 },
  ];
  for (let i = 0; i < caneSpecs.length; i++) {
    const spec = caneSpecs[i];
    const cane = new THREE.Group();
    cane.position.set(spec.pos[0], 0.42, spec.pos[2]);
    cane.rotation.z = spec.tilt;
    const staff = new THREE.Mesh(caneStaffGeo, caneWhiteMat);
    cane.add(staff);
    const hook = new THREE.Mesh(caneHookGeo, caneWhiteMat);
    hook.position.set(-0.14, 0.425, 0);
    cane.add(hook);
    // Stripes must rock with the cane, so each cane owns a small InstancedMesh.
    const stripes = new THREE.InstancedMesh(caneStripeGeo, hollyRedMat, 2);
    const stripeMatrix = new THREE.Matrix4();
    stripeMatrix.makeTranslation(0, -0.18, 0);
    stripes.setMatrixAt(0, stripeMatrix);
    stripeMatrix.makeTranslation(0, 0.12, 0);
    stripes.setMatrixAt(1, stripeMatrix);
    cane.add(stripes);
    root.add(cane);
    canes.push({ group: cane, baseRotZ: spec.tilt, phase: i * 2.1 });
  }

  /* ------------------------------------------------------------------ *
   *  Lampposts + garland + wreath                                       *
   * ------------------------------------------------------------------ */
  const poleMat = trackMat(
    new THREE.MeshStandardMaterial({ color: 0x1c2622, roughness: 0.6, metalness: 0.45, flatShading: true }),
  );
  const lampMat = trackMat(
    new THREE.MeshStandardMaterial({
      color: 0xffd27a,
      emissive: 0xffb347,
      emissiveIntensity: 1.4,
      roughness: 0.35,
      metalness: 0.2,
    }),
  );
  const poleGeo = trackGeo(new THREE.CylinderGeometry(0.05, 0.07, 2.0, 7));
  const collarGeo = trackGeo(new THREE.BoxGeometry(0.24, 0.045, 0.045));
  const lampGeo = trackGeo(new THREE.SphereGeometry(0.13, 9, 7));
  const capGeo = trackGeo(new THREE.ConeGeometry(0.11, 0.16, 7));
  const lampSpecs: Array<[number, number]> = [
    [-2.7, -1.3],
    [2.5, -1.7],
  ];
  const lampMeshes: ThreeTypes.Mesh[] = [];
  for (const [x, z] of lampSpecs) {
    const post = new THREE.Group();
    post.position.set(x, 0, z);
    const pole = new THREE.Mesh(poleGeo, poleMat);
    pole.position.y = 1.0;
    post.add(pole);
    const collar = new THREE.Mesh(collarGeo, poleMat);
    collar.position.y = 1.78;
    post.add(collar);
    const lamp = new THREE.Mesh(lampGeo, lampMat);
    lamp.position.y = 1.95;
    post.add(lamp);
    const cap = new THREE.Mesh(capGeo, poleMat);
    cap.position.y = 2.1;
    post.add(cap);
    root.add(post);
    lampMeshes.push(lamp);
  }

  // ONE shared warm point light between the posts keeps the light budget at 3.
  const lampLight = new THREE.PointLight(0xffc477, 6, 9, 2);
  lampLight.position.set(-0.1, 2.0, -1.5);
  root.add(lampLight);

  // Garland catenary sags between the two lamp heads.
  const garlandCurve = new THREE.QuadraticBezierCurve3(
    new THREE.Vector3(-2.7, 1.95, -1.3),
    new THREE.Vector3(-0.1, 1.15, -1.5),
    new THREE.Vector3(2.5, 1.95, -1.7),
  );
  const garland = new THREE.Mesh(
    trackGeo(new THREE.TubeGeometry(garlandCurve, 24, 0.035, 6, false)),
    pineMatB,
  );
  root.add(garland);

  const fairyGeo = trackGeo(new THREE.SphereGeometry(0.05, 7, 6));
  const fairyMat = trackMat(
    new THREE.MeshStandardMaterial({
      color: 0xfff2c8,
      emissive: 0xffd98a,
      emissiveIntensity: 1.7,
      roughness: 0.3,
      metalness: 0.1,
    }),
  );
  const fairyT = [0.14, 0.27, 0.41, 0.55, 0.7, 0.86];
  const fairyLights = new THREE.InstancedMesh(fairyGeo, fairyMat, fairyT.length);
  const fairyBase: ThreeTypes.Vector3[] = [];
  const fairyDummy = new THREE.Object3D();
  for (let i = 0; i < fairyT.length; i++) {
    const p = garlandCurve.getPoint(fairyT[i]);
    fairyBase.push(p.clone());
    fairyDummy.position.copy(p);
    fairyDummy.scale.setScalar(1);
    fairyDummy.updateMatrix();
    fairyLights.setMatrixAt(i, fairyDummy.matrix);
  }
  root.add(fairyLights);

  // Wreath hanging under the garland's midpoint, berries as one instanced mesh.
  const wreath = new THREE.Group();
  wreath.position.copy(garlandCurve.getPoint(0.5));
  wreath.position.y -= 0.34;
  root.add(wreath);
  const wreathRing = new THREE.Mesh(trackGeo(new THREE.TorusGeometry(0.28, 0.07, 7, 18)), pineMatA);
  wreath.add(wreathRing);
  const berryGeo = trackGeo(new THREE.SphereGeometry(0.045, 6, 5));
  const berries = new THREE.InstancedMesh(berryGeo, hollyRedMat, 4);
  const berryMatrix = new THREE.Matrix4();
  for (let i = 0; i < 4; i++) {
    const a = (i / 4) * Math.PI * 2 + 0.5;
    berryMatrix.makeTranslation(Math.cos(a) * 0.28, Math.sin(a) * 0.28, 0.06);
    berries.setMatrixAt(i, berryMatrix);
  }
  wreath.add(berries);

  /* ------------------------------------------------------------------ *
   *  Santa's sleigh — slow oval flight around the tree                  *
   * ------------------------------------------------------------------ */
  const sleigh = new THREE.Group();
  root.add(sleigh);
  const sleighMat = trackMat(
    new THREE.MeshStandardMaterial({ color: 0xc9384a, roughness: 0.45, metalness: 0.25, flatShading: true }),
  );
  const sleighBody = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(0.56, 0.2, 0.3)), sleighMat);
  sleighBody.position.y = 0.14;
  sleigh.add(sleighBody);
  const runnerGeo = trackGeo(new THREE.TorusGeometry(0.2, 0.035, 6, 12, Math.PI));
  for (const side of [-1, 1]) {
    const runner = new THREE.Mesh(runnerGeo, ribbonMat);
    runner.position.set(-0.12, 0.04, side * 0.14);
    runner.rotation.y = Math.PI / 2;
    sleigh.add(runner);
  }
  const sack = new THREE.Mesh(trackGeo(new THREE.SphereGeometry(0.17, 8, 6)), trunkMat);
  sack.position.set(-0.14, 0.32, 0);
  sack.scale.set(1, 0.85, 1);
  sleigh.add(sack);

  // Flight ellipse: slightly larger than the snowman's orbit distance.
  const sleighA = 3.0;
  const sleighB = 2.2;

  /* ------------------------------------------------------------------ *
   *  Animation                                                          *
   * ------------------------------------------------------------------ */
  const update = (_dt: number, elapsed: number, pointer: { x: number; y: number }) => {
    root.rotation.y = elapsed * 0.3 * speed + pointer.x * 0.34;
    root.rotation.x = pointer.y * 0.12;
    // Idle float + lateral drift keep the whole scene alive even at rest.
    root.position.y = rootBaseY + Math.sin(elapsed * 0.5 * speed) * 0.24;
    root.position.x = rootBaseX + Math.sin(elapsed * 0.45 * speed) * 0.08;
    tree.rotation.z = Math.sin(elapsed * 0.8 * speed) * 0.06;
    starSpin.rotation.y = elapsed * 1.6 * speed;
    const pulseScale = 1 + fx.pulse * 0.5;
    starSpin.scale.setScalar(pulseScale);
    starLight.intensity = 20 + fx.pulse * 30 + Math.sin(elapsed * 2.6) * 4;

    gifts.forEach((g, i) => {
      g.group.position.y = g.baseY + Math.sin(elapsed * 1.1 * speed + i) * 0.08 + fx.bounce * 0.38;
    });
    for (const o of ornaments) {
      o.mesh.scale.setScalar(1 + Math.sin(elapsed * 2 * speed + o.phase) * 0.12);
      o.mesh.position.y = o.baseY + Math.sin(elapsed * 1.6 * speed + o.phase) * 0.05;
    }
    snow.rotation.y = -elapsed * 0.12 * speed;
    snow.position.y = Math.sin(elapsed * 0.22 * speed) * 0.45;

    // Snowman: gentle wobble + head/scarf bob.
    snowman.rotation.z = Math.sin(elapsed * 0.9 * speed) * 0.05;
    headGroup.position.y = 0.92 + Math.sin(elapsed * 1.3 * speed + 1.2) * 0.03;
    scarf.position.y = 0.72 + Math.sin(elapsed * 1.3 * speed) * 0.02;
    armL.rotation.z = 1.05 + Math.sin(elapsed * 1.1 * speed) * 0.08;
    armR.rotation.z = -1.05 - Math.sin(elapsed * 1.1 * speed + 0.8) * 0.08;

    // Candy canes rock on their planted base.
    for (const cane of canes) {
      cane.group.rotation.z = cane.baseRotZ + Math.sin(elapsed * 0.9 * speed + cane.phase) * 0.1;
    }

    // Lamppost glow breathes; bursts flare it alongside the star.
    const breathe = 1.25 + Math.sin(elapsed * 1.7 * speed) * 0.35 + fx.pulse * 1.6;
    lampMat.emissiveIntensity = breathe;
    lampLight.intensity = 5 + breathe * 2.2;

    // Fairy lights twinkle on staggered phases (scale pulse on shared material).
    for (let i = 0; i < fairyBase.length; i++) {
      fairyDummy.position.copy(fairyBase[i]);
      fairyDummy.position.y += Math.sin(elapsed * 1.8 * speed + i * 1.9) * 0.02;
      fairyDummy.scale.setScalar(0.72 + 0.34 * (0.5 + 0.5 * Math.sin(elapsed * 2.6 * speed + i * 2.3)));
      fairyDummy.updateMatrix();
      fairyLights.setMatrixAt(i, fairyDummy.matrix);
    }
    fairyLights.instanceMatrix.needsUpdate = true;

    // Wreath sways on its hang point.
    wreath.rotation.z = Math.sin(elapsed * 0.7 * speed) * 0.09;
    wreath.rotation.x = Math.sin(elapsed * 0.5 * speed + 0.7) * 0.06;

    // Sleigh flies a slow oval around the tree, banking into the turn.
    const a = elapsed * 0.35 * speed;
    sleigh.position.set(Math.cos(a) * sleighA, 0.42 + Math.sin(elapsed * 1.4 * speed) * 0.06, Math.sin(a) * sleighB);
    sleigh.rotation.y = -a + Math.PI / 2;
    sleigh.rotation.z = 0.18 * Math.sin(a);
    sleigh.rotation.x = Math.sin(elapsed * 1.2 * speed) * 0.04;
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
