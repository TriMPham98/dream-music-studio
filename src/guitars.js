import * as THREE from "three";
import { finishTexture } from "./textures.js";

/*
 * Procedural guitars. Every instrument is built face-up in its own frame:
 * the top faces +Z, the neck runs up +Y, the bottom of the body sits at y = 0
 * and the bass side is -X (as you see a right-handed guitar hung on a wall).
 * Units are metres.
 */

// ---------------------------------------------------------------------------
// Body outlines. Each side is a list of [x, y] from the bottom centre up to
// where the neck leaves the body; x is the distance from the centre line.

const STRAT = {
  treble: [[0, 0], [0.09, 0.008], [0.145, 0.04], [0.163, 0.09], [0.155, 0.15], [0.125, 0.2], [0.113, 0.24], [0.125, 0.29], [0.138, 0.34], [0.132, 0.372], [0.112, 0.385], [0.09, 0.365], [0.065, 0.335], [0.03, 0.33]],
  bass: [[0, 0], [0.09, 0.008], [0.148, 0.04], [0.165, 0.09], [0.158, 0.15], [0.13, 0.2], [0.12, 0.24], [0.135, 0.3], [0.148, 0.36], [0.143, 0.405], [0.124, 0.425], [0.1, 0.41], [0.075, 0.36], [0.05, 0.338], [0.03, 0.335]],
};

const TELE = {
  treble: [[0, 0], [0.1, 0.006], [0.152, 0.04], [0.162, 0.1], [0.156, 0.17], [0.135, 0.22], [0.125, 0.26], [0.115, 0.29], [0.085, 0.305], [0.05, 0.31], [0.03, 0.31]],
  bass: [[0, 0], [0.1, 0.006], [0.152, 0.04], [0.162, 0.1], [0.158, 0.17], [0.14, 0.22], [0.13, 0.27], [0.13, 0.33], [0.122, 0.375], [0.098, 0.392], [0.06, 0.392], [0.03, 0.39]],
};

const ES335_HALF = [[0, 0], [0.1, 0.01], [0.17, 0.05], [0.2, 0.12], [0.19, 0.19], [0.165, 0.235], [0.158, 0.265], [0.178, 0.315], [0.193, 0.37], [0.184, 0.42], [0.155, 0.448], [0.11, 0.438], [0.07, 0.408], [0.03, 0.402]];

const PRS = {
  treble: [[0, 0], [0.1, 0.008], [0.152, 0.045], [0.168, 0.1], [0.157, 0.16], [0.134, 0.205], [0.128, 0.24], [0.142, 0.285], [0.148, 0.325], [0.134, 0.352], [0.105, 0.345], [0.072, 0.318], [0.03, 0.31]],
  bass: [[0, 0], [0.1, 0.008], [0.152, 0.045], [0.168, 0.1], [0.157, 0.16], [0.134, 0.205], [0.128, 0.24], [0.145, 0.29], [0.155, 0.345], [0.142, 0.38], [0.112, 0.375], [0.078, 0.335], [0.03, 0.318]],
};

const SR_BASS = {
  treble: [[0, 0], [0.09, 0.01], [0.142, 0.05], [0.158, 0.11], [0.145, 0.17], [0.116, 0.22], [0.11, 0.26], [0.124, 0.3], [0.118, 0.335], [0.098, 0.34], [0.068, 0.325], [0.035, 0.32]],
  bass: [[0, 0], [0.09, 0.01], [0.145, 0.05], [0.16, 0.11], [0.147, 0.17], [0.118, 0.22], [0.112, 0.26], [0.13, 0.32], [0.143, 0.39], [0.134, 0.44], [0.114, 0.455], [0.094, 0.43], [0.07, 0.37], [0.035, 0.35]],
};

// Grand auditorium; the treble side carries a Venetian cutaway.
const GA_FULL = [[0, 0], [0.1, 0.01], [0.17, 0.05], [0.203, 0.12], [0.2, 0.2], [0.17, 0.26], [0.128, 0.3], [0.135, 0.36], [0.145, 0.42], [0.13, 0.47], [0.09, 0.5], [0.03, 0.51]];
const GA_CUT = [[0, 0], [0.1, 0.01], [0.17, 0.05], [0.203, 0.12], [0.2, 0.2], [0.17, 0.26], [0.128, 0.3], [0.133, 0.345], [0.125, 0.385], [0.098, 0.392], [0.072, 0.42], [0.055, 0.47], [0.03, 0.51]];
const CLASSICAL_HALF = [[0, 0], [0.09, 0.01], [0.155, 0.05], [0.182, 0.12], [0.175, 0.19], [0.145, 0.25], [0.118, 0.29], [0.125, 0.34], [0.14, 0.4], [0.128, 0.45], [0.09, 0.48], [0.03, 0.49]];

function scaled(points, s) {
  return points.map(([x, y]) => [x * s, y * s]);
}

function outlineCurve({ treble, bass }) {
  const pts = treble.map(([x, y]) => new THREE.Vector3(x, y, 0));
  for (let i = bass.length - 1; i >= 1; i--) pts.push(new THREE.Vector3(-bass[i][0], bass[i][1], 0));
  return new THREE.CatmullRomCurve3(pts, true, "centripetal");
}

function outlineShape(outline, segments = 220) {
  return new THREE.Shape(outlineCurve(outline).getPoints(segments).map((p) => new THREE.Vector2(p.x, p.y)));
}

/** Remap UVs of a flat-ish geometry so the XY bounding box spans 0..1. */
function planarUVs(geo) {
  geo.computeBoundingBox();
  const { min, max } = geo.boundingBox;
  const pos = geo.attributes.position;
  const uv = new Float32Array(pos.count * 2);
  for (let i = 0; i < pos.count; i++) {
    uv[i * 2] = (pos.getX(i) - min.x) / (max.x - min.x);
    uv[i * 2 + 1] = (pos.getY(i) - min.y) / (max.y - min.y);
  }
  geo.setAttribute("uv", new THREE.BufferAttribute(uv, 2));
  return geo;
}

function extrude(shape, depth, bevel = 0.003) {
  const geo = new THREE.ExtrudeGeometry(shape, {
    depth,
    bevelEnabled: bevel > 0,
    bevelThickness: bevel,
    bevelSize: bevel,
    bevelSegments: 3,
    curveSegments: 24,
  });
  geo.translate(0, 0, -depth / 2);
  return planarUVs(geo);
}

/** A box whose X width tapers from `w0` at y0 to `w1` at y1. */
function taperedBox(w0, w1, y0, y1, thickness, z) {
  const geo = new THREE.BoxGeometry(1, 1, thickness);
  const p = geo.attributes.position;
  for (let i = 0; i < p.count; i++) {
    const t = p.getY(i) + 0.5;
    p.setX(i, p.getX(i) * THREE.MathUtils.lerp(w0, w1, t));
    p.setY(i, THREE.MathUtils.lerp(y0, y1, t));
  }
  geo.translate(0, 0, z);
  geo.computeVertexNormals();
  return geo;
}

function polyShape(points) {
  return new THREE.Shape(points.map(([x, y]) => new THREE.Vector2(x, y)));
}

function smoothShape(points, closed = true) {
  const curve = new THREE.CatmullRomCurve3(points.map(([x, y]) => new THREE.Vector3(x, y, 0)), closed, "centripetal");
  return new THREE.Shape(curve.getPoints(120).map((p) => new THREE.Vector2(p.x, p.y)));
}

function mirrorHalf(half) {
  const pts = half.map(([x, y]) => [x, y]);
  for (let i = half.length - 1; i >= 0; i--) if (half[i][0] !== 0) pts.push([-half[i][0], half[i][1]]);
  return pts;
}

// ---------------------------------------------------------------------------
// Shared materials

const M = {
  chrome: new THREE.MeshStandardMaterial({ color: 0xe8e8ea, metalness: 1, roughness: 0.18 }),
  nickel: new THREE.MeshStandardMaterial({ color: 0xcfcac0, metalness: 1, roughness: 0.25 }),
  gold: new THREE.MeshStandardMaterial({ color: 0xd8b25a, metalness: 1, roughness: 0.25 }),
  black: new THREE.MeshStandardMaterial({ color: 0x0c0c0c, roughness: 0.45 }),
  blackGloss: new THREE.MeshPhysicalMaterial({ color: 0x0a0a0a, roughness: 0.2, clearcoat: 1 }),
  white: new THREE.MeshStandardMaterial({ color: 0xf2efe6, roughness: 0.35 }),
  cream: new THREE.MeshStandardMaterial({ color: 0xe9dfc2, roughness: 0.4 }),
  hole: new THREE.MeshStandardMaterial({ color: 0x050302, roughness: 1 }),
  steelString: new THREE.MeshStandardMaterial({ color: 0xd6d6d6, metalness: 1, roughness: 0.3 }),
  bronzeString: new THREE.MeshStandardMaterial({ color: 0xc99a5b, metalness: 1, roughness: 0.3 }),
  nylonString: new THREE.MeshStandardMaterial({ color: 0xf3efe3, roughness: 0.5 }),
  fret: new THREE.MeshStandardMaterial({ color: 0xd9d4c8, metalness: 1, roughness: 0.3 }),
  pearl: new THREE.MeshStandardMaterial({ color: 0xf4f1ea, roughness: 0.2, metalness: 0.1 }),
  bone: new THREE.MeshStandardMaterial({ color: 0xf0e8d0, roughness: 0.5 }),
};

const WOOD = {
  maple: new THREE.MeshPhysicalMaterial({ color: 0xe2b77a, roughness: 0.35, clearcoat: 0.6 }),
  mapleRoasted: new THREE.MeshPhysicalMaterial({ color: 0xa8692f, roughness: 0.4, clearcoat: 0.4 }),
  mahogany: new THREE.MeshPhysicalMaterial({ color: 0x5a2a14, roughness: 0.4, clearcoat: 0.5 }),
  rosewood: new THREE.MeshStandardMaterial({ color: 0x3a1f12, roughness: 0.7 }),
  ebony: new THREE.MeshStandardMaterial({ color: 0x15100c, roughness: 0.55 }),
  nato: new THREE.MeshPhysicalMaterial({ color: 0x7a4422, roughness: 0.4, clearcoat: 0.4 }),
};

function gloss(map, color = 0xffffff, extra = {}) {
  return new THREE.MeshPhysicalMaterial({ map, color, roughness: 0.28, clearcoat: 1, clearcoatRoughness: 0.08, ...extra });
}

function add(group, geo, mat, x = 0, y = 0, z = 0) {
  const m = new THREE.Mesh(geo, mat);
  m.position.set(x, y, z);
  m.castShadow = true;
  m.receiveShadow = true;
  group.add(m);
  return m;
}

function cylinderBetween(a, b, radius, mat) {
  const dir = new THREE.Vector3().subVectors(b, a);
  const geo = new THREE.CylinderGeometry(radius, radius, dir.length(), 5, 1);
  const m = new THREE.Mesh(geo, mat);
  m.position.copy(a).addScaledVector(dir, 0.5);
  m.quaternion.setFromUnitVectors(new THREE.Vector3(0, 1, 0), dir.normalize());
  return m;
}

// ---------------------------------------------------------------------------
// Headstocks: outline relative to the nut (y = 0), tuner posts, and button side.

const HEADSTOCKS = {
  fender: {
    outline: [[0.021, 0], [0.024, 0.03], [0.021, 0.07], [0.024, 0.11], [0.032, 0.145], [0.034, 0.172], [0.022, 0.188], [0.0, 0.192], [-0.028, 0.198], [-0.044, 0.188], [-0.05, 0.16], [-0.045, 0.12], [-0.038, 0.07], [-0.03, 0.035], [-0.021, 0]],
    posts: (n) => Array.from({ length: n }, (_, i) => [-0.022 + i * 0.0035, 0.035 + i * 0.026]),
    buttons: "bass",
  },
  tele: {
    outline: [[0.021, 0], [0.023, 0.04], [0.021, 0.09], [0.022, 0.15], [0.02, 0.18], [0.0, 0.188], [-0.03, 0.19], [-0.043, 0.18], [-0.046, 0.14], [-0.042, 0.09], [-0.035, 0.04], [-0.021, 0]],
    posts: (n) => Array.from({ length: n }, (_, i) => [-0.024 + i * 0.002, 0.03 + i * 0.026]),
    buttons: "bass",
  },
  gibson: {
    outline: mirrorHalf([[0.022, 0], [0.03, 0.04], [0.041, 0.12], [0.047, 0.168], [0.03, 0.183], [0.012, 0.177], [0, 0.188]]),
    posts: () => [[-0.029, 0.05], [-0.033, 0.095], [-0.036, 0.14], [0.029, 0.05], [0.033, 0.095], [0.036, 0.14]],
    buttons: "both",
  },
  prs: {
    outline: mirrorHalf([[0.022, 0], [0.031, 0.045], [0.04, 0.11], [0.045, 0.16], [0.032, 0.18], [0.01, 0.172], [0, 0.175]]),
    posts: () => [[-0.029, 0.05], [-0.033, 0.095], [-0.036, 0.14], [0.029, 0.05], [0.033, 0.095], [0.036, 0.14]],
    buttons: "both",
  },
  acoustic: {
    outline: mirrorHalf([[0.023, 0], [0.033, 0.04], [0.04, 0.12], [0.042, 0.17], [0.03, 0.19], [0, 0.183]]),
    posts: () => [[-0.027, 0.045], [-0.029, 0.09], [-0.031, 0.135], [0.027, 0.045], [0.029, 0.09], [0.031, 0.135]],
    buttons: "both",
  },
  classical: {
    outline: mirrorHalf([[0.026, 0], [0.028, 0.06], [0.029, 0.175], [0.018, 0.192], [0.008, 0.185], [0, 0.19]]),
    posts: () => [],
    slots: true,
    buttons: "both",
  },
  bass: {
    outline: mirrorHalf([[0.024, 0], [0.034, 0.05], [0.046, 0.13], [0.052, 0.19], [0.036, 0.21], [0.012, 0.2], [0, 0.205]]),
    posts: () => [[-0.034, 0.06], [-0.038, 0.115], [0.032, 0.045], [0.036, 0.1], [0.04, 0.155]],
    buttons: "both",
    big: true,
  },
  uke: {
    outline: mirrorHalf([[0.018, 0], [0.024, 0.03], [0.028, 0.08], [0.025, 0.1], [0.01, 0.095], [0, 0.102]]),
    posts: () => [[-0.017, 0.035], [-0.019, 0.072], [0.017, 0.035], [0.019, 0.072]],
    buttons: "both",
  },
};

// ---------------------------------------------------------------------------

/**
 * @typedef {object} GuitarSpec
 * @property {"strat"|"tele"|"es"|"prs"|"bass"|"ga"|"ga-cut"|"classical"|"uke"} body
 */

/** Build a guitar group from a spec. Returns the group with `userData.size`. */
export function buildGuitar(spec) {
  const g = new THREE.Group();
  g.name = spec.name ?? "guitar";
  const acoustic = ["ga", "ga-cut", "classical", "uke"].includes(spec.body);

  // ---- body
  let outline;
  let depth;
  switch (spec.body) {
    case "strat": outline = STRAT; depth = 0.044; break;
    case "tele": outline = TELE; depth = 0.044; break;
    case "es": outline = { treble: ES335_HALF, bass: ES335_HALF }; depth = 0.044; break;
    case "prs": outline = PRS; depth = 0.05; break;
    case "bass": outline = SR_BASS; depth = 0.038; break;
    case "ga": outline = { treble: GA_FULL, bass: GA_FULL }; depth = 0.105; break;
    case "ga-cut": outline = { treble: GA_CUT, bass: GA_FULL }; depth = 0.105; break;
    case "classical": outline = { treble: CLASSICAL_HALF, bass: CLASSICAL_HALF }; depth = 0.095; break;
    case "uke": outline = { treble: scaled(CLASSICAL_HALF, 0.62), bass: scaled(CLASSICAL_HALF, 0.62) }; depth = 0.068; break;
  }
  if (spec.bodyScale) outline = { treble: scaled(outline.treble, spec.bodyScale), bass: scaled(outline.bass, spec.bodyScale) };
  const bodyTop = outline.bass[outline.bass.length - 1][1];
  const shape = outlineShape(outline);
  const bevel = acoustic ? 0.0025 : 0.005;
  const bodyGeo = extrude(shape, depth, bevel);
  const topMat = spec.topMaterial ?? gloss(spec.topMap ?? null, spec.topColor ?? 0xffffff);
  const sideMat = spec.sideMaterial ?? topMat;
  add(g, bodyGeo, [topMat, sideMat]);
  const zTop = depth / 2 + bevel;

  // Binding on acoustics/ES: a thin tube running round the top edge.
  if (spec.binding) {
    const curve = outlineCurve(outline);
    const tube = new THREE.TubeGeometry(curve, 300, bevel + 0.0006, 6, true);
    add(g, tube, spec.binding, 0, 0, depth / 2);
  }

  // ---- neck geometry
  const scale = spec.scale;
  const bridgeY = spec.bridgeY;
  const nutY = bridgeY + scale;
  const frets = spec.frets ?? 22;
  const fretY = (n) => nutY - scale * (1 - Math.pow(2, -n / 12));
  const boardEnd = fretY(frets) - 0.008;
  const nutW = spec.nutWidth ?? 0.043;
  const endW = spec.heelWidth ?? nutW + 0.013;
  const widthAt = (y) => THREE.MathUtils.lerp(endW, nutW, (y - boardEnd) / (nutY - boardEnd));
  const lift = acoustic ? 0.004 : 0.012; // fretboard height above the top
  const boardZ = zTop + lift;
  const boardT = 0.006;

  // neck shaft (behind the fretboard, from the heel to the nut)
  const neckMat = spec.neckMaterial ?? WOOD.maple;
  const neckStart = Math.min(bodyTop - 0.06, boardEnd);
  add(g, taperedBox(endW, nutW, neckStart, nutY + 0.003, 0.02, boardZ - boardT / 2 - 0.01), neckMat);
  // fretboard
  add(g, taperedBox(endW, nutW, boardEnd, nutY, boardT, boardZ), spec.boardMaterial ?? WOOD.rosewood);
  const boardTopZ = boardZ + boardT / 2;

  // frets + inlays
  const fretGeo = new THREE.BoxGeometry(1, 0.0022, 0.0016);
  for (let n = 1; n <= frets; n++) {
    const y = fretY(n);
    const f = add(g, fretGeo, M.fret, 0, y, boardTopZ + 0.0006);
    f.scale.x = widthAt(y);
  }
  const markers = spec.inlays === false ? [] : [3, 5, 7, 9, 12, 15, 17, 19, 21, 24].filter((n) => n <= frets);
  for (const n of markers) {
    const y = (fretY(n) + fretY(n - 1)) / 2;
    if (spec.inlays === "block") {
      const w = widthAt(y) * 0.8;
      const h = (fretY(n - 1) - fretY(n)) * 0.55;
      add(g, new THREE.BoxGeometry(w, h, 0.0008), M.pearl, 0, y, boardTopZ + 0.0002);
    } else {
      const dot = new THREE.CylinderGeometry(0.003, 0.003, 0.0008, 16).rotateX(Math.PI / 2);
      if (n === 12 || n === 24) {
        add(g, dot, M.pearl, -0.009, y, boardTopZ + 0.0002);
        add(g, dot, M.pearl, 0.009, y, boardTopZ + 0.0002);
      } else {
        add(g, dot, M.pearl, 0, y, boardTopZ + 0.0002);
      }
    }
  }
  // nut
  add(g, new THREE.BoxGeometry(nutW, 0.005, 0.006), M.bone, 0, nutY + 0.0025, boardTopZ + 0.002);

  // ---- headstock
  const hs = HEADSTOCKS[spec.headstock];
  const hsGroup = new THREE.Group();
  hsGroup.position.set(0, nutY + 0.005, boardZ - 0.004);
  if (spec.headAngle) hsGroup.rotation.x = -spec.headAngle;
  g.add(hsGroup);
  const hsMat = spec.headMaterial ?? neckMat;
  const hsGeo = new THREE.ExtrudeGeometry(polyShapeSmooth(hs.outline), { depth: 0.014, bevelEnabled: true, bevelSize: 0.0015, bevelThickness: 0.0015, bevelSegments: 2 });
  hsGeo.translate(0, 0, -0.014);
  add(hsGroup, hsGeo, hsMat);
  if (spec.headFace) {
    const face = new THREE.ShapeGeometry(polyShapeSmooth(hs.outline));
    add(hsGroup, face, spec.headFace, 0, 0, 0.0018);
  }
  const hwMat = spec.hardware ?? M.chrome;
  const posts = hs.posts(spec.strings);
  for (const [x, y] of posts) {
    add(hsGroup, new THREE.CylinderGeometry(0.0045, 0.005, 0.014, 14).rotateX(Math.PI / 2), hwMat, x, y, 0.007);
    // tuner key on the back/side
    const side = Math.sign(x) || -1;
    const keyX = hs.buttons === "bass" ? -0.05 : x + side * 0.022;
    add(hsGroup, new THREE.BoxGeometry(0.016, 0.011, 0.004), spec.buttonMaterial ?? hwMat, keyX, y, -0.012);
  }
  if (hs.slots) {
    for (const x of [-0.011, 0.011]) add(hsGroup, new THREE.BoxGeometry(0.01, 0.13, 0.015), M.hole, x, 0.1, -0.006);
    for (let i = 0; i < 3; i++) {
      for (const s of [-1, 1]) {
        add(hsGroup, new THREE.CylinderGeometry(0.004, 0.004, 0.07, 10).rotateZ(Math.PI / 2), M.white, 0, 0.06 + i * 0.04, -0.006);
        add(hsGroup, new THREE.CylinderGeometry(0.0055, 0.0055, 0.014, 14).rotateZ(Math.PI / 2), M.pearl, s * 0.045, 0.06 + i * 0.04, -0.006);
      }
    }
  }
  if (spec.logo) {
    const logo = new THREE.Mesh(new THREE.PlaneGeometry(0.05, 0.015), new THREE.MeshBasicMaterial({ map: spec.logo, transparent: true }));
    logo.position.set(spec.headstock === "fender" || spec.headstock === "tele" ? -0.012 : 0, spec.logoY ?? 0.165, 0.0021);
    hsGroup.add(logo);
  }

  // ---- bridge + strings
  const n = spec.strings;
  const spreadBridge = spec.bridgeSpread ?? (n >= 5 ? 0.064 : n === 4 ? 0.04 : 0.053);
  const spreadNut = nutW - (n === 4 ? 0.012 : 0.008);
  let bridgeZ = boardTopZ + 0.002;
  if (acoustic) {
    bridgeZ = zTop + 0.008;
    const bw = spec.body === "uke" ? 0.065 : spec.body === "classical" ? 0.18 : 0.15;
    add(g, new THREE.BoxGeometry(bw, 0.028, 0.008), spec.bridgeMaterial ?? WOOD.ebony, 0, bridgeY - 0.008, zTop + 0.004);
    add(g, new THREE.BoxGeometry(spreadBridge + 0.012, 0.003, 0.004), M.bone, 0, bridgeY, zTop + 0.009);
  } else if (spec.bridge === "tom") {
    add(g, new THREE.BoxGeometry(0.08, 0.01, 0.01), hwMat, 0, bridgeY, zTop + 0.008);
    add(g, new THREE.BoxGeometry(0.085, 0.012, 0.008), hwMat, 0, bridgeY - 0.055, zTop + 0.006);
    bridgeZ = zTop + 0.013;
  } else if (spec.bridge === "tele") {
    add(g, new THREE.BoxGeometry(0.086, 0.11, 0.0015), hwMat, 0, bridgeY + 0.02, zTop + 0.001);
    for (let i = 0; i < 3; i++) add(g, new THREE.CylinderGeometry(0.004, 0.004, 0.024, 10).rotateZ(Math.PI / 2), M.nickel, -0.024 + i * 0.024, bridgeY, zTop + 0.006);
    bridgeZ = zTop + 0.01;
  } else {
    add(g, new THREE.BoxGeometry(spreadBridge + 0.018, 0.048, 0.006), hwMat, 0, bridgeY - 0.012, zTop + 0.003);
    bridgeZ = zTop + 0.008;
  }

  const stringMat = spec.stringMaterial ?? (acoustic ? (spec.body === "classical" || spec.body === "uke" ? M.nylonString : M.bronzeString) : M.steelString);
  const nutZ = boardTopZ + 0.004;
  for (let i = 0; i < n; i++) {
    const t = n === 1 ? 0.5 : i / (n - 1);
    const xb = -spreadBridge / 2 + t * spreadBridge;
    const xn = -spreadNut / 2 + t * spreadNut;
    const gauge = spec.body === "bass" ? 0.0011 - t * 0.0005 : 0.00065 - t * 0.0003;
    g.add(cylinderBetween(new THREE.Vector3(xb, bridgeY, bridgeZ), new THREE.Vector3(xn, nutY, nutZ), gauge, stringMat));
  }

  // ---- body furniture
  if (spec.pickguard) add(g, spec.pickguard.geo, spec.pickguard.mat, 0, 0, zTop + 0.001);
  for (const p of spec.pickups ?? []) addPickup(g, p, zTop);
  for (const [x, y, r = 0.009] of spec.knobs ?? []) {
    add(g, new THREE.CylinderGeometry(r, r * 1.05, 0.016, 20).rotateX(Math.PI / 2), spec.knobMaterial ?? M.white, x, y, zTop + 0.008);
  }
  if (spec.switchAt) add(g, new THREE.CylinderGeometry(0.0025, 0.0025, 0.02, 8).rotateX(Math.PI / 2), M.white, spec.switchAt[0], spec.switchAt[1], zTop + 0.01);

  if (acoustic) {
    const holeY = spec.soundHoleY;
    const holeR = spec.soundHoleR;
    add(g, new THREE.CircleGeometry(holeR, 48), M.hole, 0, holeY, zTop + 0.0004);
    add(g, new THREE.RingGeometry(holeR * 1.12, holeR * 1.3, 64), spec.rosette ?? M.black, 0, holeY, zTop + 0.0005);
    if (spec.acousticGuard) {
      add(g, spec.acousticGuard, new THREE.MeshPhysicalMaterial({ color: 0x2a140a, roughness: 0.3, clearcoat: 0.8 }), 0, 0, zTop + 0.0006);
    }
  }

  if (spec.fHoles) {
    for (const s of [-1, 1]) {
      const f = new THREE.Mesh(new THREE.PlaneGeometry(0.018, 0.13), M.hole);
      f.position.set(s * 0.13, 0.24, zTop + 0.0006);
      f.rotation.z = s * 0.12;
      g.add(f);
    }
  }

  for (const extra of spec.extras ?? []) extra(g, { zTop, bridgeY, nutY });

  // strap buttons
  add(g, new THREE.SphereGeometry(0.005, 10, 8), hwMat, 0, -0.003, 0);

  const box = new THREE.Box3().setFromObject(g);
  g.userData.size = box.getSize(new THREE.Vector3());
  g.userData.bounds = box;
  g.userData.depth = depth;
  g.userData.nutY = nutY;
  g.userData.zTop = zTop;
  return g;
}

function polyShapeSmooth(points) {
  return smoothShape(points, true);
}

function addPickup(g, p, zTop) {
  const { type, y, x = 0, angle = 0, mat } = p;
  let mesh;
  if (type === "single") {
    const s = new THREE.Shape();
    s.absarc(-0.03, 0, 0.0085, Math.PI / 2, (3 * Math.PI) / 2, false);
    s.absarc(0.03, 0, 0.0085, -Math.PI / 2, Math.PI / 2, false);
    const geo = new THREE.ExtrudeGeometry(s, { depth: 0.006, bevelEnabled: true, bevelSize: 0.0012, bevelThickness: 0.0012, bevelSegments: 2 });
    mesh = add(g, geo, mat ?? M.white, x, y, zTop + 0.001);
    for (let i = 0; i < 6; i++) add(g, new THREE.CylinderGeometry(0.0022, 0.0022, 0.002, 10).rotateX(Math.PI / 2), M.nickel, x - 0.025 + i * 0.01, y, zTop + 0.0085);
  } else if (type === "humbucker") {
    mesh = add(g, new THREE.BoxGeometry(0.07, 0.038, 0.008), mat ?? M.chrome, x, y, zTop + 0.005);
    add(g, new THREE.BoxGeometry(0.082, 0.046, 0.004), M.black, x, y, zTop + 0.002);
  } else if (type === "bass") {
    mesh = add(g, new THREE.BoxGeometry(0.095, 0.03, 0.009), mat ?? M.black, x, y, zTop + 0.0045);
  } else if (type === "tele-neck") {
    mesh = add(g, new THREE.BoxGeometry(0.066, 0.018, 0.008), M.chrome, x, y, zTop + 0.004);
  }
  if (mesh) mesh.rotation.z = angle;
}

// ---------------------------------------------------------------------------
// Pickguards (in the guitar frame).

function guard(points, mat) {
  return { geo: new THREE.ExtrudeGeometry(smoothShape(points), { depth: 0.002, bevelEnabled: true, bevelSize: 0.0008, bevelThickness: 0.0006, bevelSegments: 1 }), mat };
}

const STRAT_GUARD = [[0.03, 0.335], [0.085, 0.33], [0.1, 0.29], [0.095, 0.24], [0.105, 0.19], [0.125, 0.13], [0.11, 0.085], [0.06, 0.07], [0.02, 0.12], [-0.03, 0.13], [-0.07, 0.11], [-0.115, 0.13], [-0.12, 0.2], [-0.1, 0.26], [-0.085, 0.33], [-0.03, 0.338]];
const TELE_GUARD = [[0.03, 0.31], [0.08, 0.305], [0.1, 0.27], [0.09, 0.22], [0.045, 0.205], [-0.02, 0.2], [-0.06, 0.225], [-0.11, 0.25], [-0.115, 0.3], [-0.085, 0.37], [-0.035, 0.385]];
const TEARDROP = [[0.035, 0.4], [0.07, 0.395], [0.095, 0.37], [0.1, 0.33], [0.09, 0.29], [0.075, 0.275], [0.055, 0.3], [0.05, 0.35], [0.035, 0.385]];

// ---------------------------------------------------------------------------
// The collection.

export function buildCollection(labels) {
  const pink = gloss(null, 0xf6a3c6);
  const blackBody = gloss(null, 0x0b0b0d);

  const out = {};

  out.helloKittyStrat = buildGuitar({
    name: "Hello Kitty Stratocaster",
    body: "strat",
    topMaterial: pink,
    scale: 0.648,
    bridgeY: 0.09,
    frets: 21,
    headstock: "fender",
    neckMaterial: WOOD.maple,
    boardMaterial: WOOD.maple,
    headMaterial: pink,
    strings: 6,
    pickguard: guard(STRAT_GUARD, M.white),
    pickups: [{ type: "single", y: 0.155, angle: 0.18 }],
    knobs: [[0.075, 0.105], [0.098, 0.13]],
    knobMaterial: M.white,
    extras: [helloKittyBow],
  });

  out.telecaster = buildGuitar({
    name: "Fender American Deluxe Telecaster",
    body: "tele",
    topMap: finishTexture("burst", ["#e8402a", "#b3121b", "#3b0608", "#140102"], { seed: 21, flame: 0.05 }),
    sideMaterial: gloss(null, 0x2a0405),
    scale: 0.648,
    bridgeY: 0.075,
    frets: 22,
    headstock: "tele",
    boardMaterial: WOOD.rosewood,
    strings: 6,
    bridge: "tele",
    pickguard: guard(TELE_GUARD, new THREE.MeshPhysicalMaterial({ color: 0x1a0d08, roughness: 0.25, clearcoat: 1 })),
    pickups: [{ type: "single", y: 0.095, angle: 0.15, mat: M.black }, { type: "tele-neck", y: 0.235 }],
    knobs: [[0.09, 0.095, 0.0085], [0.098, 0.065, 0.0085]],
    knobMaterial: M.chrome,
    extras: [teleControlPlate],
    logo: labels?.fender,
    logoY: 0.155,
  });

  out.es355 = buildGuitar({
    name: "Epiphone ES-355",
    body: "es",
    topMap: finishTexture("solid", ["#9b0f16"], { seed: 3 }),
    sideMaterial: gloss(null, 0x7a0b10),
    scale: 0.628,
    bridgeY: 0.195,
    frets: 22,
    headstock: "gibson",
    headAngle: 0.24,
    headMaterial: M.blackGloss,
    neckMaterial: WOOD.mahogany,
    boardMaterial: WOOD.ebony,
    inlays: "block",
    hardware: M.gold,
    strings: 6,
    bridge: "tom",
    binding: M.cream,
    fHoles: true,
    pickups: [{ type: "humbucker", y: 0.235, mat: M.gold }, { type: "humbucker", y: 0.335, mat: M.gold }],
    knobs: [[0.09, 0.13], [0.12, 0.1], [0.09, 0.075], [0.125, 0.05]],
    knobMaterial: M.gold,
    switchAt: [-0.14, 0.38],
    extras: [esGuard, varitone],
  });

  out.prs277 = buildGuitar({
    name: "PRS 277 Baritone",
    body: "prs",
    topMap: finishTexture("burst", ["#3d5662", "#2a3a44", "#121a20"], { seed: 77, flame: 0.12 }),
    sideMaterial: gloss(null, 0x2c180c),
    scale: 0.7036,
    bridgeY: 0.085,
    frets: 24,
    headstock: "prs",
    headMaterial: WOOD.mahogany,
    neckMaterial: WOOD.mahogany,
    boardMaterial: WOOD.rosewood,
    strings: 6,
    bridge: "tom",
    hardware: M.nickel,
    pickups: [{ type: "humbucker", y: 0.12, mat: M.nickel }, { type: "humbucker", y: 0.225, mat: M.nickel }],
    knobs: [[0.085, 0.1], [0.11, 0.065]],
    knobMaterial: M.gold,
    switchAt: [0.12, 0.13],
  });

  out.stratKnockoff = buildGuitar({
    name: "Strat knockoff",
    body: "strat",
    topMaterial: blackBody,
    scale: 0.648,
    bridgeY: 0.09,
    frets: 22,
    headstock: "fender",
    strings: 6,
    boardMaterial: WOOD.rosewood,
    pickguard: guard(STRAT_GUARD, M.white),
    pickups: [{ type: "single", y: 0.095, angle: 0.15 }, { type: "single", y: 0.155 }, { type: "single", y: 0.22 }],
    knobs: [[0.075, 0.105], [0.098, 0.13], [0.105, 0.16]],
  });

  out.bass = buildGuitar({
    name: "Ibanez GSR205SM",
    body: "bass",
    topMap: finishTexture("burst", ["#a8652b", "#6b3a17", "#2a1207"], { seed: 205, flame: 0.08 }),
    sideMaterial: gloss(null, 0x2a1207),
    scale: 0.864,
    bridgeY: 0.07,
    frets: 22,
    headstock: "bass",
    headMaterial: gloss(null, 0x2a1207),
    neckMaterial: WOOD.maple,
    boardMaterial: WOOD.rosewood,
    nutWidth: 0.045,
    heelWidth: 0.072,
    strings: 5,
    hardware: M.black,
    buttonMaterial: M.black,
    pickups: [{ type: "bass", y: 0.12 }, { type: "bass", y: 0.2 }],
    knobs: [[0.085, 0.09, 0.0095], [0.1, 0.06, 0.0095], [0.07, 0.115, 0.0095], [0.11, 0.035, 0.0095]],
    knobMaterial: M.black,
  });

  const spruce = finishTexture("natural", ["#e6c792"], { seed: 214 });
  out.taylor = buildGuitar({
    name: "Taylor 214ce",
    body: "ga-cut",
    topMap: spruce,
    sideMaterial: gloss(null, 0x4a2414),
    scale: 0.645,
    bridgeY: 0.51 - 0.645 * Math.pow(2, -14 / 12),
    frets: 20,
    headstock: "acoustic",
    headMaterial: M.blackGloss,
    neckMaterial: WOOD.mahogany,
    boardMaterial: WOOD.ebony,
    strings: 6,
    hardware: M.chrome,
    soundHoleY: 0.335,
    soundHoleR: 0.05,
    binding: M.black,
    acousticGuard: guardGeo(TEARDROP),
  });

  out.yamahaFSC = buildGuitar({
    name: "Yamaha FSC-TA TransAcoustic",
    body: "ga-cut",
    bodyScale: 0.97,
    topMap: finishTexture("burst", ["#e4a44e", "#a8561b", "#3a1406", "#1a0804"], { seed: 18 }),
    sideMaterial: gloss(null, 0x2a1207),
    scale: 0.634,
    bridgeY: 0.51 * 0.97 - 0.634 * Math.pow(2, -14 / 12),
    frets: 20,
    headstock: "acoustic",
    headMaterial: M.blackGloss,
    neckMaterial: WOOD.nato,
    boardMaterial: WOOD.rosewood,
    strings: 6,
    hardware: M.chrome,
    soundHoleY: 0.325,
    soundHoleR: 0.048,
    binding: M.cream,
    acousticGuard: guardGeo(TEARDROP),
    extras: [transAcousticKnobs],
  });

  out.yamahaCG = buildGuitar({
    name: "Yamaha CG-TA TransAcoustic Classical",
    body: "classical",
    topMap: finishTexture("natural", ["#e8cd9a"], { seed: 46 }),
    sideMaterial: gloss(null, 0x6a3a1c),
    scale: 0.65,
    bridgeY: 0.49 - 0.325,
    frets: 19,
    inlays: false,
    headstock: "classical",
    headMaterial: WOOD.nato,
    neckMaterial: WOOD.nato,
    boardMaterial: WOOD.rosewood,
    nutWidth: 0.052,
    heelWidth: 0.062,
    strings: 6,
    soundHoleY: 0.315,
    soundHoleR: 0.043,
    rosette: new THREE.MeshStandardMaterial({ color: 0x2c6a52, roughness: 0.5 }),
    binding: WOOD.mahogany,
    extras: [transAcousticKnobs],
  });

  out.uke = buildGuitar({
    name: "Mitchell MU100CE Concert Ukulele",
    body: "uke",
    topMap: finishTexture("koa", ["#b5743a"], { seed: 100 }),
    sideMaterial: gloss(finishTexture("koa", ["#a5652e"], { seed: 101 })),
    scale: 0.38,
    bridgeY: 0.49 * 0.62 - 0.38 * Math.pow(2, -14 / 12),
    frets: 18,
    inlays: false,
    headstock: "uke",
    headMaterial: WOOD.mahogany,
    neckMaterial: WOOD.mahogany,
    boardMaterial: WOOD.rosewood,
    nutWidth: 0.035,
    heelWidth: 0.042,
    strings: 4,
    bridgeSpread: 0.04,
    soundHoleY: 0.2,
    soundHoleR: 0.026,
    binding: M.cream,
  });

  return out;
}

function guardGeo(points) {
  return new THREE.ExtrudeGeometry(smoothShape(points), { depth: 0.0008, bevelEnabled: false });
}

// --- per-model details -------------------------------------------------------

function helloKittyBow(g, { zTop }) {
  // A red bow on the lower bout, plus a little embossed cat-ear motif.
  const red = new THREE.MeshPhysicalMaterial({ color: 0xe0102a, roughness: 0.3, clearcoat: 1 });
  const bow = new THREE.Group();
  for (const s of [-1, 1]) {
    const lobe = new THREE.Mesh(new THREE.SphereGeometry(0.022, 20, 12), red);
    lobe.scale.set(1.2, 0.85, 0.22);
    lobe.position.set(s * 0.025, 0, 0);
    bow.add(lobe);
  }
  const knot = new THREE.Mesh(new THREE.SphereGeometry(0.011, 16, 10), red);
  knot.scale.set(1, 1, 0.35);
  bow.add(knot);
  bow.position.set(-0.075, 0.06, zTop + 0.004);
  bow.rotation.z = 0.35;
  g.add(bow);
  // three white dots like the stickers on the factory finish
  const white = new THREE.MeshStandardMaterial({ color: 0xffffff, roughness: 0.4 });
  for (const [x, y] of [[0.115, 0.05], [0.13, 0.08], [-0.13, 0.24]]) {
    add(g, new THREE.CircleGeometry(0.008, 24), white, x, y, zTop + 0.0012);
  }
}

function teleControlPlate(g, { zTop }) {
  const plate = add(g, new THREE.BoxGeometry(0.024, 0.11, 0.0015), M.chrome, 0.096, 0.08, zTop + 0.0008);
  plate.rotation.z = 0.06;
}

function esGuard(g, { zTop }) {
  const pts = [[0.04, 0.39], [0.09, 0.375], [0.13, 0.33], [0.15, 0.25], [0.13, 0.22], [0.09, 0.27], [0.05, 0.33]];
  add(g, guardGeo(pts), M.blackGloss, 0, 0, zTop + 0.008);
}

function varitone(g, { zTop }) {
  add(g, new THREE.CylinderGeometry(0.012, 0.012, 0.006, 24).rotateX(Math.PI / 2), M.black, 0.15, 0.115, zTop + 0.004);
}

function transAcousticKnobs(g, { zTop }) {
  // TransAcoustic control knobs sit on the upper bout side; show them on top edge.
  for (let i = 0; i < 3; i++) {
    add(g, new THREE.CylinderGeometry(0.006, 0.006, 0.01, 14).rotateZ(Math.PI / 2), M.black, -0.145 + i * 0.003, 0.375 + i * 0.022, zTop - 0.03);
  }
}
