import * as THREE from "three";
import { fabricTexture, grainTexture, labelTexture } from "./textures.js";

function mesh(geo, mat, x = 0, y = 0, z = 0, parent) {
  const m = new THREE.Mesh(geo, mat);
  m.position.set(x, y, z);
  m.castShadow = true;
  m.receiveShadow = true;
  parent?.add(m);
  return m;
}

function roundedBox(w, h, d, r = 0.01, seg = 3) {
  // The bevel grows the shape by r/2 on every side; shrink first so the
  // finished box is exactly w × h × d.
  w -= r;
  h -= r;
  const s = new THREE.Shape();
  const x = -w / 2;
  const y = -h / 2;
  s.moveTo(x + r, y);
  s.lineTo(x + w - r, y);
  s.quadraticCurveTo(x + w, y, x + w, y + r);
  s.lineTo(x + w, y + h - r);
  s.quadraticCurveTo(x + w, y + h, x + w - r, y + h);
  s.lineTo(x + r, y + h);
  s.quadraticCurveTo(x, y + h, x, y + h - r);
  s.lineTo(x, y + r);
  s.quadraticCurveTo(x, y, x + r, y);
  const geo = new THREE.ExtrudeGeometry(s, { depth: d - 2 * r * 0.5, bevelEnabled: true, bevelSize: r * 0.5, bevelThickness: r * 0.5, bevelSegments: seg, curveSegments: 6 });
  geo.translate(0, 0, -(d - r) / 2);
  return geo;
}

const chrome = new THREE.MeshStandardMaterial({ color: 0xf0f0f2, metalness: 1, roughness: 0.15 });
const steel = new THREE.MeshStandardMaterial({ color: 0x9a9ca0, metalness: 0.9, roughness: 0.35 });
const blackPlastic = new THREE.MeshStandardMaterial({ color: 0x111111, roughness: 0.5 });
const rubber = new THREE.MeshStandardMaterial({ color: 0x1a1a1a, roughness: 0.9 });

// ---------------------------------------------------------------------------
// Fender Hot Rod Deluxe IV — 1x12 tube combo (≈ 597 × 476 × 267 mm).

export function buildAmp() {
  const g = new THREE.Group();
  g.name = "Hot Rod Deluxe IV";
  const W = 0.597;
  const H = 0.476;
  const D = 0.267;
  const tolex = new THREE.MeshStandardMaterial({ map: grainTexture("#141414", { amount: 0.25, repeat: [6, 6] }), roughness: 0.85 });
  mesh(roundedBox(W, H, D, 0.03), tolex, 0, H / 2, 0, g);

  // grille cloth with white piping
  const grilleTex = fabricTexture("#3a3b3e", { size: 256, contrast: 0.3, repeat: [10, 8], seed: 4 });
  const grille = new THREE.MeshStandardMaterial({ map: grilleTex, roughness: 0.95 });
  mesh(new THREE.BoxGeometry(W - 0.06, H - 0.1, 0.01), grille, 0, H / 2 - 0.02, D / 2 - 0.001, g);
  const piping = new THREE.MeshStandardMaterial({ color: 0xf1ece0, roughness: 0.5 });
  const pw = W - 0.056;
  const ph = H - 0.096;
  for (const [w, h, x, y] of [
    [pw, 0.004, 0, H / 2 - 0.02 + ph / 2],
    [pw, 0.004, 0, H / 2 - 0.02 - ph / 2],
    [0.004, ph, -pw / 2, H / 2 - 0.02],
    [0.004, ph, pw / 2, H / 2 - 0.02],
  ]) mesh(new THREE.BoxGeometry(w, h, 0.006), piping, x, y, D / 2 + 0.003, g);

  // script logo
  const logoTex = labelTexture([{ text: "Fender", y: 0.55, font: "italic bold 150px 'Brush Script MT', 'Snell Roundhand', cursive" }], { w: 512, h: 200, bg: null, fg: "#e8e8e8" });
  const logo = new THREE.Mesh(new THREE.PlaneGeometry(0.13, 0.05), new THREE.MeshStandardMaterial({ map: logoTex, transparent: true, metalness: 0.8, roughness: 0.3 }));
  logo.position.set(-0.17, H - 0.11, D / 2 + 0.008);
  logo.rotation.z = 0.08;
  g.add(logo);

  // chrome control panel on top (top-mounted, facing up/back)
  const panel = mesh(new THREE.BoxGeometry(W - 0.08, 0.004, 0.07), chrome, 0, H + 0.002, -D / 2 + 0.06, g);
  panel.rotation.x = 0;
  const knob = new THREE.MeshStandardMaterial({ color: 0x0b0b0b, roughness: 0.35 });
  for (let i = 0; i < 9; i++) {
    const x = -0.21 + i * 0.048;
    mesh(new THREE.CylinderGeometry(0.009, 0.0105, 0.018, 20), knob, x, H + 0.012, -D / 2 + 0.06, g);
    mesh(new THREE.CylinderGeometry(0.0025, 0.0025, 0.0015, 8), chrome, x, H + 0.0215, -D / 2 + 0.06, g);
  }
  // jewel light
  const jewel = mesh(new THREE.SphereGeometry(0.008, 16, 12), new THREE.MeshStandardMaterial({ color: 0xff2a1a, emissive: 0xff2010, emissiveIntensity: 3 }), 0.24, H + 0.008, -D / 2 + 0.06, g);
  jewel.castShadow = false;
  // input jacks
  for (const x of [-0.25, -0.23]) mesh(new THREE.CylinderGeometry(0.004, 0.004, 0.004, 12), chrome, x, H + 0.004, -D / 2 + 0.06, g);
  // handle
  const handle = mesh(new THREE.BoxGeometry(0.2, 0.014, 0.035), blackPlastic, 0, H + 0.012, 0.03, g);
  handle.castShadow = true;
  for (const x of [-0.11, 0.11]) mesh(new THREE.BoxGeometry(0.03, 0.01, 0.045), chrome, x, H + 0.006, 0.03, g);
  // corner protectors + feet
  for (const sx of [-1, 1]) for (const sz of [-1, 1]) {
    mesh(new THREE.CylinderGeometry(0.02, 0.022, 0.012, 16), rubber, sx * (W / 2 - 0.05), -0.004, sz * (D / 2 - 0.05), g);
  }
  // tilt-back legs not modelled: sits on floor
  g.position.y = 0.01;
  return g;
}

// ---------------------------------------------------------------------------
// Pedalboard, signal chain right → left (guitar plugs in on the right, the
// last pedal on the left feeds the amp).

const PEDALS = [
  {
    id: "volume",
    w: 0.092, l: 0.27, h: 0.07,
    color: "#1a1a1a",
    label: [{ text: "ERNIE BALL", y: 0.2, font: "bold 52px Arial" }, { text: "VP JR · TUNER", y: 0.8, font: "bold 40px Arial", color: "#aaa" }],
    labelBg: "#161616",
    kind: "treadle",
  },
  { id: "whitey", w: 0.066, l: 0.118, h: 0.04, color: "#f2efe8", label: [{ text: "JHS", y: 0.18, font: "bold 80px Arial", color: "#222" }, { text: "WHITEY", y: 0.55, font: "bold 66px Arial", color: "#d22" }, { text: "TIGHTY", y: 0.78, font: "bold 66px Arial", color: "#d22" }], knobs: 2, fg: "#222" },
  { id: "fuzz69", w: 0.072, l: 0.12, h: 0.045, color: "#2b2a6e", label: [{ text: "FULLTONE", y: 0.2, font: "bold 52px Arial", color: "#ddd" }, { text: "'69", y: 0.6, font: "italic bold 150px Georgia", color: "#f0d070" }], knobs: 4 },
  { id: "ts9", w: 0.074, l: 0.125, h: 0.05, color: "#2fa045", label: [{ text: "TUBE SCREAMER", y: 0.45, font: "bold 46px Arial", color: "#111" }, { text: "TS9", y: 0.72, font: "bold 90px Arial", color: "#111" }], knobs: 3, fg: "#111" },
  { id: "mako", w: 0.112, l: 0.122, h: 0.05, color: "#232628", label: [{ text: "WALRUS AUDIO", y: 0.16, font: "bold 40px Arial", color: "#c9b27a" }, { text: "MAKO M1", y: 0.42, font: "bold 70px Arial", color: "#c9b27a" }, { text: "MKII", y: 0.62, font: "bold 50px Arial", color: "#888" }], knobs: 6, switches: 2 },
  { id: "dd200", w: 0.101, l: 0.138, h: 0.056, color: "#e9e9e6", label: [{ text: "BOSS DD-200", y: 0.22, font: "bold 52px Arial", color: "#222" }, { text: "DIGITAL DELAY", y: 0.4, font: "bold 34px Arial", color: "#555" }], knobs: 5, switches: 3, fg: "#222", screen: true },
  { id: "cloudburst", w: 0.067, l: 0.114, h: 0.045, color: "#a8c6d6", label: [{ text: "strymon", y: 0.2, font: "bold 56px Arial", color: "#1d2c3a" }, { text: "cloudburst", y: 0.78, font: "italic 52px Georgia", color: "#1d2c3a" }], knobs: 4, fg: "#1d2c3a" },
  { id: "ditto", w: 0.073, l: 0.125, h: 0.048, color: "#c6c8cb", metal: true, label: [{ text: "DITTO+", y: 0.25, font: "bold 70px Arial", color: "#111" }, { text: "LOOPER", y: 0.45, font: "bold 40px Arial", color: "#333" }], knobs: 1, fg: "#111", screen: true },
];

export const PEDAL_IDS = PEDALS.map((p) => p.id);

export function buildPedalboard() {
  const g = new THREE.Group();
  g.name = "Pedalboard";
  const BW = 0.82;
  const BD = 0.36;
  const tilt = 0.14;

  // Frame: two side rails and slatted deck, tilted toward the player (+Z).
  const frame = new THREE.Group();
  frame.rotation.x = tilt;
  frame.position.set(0, 0.05, 0);
  g.add(frame);
  const alu = new THREE.MeshStandardMaterial({ color: 0x1d1e20, metalness: 0.6, roughness: 0.45 });
  for (let i = 0; i < 5; i++) {
    mesh(new THREE.BoxGeometry(BW, 0.006, 0.05), alu, 0, 0, -BD / 2 + 0.035 + i * 0.072, frame);
  }
  for (const x of [-BW / 2, BW / 2]) {
    const side = mesh(new THREE.BoxGeometry(0.012, 0.06, BD), alu, x, -0.028, 0, frame);
    side.scale.y = 1;
  }
  // feet
  for (const x of [-BW / 2 + 0.05, BW / 2 - 0.05]) {
    mesh(new THREE.BoxGeometry(0.04, 0.1, 0.03), alu, x, -0.04, -BD / 2 + 0.02, g);
  }

  // Voodoo Lab Pedal Power 2 Plus, mounted under the deck at the back.
  const psu = mesh(new THREE.BoxGeometry(0.21, 0.04, 0.09), new THREE.MeshStandardMaterial({ color: 0x0c0c0c, metalness: 0.5, roughness: 0.4 }), 0.1, -0.04, -0.08, frame);
  psu.name = "psu";
  const psuLabel = new THREE.Mesh(
    new THREE.PlaneGeometry(0.2, 0.038),
    new THREE.MeshBasicMaterial({ map: labelTexture([{ text: "VOODOO LAB  ·  PEDAL POWER 2 PLUS", y: 0.5, font: "bold 30px Arial", color: "#e8c040" }], { w: 768, h: 140, bg: "#0c0c0c" }) }),
  );
  psuLabel.position.set(0.1, -0.04, -0.08 - 0.0455);
  psuLabel.rotation.y = Math.PI;
  frame.add(psuLabel);
  // its blue power LED faces the back
  mesh(new THREE.SphereGeometry(0.003, 8, 6), new THREE.MeshBasicMaterial({ color: 0x3aa0ff }), 0.19, -0.03, -0.126, frame);

  const pedals = {};
  const gap = 0.012;
  const total = PEDALS.reduce((s, p) => s + p.w, 0) + gap * (PEDALS.length - 1);
  let x = total / 2; // chain starts on the right
  const deckTop = 0.003;
  const jacks = [];
  for (const p of PEDALS) {
    const cx = x - p.w / 2;
    const pg = buildPedal(p);
    pg.position.set(cx, deckTop, p.kind === "treadle" ? 0.03 : 0.07);
    frame.add(pg);
    pedals[p.id] = pg;
    jacks.push({
      in: new THREE.Vector3(cx + p.w / 2, deckTop + p.h * 0.6, pg.position.z - p.l / 2 + 0.03),
      out: new THREE.Vector3(cx - p.w / 2, deckTop + p.h * 0.6, pg.position.z - p.l / 2 + 0.03),
    });
    x -= p.w + gap;
  }

  // Patch cables between neighbours.
  const cableMat = new THREE.MeshStandardMaterial({ color: 0x141414, roughness: 0.6 });
  const plugMat = chrome;
  for (let i = 0; i < jacks.length - 1; i++) {
    const a = jacks[i].out;
    const b = jacks[i + 1].in;
    const mid = a.clone().lerp(b, 0.5);
    mid.y += 0.03;
    mid.z -= 0.035;
    const curve = new THREE.CatmullRomCurve3([a, a.clone().add(new THREE.Vector3(-0.006, 0, -0.01)), mid, b.clone().add(new THREE.Vector3(0.006, 0, -0.01)), b]);
    mesh(new THREE.TubeGeometry(curve, 20, 0.0025, 6, false), cableMat, 0, 0, 0, frame);
    mesh(new THREE.BoxGeometry(0.008, 0.01, 0.01), plugMat, a.x - 0.004, a.y, a.z, frame);
    mesh(new THREE.BoxGeometry(0.008, 0.01, 0.01), plugMat, b.x + 0.004, b.y, b.z, frame);
  }
  g.userData.pedals = pedals;
  g.userData.chainOut = jacks[jacks.length - 1].out;
  g.userData.chainIn = jacks[0].in;
  g.userData.frame = frame;
  return g;
}

function buildPedal(p) {
  const g = new THREE.Group();
  g.name = p.id;
  const bodyMat = new THREE.MeshPhysicalMaterial({
    color: p.color,
    metalness: p.metal ? 0.9 : 0.25,
    roughness: p.metal ? 0.3 : 0.4,
    clearcoat: p.metal ? 0 : 0.5,
  });
  if (p.kind === "treadle") {
    mesh(roundedBox(p.w, p.h * 0.45, p.l, 0.008), bodyMat, 0, p.h * 0.22, 0, g);
    const treadle = mesh(roundedBox(p.w - 0.01, 0.018, p.l - 0.02, 0.006), bodyMat, 0, p.h * 0.6, 0, g);
    treadle.rotation.x = -0.12;
    const grip = mesh(new THREE.BoxGeometry(p.w - 0.02, 0.002, p.l - 0.05), rubber, 0, 0.01, 0, treadle);
    grip.position.set(0, 0.0095, 0);
    const label = new THREE.Mesh(new THREE.PlaneGeometry(p.w - 0.025, 0.035), new THREE.MeshBasicMaterial({ map: labelTexture(p.label, { w: 512, h: 200, bg: p.labelBg, fg: "#ddd" }) }));
    label.rotation.x = -Math.PI / 2;
    label.position.set(0, p.h * 0.45 + 0.001, p.l / 2 - 0.012);
    label.rotation.x = -Math.PI / 2 + 0;
    g.add(label);
    // tuner LED strip on the side
    mesh(new THREE.BoxGeometry(0.002, 0.006, 0.05), new THREE.MeshBasicMaterial({ color: 0x40ff70 }), p.w / 2 + 0.001, p.h * 0.25, 0.04, g);
    return g;
  }
  mesh(roundedBox(p.w, p.h, p.l, 0.008), bodyMat, 0, p.h / 2, 0, g);
  // printed face
  const face = new THREE.Mesh(
    new THREE.PlaneGeometry(p.w - 0.006, p.l - 0.006),
    new THREE.MeshStandardMaterial({ map: labelTexture(p.label, { w: 512, h: Math.round((512 * p.l) / p.w), bg: p.color, fg: p.fg ?? "#fff" }), roughness: p.metal ? 0.35 : 0.45, metalness: p.metal ? 0.7 : 0.1 }),
  );
  face.rotation.x = -Math.PI / 2;
  face.position.y = p.h + 0.0006;
  g.add(face);
  // knobs across the top third
  const k = p.knobs ?? 0;
  const rows = k > 4 ? 2 : 1;
  const perRow = Math.ceil(k / rows);
  const knobMat = new THREE.MeshStandardMaterial({ color: p.id === "ts9" ? 0x111111 : p.id === "whitey" ? 0x111111 : 0x1c1c1c, roughness: 0.35 });
  let n = 0;
  for (let r = 0; r < rows; r++) {
    for (let i = 0; i < perRow && n < k; i++, n++) {
      const kx = perRow === 1 ? 0 : -p.w / 2 + 0.016 + (i * (p.w - 0.032)) / (perRow - 1);
      const kz = -p.l / 2 + 0.022 + r * 0.026 + (p.id === "ts9" ? 0.01 : 0);
      mesh(new THREE.CylinderGeometry(0.0065, 0.0075, 0.014, 18), knobMat, kx, p.h + 0.007, kz, g);
      mesh(new THREE.BoxGeometry(0.0012, 0.0008, 0.006), new THREE.MeshBasicMaterial({ color: 0xffffff }), kx, p.h + 0.0145, kz - 0.002, g);
    }
  }
  if (p.screen) {
    mesh(new THREE.BoxGeometry(p.w * 0.45, 0.001, 0.022), new THREE.MeshBasicMaterial({ color: p.id === "dd200" ? 0x88b8ff : 0xff5a3a }), 0, p.h + 0.0008, -p.l / 2 + 0.065, g);
  }
  // footswitch(es)
  const sw = p.switches ?? 1;
  for (let i = 0; i < sw; i++) {
    const sx = sw === 1 ? 0 : -p.w / 2 + 0.018 + (i * (p.w - 0.036)) / (sw - 1);
    mesh(new THREE.CylinderGeometry(0.006, 0.0075, 0.014, 16), chrome, sx, p.h + 0.007, p.l / 2 - 0.022, g);
  }
  // status LED
  const led = mesh(new THREE.SphereGeometry(0.0022, 8, 6), new THREE.MeshBasicMaterial({ color: p.id === "ts9" ? 0xff2020 : p.id === "cloudburst" ? 0x40c0ff : 0xff3030 }), 0, p.h + 0.002, p.l / 2 - 0.04, g);
  led.castShadow = false;
  // jacks on both sides
  for (const s of [-1, 1]) mesh(new THREE.CylinderGeometry(0.005, 0.005, 0.006, 12).rotateZ(Math.PI / 2), steel, s * (p.w / 2 + 0.002), p.h * 0.6, -p.l / 2 + 0.03, g);
  return g;
}

// ---------------------------------------------------------------------------
// Furniture.

export function buildWallHanger() {
  const g = new THREE.Group();
  const wood = new THREE.MeshStandardMaterial({ color: 0x3a2516, roughness: 0.55 });
  mesh(new THREE.BoxGeometry(0.07, 0.11, 0.02), wood, 0, 0, 0.01, g);
  const arm = mesh(new THREE.CylinderGeometry(0.006, 0.006, 0.09, 10).rotateX(Math.PI / 2), blackPlastic, 0, 0, 0.065, g);
  arm.castShadow = true;
  for (const s of [-1, 1]) {
    mesh(new THREE.CylinderGeometry(0.008, 0.008, 0.04, 10).rotateX(Math.PI / 2), rubber, s * 0.028, 0.012, 0.105, g);
    const yoke = mesh(new THREE.CylinderGeometry(0.0055, 0.0055, 0.035, 8), blackPlastic, s * 0.014, 0.006, 0.1, g);
    yoke.rotation.z = Math.PI / 2;
  }
  return g;
}

/** A-frame style floor stand; the guitar leans back on it at ~15°. */
export function buildGuitarStand() {
  const g = new THREE.Group();
  const mat = new THREE.MeshStandardMaterial({ color: 0x151515, metalness: 0.5, roughness: 0.4 });
  // base legs
  for (const s of [-1, 1]) {
    const leg = mesh(new THREE.CylinderGeometry(0.008, 0.008, 0.38, 10), mat, s * 0.12, 0.012, 0.02, g);
    leg.rotation.x = Math.PI / 2;
    leg.rotation.z = s * 0.35;
    mesh(new THREE.BoxGeometry(0.03, 0.02, 0.06), rubber, s * 0.14, 0.09, 0.09, g);
  }
  // cradle arms
  mesh(new THREE.BoxGeometry(0.3, 0.02, 0.04), rubber, 0, 0.1, 0.1, g);
  // mast leaning back
  const mast = mesh(new THREE.CylinderGeometry(0.009, 0.009, 0.78, 10), mat, 0, 0.42, -0.06, g);
  mast.rotation.x = -0.26;
  const yoke = mesh(new THREE.TorusGeometry(0.03, 0.006, 8, 16, Math.PI), rubber, 0, 0.8, -0.16, g);
  yoke.rotation.x = -Math.PI / 2 - 0.26;
  return g;
}

export function buildStool() {
  const g = new THREE.Group();
  const leather = new THREE.MeshStandardMaterial({ map: grainTexture("#3a2418", { amount: 0.18, repeat: [2, 2] }), roughness: 0.7 });
  const seat = mesh(new THREE.CylinderGeometry(0.19, 0.18, 0.07, 32), leather, 0, 0.7, 0, g);
  seat.castShadow = true;
  mesh(new THREE.CylinderGeometry(0.025, 0.025, 0.6, 12), chrome, 0, 0.36, 0, g);
  mesh(new THREE.TorusGeometry(0.17, 0.008, 8, 32).rotateX(Math.PI / 2), chrome, 0, 0.3, 0, g);
  for (let i = 0; i < 4; i++) {
    const a = (i / 4) * Math.PI * 2 + Math.PI / 4;
    const leg = mesh(new THREE.CylinderGeometry(0.012, 0.012, 0.75, 8), chrome, Math.cos(a) * 0.12, 0.35, Math.sin(a) * 0.12, g);
    leg.rotation.set(Math.sin(a) * 0.22, 0, -Math.cos(a) * 0.22);
  }
  return g;
}

export function buildPianoBench() {
  const g = new THREE.Group();
  const ebony = new THREE.MeshPhysicalMaterial({ color: 0x050505, roughness: 0.12, clearcoat: 1, clearcoatRoughness: 0.05 });
  const leather = new THREE.MeshStandardMaterial({ map: grainTexture("#111111", { amount: 0.2, repeat: [3, 2] }), roughness: 0.6 });
  mesh(roundedBox(0.78, 0.05, 0.36, 0.02), leather, 0, 0.5, 0, g);
  mesh(new THREE.BoxGeometry(0.74, 0.07, 0.32), ebony, 0, 0.44, 0, g);
  for (const sx of [-1, 1]) for (const sz of [-1, 1]) {
    const leg = mesh(new THREE.CylinderGeometry(0.022, 0.016, 0.41, 14), ebony, sx * 0.33, 0.205, sz * 0.13, g);
    leg.castShadow = true;
  }
  for (const sx of [-1, 1]) mesh(new THREE.CylinderGeometry(0.02, 0.02, 0.006, 16).rotateZ(Math.PI / 2), chrome, sx * 0.375, 0.44, 0, g);
  return g;
}

export function buildCable(points, radius = 0.004) {
  const curve = new THREE.CatmullRomCurve3(points);
  return mesh(new THREE.TubeGeometry(curve, 64, radius, 6, false), new THREE.MeshStandardMaterial({ color: 0x151515, roughness: 0.6 }));
}
