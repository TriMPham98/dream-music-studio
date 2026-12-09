/*
 * Per-pixel procedural textures for the guitars: wood species (albedo, normal and
 * roughness), finishes sprayed over a body outline (stains, bursts), and the
 * small surface maps that sell close-ups: clear-coat orange peel, string
 * windings, mother-of-pearl, tortoiseshell and scuffed plating.
 *
 * Pure data, no DOM and no three.js: it runs in a worker (texture-worker.js) as
 * well as on the main thread. Every function returns { width, height, data }
 * with RGBA bytes in GL row order (row 0 is v = 0).
 */

// ---------------------------------------------------------------------------
// Noise

function rng(seed = 1) {
  let s = seed >>> 0;
  return () => {
    s = (s + 0x6d2b79f5) >>> 0;
    let t = s;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

function makeNoise(seed) {
  const r = rng(seed);
  const p = Array.from({ length: 256 }, (_, i) => i);
  for (let i = 255; i > 0; i--) {
    const j = Math.floor(r() * (i + 1));
    [p[i], p[j]] = [p[j], p[i]];
  }
  const perm = new Uint8Array(512);
  for (let i = 0; i < 512; i++) perm[i] = p[i & 255];
  // 8 gradient directions
  const GX = [1, -1, 1, -1, 1, -1, 0, 0];
  const GY = [1, 1, -1, -1, 0, 0, 1, -1];
  function noise(x, y) {
    const X = Math.floor(x);
    const Y = Math.floor(y);
    x -= X;
    y -= Y;
    const xi = X & 255;
    const yi = Y & 255;
    const u = x * x * x * (x * (x * 6 - 15) + 10);
    const v = y * y * y * (y * (y * 6 - 15) + 10);
    const aa = perm[perm[xi] + yi] & 7;
    const ab = perm[perm[xi] + yi + 1] & 7;
    const ba = perm[perm[xi + 1] + yi] & 7;
    const bb = perm[perm[xi + 1] + yi + 1] & 7;
    const g00 = GX[aa] * x + GY[aa] * y;
    const g10 = GX[ba] * (x - 1) + GY[ba] * y;
    const g01 = GX[ab] * x + GY[ab] * (y - 1);
    const g11 = GX[bb] * (x - 1) + GY[bb] * (y - 1);
    const l1 = g00 + u * (g10 - g00);
    const l2 = g01 + u * (g11 - g01);
    return (l1 + v * (l2 - l1)) * 0.75;
  }
  function fbm(x, y, oct = 4) {
    let a = 0.5;
    let f = 1;
    let s = 0;
    for (let i = 0; i < oct; i++) {
      s += a * noise(x * f + i * 17.3, y * f - i * 9.1);
      f *= 2.03;
      a *= 0.5;
    }
    return s;
  }
  return { noise, fbm, r };
}

const clamp01 = (x) => (x < 0 ? 0 : x > 1 ? 1 : x);
const smooth = (a, b, x) => {
  const t = clamp01((x - a) / (b - a));
  return t * t * (3 - 2 * t);
};
const mix = (a, b, t) => a + (b - a) * t;

/** "#rrggbb" → [r, g, b] in 0..1 sRGB. */
function hexRGB(hex) {
  const n = parseInt(hex.slice(1), 16);
  return [((n >> 16) & 255) / 255, ((n >> 8) & 255) / 255, (n & 255) / 255];
}

// ---------------------------------------------------------------------------
// Image plumbing

function image(w, h, rgb, gray = false) {
  const data = new Uint8Array(w * h * 4);
  for (let i = 0, n = w * h; i < n; i++) {
    if (gray) {
      const v = clamp01(rgb[i]) * 255;
      data[i * 4] = data[i * 4 + 1] = data[i * 4 + 2] = v;
    } else {
      data[i * 4] = clamp01(rgb[i * 3]) * 255;
      data[i * 4 + 1] = clamp01(rgb[i * 3 + 1]) * 255;
      data[i * 4 + 2] = clamp01(rgb[i * 3 + 2]) * 255;
    }
    data[i * 4 + 3] = 255;
  }
  return { width: w, height: h, data };
}

/** Tangent-space normal map from a height field (wrapping at the edges). */
function normalImage(w, h, height, strength) {
  const out = new Float32Array(w * h * 3);
  for (let y = 0; y < h; y++) {
    const ym = ((y - 1 + h) % h) * w;
    const yp = ((y + 1) % h) * w;
    for (let x = 0; x < w; x++) {
      const xm = (x - 1 + w) % w;
      const xp = (x + 1) % w;
      const nx = -(height[y * w + xp] - height[y * w + xm]) * strength;
      const ny = -(height[yp + x] - height[ym + x]) * strength;
      const l = Math.hypot(nx, ny, 1);
      const i = (y * w + x) * 3;
      out[i] = (nx / l) * 0.5 + 0.5;
      out[i + 1] = (ny / l) * 0.5 + 0.5;
      out[i + 2] = 1 / l;
    }
  }
  return image(w, h, out);
}

// ---------------------------------------------------------------------------
// Wood species. `u` runs across the grain, `v` along it.

const SPECIES = {
  maple: { light: [0.94, 0.83, 0.64], dark: [0.86, 0.7, 0.48], rings: 22, warp: 0.08, sharp: 2.5, streak: 0.15, pores: 0.04, poreScale: 900 },
  flameMaple: { light: [0.95, 0.85, 0.66], dark: [0.88, 0.74, 0.54], rings: 14, warp: 0.1, sharp: 2, streak: 0.1, pores: 0.02, poreScale: 900, flame: 1 },
  ash: { light: [0.93, 0.84, 0.68], dark: [0.7, 0.56, 0.4], rings: 7, warp: 0.25, sharp: 6, streak: 0.1, pores: 0.5, poreScale: 520, cathedral: 1 },
  rosewood: { light: [0.3, 0.16, 0.09], dark: [0.1, 0.05, 0.03], rings: 46, warp: 0.06, sharp: 1.4, streak: 0.5, pores: 0.55, poreScale: 420 },
  ebony: { light: [0.1, 0.08, 0.068], dark: [0.035, 0.028, 0.024], rings: 30, warp: 0.04, sharp: 1.5, streak: 0.35, pores: 0.15, poreScale: 600 },
  mahogany: { light: [0.6, 0.3, 0.15], dark: [0.4, 0.17, 0.08], rings: 28, warp: 0.05, sharp: 1.6, streak: 0.3, pores: 0.6, poreScale: 380, ribbon: 1 },
  nato: { light: [0.64, 0.37, 0.19], dark: [0.44, 0.23, 0.11], rings: 30, warp: 0.05, sharp: 1.6, streak: 0.3, pores: 0.6, poreScale: 380, ribbon: 0.6 },
  spruce: { light: [0.96, 0.86, 0.67], dark: [0.84, 0.68, 0.46], rings: 70, warp: 0.01, sharp: 3, streak: 0.08, pores: 0, poreScale: 900, silk: 1 },
  koa: { light: [0.8, 0.52, 0.26], dark: [0.45, 0.22, 0.08], rings: 24, warp: 0.12, sharp: 1.5, streak: 0.4, pores: 0.25, poreScale: 500, flame: 0.9 },
  spalted: { light: [0.92, 0.85, 0.72], dark: [0.74, 0.64, 0.5], rings: 12, warp: 0.15, sharp: 2, streak: 0.12, pores: 0.04, poreScale: 900, spalt: 1 },
};

/**
 * Sample a wood field: tone (0 light .. 1 dark), figure (brightness offset from
 * flame/ribbon/silk), pores, spalting lines and a height field for normals.
 */
function woodField(w, h, kind, { seed = 1, aspect = 1, bookmatch = false, flame = 0, density = 1 } = {}) {
  const S = SPECIES[kind];
  const N = makeNoise(seed);
  const N2 = makeNoise(seed * 7 + 3);
  const n = w * h;
  const tone = new Float32Array(n);
  const figure = new Float32Array(n);
  const height = new Float32Array(n);
  const pore = new Float32Array(n);
  const spalt = new Float32Array(n);
  const rings = S.rings * density;
  const flameAmt = (S.flame ?? 0) * (kind === "koa" ? flame || 0.7 : flame);
  for (let y = 0; y < h; y++) {
    const vv = (y / h) * aspect;
    for (let x = 0; x < w; x++) {
      let u = x / w;
      if (bookmatch) u = Math.abs(u - 0.5) * 2;
      const i = y * w + x;
      // growth rings: a warped stripe field running along v
      const warp = N.fbm(u * 2.2, vv * 0.45, 3) * S.warp * 3;
      let gx = (u + warp) * rings;
      if (S.cathedral) gx += Math.abs(N.fbm(u * 0.7 + 3, vv * 0.22, 3)) * 7; // ash cathedrals
      const ring = gx - Math.floor(gx);
      let t = Math.pow(0.5 + 0.5 * Math.sin(ring * Math.PI * 2), S.sharp);
      // long fibre streaks
      t = mix(t, N2.noise(u * 140, vv * 3) * 0.5 + 0.5, S.streak);
      // slow colour drift across the board
      t += N.fbm(u * 1.3 + 5, vv * 0.5, 2) * 0.35;
      tone[i] = clamp01(t);
      // pores: short dark dashes along the grain, gathered in the late wood
      let p = 0;
      if (S.pores > 0) {
        const pn = N2.noise(u * S.poreScale, vv * S.poreScale * 0.08);
        p = smooth(0.4, 0.62, pn) * S.pores * (0.35 + 0.65 * t);
      }
      pore[i] = p;
      // figure
      let f = 0;
      if (flameAmt > 0) {
        // flame: wavy bands across the grain whose spacing wanders; the u-slant
        // turns into the familiar chevrons once the top is bookmatched
        const warpF = N.fbm(u * 2.4, vv * 1.4, 3) * 2.2 + N2.fbm(u * 7, vv * 5, 2) * 0.45;
        const freq = 46 * (1 + 0.3 * N2.fbm(u * 0.9 + 7, vv * 0.6, 2));
        const s = Math.sin((vv * freq + warpF + u * 2.2) * Math.PI * 2);
        const band = s > 0 ? Math.pow(s, 0.7) : -Math.pow(-s, 1.4);
        const patch = smooth(-0.3, 0.35, N2.fbm(u * 1.4 + 3, vv * 0.8, 3));
        const breakup = 0.55 + 0.45 * smooth(-0.3, 0.3, N.noise(u * 18, vv * 6));
        f = band * flameAmt * (0.2 + 0.8 * patch) * breakup * 0.7;
      }
      if (S.ribbon) f += Math.sin((u * 7 + N.fbm(u, vv * 0.3, 2)) * Math.PI * 2) * 0.1 * S.ribbon;
      if (S.silk) f += smooth(0.35, 0.6, N2.noise(u * 30, vv * 160)) * 0.1;
      if (S.spalt) {
        // thin black zone lines wandering through the board, plus grey blotches
        const z = Math.abs(N.fbm(u * 2.2 + 10, vv * 1.6, 4));
        const z2 = Math.abs(N2.fbm(u * 3.1 - 4, vv * 2.4, 4));
        spalt[i] = Math.max(1 - smooth(0.0, 0.012, z), 0.8 * (1 - smooth(0.0, 0.008, z2)));
        f -= smooth(0.05, 0.45, N.fbm(u * 1.2, vv * 0.9, 3)) * 0.3;
      }
      figure[i] = f;
      height[i] = -p * 1.2 - t * 0.06 + N2.noise(u * 300, vv * 20) * 0.03;
    }
  }
  return { tone, figure, height, pore, spalt, S };
}

function woodColor(F, i, out, figureGain = 0.45) {
  const { light, dark } = F.S;
  const t = F.tone[i];
  const fig = 1 + F.figure[i] * figureGain;
  const p = 1 - F.pore[i] * 0.55;
  const s = 1 - F.spalt[i] * 0.85;
  for (let c = 0; c < 3; c++) out[c] = mix(light[c], dark[c], t) * fig * p * s;
  return out;
}

/**
 * Albedo/normal/roughness for a bare wood part (fretboard, neck, headstock).
 * The texture covers `size` metres [across, along] and is meant to repeat.
 */
export function woodMaps(kind, { seed = 1, w = 256, h = 2048, size = [0.06, 0.6], normal = 1, flame = 0 } = {}) {
  const F = woodField(w, h, kind, { seed, aspect: size[1] / size[0], flame });
  const rgb = new Float32Array(w * h * 3);
  const rough = new Float32Array(w * h);
  const col = [0, 0, 0];
  for (let i = 0; i < w * h; i++) {
    woodColor(F, i, col);
    rgb[i * 3] = col[0];
    rgb[i * 3 + 1] = col[1];
    rgb[i * 3 + 2] = col[2];
    rough[i] = 0.55 + F.pore[i] * 0.4 + F.tone[i] * 0.05;
  }
  return { map: image(w, h, rgb), normalMap: normalImage(w, h, F.height, 6 * normal), roughnessMap: image(w, h, rough, true) };
}

// ---------------------------------------------------------------------------
// Body finishes sprayed over the body's outline.

/** Fill the outline and blur it into a soft inside-ness field (0 at the edge, 1 deep inside). */
function edgeField(w, h, outline, bbox, blurPx) {
  const bw = bbox.max.x - bbox.min.x;
  const bh = bbox.max.y - bbox.min.y;
  const px = outline.map(([x, y]) => [((x - bbox.min.x) / bw) * w, ((y - bbox.min.y) / bh) * h]);
  let a = new Float32Array(w * h);
  // scanline fill
  for (let y = 0; y < h; y++) {
    const yc = y + 0.5;
    const xs = [];
    for (let i = 0; i < px.length; i++) {
      const [x0, y0] = px[i];
      const [x1, y1] = px[(i + 1) % px.length];
      if ((y0 <= yc && y1 > yc) || (y1 <= yc && y0 > yc)) xs.push(x0 + ((yc - y0) / (y1 - y0)) * (x1 - x0));
    }
    xs.sort((p, q) => p - q);
    for (let k = 0; k + 1 < xs.length; k += 2) {
      for (let x = Math.max(0, Math.ceil(xs[k] - 0.5)); x < Math.min(w, xs[k + 1] - 0.5); x++) a[y * w + x] = 1;
    }
  }
  const inside = a.slice();
  // three box-blur passes ≈ gaussian, separable
  let b = new Float32Array(w * h);
  for (let pass = 0; pass < 3; pass++) {
    for (const horiz of [true, false]) {
      const len = horiz ? w : h;
      const lines = horiz ? h : w;
      for (let l = 0; l < lines; l++) {
        const base = horiz ? l * w : l;
        const step = horiz ? 1 : w;
        let acc = 0;
        for (let k = -blurPx; k <= blurPx; k++) if (k >= 0 && k < len) acc += a[base + k * step];
        for (let k = 0; k < len; k++) {
          b[base + k * step] = acc / (2 * blurPx + 1);
          const kin = k + blurPx + 1;
          const kout = k - blurPx;
          if (kin < len) acc += a[base + kin * step];
          if (kout >= 0) acc -= a[base + kout * step];
        }
      }
      [a, b] = [b, a];
    }
  }
  for (let i = 0; i < w * h; i++) a[i] = inside[i] > 0 ? clamp01((a[i] - 0.5) * 2) : 0;
  return a;
}

function sampleStops(stops, t) {
  if (stops.length === 1) return stops[0];
  // the centre colour holds for the first third, then the rest spread to the edge
  const x = t < 0.3 ? 0 : ((t - 0.3) / 0.7) * (stops.length - 1);
  const i = Math.min(stops.length - 2, Math.floor(x));
  const f = smooth(0, 1, x - i);
  return [0, 1, 2].map((c) => mix(stops[i][c], stops[i + 1][c], f));
}

/**
 * A finish for a body top, laid over `outline` ([x, y] pairs) whose bounding box
 * is the body's UV space.
 *  finish.type: "stain" (transparent dye over the wood, bursting from colors[0]
 *  in the centre to the last colour at the edge) | "natural" (clear over wood).
 */
export function bodyFinish(finish, outline, bbox, { seed = 1, w = 1024 } = {}) {
  const bw = bbox.max.x - bbox.min.x;
  const bh = bbox.max.y - bbox.min.y;
  const h = Math.round((w * bh) / bw);
  const kind = finish.wood ?? "maple";
  const F = woodField(w, h, kind, {
    seed,
    aspect: bh / bw,
    bookmatch: finish.bookmatch ?? (kind !== "spruce" && kind !== "ash"),
    flame: finish.flame ?? 0,
    density: bw / 0.33,
  });
  const edge = edgeField(w, h, outline, bbox, Math.round(w * (finish.burstWidth ?? 0.08)));
  const stops = (finish.colors ?? ["#ffffff"]).map(hexRGB);
  const grain = finish.grain ?? 0.6;
  const rgb = new Float32Array(w * h * 3);
  const col = [0, 0, 0];
  const N = makeNoise(seed + 99);
  const { light, dark } = F.S;
  const mid = (light[0] + dark[0]) * 0.15 + (light[1] + dark[1]) * 0.275 + (light[2] + dark[2]) * 0.075;
  for (let y = 0; y < h; y++) {
    for (let x = 0; x < w; x++) {
      const i = y * w + x;
      woodColor(F, i, col, 0);
      // position along the burst: 0 centre, 1 edge, with an irregular spray boundary
      let t = 1 - edge[i];
      t = clamp01(t + N.fbm((x / w) * 4, (y / h) * 4, 3) * 0.06);
      t = Math.pow(t, finish.burstPower ?? 1.3);
      const sc = sampleStops(stops, t);
      const o = i * 3;
      if (finish.type === "stain") {
        // dye over sanded wood: grain and figure show through, less where the burst darkens
        const show = (1 - t) * 0.7 + 0.3;
        const lum = (col[0] * 0.3 + col[1] * 0.55 + col[2] * 0.15) / mid;
        const k = (1 + (lum - 1) * grain * show) * (1 + F.figure[i] * 0.55 * show);
        rgb[o] = sc[0] * k;
        rgb[o + 1] = sc[1] * k;
        rgb[o + 2] = sc[2] * k;
      } else {
        // natural: clear over the wood, with any extra colours toning the edge
        const fig = 1 + F.figure[i] * 0.45;
        const amt = stops.length > 1 ? t * 0.9 : 0;
        rgb[o] = mix(col[0] * sc[0] * fig, sc[0], amt);
        rgb[o + 1] = mix(col[1] * sc[1] * fig, sc[1], amt);
        rgb[o + 2] = mix(col[2] * sc[2] * fig, sc[2], amt);
      }
    }
  }
  return { map: image(w, h, rgb), normalMap: normalImage(w, h, F.height, 4) };
}

// ---------------------------------------------------------------------------
// Small surface maps

/** Clear-coat orange peel: soft, low-frequency bumps (tileable). */
export function orangePeel() {
  const w = 256;
  const N = makeNoise(4242);
  const hgt = new Float32Array(w * w);
  const f = (a, b) => N.fbm(a * 14, b * 14, 3);
  for (let y = 0; y < w; y++) {
    for (let x = 0; x < w; x++) {
      const u = x / w;
      const v = y / w;
      hgt[y * w + x] = f(u, v) * (1 - u) * (1 - v) + f(u - 1, v) * u * (1 - v) + f(u, v - 1) * (1 - u) * v + f(u - 1, v - 1) * u * v;
    }
  }
  return normalImage(w, w, hgt, 3);
}

/** Roundwound strings: v runs along the string, one wrap per texture repeat. */
export function windingNormal() {
  const w = 32;
  const h = 32;
  const hgt = new Float32Array(w * h);
  for (let y = 0; y < h; y++) {
    for (let x = 0; x < w; x++) {
      const s = (y / h + x / w / 8) % 1; // slight helix
      hgt[y * w + x] = Math.sqrt(Math.max(0, 1 - Math.pow(s * 2 - 1, 2)));
    }
  }
  return normalImage(w, h, hgt, 2.5);
}

/** Mother-of-pearl: cloudy bright/dim patches. */
export function pearlMap() {
  const w = 256;
  const N = makeNoise(77);
  const rgb = new Float32Array(w * w * 3);
  for (let y = 0; y < w; y++) {
    for (let x = 0; x < w; x++) {
      const n = N.fbm(x / 40, y / 22, 4);
      const n2 = N.noise(x / 9 + 50, y / 5);
      const v = 0.8 + n * 0.35 + n2 * 0.06;
      const i = (y * w + x) * 3;
      rgb[i] = v * 0.98;
      rgb[i + 1] = v * (0.97 + n * 0.05);
      rgb[i + 2] = v * (0.95 + n2 * 0.08);
    }
  }
  return image(w, w, rgb);
}

/** Brown tortoiseshell for pickguards. */
export function tortoiseMap() {
  const w = 512;
  const N = makeNoise(13);
  const rgb = new Float32Array(w * w * 3);
  for (let y = 0; y < w; y++) {
    for (let x = 0; x < w; x++) {
      const n = N.fbm(x / 70, y / 55, 4);
      const n2 = N.fbm(x / 18 + 9, y / 14, 2);
      const amber = smooth(0.08, 0.4, n + n2 * 0.25);
      const i = (y * w + x) * 3;
      rgb[i] = mix(0.07, 0.55, amber);
      rgb[i + 1] = mix(0.03, 0.22, amber);
      rgb[i + 2] = mix(0.02, 0.05, amber);
    }
  }
  return image(w, w, rgb);
}

/** Faint micro-scratches as a roughness map for polished metal (around 0.5). */
export function scuffRoughness() {
  const w = 256;
  const r = rng(31);
  const a = new Float32Array(w * w).fill(0.5);
  for (let k = 0; k < 220; k++) {
    let x = r() * w;
    let y = r() * w;
    const ang = r() * Math.PI;
    const len = 10 + r() * 60;
    for (let s = 0; s < len; s++) {
      const xi = ((Math.floor(x) % w) + w) % w;
      const yi = ((Math.floor(y) % w) + w) % w;
      a[yi * w + xi] = 0.85;
      x += Math.cos(ang);
      y += Math.sin(ang);
    }
  }
  return image(w, w, a, true);
}

export const GENERATORS = { woodMaps, bodyFinish, orangePeel, windingNormal, pearlMap, tortoiseMap, scuffRoughness };
