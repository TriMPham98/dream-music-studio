import * as THREE from "three";

function canvas(w, h = w) {
  const c = document.createElement("canvas");
  c.width = w;
  c.height = h;
  return [c, c.getContext("2d")];
}

function tex(c, { repeat, srgb = true } = {}) {
  const t = new THREE.CanvasTexture(c);
  if (srgb) t.colorSpace = THREE.SRGBColorSpace;
  t.anisotropy = 8;
  if (repeat) {
    t.wrapS = t.wrapT = THREE.RepeatWrapping;
    t.repeat.set(...repeat);
  }
  return t;
}

// Deterministic PRNG so the room looks the same on every load.
export function rng(seed = 1) {
  let s = seed >>> 0;
  return () => {
    s = (s + 0x6d2b79f5) >>> 0;
    let t = s;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

/** Oak plank floor. */
export function floorTexture() {
  const [c, g] = canvas(2048);
  const r = rng(7);
  const rows = 10;
  const ph = c.height / rows;
  for (let row = 0; row < rows; row++) {
    let x = -r() * 900;
    while (x < c.width) {
      const len = 500 + r() * 700;
      const l = 38 + r() * 10;
      g.fillStyle = `hsl(${28 + r() * 6}, ${38 + r() * 12}%, ${l}%)`;
      g.fillRect(x, row * ph, len, ph);
      // grain
      for (let i = 0; i < 26; i++) {
        g.strokeStyle = `rgba(60,30,10,${0.05 + r() * 0.1})`;
        g.lineWidth = 0.6 + r() * 1.8;
        g.beginPath();
        const y0 = row * ph + r() * ph;
        g.moveTo(x, y0);
        for (let k = 0; k <= 8; k++) {
          g.lineTo(x + (len * k) / 8, y0 + Math.sin(k * 0.9 + r() * 3) * (2 + r() * 4));
        }
        g.stroke();
      }
      g.fillStyle = "rgba(25,12,4,0.85)";
      g.fillRect(x, row * ph, 2, ph);
      x += len;
    }
    g.fillStyle = "rgba(25,12,4,0.9)";
    g.fillRect(0, row * ph, c.width, 2);
  }
  return tex(c, { repeat: [3, 3] });
}

/** Low-contrast woven fabric (acoustic panels, grille cloth). */
export function fabricTexture(base, { size = 256, contrast = 0.12, repeat = [4, 4], seed = 3 } = {}) {
  const [c, g] = canvas(size);
  const r = rng(seed);
  g.fillStyle = base;
  g.fillRect(0, 0, size, size);
  for (let y = 0; y < size; y += 2) {
    g.fillStyle = `rgba(0,0,0,${contrast * (0.4 + r() * 0.6)})`;
    g.fillRect(0, y, size, 1);
  }
  for (let x = 0; x < size; x += 2) {
    g.fillStyle = `rgba(255,255,255,${contrast * 0.5 * r()})`;
    g.fillRect(x, 0, 1, size);
  }
  return tex(c, { repeat });
}

/** Persian-style rug. */
export function rugTexture() {
  const [c, g] = canvas(1024, 1536);
  const W = c.width;
  const H = c.height;
  g.fillStyle = "#6e1a1c";
  g.fillRect(0, 0, W, H);
  const bands = [
    [0, "#1d2340"],
    [40, "#c8a464"],
    [56, "#1d2340"],
    [120, "#c8a464"],
    [132, "#7d2224"],
  ];
  for (const [inset, col] of bands) {
    g.fillStyle = col;
    g.fillRect(inset, inset, W - inset * 2, H - inset * 2);
  }
  // border motifs
  g.fillStyle = "#d9b877";
  for (let i = 70; i < W - 70; i += 44) {
    g.beginPath();
    g.arc(i, 88, 12, 0, Math.PI * 2);
    g.arc(i, H - 88, 12, 0, Math.PI * 2);
    g.fill();
  }
  for (let i = 70; i < H - 70; i += 44) {
    g.beginPath();
    g.arc(88, i, 12, 0, Math.PI * 2);
    g.arc(W - 88, i, 12, 0, Math.PI * 2);
    g.fill();
  }
  // central medallion
  g.save();
  g.translate(W / 2, H / 2);
  for (let k = 0; k < 6; k++) {
    const s = 1 - k * 0.15;
    g.fillStyle = ["#1d2340", "#c8a464", "#3c6b6a", "#d9b877", "#7d2224", "#e8d6a8"][k];
    g.beginPath();
    for (let a = 0; a <= 16; a++) {
      const ang = (a / 16) * Math.PI * 2;
      const rad = (a % 2 ? 230 : 300) * s;
      g.lineTo(Math.cos(ang) * rad * 0.85, Math.sin(ang) * rad * 1.25);
    }
    g.closePath();
    g.fill();
  }
  g.restore();
  // field scatter
  const r = rng(11);
  for (let i = 0; i < 260; i++) {
    const x = 160 + r() * (W - 320);
    const y = 160 + r() * (H - 320);
    g.fillStyle = ["#c8a464", "#1d2340", "#3c6b6a", "#e8d6a8"][Math.floor(r() * 4)];
    g.globalAlpha = 0.6;
    g.fillRect(x, y, 8 + r() * 10, 8 + r() * 10);
  }
  g.globalAlpha = 1;
  // pile noise
  for (let i = 0; i < 40000; i++) {
    g.fillStyle = `rgba(0,0,0,${r() * 0.12})`;
    g.fillRect(r() * W, r() * H, 2, 2);
  }
  return tex(c);
}

/** Night skyline for the window. */
export function skylineTexture() {
  const [c, g] = canvas(2048, 1024);
  const W = c.width;
  const H = c.height;
  const sky = g.createLinearGradient(0, 0, 0, H);
  sky.addColorStop(0, "#070b1d");
  sky.addColorStop(0.55, "#1b2450");
  sky.addColorStop(0.85, "#5a3a5e");
  sky.addColorStop(1, "#c46d4f");
  g.fillStyle = sky;
  g.fillRect(0, 0, W, H);
  const r = rng(5);
  for (let i = 0; i < 300; i++) {
    g.fillStyle = `rgba(255,255,255,${r() * 0.8})`;
    g.fillRect(r() * W, r() * H * 0.5, 1.5, 1.5);
  }
  g.fillStyle = "#f4ecd0";
  g.beginPath();
  g.arc(W * 0.78, H * 0.2, 38, 0, Math.PI * 2);
  g.fill();
  // two layers of buildings
  for (const [base, col, lit] of [
    [0.62, "#141a33", 0.25],
    [0.72, "#0b0e1c", 0.45],
  ]) {
    let x = 0;
    while (x < W) {
      const bw = 60 + r() * 140;
      const bh = H * (0.12 + r() * 0.35);
      const top = H * base - bh * 0.4 + (1 - base) * 0;
      g.fillStyle = col;
      g.fillRect(x, top, bw, H - top);
      for (let wy = top + 12; wy < H - 10; wy += 18) {
        for (let wx = x + 8; wx < x + bw - 10; wx += 14) {
          if (r() < lit) {
            g.fillStyle = r() < 0.8 ? "rgba(255,206,130,0.9)" : "rgba(170,210,255,0.8)";
            g.fillRect(wx, wy, 6, 9);
          }
        }
      }
      x += bw + r() * 10;
    }
  }
  return tex(c);
}

/**
 * Finish for a guitar top. `kind`:
 *  - "solid": flat colour
 *  - "burst": radial burst from `colors[0]` (centre) to `colors[1..]` (edge)
 *  - "natural": spruce/cedar with grain lines
 *  - "koa": figured koa
 */
export function finishTexture(kind, colors, { seed = 1, flame = 0 } = {}) {
  const [c, g] = canvas(512, 640);
  const W = c.width;
  const H = c.height;
  const r = rng(seed);
  if (kind === "burst") {
    const grd = g.createRadialGradient(W * 0.5, H * 0.62, W * 0.08, W * 0.5, H * 0.58, W * 0.62);
    const n = colors.length;
    colors.forEach((col, i) => grd.addColorStop(i === 0 ? 0 : Math.min(1, 0.35 + (i / (n - 1)) * 0.65), col));
    g.fillStyle = grd;
    g.fillRect(0, 0, W, H);
  } else {
    g.fillStyle = colors[0];
    g.fillRect(0, 0, W, H);
  }
  if (kind === "natural" || kind === "koa" || kind === "burst") {
    const lines = kind === "koa" ? 90 : 140;
    for (let i = 0; i < lines; i++) {
      const x = r() * W;
      g.strokeStyle = kind === "koa" ? `rgba(60,25,5,${0.08 + r() * 0.18})` : `rgba(90,55,20,${0.04 + r() * 0.08})`;
      g.lineWidth = 0.5 + r() * (kind === "koa" ? 3 : 1.4);
      g.beginPath();
      g.moveTo(x, 0);
      for (let y = 0; y <= H; y += 40) g.lineTo(x + Math.sin(y * 0.01 + i) * (kind === "koa" ? 14 : 3), y);
      g.stroke();
    }
  }
  if (flame > 0) {
    for (let y = 0; y < H; y += 6) {
      g.fillStyle = `rgba(255,255,255,${flame * (0.5 + 0.5 * Math.sin(y * 0.15 + r()))})`;
      g.fillRect(0, y, W, 3);
    }
  }
  return tex(c);
}

/** Painted label for pedal tops, amp logo, etc. */
export function labelTexture(lines, {
  w = 512,
  h = 512,
  bg = "#222",
  fg = "#fff",
  font = "bold 64px 'Helvetica Neue', Arial, sans-serif",
  border = null,
  align = "center",
} = {}) {
  const [c, g] = canvas(w, h);
  if (bg) {
    g.fillStyle = bg;
    g.fillRect(0, 0, w, h);
  }
  if (border) {
    g.strokeStyle = border;
    g.lineWidth = 10;
    g.strokeRect(14, 14, w - 28, h - 28);
  }
  g.fillStyle = fg;
  g.textAlign = align;
  g.textBaseline = "middle";
  for (const line of lines) {
    g.font = line.font ?? font;
    g.fillStyle = line.color ?? fg;
    g.fillText(line.text, line.x ?? w / 2, line.y * h);
  }
  return tex(c);
}

/** Subtle noise for tolex / leather. */
export function grainTexture(base, { size = 256, amount = 0.15, repeat = [3, 3], seed = 9 } = {}) {
  const [c, g] = canvas(size);
  const r = rng(seed);
  g.fillStyle = base;
  g.fillRect(0, 0, size, size);
  for (let i = 0; i < size * size * 0.6; i++) {
    const v = r();
    g.fillStyle = v > 0.5 ? `rgba(255,255,255,${amount * r()})` : `rgba(0,0,0,${amount * r()})`;
    g.fillRect(r() * size, r() * size, 1.5, 1.5);
  }
  return tex(c, { repeat });
}
