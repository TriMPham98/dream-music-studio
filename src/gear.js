import * as THREE from "three";
import { fabricTexture, grainTexture, labelTexture } from "./textures.js";
import { TRACED } from "./traced.js";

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

// Footprints, hardware positions and printed artwork are traced from top-down
// product photos (src/traced.js): x from the left edge, z from the back edge, in mm.
const TP = TRACED.pedals;
const PEDALS = [
  { id: "volume", kind: "treadle", finish: { roughness: 0.55, clearcoat: 0 } },
  { id: "whitey", finish: { roughness: 0.35, clearcoat: 0.3 } },
  { id: "fuzz69", finish: { roughness: 0.62, clearcoat: 0.2, wrinkle: true } },
  { id: "ts9", finish: { roughness: 0.45, clearcoat: 0.25 } },
  { id: "mako", finish: { roughness: 0.5, clearcoat: 0.2 } },
  { id: "dd200", finish: { roughness: 0.45, clearcoat: 0.2, metalness: 0.25 } },
  { id: "cloudburst", finish: { roughness: 0.4, clearcoat: 0.3 } },
  { id: "ditto", finish: { roughness: 0.6, clearcoat: 0.1 } },
].map((p) => {
  const [w, l, h] = TP[p.id].hw.dim.map((v) => v / 1000);
  return { ...p, w, l, h, t: TP[p.id] };
});

/** Flat colour layers ([colour, [[x, y, ...] in 10 µm]], even-odd) painted into a texture over [-w/2, w/2] × [-l/2, l/2]. */
function traceTexture(layers, w, l, bg, ppm = 9000) {
  const s = Math.min(ppm, 2048 / Math.max(w, l));
  const c = document.createElement("canvas");
  c.width = Math.round(w * s);
  c.height = Math.round(l * s);
  const x = c.getContext("2d");
  x.fillStyle = bg;
  x.fillRect(0, 0, c.width, c.height);
  for (const [col, polys] of layers) {
    x.beginPath();
    for (const p of polys) {
      for (let i = 0; i < p.length; i += 2) {
        const px = (p[i] / 1e5 + w / 2) * s;
        const py = (l / 2 - p[i + 1] / 1e5) * s;
        i ? x.lineTo(px, py) : x.moveTo(px, py);
      }
      x.closePath();
    }
    x.fillStyle = col;
    x.fill("evenodd");
  }
  const t = new THREE.CanvasTexture(c);
  t.colorSpace = THREE.SRGBColorSpace;
  t.anisotropy = 8;
  return t;
}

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

  // Voodoo Lab Pedal Power 2 Plus, mounted under the deck at the back; label traced from its top,
  // the eight outputs, SAG knobs and LED on the face toward the back.
  const pp = TP.psu;
  const [pw, pd, ph] = pp.hw.dim.map((v) => v / 1000);
  const psu = new THREE.Group();
  psu.name = "psu";
  psu.position.set(0.1, -0.06, -0.08);
  frame.add(psu);
  const psuMat = new THREE.MeshStandardMaterial({ color: 0x202022, metalness: 0.4, roughness: 0.55 });
  mesh(roundedBox(pw, ph, pd, 0.003), psuMat, 0, 0, 0, psu);
  const psuTop = new THREE.Mesh(new THREE.PlaneGeometry(pw - 0.002, pd - 0.002), new THREE.MeshStandardMaterial({ map: traceTexture(pp.decal, pw, pd, pp.bg), metalness: 0.3, roughness: 0.6 }));
  psuTop.rotation.x = -Math.PI / 2;
  psuTop.position.y = ph / 2 + 0.0003;
  psu.add(psuTop);
  for (let i = 0; i < 8; i++) {
    const jx = pw / 2 - 0.035 - i * 0.0215;
    mesh(new THREE.BoxGeometry(0.011, 0.011, 0.002), blackPlastic, jx, -0.003, -pd / 2 - 0.001, psu);
    mesh(new THREE.CylinderGeometry(0.0013, 0.0013, 0.003, 8).rotateX(Math.PI / 2), steel, jx, -0.003, -pd / 2 - 0.002, psu);
  }
  for (const jx of [-pw / 2 + 0.03, -pw / 2 + 0.05]) mesh(new THREE.CylinderGeometry(0.0045, 0.0045, 0.008, 16).rotateX(Math.PI / 2), blackPlastic, jx, 0.008, -pd / 2 - 0.004, psu);
  mesh(new THREE.SphereGeometry(0.0022, 8, 6), new THREE.MeshBasicMaterial({ color: 0xff2a1a }), pw / 2 - 0.013, -0.003, -pd / 2 - 0.001, psu);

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

const knobBlack = new THREE.MeshPhysicalMaterial({ color: 0x0c0c0c, roughness: 0.35, clearcoat: 0.6 });
const knobLine = new THREE.MeshBasicMaterial({ color: 0xf4f4f0 });
const brushed = new THREE.MeshStandardMaterial({ color: 0xd8d8d8, metalness: 1, roughness: 0.28 });

function knurled(r0, r1, h, ribs = 36, depth = 0.04) {
  const geo = new THREE.CylinderGeometry(r1, r0, h, ribs * 2, 1);
  const p = geo.attributes.position;
  for (let i = 0; i < p.count; i++) {
    const a = Math.atan2(p.getZ(i), p.getX(i));
    const k = 1 - depth * (0.5 + 0.5 * Math.cos(a * ribs));
    p.setX(i, p.getX(i) * k);
    p.setZ(i, p.getZ(i) * k);
  }
  geo.computeVertexNormals();
  return geo;
}

/** A knob standing on the face at (x, z); radius r in metres; pointer at angle a (0 = toward the back). */
function pedalKnob(g, style, x, y, z, r, a) {
  const k = new THREE.Group();
  k.position.set(x, y, z);
  k.rotation.y = -a;
  g.add(k);
  const line = (len, top, w = 0.0011) => mesh(new THREE.BoxGeometry(w, 0.0004, len), knobLine, 0, top + 0.0002, -r * 0.55 + len / 2 - r * 0.1, k);
  if (style === "skirt") {
    // TS9: black knurled cap on a wide skirt with a silver insert
    mesh(new THREE.CylinderGeometry(r, r, 0.003, 40), knobBlack, 0, 0.0015, 0, k);
    mesh(knurled(r * 0.68, r * 0.62, 0.012, 28, 0.06), knobBlack, 0, 0.009, 0, k);
    mesh(new THREE.CylinderGeometry(r * 0.48, r * 0.48, 0.0008, 32), brushed, 0, 0.0151, 0, k);
    mesh(new THREE.BoxGeometry(0.0012, 0.0005, r * 0.5), knobBlack, 0, 0.0157, -r * 0.22, k);
    mesh(new THREE.BoxGeometry(0.0012, 0.0006, r * 0.3), knobLine, 0, 0.0031, -r * 0.82, k);
  } else if (style === "knurl" || style === "chrome") {
    // machined metal knob: knurled skirt, cone-turned top
    const h = style === "chrome" ? 0.014 : 0.015;
    mesh(knurled(r, r * 0.97, h * 0.7, 48, 0.035), brushed, 0, h * 0.35, 0, k);
    mesh(new THREE.CylinderGeometry(r * 0.25, r * 0.92, h * 0.3, 40), brushed, 0, h * 0.85, 0, k);
    if (style === "knurl") mesh(new THREE.SphereGeometry(0.0008, 8, 6), knobLine, 0, h * 0.86, -r * 0.62, k);
    else mesh(new THREE.BoxGeometry(0.0008, 0.0004, r * 0.5), knobBlack, 0, h + 0.0001, -r * 0.5, k);
  } else if (style === "mini") {
    mesh(knurled(r, r * 0.9, 0.008, 18, 0.05), knobBlack, 0, 0.004, 0, k);
  } else {
    // black plastic knobs: whitey's chunky knurled caps, the '69's pointer knobs, Strymon/TC caps
    const h = style === "pointer" ? 0.019 : style === "ditto" ? 0.018 : style === "chicken" ? 0.014 : 0.016;
    mesh(knurled(r, r * 0.9, h, style === "chicken" ? 12 : 30, style === "chicken" ? 0.07 : 0.035), knobBlack, 0, h / 2, 0, k);
    if (style === "pointer") mesh(new THREE.CylinderGeometry(r * 1.15, r * 1.2, 0.003, 32), knobBlack, 0, 0.0015, 0, k);
    line(r * 0.6, h, style === "chicken" ? 0.0016 : 0.0011);
  }
}

function footswitch(g, style, x, y, z) {
  if (style === "nut") {
    // Whitey: big hex nut round a dark-capped button
    mesh(new THREE.CylinderGeometry(0.0095, 0.0095, 0.004, 6), brushed, x, y + 0.002, z, g);
    mesh(new THREE.CylinderGeometry(0.0062, 0.0066, 0.009, 24), new THREE.MeshStandardMaterial({ color: 0x4a3530, metalness: 0.6, roughness: 0.5 }), x, y + 0.0065, z, g);
    return;
  }
  if (style === "ditto") {
    mesh(new THREE.CylinderGeometry(0.0125, 0.0135, 0.004, 40), chrome, x, y + 0.002, z, g);
  }
  mesh(new THREE.CylinderGeometry(0.0072, 0.0072, 0.0025, 6), chrome, x, y + 0.00125, z, g);
  mesh(new THREE.CylinderGeometry(0.0052, 0.0056, 0.008, 24), chrome, x, y + 0.0065, z, g);
  mesh(new THREE.CylinderGeometry(0.0062, 0.0058, 0.006, 28), chrome, x, y + 0.012, z, g);
}

const LED = { red: 0xff2a1a, white: 0xe8f4ff, cyan: 0x50d8ff, bezel: 0xff2a1a };

function buildPedal(p) {
  const g = new THREE.Group();
  g.name = p.id;
  const { hw, bg, decal } = p.t;
  const at = ([x, z]) => [x / 1000 - p.w / 2, z / 1000 - p.l / 2];
  const bodyMat = new THREE.MeshPhysicalMaterial({ color: bg, metalness: p.finish.metalness ?? 0.15, roughness: p.finish.roughness, clearcoat: p.finish.clearcoat, clearcoatRoughness: 0.25 });
  const faceMat = new THREE.MeshPhysicalMaterial({ map: traceTexture(decal, p.w, p.l, bg), metalness: p.finish.metalness ?? 0.1, roughness: p.finish.roughness, clearcoat: p.finish.clearcoat, clearcoatRoughness: 0.25 });
  if (p.finish.wrinkle) {
    faceMat.bumpMap = bodyMat.bumpMap = wrinkle();
    faceMat.bumpScale = bodyMat.bumpScale = 0.5;
  }
  const face = (w, l, y, mat, parent = g) => {
    const m = new THREE.Mesh(new THREE.PlaneGeometry(w, l), mat);
    m.rotation.x = -Math.PI / 2;
    m.position.y = y;
    parent.add(m);
    return m;
  };
  if (p.kind === "treadle") {
    // Ernie Ball VPJR: low base, rocking treadle carrying the logo and tuner window
    mesh(roundedBox(p.w, 0.026, p.l, 0.006), bodyMat, 0, 0.013, 0, g);
    const tr = new THREE.Group();
    tr.position.set(0, 0.04, 0.02);
    tr.rotation.x = -0.1;
    g.add(tr);
    mesh(roundedBox(p.w - 0.002, 0.022, p.l - 0.006, 0.006), bodyMat, 0, 0, 0, tr);
    const top = face(p.w - 0.006, p.l - 0.01, 0.0112, faceMat, tr);
    top.material.roughness = 0.85;
    // the tuner display glows behind its window
    const [wx0, wx1, wz0, wz1] = hw.window;
    const win = face((wx1 - wx0) / 1000, (wz1 - wz0) / 1000, 0.0114, new THREE.MeshPhysicalMaterial({ color: 0x000000, transparent: true, opacity: 0.25, roughness: 0.05, clearcoat: 1 }), tr);
    win.position.x = (wx0 + wx1) / 2000 - p.w / 2;
    win.position.z = (wz0 + wz1) / 2000 - p.l / 2;
    return g;
  }
  const deck = hw.treadle ? p.h - 0.012 : p.h; // TS9: the face sits below the switch treadle
  mesh(roundedBox(p.w, deck, p.l, 0.006), bodyMat, 0, deck / 2, 0, g);
  face(p.w - 0.004, p.l - 0.004, deck + 0.0004, faceMat);
  if (hw.treadle) {
    const [x0, z0, x1, z1] = hw.treadle;
    const tw = (x1 - x0) / 1000;
    const tl = (z1 - z0) / 1000;
    const t = new THREE.Group();
    t.position.set((x0 + x1) / 2000 - p.w / 2, deck, (z0 + z1) / 2000 - p.l / 2);
    t.rotation.x = 0.03;
    g.add(t);
    const td = hw.treadleDecal;
    mesh(roundedBox(tw, 0.011, tl, 0.003), new THREE.MeshStandardMaterial({ color: 0x1a1d1c, roughness: 0.45 }), 0, 0.0055, 0, t);
    face(tw - 0.002, tl - 0.002, 0.0112, new THREE.MeshStandardMaterial({ map: traceTexture(td.layers, tw, tl, td.bg), metalness: 0.55, roughness: 0.4 }), t);
  }
  const top = deck + 0.0004;
  (hw.knobs ?? []).forEach(([x, z, r, style], i) => {
    const [kx, kz] = at([x, z]);
    pedalKnob(g, style, kx, top, kz, r / 1000, [-2.2, 0.5, -0.4, 1.2, 0.2, -1.0, 2.0][i % 7]);
  });
  for (const [x, z, style] of hw.switches ?? []) {
    const [sx, sz] = at([x, z]);
    footswitch(g, style, sx, top, sz);
  }
  for (const [x, z, col] of hw.leds ?? []) {
    const [lx, lz] = at([x, z]);
    if (col === "bezel") mesh(new THREE.CylinderGeometry(0.0042, 0.0045, 0.003, 24), chrome, lx, top + 0.0015, lz, g);
    const led = mesh(new THREE.SphereGeometry(col === "bezel" ? 0.0025 : 0.0022, 12, 8), new THREE.MeshStandardMaterial({ color: LED[col], emissive: LED[col], emissiveIntensity: col === "white" || col === "cyan" ? 2.5 : 1.5 }), lx, top + (col === "bezel" ? 0.003 : 0.0008), lz, g);
    led.castShadow = false;
  }
  for (const [x, z] of hw.buttons ?? []) {
    const [bx, bz] = at([x, z]);
    mesh(roundedBox(0.0085, 0.003, 0.0055, 0.0015), blackPlastic, bx, top + 0.0015, bz, g);
  }
  if (hw.toggle) {
    const [tx, tz] = at(hw.toggle);
    mesh(new THREE.CylinderGeometry(0.003, 0.003, 0.002, 6), chrome, tx, top + 0.001, tz, g);
    const lever = mesh(new THREE.CylinderGeometry(0.0009, 0.0012, 0.009, 10), chrome, tx, top + 0.006, tz + 0.0012, g);
    lever.rotation.x = 0.3;
  }
  // jacks on both sides
  for (const s of [-1, 1]) mesh(new THREE.CylinderGeometry(0.005, 0.005, 0.006, 12).rotateZ(Math.PI / 2), steel, s * (p.w / 2 + 0.002), deck * 0.6, -p.l / 2 + 0.03, g);
  return g;
}

let _wrinkle;
function wrinkle() {
  // the '69's crinkle-coat paint
  if (_wrinkle) return _wrinkle;
  const n = 256;
  const c = document.createElement("canvas");
  c.width = c.height = n;
  const x = c.getContext("2d");
  const img = x.createImageData(n, n);
  for (let i = 0; i < n * n; i++) {
    const u = i % n;
    const v = (i / n) | 0;
    const h = 128 + 60 * Math.sin(u * 0.9 + Math.sin(v * 0.31) * 3) * Math.sin(v * 0.7 + Math.sin(u * 0.23) * 3) + (Math.random() - 0.5) * 40;
    img.data[i * 4] = img.data[i * 4 + 1] = img.data[i * 4 + 2] = h;
    img.data[i * 4 + 3] = 255;
  }
  x.putImageData(img, 0, 0);
  _wrinkle = new THREE.CanvasTexture(c);
  _wrinkle.wrapS = _wrinkle.wrapT = THREE.RepeatWrapping;
  _wrinkle.repeat.set(3, 5);
  return _wrinkle;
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
