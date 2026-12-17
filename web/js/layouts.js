// Try a layout: simple expo booths from real Modul frames. Start from a ready-made layout (back wall, corner,
// three sides), swap skins, add or move frames, add extras (a TV, a sofa, a counter...), and send it for a quote.
// Only the 2.4 m (2480 mm) frames, all standing on the floor: no short frames, no stacking.
// Frames are stored by their first end on the 620 mm grid plus a direction, so every end lands on a grid node
// and frames meet cleanly end to end or at corners.
import * as THREE from "https://cdn.jsdelivr.net/npm/three@0.160.0/+esm";
import { GLTFLoader } from "https://cdn.jsdelivr.net/npm/three@0.160.0/examples/jsm/loaders/GLTFLoader.js/+esm";
import { RoomEnvironment } from "https://cdn.jsdelivr.net/npm/three@0.160.0/examples/jsm/environments/RoomEnvironment.js/+esm";
import { makeProp } from "./props.js?v=2026-12-17b";   // the furniture and AV for "Add extras" (same pieces as the hero)

const GRID = 0.62;                       // connector spacing, metres
const H = 2.48;                          // every frame: 2480 mm high (the "2.4 m" frames)
const SKIN_U = 2.13;                     // metres of wall per artwork repeat, as on the home page
// cells: width in 620 mm grid steps
const SIZES = {
  1240: { cells: 2, frame: "modul_frame_1240x2480", skin: "modul_skin_1240x2480", label: "1240 × 2480 frame" },
  620:  { cells: 1, frame: "modul_frame_620x2480",  skin: "modul_skin_620x2480",  label: "620 × 2480 frame" },
  arch: { cells: 2, frame: "modul_frame_1240x2480", skin: "modul_skin_arch_1240x2480", label: "Arch frame" },
};
// ready-made booths, in grid cells. A 3 m wall = 1240 + 1240 + 620 (3.1 m), a 6 m wall = five 1240s (6.2 m).
// The back wall runs along +x at z = 0; side walls come forward from its ends (dir 3, towards the viewer).
const run = (sizes, x, z, dir) => {
  const [dx, dz] = [[1, 0], [0, -1], [-1, 0], [0, 1]][dir];
  return sizes.map((size) => { const p = { size, x, z, dir }; x += dx * SIZES[size].cells; z += dz * SIZES[size].cells; return p; });
};
const WALL3 = ["1240", "1240", "620"], WALL6 = ["1240", "1240", "1240", "1240", "1240"];
const LAYOUTS = {
  back3:   () => run(WALL3, 0, 0, 0),
  corner3: () => [...run(WALL3, 0, 0, 0), ...run(WALL3, 0, 0, 3)],
  u3:      () => [...run(WALL3, 0, 0, 0), ...run(WALL3, 0, 0, 3), ...run(WALL3, 5, 0, 3)],
  back6:   () => run(WALL6, 0, 0, 0),
  corner6: () => [...run(WALL6, 0, 0, 0), ...run(WALL3, 0, 0, 3)],
  u6:      () => [...run(WALL6, 0, 0, 0), ...run(WALL3, 0, 0, 3), ...run(WALL3, 10, 0, 3)],
};
const DIRS = [[1, 0], [0, -1], [-1, 0], [0, 1]];   // along +x, into the room, along -x, towards the viewer
const SKINS = [
  { id: "bone", label: "Bone", color: "#D6CFC0" },
  { id: "charcoal", label: "Charcoal", color: "#2A2A2E" },
  { id: "oxblood", label: "Oxblood", color: "#4E1719" },
  { id: "teal", label: "Teal", color: "#1F4A46" },
  { id: "navy", label: "Navy", color: "#1B2740" },
  { id: "fern", label: "Fern print", texture: "skins/skin_fern.webp" },
  { id: "flower", label: "Flower print", texture: "skins/skin_flower.webp" },
  { id: "water", label: "Water print", texture: "skins/skin_water.webp" },
  { id: "terracotta", label: "Terracotta plaster", texture: "skins/tex_terracotta.webp", tile: 1.24 },
];
const reduceMotion = matchMedia("(prefers-reduced-motion: reduce)").matches;
const $ = (id) => document.getElementById(id);

// ---------- renderer / scene (same look as the home page hero) ----------
const canvas = $("stage");
const renderer = new THREE.WebGLRenderer({ canvas, antialias: true, alpha: true, preserveDrawingBuffer: true });
renderer.setClearColor(0x000000, 0);
renderer.setPixelRatio(Math.min(devicePixelRatio, 2));
renderer.outputColorSpace = THREE.SRGBColorSpace;
renderer.toneMapping = THREE.ACESFilmicToneMapping;
renderer.toneMappingExposure = 1.05;
renderer.shadowMap.enabled = true;
renderer.shadowMap.type = THREE.PCFSoftShadowMap;

const scene = new THREE.Scene();
// the same soft studio light as the home page
const pmrem = new THREE.PMREMGenerator(renderer);
scene.environment = pmrem.fromScene(new RoomEnvironment(renderer), 0.04).texture;
pmrem.dispose();
const camera = new THREE.PerspectiveCamera(36, 1, 0.1, 300);
scene.add(new THREE.HemisphereLight(0xffffff, 0x2a2a2e, 0.55));
const key = new THREE.DirectionalLight(0xffffff, 2.2);
key.castShadow = true;
key.shadow.mapSize.set(2048, 2048);
Object.assign(key.shadow.camera, { left: -12, right: 12, top: 12, bottom: -12, near: 1, far: 40 });
key.shadow.bias = -0.0005;
scene.add(key, key.target);
const rim = new THREE.DirectionalLight(0xdfe6ff, 0.6);
rim.position.set(5, 4, -6);
scene.add(rim);

const floor = new THREE.Mesh(new THREE.PlaneGeometry(200, 200).rotateX(-Math.PI / 2), new THREE.ShadowMaterial({ opacity: .55 }));
floor.receiveShadow = true;
scene.add(floor);
// a faint 620 mm grid, so it's clear where frames will land
const grid = new THREE.GridHelper(GRID * 60, 60, 0x3a3a3f, 0x26262a);
grid.position.y = 0.001;
grid.material.transparent = true; grid.material.opacity = 0.7;
scene.add(grid);

// ---------- loading ----------
const gltf = new GLTFLoader();
const texLoader = new THREE.TextureLoader();
// the model files carry no normals (scripts/strip_normals.py, ~40% smaller): rebuild them here
// Skins are one solid piece whose corner points are shared by the front, the back and the edge faces. Front and back
// carry the print mirrored, so an edge (an arch's opening, a wall's top) showed the whole print squashed into 64 mm.
// The edge faces get points of their own with the front's mapping (the print wraps round the edge, like the fabric),
// and every face its own flat shading.
const wrapEdges = (geo) => {
  if (!geo.attributes.uv) return geo;
  const g = geo.index ? geo.toNonIndexed() : geo.clone();
  const P = g.attributes.position, U = g.attributes.uv;
  g.computeBoundingBox();
  const bb = g.boundingBox, w = bb.max.x - bb.min.x || 1, h = bb.max.y - bb.min.y || 1;
  const a = new THREE.Vector3(), b = new THREE.Vector3(), c = new THREE.Vector3();
  for (let i = 0; i + 2 < P.count; i += 3) {
    a.fromBufferAttribute(P, i); b.fromBufferAttribute(P, i + 1); c.fromBufferAttribute(P, i + 2);
    const n = c.sub(b).cross(a.sub(b)).normalize();
    if (Math.abs(n.z) > 0.5) continue;                                  // the front or the back: as it was
    for (let k = i; k < i + 3; k++) U.setXY(k, (P.getX(k) - bb.min.x) / w, 1 - (P.getY(k) - bb.min.y) / h);
  }
  if (g.attributes.normal) g.deleteAttribute("normal");
  g.computeVertexNormals();
  return g;
};
const withNormals = (scene, skin = false) => { scene.traverse((m) => { if (!m.isMesh) return; if (skin) m.geometry = wrapEdges(m.geometry); else if (!m.geometry.attributes.normal) m.geometry.computeVertexNormals(); }); return scene; };
const models = new Map();
const loadModel = (name) => {
  if (!models.has(name)) models.set(name, fetch(`models/${name}.glb.json`).then((r) => r.json())
    .then(({ b64 }) => gltf.parseAsync(Uint8Array.from(atob(b64), (c) => c.charCodeAt(0)).buffer, "")).then((g) => withNormals(g.scene, name.includes("_skin_"))));
  return models.get(name);
};
const textures = new Map();
const loadTex = (url) => {
  if (!textures.has(url)) textures.set(url, texLoader.loadAsync(url).then((t) => { t.colorSpace = THREE.SRGBColorSpace; t.flipY = false; return t; }));
  return textures.get(url);
};
const frameMat = new THREE.MeshStandardMaterial({ color: 0x2a2b2e, roughness: 0.78, metalness: 0.2, envMapIntensity: 0.45 });   // matte black anodised aluminium, like the real kit

// ---------- state ----------
// a panel: { id, size, x, z (grid cells of its first end), dir (0-3), skin: { id } | { upload: n } }
let panels = [], selected = null, nextId = 1;
let layout = null;           // the ready-made layout on screen, until a frame is added, moved, turned or removed
const uploads = [];          // { url (blob, for display), data (data URL, for sending), name }
const views = new Map();     // panel id -> THREE.Group
const root = new THREE.Group();
scene.add(root);

const vec = (d) => DIRS[d];
const lenOf = (p) => SIZES[p.size].cells * GRID;
function centreOf(p) {
  const [dx, dz] = vec(p.dir), half = lenOf(p) / 2;
  return new THREE.Vector3(p.x * GRID + dx * half, 0, p.z * GRID + dz * half);
}
function endsOf(p) {
  const [dx, dz] = vec(p.dir), n = SIZES[p.size].cells;
  return [[p.x, p.z], [p.x + dx * n, p.z + dz * n]];
}

// ---------- fitting: frames join only end to end, never overlap or cross ----------
// work in half-cell steps so a frame's middle is a whole number too
function samples(p, x = p.x, z = p.z, dir = p.dir) {
  const [dx, dz] = vec(dir), n = SIZES[p.size].cells * 2;
  const pts = [];
  for (let k = 0; k <= n; k++) pts.push({ key: `${x * 2 + dx * k},${z * 2 + dz * k}`, end: k === 0 || k === n });
  return pts;
}
function fits(p, x, z, dir) {
  const mine = samples(p, x, z, dir);
  for (const q of panels) {
    if (q === p) continue;
    const theirs = new Map(samples(q).map((s) => [s.key, s.end]));
    // two ends may meet; anything else touching (overlap, crossing, an end against a frame's middle) doesn't fit
    if (mine.some((s) => theirs.has(s.key) && !(s.end && theirs.get(s.key)))) return false;
  }
  return true;
}
// the open ends: frame ends that no other frame meets yet
function openEnds(except) {
  const count = new Map(), key = (x, z) => `${x},${z}`;
  panels.forEach((q) => endsOf(q).forEach(([x, z]) => { const k = key(x, z); count.set(k, (count.get(k) || 0) + (q === except ? 0 : 1)); }));
  return panels.filter((q) => q !== except)
    .flatMap((q) => endsOf(q)).filter(([x, z]) => count.get(key(x, z)) === 1);
}

// ---------- skins ----------
function skinMaterial(p) {
  const s = p.skin.upload != null ? null : SKINS.find((k) => k.id === p.skin.id) || SKINS[0];
  if (s && s.color) {
    const c = new THREE.Color(s.color);
    return Promise.resolve(new THREE.MeshStandardMaterial({ color: c, roughness: 0.88, emissive: c, emissiveIntensity: 0.12, envMapIntensity: 0.35 }));
  }
  const url = s ? s.texture : uploads[p.skin.upload].url;
  return loadTex(url).then((base) => {
    const tex = base.clone();
    const [dx, dz] = vec(p.dir), len = lenOf(p);
    const along = (p.x * dx + p.z * dz) * GRID;            // where this frame starts along its own wall line
    if (s) {
      // prints run continuously along a wall, like the home page; material textures tile at real scale
      const span = s.tile || SKIN_U;
      tex.wrapS = s.tile ? THREE.RepeatWrapping : THREE.MirroredRepeatWrapping;
      if (s.tile) tex.wrapT = THREE.RepeatWrapping;
      tex.repeat.set(len / span, s.tile ? H / s.tile : 1);
      tex.offset.set(along / span, 0);
    } else if (p.skin.across) {
      // an uploaded image stretched across one straight run of frames
      const { min, total } = p.skin.across;
      tex.repeat.set(len / total, 1);
      tex.offset.set((along - min) / total, 0);
    }
    tex.needsUpdate = true;
    return new THREE.MeshStandardMaterial({ map: tex, roughness: 0.82, emissiveMap: tex, emissive: 0xffffff, emissiveIntensity: s && s.tile ? 0.18 : 0.4, envMapIntensity: 0.35 });
  });
}

// ---------- building the 3D view ----------
async function makeView(p) {
  const info = SIZES[p.size];
  const [frame, skin, mat] = await Promise.all([loadModel(info.frame), loadModel(info.skin), skinMaterial(p)]);
  const g = new THREE.Group();
  const f = frame.clone(true), s = skin.clone(true);
  f.traverse((m) => { if (m.isMesh) { m.material = frameMat; m.castShadow = m.receiveShadow = true; } });
  s.traverse((m) => { if (m.isMesh) { m.material = mat; m.castShadow = m.receiveShadow = true; m.userData.panel = p.id; } });
  f.traverse((m) => { if (m.isMesh) m.userData.panel = p.id; });
  g.add(f, s);
  g.userData.skin = s;
  return g;
}
// Corners: two frames meeting at a point would both end on it and run through each other. Built for real, one runs on
// to the outside of the corner and the other stops against its face. So at each end that meets a frame at right
// angles, a frame either stretches by half a frame's depth (the one that carries through) or stops that much short
// (the one that butts into it). The axis with a straight run through the point carries through; otherwise the
// frame along x does. Lengths change by 3 cm in 1.24 m, too little to see in the holes.
const HALF_D = 0.0315;
function jointAdjust(p) {
  return endsOf(p).map(([ex, ez]) => {
    const here = panels.filter((q) => endsOf(q).some(([qx, qz]) => qx === ex && qz === ez));   // includes p
    const onX = here.filter((q) => q.dir % 2 === 0).length, onZ = here.length - onX;
    if (!onX || !onZ) return 0;                       // a straight join, or an open end
    const through = onZ >= 2 && onX < 2 ? 1 : 0;      // which axis carries on through the corner
    const mine = p.dir % 2, pair = mine === 0 ? onX >= 2 : onZ >= 2;
    return mine === through ? (pair ? 0 : HALF_D) : -HALF_D;
  });
}
function place(p) {
  const g = views.get(p.id);
  if (!g) return;
  const [e0, e1] = jointAdjust(p), L = lenOf(p), [dx, dz] = vec(p.dir), shift = (e1 - e0) / 2;
  g.position.copy(centreOf(p)).add(new THREE.Vector3(dx * shift, 0, dz * shift));
  g.rotation.y = p.dir * Math.PI / 2;
  g.scale.set((L + e0 + e1) / L, 1, 1);
}
const placeAll = () => panels.forEach(place);   // a move or a new frame changes its neighbours' corners too
async function refresh(p) {
  const old = views.get(p.id);
  const g = await makeView(p);
  if (!panels.includes(p)) return;            // removed while loading
  if (old) root.remove(old);
  views.set(p.id, g);
  root.add(g);
  placeAll();
  if (selected === p) showSelection();
}
async function reskin(p) {
  const g = views.get(p.id);
  if (!g) return refresh(p);
  const mat = await skinMaterial(p);
  g.userData.skin.traverse((m) => { if (m.isMesh) m.material = mat; });
}

// open ends get a small ring on the floor, so it's clear where the next frame can join
const ringGeo = new THREE.RingGeometry(0.07, 0.1, 32).rotateX(-Math.PI / 2);
const ringMat = new THREE.MeshBasicMaterial({ color: 0xededea, transparent: true, opacity: 0.55 });
const rings = new THREE.Group();
scene.add(rings);
function markEnds() {
  rings.clear();
  openEnds(null).forEach(([x, z]) => { const r = new THREE.Mesh(ringGeo, ringMat); r.position.set(x * GRID, 0.004, z * GRID); rings.add(r); });
}

// selection outline: a thin white box around the chosen frame
const outline = new THREE.LineSegments(new THREE.EdgesGeometry(new THREE.BoxGeometry(1, 1, 1)), new THREE.LineBasicMaterial({ color: 0xededea }));
outline.visible = false;
scene.add(outline);
function showSelection() {
  const on = !!selected;
  outline.visible = on;
  ["t-rotate", "t-dup", "t-del"].forEach((id) => { $(id).disabled = !on; });
  $("sel-h").textContent = on && isExtra(selected) ? EXTRAS[selected.kind].label : "Selected frame";
  if (!on) { markSwatch(); return; }
  if (isExtra(selected)) {
    const g = extraViews.get(selected.id), b = g.userData.box, a = selected.rot * Math.PI / 4;
    outline.scale.set(b.size.x + 0.06, b.size.y + 0.04, b.size.z + 0.06);
    outline.position.copy(b.centre).applyAxisAngle(new THREE.Vector3(0, 1, 0), a).add(g.position);
    outline.rotation.y = a;
    markSwatch();
    return;
  }
  outline.scale.set(lenOf(selected) + 0.04, H + 0.04, 0.12);
  outline.position.copy(centreOf(selected)).setY(H / 2);
  outline.rotation.y = selected.dir * Math.PI / 2;
  markSwatch();
}

// ---------- editing ----------
function addPanel(size, from = selected) {
  if (isExtra(from)) from = null;
  let x = 0, z = 0, dir = 0, skin = { id: "bone" };
  const p = { id: nextId++, size, x, z, dir, skin };
  let placed = false;
  if (from) {
    // carry on from the end of the selected frame, same direction and skin; if that spot's taken, try turning the corner
    p.skin = { ...from.skin };
    for (const [ex, ez] of [endsOf(from)[1], endsOf(from)[0]]) {
      for (const d of [from.dir, (from.dir + 1) % 4, (from.dir + 3) % 4, (from.dir + 2) % 4]) {
        if (fits(p, ex, ez, d)) { Object.assign(p, { x: ex, z: ez, dir: d }); placed = true; break; }
      }
      if (placed) break;
    }
  }
  if (!placed && panels.length) {
    // start a new run just to the right of everything already built
    p.x = Math.max(...panels.flatMap((q) => endsOf(q).map((e) => e[0]))) + 2;
    p.z = Math.min(...panels.flatMap((q) => endsOf(q).map((e) => e[1])));
  }
  panels.push(p);
  select(p);
  refresh(p);
  edited();
}
function rotate(p) {
  // swing a quarter turn about the frame's first end, so a frame added onto a wall turns the corner there;
  // skip any turn that would run into another frame
  const next = [1, 2, 3].map((k) => (p.dir + k) % 4).find((d) => fits(p, p.x, p.z, d));
  if (next == null) return;
  p.dir = next;
  placeAll(); reskin(p); showSelection(); edited();
}
function remove(p) {
  panels = panels.filter((q) => q !== p);
  root.remove(views.get(p.id)); views.delete(p.id);
  select(null); edited();
}
function select(p) { selected = p; showSelection(); }

// ---------- extras: furniture and AV, placed freely on the floor (built in js/props.js) ----------
const EXTRAS = {
  tv:       { label: "TV on a stand", make: () => makeProp("P_tvStand") },
  sofa:     { label: "Sofa",          make: () => makeProp("P_sofa", { w: 1.9 }) },
  armchair: { label: "Armchair",      make: () => makeProp("P_armchair", { color: 0x8a6e58 }) },
  coffee:   { label: "Coffee table",  make: () => makeProp("P_coffeeRound") },
  counter:  { label: "Counter",       make: () => makeProp("P_counter", { w: 1.6 }) },
  shelf:    { label: "Shelving",      make: () => makeProp("P_shelf", { w: 1.0, h: 1.9 }) },
  plant:    { label: "Plant",         make: () => makeProp("P_floorPlant") },
  lectern:  { label: "Lectern",       make: () => makeProp("P_lectern") },
  stool:    { label: "Bar stool",     make: () => makeProp("P_stool") },
};
let extras = [];                 // { id, kind, x, z (metres), rot (eighths of a turn) }
const extraViews = new Map();
const isExtra = (o) => !!o && "kind" in o;
function showExtra(e) {
  const g = new THREE.Group(), obj = EXTRAS[e.kind].make();
  obj.traverse((m) => { if (m.isMesh) m.userData.extra = e.id; });
  g.add(obj);
  const box = new THREE.Box3().setFromObject(obj);   // its size, unturned, for the selection box
  g.userData.box = { size: box.getSize(new THREE.Vector3()), centre: box.getCenter(new THREE.Vector3()) };
  extraViews.set(e.id, g); root.add(g); placeExtra(e);
}
function placeExtra(e) {
  const g = extraViews.get(e.id);
  if (!g) return;
  g.position.set(e.x, 0, e.z); g.rotation.y = e.rot * Math.PI / 4;
}
function addExtra(kind, from = null) {
  // a new piece lands inside the stand, a little apart from the last one; a copy lands beside its original
  let x, z;
  if (from) { x = from.x + 0.6; z = from.z + 0.3; }
  else [x, z] = freeSpot();
  const e = { id: nextId++, kind, x: Math.round(x * 20) / 20, z: Math.round(z * 20) / 20, rot: from ? from.rot : 0 };
  extras.push(e); showExtra(e); select(e); changed();
}
// the emptiest spot inside the stand: of points on a 25 cm grid inside the frames' footprint (kept off the walls),
// the one furthest from every extra already placed, and from the frames; ties go to the middle of the front
function freeSpot() {
  frameAll();
  const ends = panels.flatMap((p) => endsOf(p).map(([ex, ez]) => [ex * GRID, ez * GRID]));
  if (!ends.length) return [view.goal.x + extras.length * 0.6, view.goal.z + 1];
  const xs = ends.map((e) => e[0]), zs = ends.map((e) => e[1]);
  const x0 = Math.min(...xs) + 0.6, x1 = Math.max(...xs) - 0.6, z0 = Math.min(...zs) + 0.6, z1 = Math.max(Math.max(...zs) - 0.3, Math.min(...zs) + 2.4);
  const wallPts = panels.flatMap((p) => { const c = centreOf(p); const [a, b] = endsOf(p); return [[c.x, c.z], [a[0] * GRID, a[1] * GRID], [b[0] * GRID, b[1] * GRID]]; });
  let best = null, bestScore = -1;
  for (let x = x0; x <= Math.max(x0, x1) + 1e-6; x += 0.25) for (let z = z0; z <= Math.max(z0, z1) + 1e-6; z += 0.25) {
    const fromExtras = extras.length ? Math.min(...extras.map((e) => Math.hypot(e.x - x, e.z - z))) : 9;
    const fromWalls = Math.min(...wallPts.map(([wx, wz]) => Math.hypot(wx - x, wz - z)));
    const score = Math.min(fromExtras, fromWalls + 0.6) - 0.02 * Math.hypot(x - view.goal.x, z - (z0 + z1) / 2);
    if (score > bestScore) { bestScore = score; best = [x, z]; }
  }
  return best;
}
function turnExtra(e) { e.rot = (e.rot + 1) % 8; placeExtra(e); showSelection(); changed(); }
function removeExtra(e) {
  extras = extras.filter((q) => q !== e);
  root.remove(extraViews.get(e.id)); extraViews.delete(e.id);
  select(null); changed();
}
function clearExtras() { extras.forEach((e) => root.remove(extraViews.get(e.id))); extraViews.clear(); extras = []; }
// the tool buttons work on whichever is selected, a frame or an extra
const turnSel = () => selected && (isExtra(selected) ? turnExtra(selected) : rotate(selected));
const dupSel = () => selected && (isExtra(selected) ? addExtra(selected.kind, selected) : addPanel(selected.size, selected));
const delSel = () => selected && (isExtra(selected) ? removeExtra(selected) : remove(selected));
function clearAll() {
  panels.forEach((p) => { root.remove(views.get(p.id)); views.delete(p.id); });
  panels = []; select(null);
}
// a frame added, moved, turned or removed: it's the visitor's own layout now
function edited() { layout = null; markLayout(); changed(); }

// ---------- ready-made layouts ----------
function markLayout() {
  document.querySelectorAll("[data-layout]").forEach((b) => b.setAttribute("aria-pressed", String(b.dataset.layout === layout)));
}
// "are you sure", drawn in the page: browser confirm() is blocked when the site is embedded
function ask(message, yes) {
  const box = $("ask"), ok = $("ask-yes"), no = $("ask-no"), back = document.activeElement;
  $("ask-msg").textContent = message; ok.textContent = yes;
  box.hidden = false; ok.focus();
  return new Promise((resolve) => {
    const done = (v) => { box.hidden = true; ok.onclick = no.onclick = box.onkeydown = null; back && back.focus && back.focus(); resolve(v); };
    ok.onclick = () => done(true);
    no.onclick = () => done(false);
    box.onkeydown = (e) => { if (e.key === "Escape") { e.stopPropagation(); done(false); } };
  });
}
async function useLayout(name) {
  if (name === layout) return;
  // only ask before throwing away a layout the visitor has changed themselves
  if (panels.length && !layout && !(await ask("Swap your layout for this one? Your changes will be lost.", "Swap layout"))) return;
  // keep the skin if the whole booth is one colour or print; otherwise print on the back wall, charcoal sides
  const one = panels.length && panels.every((p) => p.skin.id && p.skin.id === panels[0].skin.id) ? panels[0].skin.id : null;
  clearAll();
  LAYOUTS[name]().forEach((s) => {
    const p = { ...s, id: nextId++, skin: { id: one || (s.dir === 0 ? "fern" : "charcoal") } };
    panels.push(p); refresh(p);
  });
  layout = name; markLayout(); changed();
  const xs = panels.flatMap((p) => endsOf(p).map((e) => e[0]));
  view.dist = THREE.MathUtils.clamp((Math.max(...xs) - Math.min(...xs)) * GRID * 2.2, 11, 40);   // pull back for the 6 m booths
}

// ---------- skins palette ----------
const swatches = $("swatches");
function renderSwatches() {
  swatches.innerHTML = "";
  SKINS.forEach((s) => {
    const b = document.createElement("button");
    b.type = "button"; b.className = "sw"; b.title = s.label; b.setAttribute("aria-label", s.label);
    b.style.background = s.color || `url(${s.texture}) center / cover`;
    b.dataset.skin = s.id;
    b.addEventListener("click", () => applySkin({ id: s.id }));
    swatches.append(b);
  });
  uploads.forEach((u, i) => {
    const b = document.createElement("button");
    b.type = "button"; b.className = "sw"; b.title = u.name; b.setAttribute("aria-label", `Your image: ${u.name}`);
    b.style.background = `url(${u.url}) center / cover`;
    b.dataset.upload = i;
    b.addEventListener("click", () => applySkin({ upload: i }));
    swatches.append(b);
  });
  const up = document.createElement("button");
  up.type = "button"; up.className = "sw upload"; up.textContent = "+"; up.title = "Upload your own artwork"; up.setAttribute("aria-label", "Upload your own artwork");
  up.addEventListener("click", () => $("file").click());
  swatches.append(up);
  markSwatch();
}
function markSwatch() {
  const k = selected && !isExtra(selected) ? selected.skin : null;
  swatches.querySelectorAll(".sw").forEach((b) => {
    const on = !!k && ((b.dataset.skin && b.dataset.skin === k.id) || (b.dataset.upload != null && +b.dataset.upload === k.upload));
    b.setAttribute("aria-pressed", String(on));
  });
}
const scope = () => document.querySelector('input[name="scope"]:checked').value;
function applySkin(skin) {
  const targets = scope() === "all" || !selected || isExtra(selected) ? panels : [selected];
  if (!targets.length) return;
  if (skin.upload != null && targets.length > 1) {
    // one image across each straight run of frames: group frames that share a wall line and direction
    const runs = new Map();
    targets.forEach((p) => {
      const [dx, dz] = vec(p.dir), line = dx ? `z${p.z}d${p.dir}` : `x${p.x}d${p.dir}`;
      const along = (p.x * dx + p.z * dz) * GRID;
      const r = runs.get(line) || { min: Infinity, max: -Infinity, members: [] };
      r.min = Math.min(r.min, along); r.max = Math.max(r.max, along + lenOf(p)); r.members.push(p);
      runs.set(line, r);
    });
    runs.forEach((r) => r.members.forEach((p) => { p.skin = { upload: skin.upload, across: { min: r.min, total: r.max - r.min } }; }));
  } else {
    targets.forEach((p) => { p.skin = { ...skin }; });
  }
  targets.forEach(reskin);
  markSwatch(); changed();
}
$("file").addEventListener("change", (e) => {
  const file = e.target.files[0];
  e.target.value = "";
  if (!file || !file.type.startsWith("image/")) return;
  const reader = new FileReader();
  reader.onload = () => {
    uploads.push({ url: URL.createObjectURL(file), data: reader.result, name: file.name });
    renderSwatches();
    applySkin({ upload: uploads.length - 1 });
  };
  reader.readAsDataURL(file);
});

// ---------- camera ----------
const view = { yaw: 0.55, pitch: 0.72, dist: 11, target: new THREE.Vector3(), goal: new THREE.Vector3() };
function placeCamera() {
  const { yaw, pitch, dist, target } = view;
  camera.position.set(target.x + Math.sin(yaw) * Math.cos(pitch) * dist, Math.sin(pitch) * dist, target.z + Math.cos(yaw) * Math.cos(pitch) * dist);
  camera.lookAt(target);
  key.target.position.copy(target);
  key.position.copy(target).add(new THREE.Vector3(-4, 12, 8));
}
function frameAll() {
  if (!panels.length) { view.goal.set(0, 1, 0); return; }
  const box = new THREE.Box3();
  panels.forEach((p) => endsOf(p).forEach(([x, z]) => box.expandByPoint(new THREE.Vector3(x * GRID, 0, z * GRID))));
  box.getCenter(view.goal); view.goal.y = 1;
}

// ---------- pointer: drag frames on the floor, or drag the floor to look around ----------
const ray = new THREE.Raycaster(), ndc = new THREE.Vector2(), ground = new THREE.Plane(new THREE.Vector3(0, 1, 0), 0);
let drag = null;
function pointAt(e) {
  const r = canvas.getBoundingClientRect();
  ndc.set(((e.clientX - r.left) / r.width) * 2 - 1, -((e.clientY - r.top) / r.height) * 2 + 1);
  ray.setFromCamera(ndc, camera);
}
canvas.addEventListener("pointerdown", (e) => {
  pointAt(e);
  const hit = ray.intersectObjects(root.children, true)[0];
  const p = hit && panels.find((q) => q.id === hit.object.userData.panel);
  const ex = hit && extras.find((q) => q.id === hit.object.userData.extra);
  canvas.setPointerCapture(e.pointerId);
  if (ex) {
    select(ex);
    drag = { kind: "extra", e: ex, at: ray.ray.intersectPlane(ground, new THREE.Vector3()), x: ex.x, z: ex.z };
  } else if (p) {
    select(p);
    const at = ray.ray.intersectPlane(ground, new THREE.Vector3());
    drag = { kind: "panel", p, at, x: p.x, z: p.z };
  } else {
    drag = { kind: "look", sx: e.clientX, sy: e.clientY, yaw: view.yaw, pitch: view.pitch, moved: false };
  }
});
canvas.addEventListener("pointermove", (e) => {
  if (!drag) return;
  if (drag.kind === "extra") {
    // extras slide freely across the floor, in 5 cm steps
    pointAt(e);
    const now = ray.ray.intersectPlane(ground, new THREE.Vector3());
    if (!now || !drag.at) return;
    drag.e.x = Math.round((drag.x + now.x - drag.at.x) * 20) / 20;
    drag.e.z = Math.round((drag.z + now.z - drag.at.z) * 20) / 20;
    drag.moved = true; placeExtra(drag.e); showSelection();
  } else if (drag.kind === "panel") {
    pointAt(e);
    const now = ray.ray.intersectPlane(ground, new THREE.Vector3());
    if (!now || !drag.at) return;
    const fx = drag.x + (now.x - drag.at.x) / GRID, fz = drag.z + (now.z - drag.at.z) / GRID;   // where the pointer wants it, in cells
    let x = Math.round(fx), z = Math.round(fz);
    // magnet: if either end of the frame comes within about a cell of another frame's open end, join them there
    const [dx, dz] = vec(drag.p.dir), n = SIZES[drag.p.size].cells;
    let best = 1.1;
    for (const [ex, ez] of openEnds(drag.p)) {
      for (const [ox, oz] of [[0, 0], [dx * n, dz * n]]) {
        const d = Math.hypot(fx + ox - ex, fz + oz - ez);
        if (d < best && fits(drag.p, ex - ox, ez - oz, drag.p.dir)) { best = d; x = ex - ox; z = ez - oz; }
      }
    }
    // never drop into another frame: hold the last spot that fitted
    if ((x !== drag.p.x || z !== drag.p.z) && fits(drag.p, x, z, drag.p.dir)) {
      drag.p.x = x; drag.p.z = z; drag.moved = true; placeAll(); showSelection(); markEnds();
    }
  } else {
    const dx = e.clientX - drag.sx, dy = e.clientY - drag.sy;
    if (Math.abs(dx) + Math.abs(dy) > 3) drag.moved = true;
    view.yaw = drag.yaw - dx * 0.006;
    view.pitch = THREE.MathUtils.clamp(drag.pitch + dy * 0.004, 0.3, 1.35);
  }
});
const endDrag = () => {
  if (!drag) return;
  if (drag.kind === "look" && !drag.moved) select(null);           // a click on the floor clears the selection
  if (drag.kind === "panel" && drag.moved) { reskin(drag.p); edited(); }   // prints re-flow along the wall
  if (drag.kind === "extra" && drag.moved) changed();
  drag = null;
};
canvas.addEventListener("pointerup", endDrag);
canvas.addEventListener("pointercancel", endDrag);
canvas.addEventListener("wheel", (e) => { e.preventDefault(); view.dist = THREE.MathUtils.clamp(view.dist * (1 + e.deltaY * 0.001), 6.5, 40); }, { passive: false });

// ---------- buttons and keys ----------
document.querySelectorAll("[data-add]").forEach((b) => b.addEventListener("click", () => addPanel(b.dataset.add)));
document.querySelectorAll("[data-layout]").forEach((b) => b.addEventListener("click", () => useLayout(b.dataset.layout)));
document.querySelectorAll("[data-extra]").forEach((b) => b.addEventListener("click", () => addExtra(b.dataset.extra)));
$("t-rotate").addEventListener("click", turnSel);
$("t-dup").addEventListener("click", dupSel);
$("t-del").addEventListener("click", delSel);
$("t-clear").addEventListener("click", async () => {
  if ((panels.length || extras.length) && !(await ask("Clear every frame and extra?", "Clear everything"))) return;
  clearAll(); clearExtras(); edited();
});
addEventListener("keydown", (e) => {
  if (e.target.closest("input, textarea, .ask") || !selected) return;
  if (e.key === "r" || e.key === "R") turnSel();
  else if (e.key === "d" || e.key === "D") dupSel();
  else if (e.key === "Delete" || e.key === "Backspace") { e.preventDefault(); delSel(); }
  else if (e.key === "Escape") select(null);
});

// ---------- readout, saving ----------
function changed() {
  placeAll();
  markEnds();
  $("r-count").textContent = panels.length;
  if (panels.length) {
    const xs = [], zs = [];
    panels.forEach((p) => endsOf(p).forEach(([x, z]) => { xs.push(x); zs.push(z); }));
    const w = (Math.max(...xs) - Math.min(...xs)) * GRID, d = (Math.max(...zs) - Math.min(...zs)) * GRID;
    $("r-size").textContent = `${w.toFixed(1)} × ${d.toFixed(1)}`;
  } else $("r-size").textContent = "0 × 0";
  $("empty").hidden = panels.length > 0;
  frameAll();
  // remember the layout in this browser (uploaded images aren't kept, those frames come back in bone)
  try {
    localStorage.setItem("modul-layout", JSON.stringify({ layout,
      panels: panels.map(({ size, x, z, dir, skin }) => ({ size, x, z, dir, skin: skin.upload != null ? { id: "bone" } : skin })),
      extras: extras.map(({ kind, x, z, rot }) => ({ kind, x, z, rot })) }));
  } catch {}
}
function restore() {
  let saved = null;
  try { saved = JSON.parse(localStorage.getItem("modul-layout") || "null"); } catch {}
  const list = saved && Array.isArray(saved.panels) ? saved.panels.filter((s) => SIZES[s.size]) : [];
  (saved && Array.isArray(saved.extras) ? saved.extras : []).filter((s) => EXTRAS[s.kind] && Number.isFinite(s.x) && Number.isFinite(s.z))
    .forEach((s) => { const e = { id: nextId++, kind: s.kind, x: s.x, z: s.z, rot: (s.rot | 0) % 8 }; extras.push(e); showExtra(e); });
  // a link can open a ready-made layout, e.g. layouts.html?layout=u6
  const asked = new URLSearchParams(location.search).get("layout");
  if (LAYOUTS[asked]) { useLayout(asked); view.target.copy(view.goal); return; }
  if (!list.length) { useLayout("corner3"); view.target.copy(view.goal); return; }   // first visit: a 3 x 3 m corner booth
  list.forEach((s) => { const p = { ...s, id: nextId++ }; panels.push(p); refresh(p); });
  layout = LAYOUTS[saved.layout] ? saved.layout : null;
  markLayout(); changed();
  view.target.copy(view.goal);
}

// ---------- send panel ----------
const sendEl = $("send");
function partsSummary() {
  const counts = {};
  panels.forEach((p) => { counts[SIZES[p.size].label] = (counts[SIZES[p.size].label] || 0) + 1; });
  const skins = new Set(panels.map((p) => (p.skin.upload != null ? `Your image: ${uploads[p.skin.upload].name}` : (SKINS.find((s) => s.id === p.skin.id) || {}).label)));
  const extraCounts = {};
  extras.forEach((e) => { const k = EXTRAS[e.kind].label; extraCounts[k] = (extraCounts[k] || 0) + 1; });
  return { counts, skins: [...skins], extras: extraCounts };
}
function snapshot() {
  const was = outline.visible;
  outline.visible = false;
  renderer.render(scene, camera);
  const png = canvas.toDataURL("image/png");
  outline.visible = was;
  return png;
}
function openSend() {
  const { counts, skins, extras: ex } = partsSummary();
  $("shot").src = snapshot();
  $("parts-list").innerHTML = Object.entries(counts).map(([k, n]) => `<li><span>${k}</span><span>× ${n}</span></li>`).join("")
    + `<li><span>Skins</span><span>${skins.join(", ") || "None"}</span></li>`
    + (Object.keys(ex).length ? `<li><span>Extras</span><span>${Object.entries(ex).map(([k, n]) => `${k} × ${n}`).join(", ")}</span></li>` : "")
    + `<li><span>Footprint</span><span>${$("r-size").textContent} m</span></li>`;
  sendEl.classList.add("open"); sendEl.setAttribute("aria-hidden", "false");
  $("s-name").focus({ preventScroll: true });
}
const closeSend = () => { sendEl.classList.remove("open"); sendEl.setAttribute("aria-hidden", "true"); };
$("open-send").addEventListener("click", () => {
  if (!panels.length) { $("empty").animate([{ opacity: .4 }, { opacity: 1 }], 400); return; }
  openSend();
});
$("close-send").addEventListener("click", closeSend);
addEventListener("keydown", (e) => { if (e.key === "Escape" && sendEl.classList.contains("open")) closeSend(); });

// everything the studio needs to quote: the layout, parts, any uploaded artwork and a picture
function design() {
  return {
    sentAt: new Date().toISOString(),
    contact: { name: $("s-name").value.trim(), email: $("s-email").value.trim(), date: $("s-date").value, location: $("s-where").value.trim(), notes: $("s-notes").value.trim() },
    parts: partsSummary(),
    startedFrom: layout,
    layout: panels.map(({ size, x, z, dir, skin }) => ({ size: SIZES[size].label, start: [x * GRID, z * GRID], direction: ["+x", "-z", "-x", "+z"][dir],
      skin: skin.upload != null ? { upload: uploads[skin.upload].name } : skin.id })),
    extras: extras.map(({ kind, x, z, rot }) => ({ item: EXTRAS[kind].label, at: [x, z], turned: rot * 45 })),
    artwork: uploads.map((u) => ({ name: u.name, data: u.data })),
    snapshot: snapshot(),
  };
}
// the picture for the email: at most 1600 px wide, as a JPEG (a full-size PNG can be several MB)
function emailShot() {
  const src = new Image(), png = snapshot();
  return new Promise((resolve) => {
    src.onload = () => {
      const k = Math.min(1, 1600 / src.width), c = document.createElement("canvas");
      c.width = Math.round(src.width * k); c.height = Math.round(src.height * k);
      const g = c.getContext("2d"); g.fillStyle = "#0E0E0F"; g.fillRect(0, 0, c.width, c.height); g.drawImage(src, 0, 0, c.width, c.height);
      resolve(c.toDataURL("image/jpeg", 0.88));
    };
    src.onerror = () => resolve(null);
    src.src = png;
  });
}
const opened = performance.now();
let sending = false;
// sent to /api/layout (a Vercel function emails it to the studio; who gets it is set on admin.html)
$("send-form").addEventListener("submit", async (e) => {
  e.preventDefault();
  if (sending) return;
  const name = $("s-name").value.trim(), email = $("s-email").value.trim(), status = $("s-status");
  if (!name || !/^\S+@\S+\.\S+$/.test(email)) { status.textContent = "Add your name and a valid email so we can reply."; return; }
  const btn = $("send-form").querySelector('[type="submit"]');
  sending = true; btn.disabled = true; status.textContent = "Sending…";
  try {
    const d = design();
    const body = { ...d.contact, parts: d.parts, startedFrom: d.startedFrom, layout: d.layout, extras: d.extras, snapshot: await emailShot(),
      artwork: d.artwork.map((a) => ({ name: a.name, data: a.data })),
      website: $("send-form").elements.website.value, elapsed: Math.round(performance.now() - opened) };
    // keep under the server's 4.5 MB: leave the biggest artwork out (the email lists what's missing)
    let json = JSON.stringify(body), dropped = 0;
    while (json.length > 4.2e6 && body.artwork.some((a) => a.data)) {
      const big = body.artwork.filter((a) => a.data).sort((a, b) => b.data.length - a.data.length)[0];
      big.data = null; dropped++; json = JSON.stringify(body);
    }
    const r = await fetch("api/layout", { method: "POST", headers: { "Content-Type": "application/json" }, body: json });
    const j = await r.json().catch(() => null);
    if (!j) throw new Error("preview");                       // no server behind this copy of the site
    if (!r.ok) { status.textContent = j.error; return; }
    status.textContent = `Thanks ${name.split(" ")[0]}, your layout's sent. We'll come back to you with a quote within two working days.`
      + (dropped ? ` Some of your artwork was too big to attach, so we'll ask you for it.` : "");
  } catch {
    status.textContent = "This copy of the site can't send layouts. Download the picture and email it to info@modul-labs.com.";
  } finally { sending = false; btn.disabled = false; }
});
$("download").addEventListener("click", () => {
  const a = document.createElement("a");
  a.href = snapshot(); a.download = "modul-layout.png";
  document.body.append(a); a.click(); a.remove();
});

// back to the site: the host serves the home page from a tokenised URL, so go back in history when we came from it
$("home").addEventListener("click", (e) => {
  try {
    if (document.referrer && new URL(document.referrer).origin === location.origin && history.length > 1) { e.preventDefault(); history.back(); }
  } catch {}
});

// ---------- loop ----------
function resize() {
  const w = innerWidth, h = innerHeight;
  renderer.setSize(w, h, false);
  camera.aspect = w / h;
  camera.fov = camera.aspect < 1 ? 50 : 36;
  camera.updateProjectionMatrix();
}
addEventListener("resize", resize);
resize();
renderSwatches();
restore();
renderer.setAnimationLoop(() => {
  view.target.lerp(view.goal, reduceMotion ? 1 : 0.08);    // ease over when the build grows
  placeCamera();
  renderer.render(scene, camera);
});

// the event date calendar lives in js/datepick.js, shared with the home page's enquiry form
