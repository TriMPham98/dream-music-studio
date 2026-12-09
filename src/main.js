import * as THREE from "three";
import { OrbitControls } from "three/examples/jsm/controls/OrbitControls.js";
import { GLTFLoader } from "three/examples/jsm/loaders/GLTFLoader.js";
import { MeshoptDecoder } from "three/examples/jsm/libs/meshopt_decoder.module.js";
import { RoomEnvironment } from "three/examples/jsm/environments/RoomEnvironment.js";

import { buildRoom, buildDecor, ROOM } from "./room.js";
import { buildCollection } from "./guitars.js";
import { buildAmp, buildPedalboard, buildWallHanger, buildGuitarStand, buildStool, buildPianoBench, buildCable } from "./gear.js";
import { labelTexture } from "./textures.js";
import { CATEGORIES, GEAR, GEAR_BY_ID } from "./gear-data.js";

import { PianoController } from "./steinway/piano.js";
import { PianoAudio } from "./steinway/audio.js";
import { buildCaseRig, createCaseState, pickLidHit, stepCase } from "./steinway/case.js";
import {
  frameModel,
  stripEmbeddedGround,
  stripBench,
  stripBenchLegs,
  stripStrayCurves,
  repairPianoStatic,
  dedupeInteriorOverlays,
  refineMaterials,
  prepHingeTrim,
  prepInteriorStack,
  setupShadows,
} from "./steinway/scene-utils.js";

const MODEL_URL = `${import.meta.env.BASE_URL}models/steinway.min.glb`;
const MANIFEST_URL = `${import.meta.env.BASE_URL}models/steinway.keys.json`;

// ---------------------------------------------------------------------------
// Renderer / scene

const canvas = document.getElementById("scene");
const renderer = new THREE.WebGLRenderer({ canvas, antialias: true, powerPreference: "high-performance" });
renderer.setPixelRatio(Math.min(window.devicePixelRatio, 2));
renderer.setSize(window.innerWidth, window.innerHeight);
renderer.outputColorSpace = THREE.SRGBColorSpace;
renderer.toneMapping = THREE.ACESFilmicToneMapping;
renderer.toneMappingExposure = 0.9;
renderer.shadowMap.enabled = true;
renderer.shadowMap.type = THREE.PCFSoftShadowMap;

const scene = new THREE.Scene();
scene.background = new THREE.Color(0x0b0a0d);
const pmrem = new THREE.PMREMGenerator(renderer);
scene.environment = pmrem.fromScene(new RoomEnvironment(), 0.04).texture;
scene.environmentIntensity = 0.32;

const camera = new THREE.PerspectiveCamera(55, window.innerWidth / window.innerHeight, 0.02, 40);
const controls = new OrbitControls(camera, canvas);
controls.enableDamping = true;
controls.dampingFactor = 0.08;
controls.minDistance = 0.25;
controls.maxDistance = 7;
controls.maxPolarAngle = Math.PI * 0.92;
controls.screenSpacePanning = true;

const OVERVIEW = { pos: new THREE.Vector3(4.1, 1.85, 3.5), target: new THREE.Vector3(-0.6, 0.95, -0.9) };
camera.position.copy(OVERVIEW.pos);
controls.target.copy(OVERVIEW.target);

const { group: room } = buildRoom();
scene.add(room);
scene.add(buildDecor());

// ---------------------------------------------------------------------------
// Gear placement. Every interactive thing registers here.

/** @type {Map<string, { root: THREE.Object3D, focus: () => { pos: THREE.Vector3, target: THREE.Vector3 } }>} */
const items = new Map();
const pickables = [];

function register(id, root, focus, pickRoot = root) {
  pickRoot.traverse((o) => {
    if (o.isMesh) {
      o.userData.gearId = id;
      pickables.push(o);
    }
  });
  items.set(id, { root, focus });
}

const fenderLogo = labelTexture([{ text: "Fender", y: 0.55, font: "italic bold 150px 'Brush Script MT', 'Snell Roundhand', cursive" }], { w: 512, h: 160, bg: null, fg: "#111" });
const guitars = buildCollection({ fender: fenderLogo });

const WALL_Z = -ROOM.d / 2 + 0.05;
const HANGER_Y = 2.08;
const wallOrder = ["telecaster", "es355", "helloKittyStrat", "prs277", "stratKnockoff", "bass"];
wallOrder.forEach((id, i) => {
  const gtr = guitars[id];
  const x = -3.35 + i * 0.7;
  const hanger = buildWallHanger();
  hanger.position.set(x, HANGER_Y, WALL_Z);
  scene.add(hanger);
  gtr.position.set(x, HANGER_Y - gtr.userData.nutY - 0.012, WALL_Z + 0.105);
  gtr.rotation.x = -0.035;
  scene.add(gtr);
  register(id, gtr, () => focusFront(gtr, 1.3));
});

// Acoustics on floor stands along the right wall, facing into the room.
const standOrder = ["taylor", "yamahaFSC", "yamahaCG"];
standOrder.forEach((id, i) => {
  const gtr = guitars[id];
  const stand = buildGuitarStand();
  const holder = new THREE.Group();
  holder.position.set(4.45, 0, -0.9 + i * 0.85);
  holder.rotation.y = -Math.PI / 2;
  holder.add(stand);
  gtr.rotation.x = -0.3;
  gtr.position.set(0, 0.095, 0.1 + gtr.userData.depth / 2);
  holder.add(gtr);
  scene.add(holder);
  register(id, gtr, () => focusAlong(gtr, new THREE.Vector3(-1, 0.12, 0.1), 1.45));
});

// Ukulele hangs on the right wall between the panels.
{
  const uke = guitars.uke;
  const holder = new THREE.Group();
  holder.position.set(ROOM.w / 2, 0, 1.42);
  holder.rotation.y = -Math.PI / 2;
  const hanger = buildWallHanger();
  hanger.position.set(0, 1.85, 0);
  holder.add(hanger);
  uke.position.set(0, 1.85 - uke.userData.nutY - 0.012, 0.1);
  holder.add(uke);
  scene.add(holder);
  register("uke", uke, () => focusAlong(uke, new THREE.Vector3(-1, 0.05, 0), 0.85));
}

// Amp + pedalboard + stool in the back-right corner.
const amp = buildAmp();
amp.position.set(2.45, 0, -3.62);
amp.rotation.y = -0.12;
scene.add(amp);
register("amp", amp, () => ({ pos: worldOf(amp, 0.25, 0.75, 1.6), target: worldOf(amp, 0, 0.28, 0) }));

const board = buildPedalboard();
board.position.set(2.35, 0, -2.45);
scene.add(board);
for (const [id, pedal] of Object.entries(board.userData.pedals)) {
  register(id, pedal, () => {
    const t = pedal.getWorldPosition(new THREE.Vector3());
    return { pos: t.clone().add(new THREE.Vector3(0, 0.42, 0.42)), target: t.clone().add(new THREE.Vector3(0, 0.02, 0)) };
  });
}
{
  const psu = board.userData.frame.getObjectByName("psu");
  register("psu", psu, () => {
    const t = psu.getWorldPosition(new THREE.Vector3());
    return { pos: t.clone().add(new THREE.Vector3(0.25, 0.32, -0.55)), target: t };
  });
}

// Cable from the looper out, along the floor, into the amp's input.
{
  board.updateMatrixWorld(true);
  amp.updateMatrixWorld(true);
  const out = board.userData.frame.localToWorld(board.userData.chainOut.clone());
  const ampIn = amp.localToWorld(new THREE.Vector3(-0.24, 0.48, -0.075));
  const cable = buildCable([
    out,
    out.clone().add(new THREE.Vector3(-0.08, -0.03, -0.02)),
    new THREE.Vector3(out.x - 0.2, 0.01, out.z - 0.15),
    new THREE.Vector3(ampIn.x - 0.25, 0.01, ampIn.z + 0.35),
    new THREE.Vector3(ampIn.x - 0.36, 0.2, ampIn.z - 0.05),
    ampIn.clone().add(new THREE.Vector3(-0.03, 0.06, 0)),
    ampIn,
  ]);
  scene.add(cable);
  // and the guitar cable snaking off the volume pedal toward the stool
  const inn = board.userData.frame.localToWorld(board.userData.chainIn.clone());
  scene.add(
    buildCable([inn, inn.clone().add(new THREE.Vector3(0.08, -0.02, 0)), new THREE.Vector3(inn.x + 0.25, 0.01, inn.z + 0.2), new THREE.Vector3(inn.x + 0.7, 0.01, inn.z + 0.7), new THREE.Vector3(inn.x + 1.1, 0.01, inn.z + 0.45)]),
  );
}

const stool = buildStool();
stool.position.set(3.45, 0, -1.75);
scene.add(stool);

// ---------------------------------------------------------------------------
// Focus helpers

function worldOf(obj, x, y, z) {
  obj.updateMatrixWorld(true);
  return obj.localToWorld(new THREE.Vector3(x, y, z));
}

function boundsCenter(obj) {
  return new THREE.Box3().setFromObject(obj).getCenter(new THREE.Vector3());
}

/** Look at a wall guitar head-on. */
function focusFront(gtr, dist) {
  const c = boundsCenter(gtr);
  return { pos: c.clone().add(new THREE.Vector3(0, 0.05, dist)), target: c };
}

function focusAlong(gtr, dir, dist) {
  const c = boundsCenter(gtr);
  return { pos: c.clone().addScaledVector(dir.clone().normalize(), dist), target: c };
}

// ---------------------------------------------------------------------------
// Steinway

const loader = new GLTFLoader();
loader.setMeshoptDecoder(MeshoptDecoder);
const audio = new PianoAudio();
let piano = null;
let caseRig = null;
let caseState = null;
let pianoGroup = null;
let pianoFacing = new THREE.Vector3(0, 0, 1);

const ui = {
  loader: document.getElementById("loader"),
  loaderBar: document.getElementById("loader-bar"),
  loaderText: document.getElementById("loader-text"),
  list: document.getElementById("gear-list"),
  card: document.getElementById("card"),
  cardCat: document.getElementById("card-cat"),
  cardName: document.getElementById("card-name"),
  cardDetail: document.getElementById("card-detail"),
  cardActions: document.getElementById("card-actions"),
  tooltip: document.getElementById("tooltip"),
  hint: document.getElementById("hint"),
  playBar: document.getElementById("playbar"),
  octave: document.getElementById("octave"),
  sustain: document.getElementById("sustain"),
  overview: document.getElementById("overview"),
  toggleList: document.getElementById("toggle-list"),
  sidebar: document.getElementById("sidebar"),
};

async function loadPiano() {
  const [gltf, manifest] = await Promise.all([
    new Promise((resolve, reject) =>
      loader.load(MODEL_URL, resolve, (xhr) => {
        if (xhr.total) setProgress(xhr.loaded / xhr.total);
      }, reject),
    ),
    fetch(MANIFEST_URL).then((r) => r.json()),
  ]);
  ui.loaderText.textContent = "Tuning the Steinway…";
  await new Promise((r) => requestAnimationFrame(r));

  const model = gltf.scene;
  stripEmbeddedGround(model);
  stripBench(model);
  stripBenchLegs(model);
  stripStrayCurves(model);
  frameModel(model);
  repairPianoStatic(model);
  dedupeInteriorOverlays(model);
  refineMaterials(model);
  prepHingeTrim(model);
  prepInteriorStack(model);
  setupShadows(model);

  pianoGroup = new THREE.Group();
  pianoGroup.name = "Steinway";
  pianoGroup.add(model);
  const yaw = 0.62;
  pianoGroup.rotation.y = yaw;
  pianoGroup.position.set(-2.35, 0, 0.55);
  scene.add(pianoGroup);
  pianoGroup.updateMatrixWorld(true);
  pianoFacing.set(Math.sin(yaw), 0, Math.cos(yaw));

  piano = new PianoController(model, manifest);
  caseRig = buildCaseRig(model, manifest.case);
  if (caseRig.available) {
    caseState = createCaseState(manifest.case?.defaults ?? {});
    caseRig.reset();
  }

  // Bench in front of the keys.
  const keys = piano.rangeBox(21, 108);
  const keyCenter = keys.getCenter(new THREE.Vector3());
  const bench = buildPianoBench();
  bench.position.copy(keyCenter).addScaledVector(pianoFacing, 0.62);
  bench.position.y = 0;
  bench.rotation.y = yaw;
  scene.add(bench);

  // Invisible proxy so hovering the piano doesn't raycast every triangle.
  const box = new THREE.Box3().setFromObject(model);
  const local = new THREE.Box3().copy(box).applyMatrix4(pianoGroup.matrixWorld.clone().invert());
  const proxy = new THREE.Mesh(
    new THREE.BoxGeometry(...local.getSize(new THREE.Vector3()).toArray()),
    new THREE.MeshBasicMaterial({ visible: false }),
  );
  proxy.position.copy(local.getCenter(new THREE.Vector3()));
  pianoGroup.add(proxy);
  register("steinway", pianoGroup, () => pianoPlayerPose(), proxy);

  return { keyCenter };
}

function pianoPlayerPose() {
  const keys = piano.rangeBox(21, 108);
  const c = keys.getCenter(new THREE.Vector3());
  return {
    pos: c.clone().addScaledVector(pianoFacing, 0.78).add(new THREE.Vector3(0, 0.55, 0)),
    target: c.clone().addScaledVector(pianoFacing, -0.35).add(new THREE.Vector3(0, -0.05, 0)),
  };
}

function setProgress(f) {
  ui.loaderBar.style.width = `${Math.round(f * 100)}%`;
  ui.loaderText.textContent = `Rolling in the Steinway… ${Math.round(f * 100)}%`;
}

// ---------------------------------------------------------------------------
// Camera flights

let flight = null;
function flyTo({ pos, target }, duration = 1.1) {
  flight = {
    fromPos: camera.position.clone(),
    fromTarget: controls.target.clone(),
    toPos: pos.clone(),
    toTarget: target.clone(),
    t: 0,
    duration,
  };
}

function stepFlight(dt) {
  if (!flight) return;
  flight.t = Math.min(1, flight.t + dt / flight.duration);
  const u = flight.t < 0.5 ? 4 * flight.t ** 3 : 1 - (-2 * flight.t + 2) ** 3 / 2;
  camera.position.lerpVectors(flight.fromPos, flight.toPos, u);
  controls.target.lerpVectors(flight.fromTarget, flight.toTarget, u);
  if (flight.t >= 1) flight = null;
}

function clampCamera() {
  const m = 0.15;
  camera.position.x = THREE.MathUtils.clamp(camera.position.x, -ROOM.w / 2 + m, ROOM.w / 2 - m);
  camera.position.z = THREE.MathUtils.clamp(camera.position.z, -ROOM.d / 2 + m, ROOM.d / 2 - m);
  camera.position.y = THREE.MathUtils.clamp(camera.position.y, 0.15, ROOM.h - 0.15);
}

// ---------------------------------------------------------------------------
// Selection + UI

let selected = null;
let playMode = false;

function buildList() {
  for (const cat of CATEGORIES) {
    const section = document.createElement("section");
    const h = document.createElement("h3");
    h.textContent = cat.label;
    section.appendChild(h);
    const ul = document.createElement("ul");
    for (const g of GEAR.filter((x) => x.cat === cat.id)) {
      const li = document.createElement("li");
      const btn = document.createElement("button");
      btn.dataset.id = g.id;
      btn.innerHTML = g.chain ? `<span class="chain">${g.chain}</span>${g.name}` : g.name;
      btn.addEventListener("click", () => select(g.id));
      li.appendChild(btn);
      ul.appendChild(li);
    }
    section.appendChild(ul);
    ui.list.appendChild(section);
  }
}

function select(id, { fly = true } = {}) {
  const item = items.get(id);
  const data = GEAR_BY_ID[id];
  if (!item || !data) return;
  if (playMode && id !== "steinway") setPlayMode(false);
  selected = id;
  for (const b of ui.list.querySelectorAll("button")) b.classList.toggle("active", b.dataset.id === id);
  ui.cardCat.textContent = CATEGORIES.find((c) => c.id === data.cat)?.label ?? "";
  ui.cardName.textContent = data.name;
  ui.cardDetail.textContent = data.detail;
  ui.cardActions.replaceChildren();
  if (id === "steinway") {
    addAction(playMode ? "Stop playing" : "Play piano", () => setPlayMode(!playMode), "primary");
    if (caseRig?.available) addAction("Open / close lid", toggleLid);
  }
  ui.card.hidden = false;
  if (window.matchMedia("(max-width: 760px)").matches) ui.sidebar.classList.remove("open");
  if (fly) flyTo(item.focus());
}

function addAction(label, fn, cls = "") {
  const b = document.createElement("button");
  b.textContent = label;
  b.className = cls;
  b.addEventListener("click", fn);
  ui.cardActions.appendChild(b);
}

function deselect() {
  selected = null;
  ui.card.hidden = true;
  for (const b of ui.list.querySelectorAll("button")) b.classList.remove("active");
  setPlayMode(false);
}

function toggleLid() {
  if (!caseState) return;
  caseState.target.lidOpen = caseState.target.lidOpen > 0.5 ? 0 : 1;
}

function setPlayMode(on) {
  if (on === playMode) return;
  playMode = on;
  ui.playBar.hidden = !on;
  document.body.classList.toggle("playing", on);
  if (on) {
    audio.resume();
    flyTo(pianoPlayerPose(), 0.9);
  } else {
    releaseAll();
  }
  if (selected === "steinway") select("steinway", { fly: false });
}

// ---------------------------------------------------------------------------
// Pointer

const raycaster = new THREE.Raycaster();
const pointer = new THREE.Vector2();
let hoverId = null;
let downAt = null;
let pointerNote = null;

function setPointer(e) {
  pointer.set((e.clientX / window.innerWidth) * 2 - 1, -(e.clientY / window.innerHeight) * 2 + 1);
  raycaster.setFromCamera(pointer, camera);
}

function pickGear() {
  const hit = raycaster.intersectObjects(pickables, false)[0];
  return hit?.object.userData.gearId ?? null;
}

canvas.addEventListener("pointermove", (e) => {
  if (e.pointerType !== "mouse") return;
  setPointer(e);
  let id = pickGear();
  if (playMode && piano && piano.pick(raycaster) != null) id = null;
  hoverId = id;
  canvas.style.cursor = id || (playMode && piano?.pick(raycaster) != null) ? "pointer" : "";
  if (id) {
    ui.tooltip.textContent = GEAR_BY_ID[id]?.name ?? id;
    ui.tooltip.style.transform = `translate(${e.clientX + 14}px, ${e.clientY + 14}px)`;
    ui.tooltip.hidden = false;
  } else {
    ui.tooltip.hidden = true;
  }
});

canvas.addEventListener("pointerdown", (e) => {
  downAt = { x: e.clientX, y: e.clientY };
  if (!piano) return;
  setPointer(e);
  const note = playMode || selected === "steinway" ? piano.pick(raycaster) : null;
  if (note != null) {
    controls.enabled = false;
    pointerNote = note;
    noteOn(note, 95);
  }
});

window.addEventListener("pointerup", (e) => {
  if (pointerNote != null) {
    noteOff(pointerNote);
    pointerNote = null;
    controls.enabled = true;
    downAt = null;
    return;
  }
  if (!downAt || e.target !== canvas) return;
  const moved = Math.hypot(e.clientX - downAt.x, e.clientY - downAt.y);
  downAt = null;
  if (moved > 5) return;
  setPointer(e);
  if (caseRig?.available && selected === "steinway" && pickLidHit(caseRig, raycaster)) {
    toggleLid();
    return;
  }
  const id = pickGear();
  if (id) select(id);
  else if (!playMode) deselect();
});

// ---------------------------------------------------------------------------
// Computer-keyboard piano (play mode) and WASD walking (otherwise)

const KEYMAP = {
  // lower row: C3..E4 (relative octave 0)
  z: 0, s: 1, x: 2, d: 3, c: 4, v: 5, g: 6, b: 7, h: 8, n: 9, j: 10, m: 11, ",": 12, l: 13, ".": 14, ";": 15, "/": 16,
  // upper row: C4..
  q: 12, 2: 13, w: 14, 3: 15, e: 16, r: 17, 5: 18, t: 19, 6: 20, y: 21, 7: 22, u: 23, i: 24, 9: 25, o: 26, 0: 27, p: 28, "[": 29, "=": 30, "]": 31,
};
let octave = 0; // shifts C3 base by 12 * octave
const heldKeys = new Map();
const move = new Set();

function noteOn(note, vel) {
  piano?.noteOn(note, vel);
  audio.resume();
  audio.noteOn(note, vel);
}
function noteOff(note) {
  piano?.noteOff(note);
  audio.noteOff(note);
}
function setSustain(on) {
  piano?.setSustain(on);
  audio.setSustain(on);
  ui.sustain.classList.toggle("on", on);
}
function releaseAll() {
  for (const n of heldKeys.values()) noteOff(n);
  heldKeys.clear();
  setSustain(false);
}

window.addEventListener("keydown", (e) => {
  if (e.metaKey || e.ctrlKey || e.altKey) return;
  const k = e.key.toLowerCase();
  if (k === "escape") {
    if (playMode) setPlayMode(false);
    else deselect();
    return;
  }
  if (playMode) {
    if (k === " ") {
      e.preventDefault();
      if (!e.repeat) setSustain(true);
      return;
    }
    if (k === "arrowleft" || k === "arrowright") {
      octave = THREE.MathUtils.clamp(octave + (k === "arrowright" ? 1 : -1), -2, 3);
      ui.octave.textContent = `C${3 + octave}`;
      return;
    }
    if (k in KEYMAP && !e.repeat && !heldKeys.has(k)) {
      const note = 48 + octave * 12 + KEYMAP[k];
      if (note < 21 || note > 108) return;
      heldKeys.set(k, note);
      noteOn(note, e.shiftKey ? 120 : 92);
    }
    return;
  }
  if (["w", "a", "s", "d", "arrowup", "arrowdown", "arrowleft", "arrowright", "q", "e"].includes(k)) {
    move.add(k);
    flight = null;
  }
});

window.addEventListener("keyup", (e) => {
  const k = e.key.toLowerCase();
  move.delete(k);
  if (!playMode) return;
  if (k === " ") setSustain(false);
  const note = heldKeys.get(k);
  if (note != null) {
    heldKeys.delete(k);
    noteOff(note);
  }
});
window.addEventListener("blur", () => {
  move.clear();
  releaseAll();
});

const fwd = new THREE.Vector3();
const right = new THREE.Vector3();
function stepWalk(dt) {
  if (!move.size) return;
  camera.getWorldDirection(fwd);
  fwd.y = 0;
  fwd.normalize();
  right.crossVectors(fwd, camera.up).normalize();
  const v = new THREE.Vector3();
  if (move.has("w") || move.has("arrowup")) v.add(fwd);
  if (move.has("s") || move.has("arrowdown")) v.sub(fwd);
  if (move.has("d") || move.has("arrowright")) v.add(right);
  if (move.has("a") || move.has("arrowleft")) v.sub(right);
  if (move.has("e")) v.y += 1;
  if (move.has("q")) v.y -= 1;
  if (v.lengthSq() === 0) return;
  v.normalize().multiplyScalar(2.2 * dt);
  camera.position.add(v);
  controls.target.add(v);
}

// ---------------------------------------------------------------------------
// Boot

buildList();
ui.overview.addEventListener("click", () => {
  deselect();
  flyTo(OVERVIEW);
});
ui.toggleList.addEventListener("click", () => ui.sidebar.classList.toggle("open"));
document.getElementById("card-close").addEventListener("click", deselect);
document.getElementById("exit-play").addEventListener("click", () => setPlayMode(false));

window.addEventListener("resize", () => {
  camera.aspect = window.innerWidth / window.innerHeight;
  camera.updateProjectionMatrix();
  renderer.setSize(window.innerWidth, window.innerHeight);
});

const clock = new THREE.Clock();
renderer.setAnimationLoop(() => {
  const dt = Math.min(clock.getDelta(), 0.05);
  stepFlight(dt);
  stepWalk(dt);
  controls.update();
  clampCamera();
  if (piano) piano.step(dt);
  if (caseRig && caseState) stepCase(caseState, caseRig, dt);
  renderer.render(scene, camera);
});

// Fade in the room immediately; the piano streams in after.
loadPiano()
  .then(() => {
    ui.loader.classList.add("done");
    setTimeout(() => ui.loader.remove(), 800);
    // Warm up the samples so the first note isn't silent.
    audio.init();
  })
  .catch((err) => {
    console.error(err);
    ui.loaderText.textContent = "Couldn't load the Steinway model — run `npm run dev` so it can be fetched.";
  });

if (import.meta.env.DEV) {
  Object.assign(window, { __scene: scene, __camera: camera, __controls: controls, __select: select, __flyTo: flyTo, THREE });
}
