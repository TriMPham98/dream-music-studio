import * as THREE from "three";
import { fabricTexture, floorTexture, grainTexture, rugTexture, skylineTexture } from "./textures.js";

export const ROOM = { w: 10, d: 8, h: 3.4 };

function mesh(geo, mat, x = 0, y = 0, z = 0, parent) {
  const m = new THREE.Mesh(geo, mat);
  m.position.set(x, y, z);
  m.receiveShadow = true;
  m.castShadow = true;
  parent?.add(m);
  return m;
}

/**
 * The room shell: floor, walls, ceiling, window, acoustic treatment, slat wall,
 * rug, lights. Returns { group, lights } — lights are added to group too.
 */
export function buildRoom() {
  const g = new THREE.Group();
  g.name = "Room";
  const { w, d, h } = ROOM;

  // floor
  const floorTex = floorTexture();
  floorTex.repeat.set(w / 3.2, d / 3.2);
  const floor = mesh(new THREE.PlaneGeometry(w, d), new THREE.MeshStandardMaterial({ map: floorTex, roughness: 0.42, metalness: 0 }), 0, 0, 0, g);
  floor.rotation.x = -Math.PI / 2;
  floor.castShadow = false;
  floor.name = "floor";

  // walls: warm plaster
  const wallMat = new THREE.MeshStandardMaterial({ map: grainTexture("#2b2a30", { amount: 0.05, repeat: [8, 4], size: 128 }), roughness: 0.92 });
  const walls = [
    { pos: [0, h / 2, -d / 2], rot: 0, len: w }, // back
    { pos: [0, h / 2, d / 2], rot: Math.PI, len: w }, // front
    { pos: [-w / 2, h / 2, 0], rot: Math.PI / 2, len: d }, // left
    { pos: [w / 2, h / 2, 0], rot: -Math.PI / 2, len: d }, // right
  ];
  for (const wl of walls) {
    let geo = new THREE.PlaneGeometry(wl.len, h);
    const m = mesh(geo, wallMat, ...wl.pos, g);
    m.rotation.y = wl.rot;
    m.castShadow = false;
  }

  // ceiling with wood slats
  const ceil = mesh(new THREE.PlaneGeometry(w, d), new THREE.MeshStandardMaterial({ color: 0x1b1a1e, roughness: 0.95 }), 0, h, 0, g);
  ceil.rotation.x = Math.PI / 2;
  ceil.castShadow = false;
  const slatMat = new THREE.MeshStandardMaterial({ color: 0x8a5a33, roughness: 0.6 });
  const ceilSlats = new THREE.InstancedMesh(new THREE.BoxGeometry(0.05, 0.05, d - 0.4), slatMat, 70);
  for (let i = 0; i < 70; i++) {
    ceilSlats.setMatrixAt(i, new THREE.Matrix4().makeTranslation(-w / 2 + 0.3 + i * ((w - 0.6) / 69), h - 0.03, 0));
  }
  ceilSlats.receiveShadow = true;
  g.add(ceilSlats);

  // baseboards
  const base = new THREE.MeshStandardMaterial({ color: 0x15141a, roughness: 0.6 });
  mesh(new THREE.BoxGeometry(w, 0.1, 0.02), base, 0, 0.05, -d / 2 + 0.01, g);
  mesh(new THREE.BoxGeometry(w, 0.1, 0.02), base, 0, 0.05, d / 2 - 0.01, g);
  mesh(new THREE.BoxGeometry(0.02, 0.1, d), base, -w / 2 + 0.01, 0.05, 0, g);
  mesh(new THREE.BoxGeometry(0.02, 0.1, d), base, w / 2 - 0.01, 0.05, 0, g);

  // back wall: walnut slat feature wall behind the guitars
  const slatWallW = 6.4;
  const slatCount = 80;
  const felt = mesh(new THREE.BoxGeometry(slatWallW, h - 0.6, 0.02), new THREE.MeshStandardMaterial({ color: 0x0d0d10, roughness: 1 }), -0.6, (h - 0.6) / 2 + 0.3, -d / 2 + 0.012, g);
  felt.castShadow = false;
  const walnut = new THREE.MeshStandardMaterial({ map: grainTexture("#5a3620", { amount: 0.12, repeat: [1, 6], seed: 2 }), roughness: 0.55 });
  const slats = new THREE.InstancedMesh(new THREE.BoxGeometry(0.035, h - 0.6, 0.03), walnut, slatCount);
  for (let i = 0; i < slatCount; i++) {
    slats.setMatrixAt(i, new THREE.Matrix4().makeTranslation(-0.6 - slatWallW / 2 + 0.03 + i * ((slatWallW - 0.06) / (slatCount - 1)), (h - 0.6) / 2 + 0.3, -d / 2 + 0.035));
  }
  slats.receiveShadow = true;
  g.add(slats);

  // acoustic panels (fabric) on right wall and front wall
  const panelColors = ["#3d4a5c", "#6b3b2f", "#2f4a45", "#58504a"];
  const panelMat = panelColors.map((c, i) => new THREE.MeshStandardMaterial({ map: fabricTexture(c, { seed: i + 1, repeat: [2, 3] }), roughness: 1 }));
  for (let i = 0; i < 4; i++) {
    const p = mesh(new THREE.BoxGeometry(0.08, 1.2, 0.6), panelMat[i % 4], w / 2 - 0.04, 1.75, -2.6 + i * 1.6, g);
    p.castShadow = false;
  }
  for (let i = 0; i < 5; i++) {
    const p = mesh(new THREE.BoxGeometry(0.6, 1.2, 0.08), panelMat[(i + 1) % 4], -3.2 + i * 1.6, 1.75, d / 2 - 0.04, g);
    p.castShadow = false;
  }
  // right side of back wall: bass trap columns
  for (const x of [3.3, 4.4]) mesh(new THREE.BoxGeometry(0.7, h - 0.4, 0.14), panelMat[3], x, h / 2, -d / 2 + 0.07, g).castShadow = false;

  // left wall: big window with skyline
  const winW = 4.2;
  const winH = 2.0;
  const winY = 1.55;
  const winZ = -0.4;
  const sky = new THREE.Mesh(new THREE.PlaneGeometry(winW, winH), new THREE.MeshBasicMaterial({ map: skylineTexture() }));
  sky.position.set(-w / 2 + 0.005, winY, winZ);
  sky.rotation.y = Math.PI / 2;
  g.add(sky);
  const frameMat = new THREE.MeshStandardMaterial({ color: 0x111114, metalness: 0.6, roughness: 0.35 });
  for (const [sw, sh, dz, dy] of [
    [0.08, winH + 0.08, -winW / 2, 0],
    [0.08, winH + 0.08, winW / 2, 0],
    [0.05, winH, -winW / 6, 0],
    [0.05, winH, winW / 6, 0],
    [winW + 0.08, 0.08, 0, winH / 2],
    [winW + 0.08, 0.08, 0, -winH / 2],
  ]) {
    mesh(new THREE.BoxGeometry(0.08, sh, sw), frameMat, -w / 2 + 0.04, winY + dy, winZ + dz, g);
  }
  mesh(new THREE.BoxGeometry(0.28, 0.04, winW + 0.2), new THREE.MeshStandardMaterial({ color: 0x6a4428, roughness: 0.5 }), -w / 2 + 0.14, winY - winH / 2 - 0.06, winZ, g);
  // glass sheen
  const glass = new THREE.Mesh(new THREE.PlaneGeometry(winW, winH), new THREE.MeshPhysicalMaterial({ color: 0xffffff, transparent: true, opacity: 0.08, roughness: 0.05, metalness: 0, transmission: 0 }));
  glass.position.set(-w / 2 + 0.03, winY, winZ);
  glass.rotation.y = Math.PI / 2;
  g.add(glass);
  // moonlight through the window
  const moon = new THREE.DirectionalLight(0x8fa6ff, 0.35);
  moon.position.set(-w / 2 - 2, 3.5, winZ - 1);
  moon.target.position.set(-1, 0, 0);
  g.add(moon, moon.target);

  // rug under the piano
  const rug = mesh(new THREE.PlaneGeometry(3.4, 4.6), new THREE.MeshStandardMaterial({ map: rugTexture(), roughness: 1 }), -2.4, 0.004, 0.6, g);
  rug.rotation.x = -Math.PI / 2;
  rug.rotation.z = 0.55;
  rug.castShadow = false;
  // a second, smaller runner in front of the amp
  const runner = mesh(new THREE.PlaneGeometry(2.2, 1.4), new THREE.MeshStandardMaterial({ map: fabricTexture("#2a2f3a", { contrast: 0.25, repeat: [6, 4] }), roughness: 1 }), 2.6, 0.004, -2.4, g);
  runner.rotation.x = -Math.PI / 2;
  runner.castShadow = false;

  // LED cove: warm strip along the top of the walls
  const ledMat = new THREE.MeshBasicMaterial({ color: 0xffb36b });
  for (const [sx, sz, lx, lz] of [
    [w - 0.2, 0.02, 0, -d / 2 + 0.06],
    [w - 0.2, 0.02, 0, d / 2 - 0.06],
    [0.02, d - 0.2, -w / 2 + 0.06, 0],
    [0.02, d - 0.2, w / 2 - 0.06, 0],
  ]) {
    const strip = new THREE.Mesh(new THREE.BoxGeometry(sx, 0.015, sz), ledMat);
    strip.position.set(lx, h - 0.12, lz);
    g.add(strip);
  }

  // --- lights
  const lights = {};
  lights.hemi = new THREE.HemisphereLight(0xffe2c4, 0x20160f, 0.35);
  g.add(lights.hemi);

  // pendant lamps
  const shadeMat = new THREE.MeshStandardMaterial({ color: 0x1b1b1b, metalness: 0.7, roughness: 0.35, side: THREE.DoubleSide });
  const bulbMat = new THREE.MeshStandardMaterial({ color: 0xffffff, emissive: 0xffc27a, emissiveIntensity: 4 });
  const pendants = [
    [-2.4, 2.35, 0.5],
    [2.3, 2.4, -1.9],
    [0.4, 2.4, 1.6],
  ];
  lights.pendants = [];
  for (const [x, y, z] of pendants) {
    const cord = mesh(new THREE.CylinderGeometry(0.004, 0.004, h - y), new THREE.MeshBasicMaterial({ color: 0x111111 }), x, (h + y) / 2, z, g);
    cord.castShadow = false;
    const shade = mesh(new THREE.CylinderGeometry(0.06, 0.26, 0.24, 32, 1, true), shadeMat, x, y, z, g);
    shade.castShadow = false;
    const bulb = mesh(new THREE.SphereGeometry(0.05, 16, 12), bulbMat, x, y - 0.08, z, g);
    bulb.castShadow = false;
    const light = new THREE.PointLight(0xffb978, 5, 8, 1.8);
    light.position.set(x, y - 0.16, z);
    g.add(light);
    lights.pendants.push(light);
  }

  // key spot over the piano (casts shadows)
  const pianoSpot = new THREE.SpotLight(0xffe0bd, 60, 9, 0.62, 0.55, 1.4);
  pianoSpot.position.set(-1.2, h - 0.1, 2.2);
  pianoSpot.target.position.set(-2.4, 0.6, 0.6);
  pianoSpot.castShadow = true;
  pianoSpot.shadow.mapSize.set(2048, 2048);
  pianoSpot.shadow.bias = -0.0004;
  pianoSpot.shadow.normalBias = 0.02;
  pianoSpot.shadow.camera.near = 0.5;
  pianoSpot.shadow.camera.far = 9;
  g.add(pianoSpot, pianoSpot.target);
  lights.pianoSpot = pianoSpot;

  // picture lights grazing the guitar wall
  lights.wallSpots = [];
  for (const x of [-3.0, -0.6, 1.8]) {
    const s = new THREE.SpotLight(0xffd2a0, 28, 6, 0.55, 0.7, 1.5);
    s.position.set(x, h - 0.15, -d / 2 + 1.5);
    s.target.position.set(x, 1.3, -d / 2);
    s.castShadow = x < 0; // both lights over the guitar wall cast shadows
    if (s.castShadow) {
      s.shadow.mapSize.set(2048, 2048);
      s.shadow.bias = -0.0003;
      s.shadow.normalBias = 0.015;
    }
    g.add(s, s.target);
    lights.wallSpots.push(s);
  }

  // spot on the amp corner + acoustic corner
  const ampSpot = new THREE.SpotLight(0xffc89a, 22, 6, 0.6, 0.6, 1.5);
  ampSpot.position.set(2.8, h - 0.1, -0.8);
  ampSpot.target.position.set(2.8, 0.2, -2.8);
  g.add(ampSpot, ampSpot.target);
  const acSpot = new THREE.SpotLight(0xffd8b0, 20, 6, 0.6, 0.6, 1.5);
  acSpot.position.set(3.0, h - 0.1, 0.6);
  acSpot.target.position.set(4.6, 0.6, 0.2);
  g.add(acSpot, acSpot.target);

  return { group: g, lights };
}

/** A low walnut console with a few records and a plant for the front-right corner. */
export function buildDecor() {
  const g = new THREE.Group();
  const walnut = new THREE.MeshStandardMaterial({ map: grainTexture("#4a2c18", { amount: 0.12, repeat: [3, 1], seed: 8 }), roughness: 0.5 });
  const brass = new THREE.MeshStandardMaterial({ color: 0xc9a25a, metalness: 1, roughness: 0.3 });

  // record console along the front wall
  const cabinet = new THREE.Group();
  mesh(new THREE.BoxGeometry(2.0, 0.55, 0.45), walnut, 0, 0.4, 0, cabinet);
  for (const x of [-0.9, 0.9]) for (const z of [-0.18, 0.18]) mesh(new THREE.CylinderGeometry(0.015, 0.01, 0.13), brass, x, 0.065, z, cabinet);
  // records
  const recColors = [0xd8442c, 0x2a6fb0, 0xe8c547, 0x222222, 0x6a3a8a, 0xf0eee6, 0x2f8f5b, 0xc96e9a];
  for (let i = 0; i < 26; i++) {
    const rec = mesh(new THREE.BoxGeometry(0.008, 0.31, 0.31), new THREE.MeshStandardMaterial({ color: recColors[i % recColors.length], roughness: 0.6 }), -0.85 + i * 0.011, 0.83, 0, cabinet);
    rec.rotation.z = 0.08;
  }
  // turntable
  mesh(new THREE.BoxGeometry(0.45, 0.08, 0.36), new THREE.MeshStandardMaterial({ color: 0x1a1a1a, roughness: 0.4 }), 0.45, 0.72, 0, cabinet);
  mesh(new THREE.CylinderGeometry(0.15, 0.15, 0.012, 48), new THREE.MeshStandardMaterial({ color: 0x0a0a0a, roughness: 0.25 }), 0.42, 0.767, 0, cabinet);
  mesh(new THREE.CylinderGeometry(0.045, 0.045, 0.013, 24), new THREE.MeshStandardMaterial({ color: 0xd8442c, roughness: 0.6 }), 0.42, 0.768, 0, cabinet);
  cabinet.position.set(1.6, 0, 3.7);
  cabinet.rotation.y = Math.PI;
  g.add(cabinet);

  // plant
  const plant = new THREE.Group();
  mesh(new THREE.CylinderGeometry(0.2, 0.15, 0.4, 24), new THREE.MeshStandardMaterial({ color: 0xd8cfc0, roughness: 0.8 }), 0, 0.2, 0, plant);
  const leaf = new THREE.MeshStandardMaterial({ color: 0x2f6b3a, roughness: 0.6, side: THREE.DoubleSide });
  for (let i = 0; i < 14; i++) {
    const a = (i / 14) * Math.PI * 2;
    const l = mesh(new THREE.SphereGeometry(0.16, 10, 8), leaf, Math.cos(a) * 0.12, 0.75 + (i % 3) * 0.18, Math.sin(a) * 0.12, plant);
    l.scale.set(0.35, 1.1, 0.08);
    l.rotation.set(Math.sin(a) * 0.6, -a, Math.cos(a) * 0.6);
  }
  mesh(new THREE.CylinderGeometry(0.012, 0.015, 0.7), new THREE.MeshStandardMaterial({ color: 0x4a3a20 }), 0, 0.6, 0, plant);
  plant.position.set(4.4, 0, 3.4);
  g.add(plant);
  const plant2 = plant.clone();
  plant2.position.set(-4.5, 0, -3.5);
  plant2.scale.setScalar(1.25);
  g.add(plant2);

  // lounge chair facing the piano
  const chair = new THREE.Group();
  const leather = new THREE.MeshStandardMaterial({ map: grainTexture("#6b3a1e", { amount: 0.15, repeat: [2, 2] }), roughness: 0.55 });
  mesh(new THREE.BoxGeometry(0.8, 0.16, 0.75), leather, 0, 0.36, 0, chair);
  const back = mesh(new THREE.BoxGeometry(0.8, 0.7, 0.14), leather, 0, 0.72, -0.34, chair);
  back.rotation.x = -0.18;
  for (const s of [-1, 1]) mesh(new THREE.BoxGeometry(0.1, 0.22, 0.7), leather, s * 0.4, 0.52, 0, chair);
  for (const sx of [-1, 1]) for (const sz of [-1, 1]) mesh(new THREE.CylinderGeometry(0.02, 0.012, 0.28), walnut, sx * 0.34, 0.14, sz * 0.3, chair);
  chair.position.set(0.3, 0, 2.6);
  chair.rotation.y = Math.PI + 0.9;
  g.add(chair);

  return g;
}
