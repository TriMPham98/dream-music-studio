#!/usr/bin/env node
/**
 * Pulls the Steinway export from github.com/TriMPham98/steinway-blender (Git LFS
 * media CDN) and derives the web-served public/models/steinway.min.glb:
 * meshopt geometry (no quantization, so key pivots stay exact) + WebP textures.
 * Same pipeline as that repo's web/scripts/compress-model.mjs.
 * Skips work when the output already exists; pass --force to rebuild.
 */
import fs from "fs";
import path from "path";
import { fileURLToPath } from "url";
import { NodeIO } from "@gltf-transform/core";
import { ALL_EXTENSIONS, EXTMeshoptCompression } from "@gltf-transform/extensions";
import { reorder, textureCompress } from "@gltf-transform/functions";
import { MeshoptDecoder, MeshoptEncoder } from "meshoptimizer";
import sharp from "sharp";

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
const models = path.join(root, "public", "models");
const src = path.join(models, "steinway.src.glb");
const dst = path.join(models, "steinway.min.glb");
const SRC_URL =
  process.env.STEINWAY_MODEL_URL ??
  "https://media.githubusercontent.com/media/TriMPham98/steinway-blender/main/web/public/models/steinway.glb";
const force = process.argv.includes("--force");

if (!force && fs.existsSync(dst)) {
  console.log("[prepare-model] steinway.min.glb is up to date");
  process.exit(0);
}

if (!fs.existsSync(src) || fs.statSync(src).size < 1_000_000) {
  console.log(`[prepare-model] downloading ${SRC_URL}`);
  const res = await fetch(SRC_URL);
  if (!res.ok) throw new Error(`[prepare-model] ${res.status} ${res.statusText}`);
  fs.mkdirSync(models, { recursive: true });
  fs.writeFileSync(src, Buffer.from(await res.arrayBuffer()));
}

await MeshoptEncoder.ready;
await MeshoptDecoder.ready;
const io = new NodeIO()
  .registerExtensions(ALL_EXTENSIONS)
  .registerDependencies({ "meshopt.encoder": MeshoptEncoder, "meshopt.decoder": MeshoptDecoder });

const doc = await io.read(src);
await doc.transform(
  reorder({ encoder: MeshoptEncoder, target: "size" }),
  textureCompress({ encoder: sharp, targetFormat: "webp", quality: 90 }),
);
doc
  .createExtension(EXTMeshoptCompression)
  .setRequired(true)
  .setEncoderOptions({ method: EXTMeshoptCompression.EncoderMethod.QUANTIZE });
fs.writeFileSync(dst, await io.writeBinary(doc));
const mb = (f) => (fs.statSync(f).size / 1e6).toFixed(1);
console.log(`[prepare-model] ${mb(src)} MB → ${mb(dst)} MB`);
