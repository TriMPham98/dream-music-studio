import * as THREE from "three";
import { GENERATORS } from "./guitar-textures.js";

/*
 * Guitar textures take a few seconds of per-pixel work, so they are generated
 * on a small worker pool and attached to their materials as they arrive.
 */

const workers = [];
const pending = new Map();
let nextId = 1;
let turn = 0;
let tried = false;

function pool() {
  if (tried) return workers;
  tried = true;
  if (typeof Worker === "undefined") return workers;
  const n = Math.max(1, Math.min(4, (navigator.hardwareConcurrency || 4) - 1));
  for (let i = 0; i < n; i++) {
    try {
      const w = new Worker(new URL("./texture-worker.js", import.meta.url), { type: "module" });
      w.onmessage = ({ data }) => {
        const p = pending.get(data.id);
        pending.delete(data.id);
        if (data.error) p.reject(new Error(data.error));
        else p.resolve(data.out);
      };
      workers.push(w);
    } catch {
      break;
    }
  }
  return workers;
}

/** Run a generator from guitar-textures.js, on a worker when possible. */
export function generate(fn, ...args) {
  const ws = pool();
  if (!ws.length) return new Promise((resolve) => setTimeout(() => resolve(GENERATORS[fn](...args))));
  const id = nextId++;
  return new Promise((resolve, reject) => {
    pending.set(id, { resolve, reject });
    ws[turn++ % ws.length].postMessage({ id, fn, args });
  });
}

export function toTexture(img, { srgb = true, repeat = null } = {}) {
  const t = new THREE.DataTexture(img.data, img.width, img.height, THREE.RGBAFormat);
  t.colorSpace = srgb ? THREE.SRGBColorSpace : THREE.NoColorSpace;
  t.wrapS = t.wrapT = THREE.RepeatWrapping;
  t.magFilter = THREE.LinearFilter;
  t.minFilter = THREE.LinearMipmapLinearFilter;
  t.generateMipmaps = true;
  t.anisotropy = 8;
  if (repeat) t.repeat.set(...repeat);
  t.needsUpdate = true;
  return t;
}

/** Generate maps and put them on `mat` when they land. `slots` maps output keys to texture options. */
export function applyMaps(mat, fn, args, slots, after) {
  return generate(fn, ...args)
    .then((out) => {
      for (const [key, opts] of Object.entries(slots)) mat[key] = toTexture(out[key], opts);
      after?.(mat);
      mat.needsUpdate = true;
    })
    .catch((e) => console.error("[guitars] texture generation failed", e));
}
