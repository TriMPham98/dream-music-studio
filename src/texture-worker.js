import { GENERATORS } from "./guitar-textures.js";

// Runs the guitar texture generators off the main thread.
self.onmessage = ({ data: { id, fn, args } }) => {
  try {
    const out = GENERATORS[fn](...args);
    const images = out.data ? [out] : Object.values(out);
    self.postMessage({ id, out }, images.map((img) => img.data.buffer));
  } catch (e) {
    self.postMessage({ id, error: String(e?.stack ?? e) });
  }
};
