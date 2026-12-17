// jsDelivr's +esm builds resolve three's bare imports themselves, so no import map is needed
import * as THREE from "https://cdn.jsdelivr.net/npm/three@0.160.0/+esm";
import { GLTFLoader } from "https://cdn.jsdelivr.net/npm/three@0.160.0/examples/jsm/loaders/GLTFLoader.js/+esm";
import { makeProp } from "./props.js?v=2026-12-17b";   // versioned, so a cached older copy is never paired with new rooms
import { RoomEnvironment } from "https://cdn.jsdelivr.net/npm/three@0.160.0/examples/jsm/environments/RoomEnvironment.js/+esm";

// Rooms in play order. Keys match web/data/rooms.json (exported from Blender).
const ROOMS = [
  { key: "PhotoBackdrop", label: "photo backdrop", target: [0, 0.8, -1.6], width: 7.0 },
  { key: "Stage",         label: "stage set",      target: [0, 1.4, -1.6], width: 8.0, mood: "moody" },
  { key: "Expo",          label: "expo stand",     target: [0, 0.7, -1.7], width: 7.0 },
  { key: "MeetingRoom",   label: "meeting room",   target: [0, 0.6, -1.8], width: 6.8 },
  { key: "GreenRoom",     label: "VIP lounge",     target: [0, 0.8, -1.6], width: 6.6, mood: "moody" },
  { key: "DressingRoom",  label: "dressing room",  target: [0, 0.6, -1.8], width: 5.6 },
  { key: "Bar",           label: "activation",     target: [0, 0.7, -1.7], width: 6.2, mood: "moody" },
];
const HOLD_MS = 3800;          // pause once a room is fully built, long enough to see the orbit
const SLOT = 12.4;             // each new room builds this far to the right (20 grid holes, so rooms stay on the grid)
// a lower, more eye-level look into each room; phones look down a little more, so the room fills more of the tall screen
const PITCH_WIDE = THREE.MathUtils.degToRad(27), PITCH_PHONE = THREE.MathUtils.degToRad(40);
const pitchNow = () => (camera.aspect < 1 ? PITCH_PHONE : PITCH_WIDE);
const YAW_PHONE = THREE.MathUtils.degToRad(18);
const PHONE_SPILL = 1.3;   // phones: how far past the screen's sides the room may run (1 = fits whole)
// each room gets one slow pan around it, so the build reads as 3D; the next room pans back the other way
const ORBIT = THREE.MathUtils.degToRad(9), ORBIT_MS = 9000;
let orbit = -ORBIT, orbitFrom = -ORBIT, orbitTo = -ORBIT, orbitStart = 0;
let tilt = 0, tiltFrom = 0, tiltStart = 0;   // extra pitch from dragging the build up or down
// the hero's own clock: it stops while the visitor holds the build, so tweens, typing and the pan all pause together
let pausedAt = 0, pausedFor = 0;
// ?record: render the loop frame by frame on a fixed clock and send the frames to a local recorder (making the hero video)
const RECORD = new URLSearchParams(location.search).has("record");
let vnow = 0;
const clock = () => (RECORD ? vnow : (pausedAt || performance.now()) - pausedFor);
const pause = () => { if (!pausedAt) pausedAt = performance.now(); };
const resume = () => { if (pausedAt) { pausedFor += performance.now() - pausedAt; pausedAt = 0; } };
function startOrbit() { orbitFrom = orbit; orbitTo = orbit <= 0 ? ORBIT : -ORBIT; orbitStart = clock(); }
const KEEP_LOOK = new Set(["M_Bulb", "M_Screen", "M_Mirror"]);
const SKIN_U = 2.13;           // metres of wall per artwork repeat (matches Blender skin shader)
const reduceMotion = matchMedia("(prefers-reduced-motion: reduce)").matches;

// ---------- renderer / scene ----------
const canvas = document.getElementById("stage");
// transparent canvas: the page paints the lighter gradient behind the build
const renderer = new THREE.WebGLRenderer({ canvas, antialias: true, alpha: true });
renderer.setClearColor(0x000000, 0);
// ?record=2 renders at twice the page size (the portrait phone video)
// keep it smooth: draw at most 1.5x the page's pixels, and step down further if the device can't keep up
const SAFARI = /^((?!chrome|android|crios|fxios).)*safari/i.test(navigator.userAgent);   // Safari: lighter settings, its WebGL is slower
// pixel density: a budget of pixels, not a fixed ratio, so a phone's small, dense screen gets more of its sharpness
// (a 390 x 844 phone: 2x; a 1440 x 900 desktop: 1.5, or 1.25 in Safari). Lowered on the fly if frames run slow.
const pxBudget = (SAFARI ? 2.0e6 : 2.9e6), startLimit = Math.min(2, Math.max(1.25, Math.sqrt(pxBudget / (innerWidth * innerHeight))));
const PHONE = innerWidth * innerHeight < 6e5;
const quality = { limit: startLimit, floor: PHONE ? 1.25 : 1, slow: 0, last: 0 };
function adaptQuality(now, apply) {
  const dt = quality.last ? now - quality.last : 16; quality.last = now;
  if (dt > 250) return;                                   // a paused or hidden page, not a slow one
  // slow = under ~40 fps; a phone steps down to 1.25x at most (at 1x its dense screen looks soft)
  quality.slow = quality.slow * 0.97 + (dt > 24 ? 0.03 : 0);
  if (quality.slow > 0.5 && quality.limit > quality.floor) { quality.limit = Math.max(quality.floor, quality.limit - 0.25); quality.slow = 0; apply(); }
}
renderer.setPixelRatio(RECORD ? parseFloat(new URLSearchParams(location.search).get("record")) || 1 : Math.min(devicePixelRatio, quality.limit));
renderer.outputColorSpace = THREE.SRGBColorSpace;
renderer.toneMapping = THREE.ACESFilmicToneMapping;
// a touch darker than the raw render (this replaces a CSS brightness filter on the canvas, which was slow in Safari)
const DIM = 0.84;
renderer.toneMappingExposure = 1.05 * DIM;
renderer.shadowMap.enabled = true;
renderer.shadowMap.type = PHONE ? THREE.PCFShadowMap : THREE.PCFSoftShadowMap;   // phones: the cheaper shadow edge
// shadows are redrawn only while something moves (a build, a camera move), not every frame: the camera's slow drift
// doesn't change them. A refresh once a second covers anything that moves some other way.
renderer.shadowMap.autoUpdate = Boolean(RECORD);   // (the video recorder steps frames itself: shadows every frame)
let shadowFrames = 3, frameNo = 0;
const shadowsDirty = () => { shadowFrames = 3; };

const scene = new THREE.Scene();
// a soft studio room for reflections: anodised frames, chrome, mirrors and wood pick up highlights instead of reading flat
const pmrem = new THREE.PMREMGenerator(renderer);
scene.environment = pmrem.fromScene(new RoomEnvironment(renderer), 0.04).texture;
pmrem.dispose();

const camera = new THREE.PerspectiveCamera(36, 1, 0.1, 200);

const hemi = new THREE.HemisphereLight(0xffffff, 0x2a2a2e, 0.55);   // the environment does most of the fill now
scene.add(hemi);
const key = new THREE.DirectionalLight(0xffffff, 2.2);
key.position.set(-3, 9, 7);
key.castShadow = true;
key.shadow.mapSize.set(SAFARI ? 1024 : 2048, SAFARI ? 1024 : 2048);
Object.assign(key.shadow.camera, { left: -7, right: 7, top: 7, bottom: -7, near: 1, far: 30 });
key.shadow.bias = -0.0005;
scene.add(key, key.target);
const rim = new THREE.DirectionalLight(0xdfe6ff, 0.6);
rim.position.set(5, 4, -6);
scene.add(rim);

// ---------- lighting moods ----------
// Each room can set a mood; it eases in as the camera arrives. "studio" is the bright default.
// exposure: overall brightness; hemi/key/rim: fill, sun and back light; env: how much the studio
// reflections light things; bg: how far the backdrop behind the room is darkened (0 to 1).
const MOODS = {
  studio: { exposure: 1.05, hemi: 0.55, key: 2.2, keyColor: 0xffffff, rim: 0.6, env: 1, bg: 0 },
  // low ambient, warm practical light: the lamps and LED strips do the work
  moody:  { exposure: 1.0, hemi: 0.1, key: 0.45, keyColor: 0xffc890, rim: 0.12, env: 0.28, bg: 0.62 },
};
const mood = { ...MOODS.studio, keyColor: new THREE.Color(0xffffff) };
const envMats = new Set();   // materials whose reflections follow the mood (filled as rooms load)
function trackEnv(obj) {
  obj.traverse((m) => {
    if (!m.isMesh) return;
    for (const mat of [].concat(m.material)) if (mat && "envMapIntensity" in mat && !envMats.has(mat)) { mat.userData.env0 = mat.envMapIntensity; envMats.add(mat); }
  });
}
function applyMood() {
  renderer.toneMappingExposure = mood.exposure * DIM;
  hemi.intensity = mood.hemi;
  key.intensity = mood.key; key.color.copy(mood.keyColor);
  rim.intensity = mood.rim;
  envMats.forEach((mat) => { mat.envMapIntensity = mat.userData.env0 * mood.env; });
  heroEl.style.setProperty("--mood", mood.bg.toFixed(3));
}
function moveMoodTo(name, dur) {
  const from = { ...mood, keyColor: mood.keyColor.clone() }, to = MOODS[name] || MOODS.studio, toColor = new THREE.Color(to.keyColor);
  kill("mood");
  return tween(dur, 0, (e) => {
    for (const k of ["exposure", "hemi", "key", "rim", "env", "bg"]) mood[k] = from[k] + (to[k] - from[k]) * e;
    mood.keyColor.copy(from.keyColor).lerp(toColor, e);
    applyMood();
  }, ease.inOut, "mood");
}

// ---------- floor: Modul connector grid (a hole every 620 mm, linked by slot lines) ----------
const gridUniforms = { uCentre: { value: new THREE.Vector2() } };
const floor = new THREE.Mesh(
  new THREE.PlaneGeometry(80, 80).rotateX(-Math.PI / 2),
  new THREE.ShaderMaterial({
    uniforms: gridUniforms,
    toneMapped: false,
    transparent: true,
    depthWrite: false,
    vertexShader: `varying vec2 vP; void main(){ vec4 w = modelMatrix * vec4(position,1.); vP = w.xz; gl_Position = projectionMatrix * viewMatrix * w; }`,
    fragmentShader: `
      uniform vec2 uCentre; varying vec2 vP;
      const float C = 0.62; const float R = 0.15; const float RW = 0.022; const float SW = 0.008;
      float aa(float d, float w){ float f = fwidth(d); return 1. - smoothstep(w - f, w + f, d); }
      void main(){
        vec2 p = vec2(vP.x, -vP.y);                 // Blender XY
        vec2 c = (fract(p / C) - .5) * C;           // metres from the nearest hole centre
        float r = length(c);
        float ring = aa(abs(r - R), RW);
        float slot = max(aa(abs(c.x), SW), aa(abs(c.y), SW)) * step(R + RW, r) * .8;
        float fade = clamp(1. - distance(vP, uCentre) / 8., 0., 1.); fade *= fade;
        fade *= 1. - smoothstep(1.5, 6., vP.y - uCentre.y);   // dim toward the camera so the bottom edge goes dark
        float m = max(ring, slot) * fade;
        gl_FragColor = vec4(vec3(.62), m * .38);   // only the grid marks draw; the page gradient shows between them
      }`,
  })
);
// the connector grid is switched off for now (the user preferred a clean floor); the shadow catcher still grounds the builds
floor.visible = false;
scene.add(floor);
const shadowCatcher = new THREE.Mesh(new THREE.PlaneGeometry(40, 40).rotateX(-Math.PI / 2), new THREE.ShadowMaterial({ opacity: .55 }));
shadowCatcher.position.y = 0.002;
shadowCatcher.receiveShadow = true;
scene.add(shadowCatcher);

// ---------- loading ----------
const gltf = new GLTFLoader();
const texLoader = new THREE.TextureLoader();
const modelCache = new Map();
// Models ship as JSON holding the base64 GLB: hosts with a strict CSP serve .json but not .glb, and block data: fetches.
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
async function fetchModel(name) {
  const { b64 } = await (await fetch(`models/${name}.glb.json`)).json();
  const bin = Uint8Array.from(atob(b64), (c) => c.charCodeAt(0));
  return withNormals((await gltf.parseAsync(bin.buffer, "")).scene, name.includes("_skin_"));
}
const loadModel = (name) => {
  if (!modelCache.has(name)) modelCache.set(name, fetchModel(name));
  return modelCache.get(name);
};
const texCache = new Map();
const loadTex = (path) => {
  if (!texCache.has(path)) texCache.set(path, texLoader.loadAsync(path).then((t) => {
    t.colorSpace = THREE.SRGBColorSpace; t.wrapS = THREE.MirroredRepeatWrapping; t.flipY = false;
    t.anisotropy = renderer.capabilities.getMaxAnisotropy(); return t;
  }));
  return texCache.get(path);
};

// ---------- finishes ----------
// Poly Haven furniture lost its textures (and mostly its UVs) on export, so each material gets a tuned real-world finish;
// the six pieces that kept their UVs get their actual (512 px) textures from web/textures.
const FINISH = {
  "Bar Chair":                     { color: 0x5a3e2a, roughness: 0.55 },
  dining_chair_02:                 { color: 0x3b2a1f, roughness: 0.6 },
  hanging_industrial_lamp:         { color: 0x1d1e20, roughness: 0.38, metalness: 0.8 },
  hanging_industrial_lamp_glass:   { color: 0xfff1d6, roughness: 0.2, emissive: 0xffd49a, emissiveIntensity: 1.4 },
  modern_ceiling_lamp_01_glass:    { color: 0xfff1d6, roughness: 0.15, emissive: 0xffd9a0, emissiveIntensity: 0.9 },
  modern_ceiling_globe:            { color: 0xfff4e0, roughness: 0.3, emissive: 0xffd9a8, emissiveIntensity: 1.0 },
  side_table_tall_01:              { color: 0x3a2318, roughness: 0.45 },
  sofa_03:                         { color: 0x86664b, roughness: 0.55 },
  sofa_03_fringe:                  { color: 0x6e5240, roughness: 0.8 },
  metal_office_desk:               { color: 0x4e5552, roughness: 0.42, metalness: 0.6 },
  modern_arm_chair_01_legs:        { color: 0x1a1a1b, roughness: 0.35, metalness: 0.8 },
  modern_arm_chair_01_pillow:      { color: 0xc9bfae, roughness: 0.92 },
  potted_plant_02_pot:             { color: 0xd8d2c6, roughness: 0.5 },
  potted_plant_02_leaves:          { color: 0x3d6a33, roughness: 0.7 },
  steel_frame_shelves_03:          { color: 0x1f2022, roughness: 0.4, metalness: 0.75 },
  steel_frame_shelves_03_drawers:  { color: 0x8a6b48, roughness: 0.6 },
  M_Chrome:                        { color: 0xdedede, roughness: 0.16, metalness: 1 },
  M_BlackMetal:                    { color: 0x18181a, roughness: 0.4, metalness: 0.7 },
  M_Modul_White:                   { color: 0xeeeeea, roughness: 0.6 },
  M_LightWood:                     { color: 0x6e4a32, roughness: 0.5 },   // walnut, like the props
  M_Mirror:                        { color: 0xaeb4ba, roughness: 0.06, metalness: 1, envMapIntensity: 0.45 },   // dimmed so it reads as glass, not a blank white board
  M_Rope:                          { color: 0x7a1622, roughness: 0.85 },
};
// the succulent pot is one material over several meshes: colour it by part
const PLANT04 = { HaworthiaScan_Model_2: { color: 0x5a7a40, roughness: 0.6 }, default: { color: 0xcfc8bb, roughness: 0.5 } };
const TEXTURED = new Set(["Ottoman_01", "dining_table", "mid_century_lounge_chair", "modern_ceiling_lamp_01", "modern_coffee_table_01", "wooden_display_shelves_01"]);
const mapCache = new Map();
const loadMap = (name, kind) => {
  const path = `textures/${name}_${kind}.webp`;
  if (!mapCache.has(path)) mapCache.set(path, texLoader.loadAsync(path).then((t) => {
    t.flipY = false; t.wrapS = t.wrapT = THREE.RepeatWrapping;
    if (kind === "diff") t.colorSpace = THREE.SRGBColorSpace;
    t.anisotropy = renderer.capabilities.getMaxAnisotropy(); return t;
  }));
  return mapCache.get(path);
};
async function finish(m, isFrame) {
  const name = m.material.name;
  if (KEEP_LOOK.has(name) && name !== "M_Mirror" || name.startsWith("M_Garment") || name.startsWith("M_Castor")) return;
  const mat = m.material = m.material.clone();
  mat.transmission = 0;
  mat.emissive?.set(0x000000); mat.emissiveIntensity = 0;   // some models arrive with a full-strength white glow baked in
  if (isFrame) {
    // the real kit: matte black anodised aluminium, only a faint sheen on the edges
    Object.assign(mat, { roughness: 0.78, metalness: 0.2, envMapIntensity: 0.45 }); mat.color.set(0x2a2b2e);
    return;
  }
  if (TEXTURED.has(name) && m.geometry.attributes.uv) {
    const [map, normalMap, arm] = await Promise.all(["diff", "nor", "arm"].map((k) => loadMap(name, k)));
    mat.color.set(0xffffff);
    Object.assign(mat, { map, normalMap, roughnessMap: arm, roughness: 1, envMapIntensity: 0.7 });
    if (name !== "modern_coffee_table_01") Object.assign(mat, { metalnessMap: arm, metalness: 1, aoMap: arm });   // arm = AO / rough / metal
    else mat.metalness = 0;
    mat.needsUpdate = true;
    return;
  }
  const f = name === "potted_plant_04" ? (PLANT04[m.name.replace(/\.\d+$/, "")] || PLANT04.default)
    : FINISH[name] || { color: 0x56575c, roughness: 0.7 };
  mat.map = null;
  mat.color.set(f.color);
  mat.roughness = f.roughness; mat.metalness = f.metalness || 0;
  mat.envMapIntensity = f.envMapIntensity ?? 0.6;
  if (f.emissive) { mat.emissive.set(f.emissive); mat.emissiveIntensity = f.emissiveIntensity; }
  mat.needsUpdate = true;
}

// ---------- screens: switched on, with something on them ----------
// TVs show the Modul wordmark on a soft gradient; an LED wall shows a colourful show visual. Drawn in code, no image files.
function canvasTex(w, h, draw) {
  const c = document.createElement("canvas"); c.width = w; c.height = h;
  draw(c.getContext("2d"), w, h);
  const t = new THREE.CanvasTexture(c);
  t.colorSpace = THREE.SRGBColorSpace;
  t.anisotropy = renderer.capabilities.getMaxAnisotropy();
  return t;
}
const wordmark = new Promise((res) => { const im = new Image(); im.onload = () => res(im); im.onerror = () => res(null); im.src = "logo/White-Wordmark1.svg"; });
const SCREEN_TEX = {};
async function screenTex(kind) {
  if (SCREEN_TEX[kind]) return SCREEN_TEX[kind];
  const logo = await wordmark;
  return (SCREEN_TEX[kind] = canvasTex(1024, 576, (g, w, h) => {
    if (kind === "led") {
      g.fillStyle = "#14062a"; g.fillRect(0, 0, w, h);
      [[0.2, 0.3, "#ff3d7f"], [0.55, 0.7, "#7a3cff"], [0.85, 0.25, "#ff9a3d"], [0.4, 0.95, "#2fb7ff"]].forEach(([x, y, c]) => {
        const grd = g.createRadialGradient(x * w, y * h, 0, x * w, y * h, w * 0.45);
        grd.addColorStop(0, c); grd.addColorStop(1, "rgba(20,6,42,0)");
        g.globalCompositeOperation = "lighter"; g.fillStyle = grd; g.fillRect(0, 0, w, h);
      });
      g.globalCompositeOperation = "source-over";
      g.fillStyle = "rgba(0,0,0,.28)";   // the LED tile grid
      for (let x = 0; x < w; x += 8) g.fillRect(x, 0, 2, h);
      for (let y = 0; y < h; y += 8) g.fillRect(0, y, w, 2);
    } else {
      const grd = g.createLinearGradient(0, 0, w, h);
      grd.addColorStop(0, "#101a2e"); grd.addColorStop(0.55, "#1d2b52"); grd.addColorStop(1, "#3a2457");
      g.fillStyle = grd; g.fillRect(0, 0, w, h);
      const glow = g.createRadialGradient(w * 0.5, h * 0.5, 0, w * 0.5, h * 0.5, w * 0.5);
      glow.addColorStop(0, "rgba(120,150,255,.22)"); glow.addColorStop(1, "rgba(120,150,255,0)");
      g.fillStyle = glow; g.fillRect(0, 0, w, h);
      if (logo) { const lw = w * 0.42, lh = lw * (logo.height / logo.width || 0.122); g.drawImage(logo, (w - lw) / 2, (h - lh) / 2, lw, lh); }
    }
  }));
}
// the screen meshes are boxes with box UVs: project fresh ones straight onto the broad face
function faceUVs(geo) {
  geo = geo.clone(); geo.computeBoundingBox();
  const b = geo.boundingBox, s = b.getSize(new THREE.Vector3());
  const hAxis = s.x >= s.z ? "x" : "z";
  const pos = geo.attributes.position, uv = new Float32Array(pos.count * 2);
  for (let i = 0; i < pos.count; i++) {
    uv[i * 2] = ((hAxis === "x" ? pos.getX(i) : pos.getZ(i)) - b.min[hAxis]) / s[hAxis];
    uv[i * 2 + 1] = (pos.getY(i) - b.min.y) / s.y;
  }
  geo.setAttribute("uv", new THREE.BufferAttribute(uv, 2));
  return geo;
}
async function switchOnScreens(obj, model) {
  if (model !== "C_WallTV" && model !== "C_LEDScreen") return;
  const map = await screenTex(model === "C_LEDScreen" ? "led" : "tv");
  obj.traverse((m) => {
    if (!m.isMesh || m.material.name !== "M_Screen") return;
    m.geometry = faceUVs(m.geometry);
    m.material = new THREE.MeshStandardMaterial({ color: 0x050505, roughness: 0.25, metalness: 0, emissive: 0xffffff, emissiveMap: map, emissiveIntensity: model === "C_LEDScreen" ? 1.15 : 0.95, envMapIntensity: 0.6 });
  });
}

// The photo backdrop's step-and-repeat, drawn here from the real logo files: crisp at any size (the old 1024 px
// image went soft and grey on the wall). One square = one 1.24 m panel width; it repeats up each panel.
const LOGO_WALL = "skins/skin_logo_wall.webp";
let logoWallP = null;
const blackLogo = async (url) => {
  const svg = (await (await fetch(url)).text()).replace(/#fff(fff)?\b/gi, "#151516");
  const im = new Image();
  im.src = URL.createObjectURL(new Blob([svg], { type: "image/svg+xml" }));
  await im.decode();
  return im;
};
function logoWall() {
  return (logoWallP ||= (async () => {
    const [modul, gpp] = await Promise.all([blackLogo("logo/White-Wordmark1.svg"), blackLogo("logo/GPP_2024_White.svg")]);
    const S = 2048, c = document.createElement("canvas"); c.width = c.height = S;
    const g = c.getContext("2d");
    g.fillStyle = "#ededeb"; g.fillRect(0, 0, S, S);
    const put = (im, cx, cy, w) => { const h = w * (im.naturalHeight / im.naturalWidth || im.height / im.width); g.drawImage(im, cx * S - w / 2, cy * S - h / 2, w, h); };
    put(modul, 0.27, 0.25, S * 0.40); put(gpp, 0.75, 0.25, S * 0.30);   // a checkerboard: Modul and GPP alternate
    put(gpp, 0.25, 0.75, S * 0.30); put(modul, 0.73, 0.75, S * 0.40);
    const t = new THREE.CanvasTexture(c);
    t.colorSpace = THREE.SRGBColorSpace; t.flipY = false;               // the skin's UVs expect the GLB orientation
    t.anisotropy = renderer.capabilities.getMaxAnisotropy();
    return t;
  })());
}

async function buildPiece(p) {
  // hand-built furniture and set pieces (js/props.js)
  if (p.kind.startsWith("P_")) {
    const holder = new THREE.Group();
    holder.add(makeProp(p.kind, p.opts));
    holder.position.set(...p.pos);
    holder.rotation.y = p.rotY || 0;
    holder.scale.setScalar(p.scale || 1);
    holder.userData = { piece: { ...p, scale: p.scale || 1 }, home: holder.position.clone() };
    holder.visible = false;
    return holder;
  }
  const isFrame = p.kind.startsWith("frame");
  // frames are assembled from their real parts: 2 uprights, 2 rails, 4 corner brackets
  const src = await loadModel(isFrame ? `modul_parts_${p.kind.slice(6)}` : p.model);
  const obj = src.clone(true);
  if (p.kind.startsWith("skin") && p.color) {
    // plain fabric: a flat colour with a soft sheen, no artwork
    const mat = new THREE.MeshStandardMaterial({ color: new THREE.Color(p.color), roughness: 0.88, emissive: new THREE.Color(p.color), emissiveIntensity: 0.12, envMapIntensity: 0.35 });
    obj.traverse((m) => { if (m.isMesh) m.material = mat; });
  } else if (p.kind.startsWith("skin")) {
    // panel size from the kind, e.g. skin_1240x620 (arch skins are 1240 x 2480)
    const [, sw, sh] = p.kind.match(/(\d+)x(\d+)/) || [0, 1240, 2480];
    const w = sw / 1000, ph = sh / 1000;
    const tex = (p.texture === LOGO_WALL ? await logoWall() : await loadTex(p.texture)).clone();
    // continuous artwork across panels: u starts at the panel's left edge in Blender XY, as in the Blender shader
    const bx = p.pos[0], by = -p.pos[2], sideways = Math.abs(p.rotY) > 0.1;
    // artwork spans SKIN_U metres per repeat; a material texture (wood, plaster, velvet) tiles every p.tile metres both ways
    const span = p.tile || SKIN_U;
    // perPanel artwork (a step-and-repeat) starts fresh on every panel, so no logo is cut by a seam
    const u0 = p.perPanel ? 0 : (sideways ? bx + by - w / 2 : bx - w / 2 + by) / span;
    if (p.tile) tex.wrapS = tex.wrapT = THREE.RepeatWrapping;
    // shorter panels show the lower part of the artwork at the same scale, rather than squashing it
    tex.repeat.set(w / span, p.tile ? ph / p.tile : ph / 2.48);
    tex.offset.set(u0, 0);
    tex.needsUpdate = true;
    // printed fabric: a little self-illumination keeps the artwork vivid against the dark set
    // (material textures glow less, so wood, plaster and velvet read as real surfaces)
    // p.rough lets a skin read as a harder finish, like glazed tile
    const mat = new THREE.MeshStandardMaterial({ map: tex, roughness: p.rough ?? 0.82, emissiveMap: tex, emissive: 0xffffff, emissiveIntensity: p.tile ? 0.16 : 0.36, envMapIntensity: p.rough ? 0.9 : 0.35 });
    obj.traverse((m) => { if (m.isMesh) m.material = mat; });
  }
  // skins cast shadows too, so a skinned wall throws a solid shadow rather than just its frame outline
  obj.traverse((m) => { if (m.isMesh) { m.castShadow = true; m.receiveShadow = true; } });
  // frames in dark anodised aluminium, furniture and props in real finishes; bulbs, screens and clothes keep their own look
  if (!p.kind.startsWith("skin") && p.kind !== "logo") {
    const meshes = [];
    obj.traverse((m) => { if (m.isMesh) meshes.push(m); });
    await Promise.all(meshes.map((m) => finish(m, isFrame)));
    await switchOnScreens(obj, p.model);
  }
  const holder = new THREE.Group();
  holder.add(obj);
  holder.position.set(...p.pos);
  // headers lie on their side, so they carry a full rotation; walls only turn about the vertical
  // (the logo model already stands itself up inside its file, so it only takes the turn about the vertical)
  if (p.quat && p.kind !== "logo") holder.quaternion.set(...p.quat); else holder.rotation.y = p.rotY;
  holder.scale.setScalar(p.scale);
  holder.userData = { piece: p, home: holder.position.clone(), mid: (+(p.kind.match(/x(\d+)/) || [0, 2480])[1]) / 2000 };   // frame mid-height
  if (isFrame) holder.userData.parts = obj.children.map((c) => {
    c.userData.role = c.name.split("_")[1];          // upright | rail | bracket
    c.userData.home = c.position.clone();
    return c;
  });
  holder.visible = false;
  return holder;
}

// rooms load one at a time: the first straight away, each next one in the background while the current one builds
const rooms = {}, roomLoads = {};
// the version in the address means an updated room list is never read from an old cached copy
const ROOMS_VERSION = "2026-12-17b";
const roomData = fetch(`data/rooms.json?v=${ROOMS_VERSION}`).then((r) => r.json()).then((data) => {
  // a room the data doesn't have is left out of the rotation rather than showing an empty stage
  for (let i = ROOMS.length - 1; i >= 0; i--) if (!data[ROOMS[i].key]) ROOMS.splice(i, 1);
  return data;
});
function ensureRoom(key) {
  if (!roomLoads[key]) roomLoads[key] = roomData.then(async (data) => {
    const group = new THREE.Group();
    // one missing model shouldn't stop the room building
    const settled = await Promise.allSettled((data[key] || []).map(buildPiece));   // (a room missing from the data builds as empty)
    settled.filter((s) => s.status === "rejected").forEach((s) => console.warn("Modul piece failed to load", s.reason));
    const pieces = settled.filter((s) => s.status === "fulfilled").map((s) => s.value);
    pieces.forEach((h) => { h.userData.owner = group; group.add(h); });
    // the room's extent for framing: the corners of each piece's own box (one box round the whole room would
    // add empty corners at wall height in front of the room, and frame it smaller than it needs to be)
    const box = new THREE.Box3(), pts = [];
    pieces.forEach((h) => {
      if (h.userData.piece.kind === "P_pendant") return;   // pendant cords may run up behind the headline, like a ceiling
      h.updateMatrixWorld(true);
      const b = new THREE.Box3().setFromObject(h);
      if (b.isEmpty()) return;
      box.union(b); pts.push(...corners(b));
    });
    const lights = takeLights(group);
    trackEnv(group);
    envMats.forEach((mat) => { mat.envMapIntensity = mat.userData.env0 * mood.env; });
    scene.add(group);
    return (rooms[key] = { group, pieces, box, pts, lights });
  });
  return roomLoads[key];
}

// ---------- room lights ----------
// Rooms bring their own lights (stage spots, bar strips, pendants). Whenever the number of lights on screen changed,
// three.js rebuilt the shaders of everything on screen, which stalled every room change. So the scene keeps a fixed
// pool of lights that only grows while a room is being made ready: each frame the pool stands in for the lights of the
// room on screen (then the room leaving, with any left over), and the spare ones sit at zero.
const LIGHT_TYPES = ["SpotLight", "PointLight", "RectAreaLight"];
const lightPool = { SpotLight: [], PointLight: [], RectAreaLight: [] };
// sized up front for the busiest room (the bar: 3 spots, 3 points, 7 strips; the stage: 5 spots), so it never has to
// grow while something's on screen (growing changes every shader at once: a one-second stall)
const LIGHTS_UP_FRONT = { SpotLight: 5, PointLight: 3, RectAreaLight: 7 };
let leaving = null;   // the room coming down behind the camera
function takeLights(group) {
  const found = [];
  group.traverse((o) => { if (o.isLight && LIGHT_TYPES.includes(o.type)) found.push(o); });
  return found.map((l) => {
    const marker = new THREE.Object3D();   // keeps the light's place in the room; the light itself leaves
    marker.position.copy(l.position); marker.quaternion.copy(l.quaternion); marker.scale.copy(l.scale);
    l.parent.add(marker); l.parent.remove(l);
    return { type: l.type, marker, src: l, target: l.isSpotLight ? l.target : null };
  });
}
function growLightPool(room) {
  const need = { ...LIGHTS_UP_FRONT };
  const mine = {};
  room?.lights.forEach((r) => { mine[r.type] = (mine[r.type] || 0) + 1; });
  for (const type in mine) need[type] = Math.max(need[type] || 0, mine[type]);   // a room busier than planned still gets its lights
  let grew = false;
  for (const type of LIGHT_TYPES) while (lightPool[type].length < (need[type] || 0)) {
    const l = new THREE[type]();
    l.intensity = 0;
    if (l.isSpotLight) scene.add(l.target);
    scene.add(l); lightPool[type].push(l); grew = true;
  }
  return grew;
}
const lv = new THREE.Vector3(), lq = new THREE.Quaternion(), ls = new THREE.Vector3();
const shownInScene = (o) => { for (; o; o = o.parent) if (!o.visible) return false; return true; };
function placeLights() {
  const used = { SpotLight: 0, PointLight: 0, RectAreaLight: 0 };
  for (const room of [current, leaving]) for (const r of room?.lights || []) {
    const list = lightPool[r.type];
    if (used[r.type] >= list.length || !shownInScene(r.marker)) continue;
    const l = list[used[r.type]++], src = r.src;
    r.marker.updateWorldMatrix(true, false);
    r.marker.matrixWorld.decompose(lv, lq, ls);
    l.position.copy(lv); l.color.copy(src.color); l.intensity = src.intensity;
    if (l.isRectAreaLight) { l.quaternion.copy(lq); l.width = src.width * ls.x; l.height = src.height * ls.y; }
    else { l.distance = src.distance; l.decay = src.decay; }
    if (l.isSpotLight) { l.angle = src.angle; l.penumbra = src.penumbra; r.target.updateWorldMatrix(true, false); l.target.position.setFromMatrixPosition(r.target.matrixWorld); }
  }
  for (const type of LIGHT_TYPES) for (let i = used[type]; i < lightPool[type].length; i++) lightPool[type][i].intensity = 0;
}
growLightPool(null);   // before the first frame is drawn

// a room's first frame on screen used to stall (60-270 ms): its textures upload to the GPU and its shaders compile
// right as the camera starts moving. Warming does that work ahead of time, one texture per frame so nothing stalls,
// while the room before it is holding still. Each room warms once.
const warms = {};
const nextFrame = () => new Promise((r) => requestAnimationFrame(() => r()));
function warmRoom(key) {
  if (!warms[key]) warms[key] = ensureRoom(key).then(async (room) => {
    if (RECORD) { growLightPool(room); return; }   // recording runs on its own clock: stalls don't show
    const texs = new Set();
    room.group.traverse((o) => [].concat(o.material || []).forEach((m) => {
      for (const v of Object.values(m)) if (v && v.isTexture) texs.add(v);
    }));
    for (const t of texs) { renderer.initTexture(t); await nextFrame(); }
    // more lights than the pool had: every shader changes, so compile them all again now, not on screen later
    const grew = growLightPool(room);
    try { await renderer.compileAsync(grew ? scene : room.group, camera, scene); } catch (e) { /* warming is only a head start */ }
  });
  return warms[key];
}

// ---------- tiny tween engine ----------
const tweens = new Set();
const ease = {
  outBack: (t) => 1 + 2.2 * Math.pow(t - 1, 3) + 1.2 * Math.pow(t - 1, 2),
  outCubic: (t) => 1 - Math.pow(1 - t, 3),
  inCubic: (t) => t * t * t,
  inOut: (t) => (t < .5 ? 4 * t * t * t : 1 - Math.pow(-2 * t + 2, 3) / 2),
};
function tween(dur, delay, fn, e = ease.outCubic, owner = null) {
  return new Promise((resolve) => {
    tweens.add({ start: clock() + delay, dur, fn, e, resolve, owner });
  });
}
// drop every pending/running tween for one owner (a room group, or the camera)
function kill(owner) {
  for (const t of tweens) if (t.owner === owner) { tweens.delete(t); t.resolve(); }
}
function stepTweens(now) {
  for (const t of tweens) {
    if (now < t.start) continue;
    shadowsDirty();
    const k = Math.min(1, (now - t.start) / t.dur);
    t.fn(t.e(k), k);
    if (k === 1) { tweens.delete(t); t.resolve(); }
  }
}

// ---------- build / unbuild ----------
const DROP = { 1: 12, 2: 0, 3: 3, 4: 3 };
const byPhase = (pieces, ph) => pieces.filter((h) => h.userData.piece.phase === ph);

function dropIn(h, delay, height, dur) {
  const home = h.userData.home;
  return tween(dur, delay, (e, k) => {
    if (k > 0) h.visible = true;
    h.position.y = home.y + height * (1 - e);
  }, ease.outBack, h.userData.owner);
}
// One frame going up the way it does on site: uprights rise out of the floor,
// the corner brackets snap on from outside, then the rails drop in between them.
function assemble(h, delay) {
  const own = h.userData.owner, parts = h.userData.parts;
  h.position.copy(h.userData.home);
  h.visible = true;
  parts.forEach((c) => { c.visible = false; c.position.copy(c.userData.home); c.scale.setScalar(1); });
  const at = (role) => parts.filter((c) => c.userData.role === role);
  const rise = at("upright").map((c, i) => tween(320, delay + i * 60, (e, k) => {
    if (k > 0) c.visible = true;
    c.position.y = c.userData.home.y - 2.6 * (1 - e);
  }, ease.outCubic, own));
  const snap = at("bracket").map((c, i) => {
    const out = new THREE.Vector3(Math.sign(c.userData.home.x), Math.sign(c.userData.home.y - h.userData.mid), 0).multiplyScalar(0.35);
    return tween(260, delay + 230 + i * 30, (e, k) => {
      if (k > 0) c.visible = true;
      c.position.copy(c.userData.home).addScaledVector(out, 1 - e);
      c.scale.setScalar(0.4 + 0.6 * e);
    }, ease.outBack, own);
  });
  const drop = at("rail").map((c, i) => tween(300, delay + 380 + i * 50, (e, k) => {
    if (k > 0) c.visible = true;
    c.position.y = c.userData.home.y + 1.2 * (1 - e);
  }, ease.outBack, own));
  return Promise.all([...rise, ...snap, ...drop]);
}

function pullUpSkin(h, delay) {
  h.scale.y = 0.0001;
  return tween(380, delay, (e, k) => { if (k > 0) h.visible = true; h.scale.y = Math.max(0.0001, e) * h.userData.piece.scale; }, ease.inOut, h.userData.owner);
}

function cancelBuild(room) {
  room.buildId = (room.buildId || 0) + 1;
  kill(room.group);
}

async function build(room) {
  const P = room.pieces;
  const bid = room.buildId = (room.buildId || 0) + 1;
  const stale = () => room.buildId !== bid;
  if (reduceMotion) { P.forEach((h) => { h.visible = true; h.position.copy(h.userData.home); h.scale.setScalar(h.userData.piece.scale); }); return; }
  // phase 0 is the floor the room stands on (a stage deck): it lands first
  if (byPhase(P, 0).length) { byPhase(P, 0).forEach((h, i) => dropIn(h, i * 60, 2, 380)); await sleep(360); if (stale()) return; }
  // each phase starts before the last one finishes, so the room comes together while the name is still typing
  // big builds (the stage house has ~50 frames) step faster, so the whole build stays a few seconds long
  const nF = byPhase(P, 1).length, nS = byPhase(P, 2).length;
  const fStep = Math.min(70, 2800 / Math.max(1, nF)), sStep = Math.min(35, 1600 / Math.max(1, nS));
  const frames = Promise.all(byPhase(P, 1).map((h, i) => assemble(h, i * fStep)));
  await sleep(nF * fStep + 520);
  if (stale()) return;
  const skins = Promise.all(byPhase(P, 2).map((h, i) => pullUpSkin(h, i * sStep)));
  await sleep(nS * sStep + 180);
  if (stale()) return;
  await Promise.all([frames, skins,
    ...byPhase(P, 3).map((h, i) => dropIn(h, i * 60, DROP[3], 420)),
    ...byPhase(P, 4).map((h, i) => dropIn(h, 200 + i * 80, DROP[4], 420))]);
}

async function unbuild(room, fast = false) {
  cancelBuild(room);
  const P = room.pieces.filter((h) => h.visible);
  if (reduceMotion) { P.forEach((h) => (h.visible = false)); return; }
  const s = fast ? 0.4 : 1;
  const liftOut = (h, delay, height, dur) => {
    const y0 = h.position.y;
    return tween(dur * s, delay * s, (e) => { h.position.y = y0 + height * e; }, ease.inCubic, room.group).then(() => (h.visible = false));
  };
  const furn = [...byPhase(P, 4), ...byPhase(P, 3)].reverse();
  await Promise.all(furn.map((h, i) => liftOut(h, i * 50, 6, 380)));
  await Promise.all(byPhase(P, 2).reverse().map((h, i) => {
    const s0 = h.scale.y;
    return tween(280 * s, i * 40 * s, (e) => { h.scale.y = Math.max(0.0001, s0 * (1 - e)); }, ease.inCubic, room.group).then(() => (h.visible = false));
  }));
  await Promise.all(byPhase(P, 1).reverse().map((h, i) => liftOut(h, i * 60, 10, 420)));
  await Promise.all(byPhase(P, 0).map((h, i) => liftOut(h, i * 60, 10, 420)));
}

// ---------- camera framing ----------
// Each room is framed whole: every piece fits in the space between the headline band at the top and the
// bottom edge, from every angle of its slow pan. A view offset slides the picture down into that space.
const camTarget = new THREE.Vector3(), camGoal = new THREE.Vector3();
const fitCam = new THREE.PerspectiveCamera();
const headlineEl = document.querySelector(".headline h1");
let shift = 0, shiftFrom = 0, shiftGoal = 0;   // vertical picture offset, in screen heights (NDC / 2)
function band() {
  // the free space for the room, in NDC: from just under the headline to just above the bottom edge
  const H = canvas.clientHeight || innerHeight;
  const hb = headlineEl ? headlineEl.getBoundingClientRect().bottom - canvas.getBoundingClientRect().top : H * 0.3;
  const top = 1 - 2 * (hb + H * 0.03) / H;
  const bottom = -1 + 2 * (camera.aspect < 1 ? 0.04 : 0.04);   // the front edge can sit low; the page fades out there anyway
  return { top, bottom };
}
const corners = (b) => [0, 1, 2, 3, 4, 5, 6, 7].map((i) => new THREE.Vector3(i & 1 ? b.max.x : b.min.x, i & 2 ? b.max.y : b.min.y, i & 4 ? b.max.z : b.min.z));
function project(pts, centre, yaw, dist) {
  const P = pitchNow();
  const off = new THREE.Vector3(Math.sin(yaw) * Math.cos(P), Math.sin(P), Math.cos(yaw) * Math.cos(P)).multiplyScalar(dist);
  fitCam.position.copy(centre).add(off); fitCam.lookAt(centre); fitCam.updateMatrixWorld();
  let x0 = Infinity, x1 = -Infinity, y0 = Infinity, y1 = -Infinity;
  const v = new THREE.Vector3();
  for (const p of pts) { v.copy(p).project(fitCam); x0 = Math.min(x0, v.x); x1 = Math.max(x1, v.x); y0 = Math.min(y0, v.y); y1 = Math.max(y1, v.y); }
  return { x0, x1, y0, y1 };
}
function frameFor(r) {
  const box = rooms[r.key]?.box;
  fitCam.fov = camera.fov; fitCam.aspect = camera.aspect; fitCam.near = 0.1; fitCam.far = 200; fitCam.updateProjectionMatrix();
  if (!box || box.isEmpty()) {
    // not loaded yet: a rough frame from the room's listed width
    const hfov = 2 * Math.atan(Math.tan(THREE.MathUtils.degToRad(camera.fov) / 2) * camera.aspect);
    return { target: new THREE.Vector3(...r.target), dist: (r.width / 2 + 0.3) / Math.tan(hfov / 2), shift: 0 };
  }
  const centre = box.getCenter(new THREE.Vector3()), pts = rooms[r.key].pts;
  const { top, bottom } = band(), halfH = (top - bottom) / 2, halfW = 0.97;
  const base = camera.aspect < 1 ? YAW_PHONE : 0;
  // the closest distance at which the room fits: with a small margin in the middle of its pan,
  // right out to the screen edges at either end of the pan
  // phones: the room is wide and the screen narrow, so fitting it whole left it small; let its ends run off the sides
  const spill = camera.aspect < 1 ? PHONE_SPILL : 1;
  let dist = 0;
  for (const [yaw, w, hgt] of [[base, halfW * spill, halfH], [base - ORBIT, spill, halfH * 1.04], [base + ORBIT, spill, halfH * 1.04]]) {
    let lo = 1, hi = 80;
    for (let i = 0; i < 28; i++) {
      const mid = (lo + hi) / 2, q = project(pts, centre, yaw, mid);
      if (Math.max(-q.x0, q.x1) <= w && (q.y1 - q.y0) / 2 <= hgt) hi = mid; else lo = mid;
    }
    dist = Math.max(dist, hi);
  }
  // slide the picture so the room's middle sits in the middle of the free space
  const q = project(pts, centre, base, dist);
  if (location.search.includes("room=")) console.debug("frame", r.key, { dist: dist.toFixed(2), width: (Math.max(-q.x0, q.x1) / halfW).toFixed(2), height: ((q.y1 - q.y0) / 2 / halfH).toFixed(2) });
  return { target: centre, dist, shift: ((top + bottom) / 2 - (q.y0 + q.y1) / 2) / 2 };
}
let frame = null;
// scroll push-in: as the page slides up over the hero, the camera moves into the room (0 = framed, 1 = pushed in)
let push = 0, covered = false;
const pin = canvas.closest(".hero-pin"), heroEl = canvas.closest(".hero");
function readScroll() {
  covered = scrollY >= heroEl.offsetHeight;   // fully under the page: stop drawing
  if (!pin || reduceMotion || covered && push === 1) return;
  const p = Math.min(Math.max(scrollY / heroEl.offsetHeight, 0), 1);
  push = p * p * (3 - 2 * p);
  pin.style.setProperty("--push", push.toFixed(3));
  if (frame) placeCamera();
}
addEventListener("scroll", readScroll, { passive: true });

function placeCamera() {
  // phones look in from a front corner, so the room's depth fills the tall screen
  const yaw = (camera.aspect < 1 ? YAW_PHONE : 0) + orbit;
  const pitch = pitchNow() + tilt;
  const off = new THREE.Vector3(Math.sin(yaw) * Math.cos(pitch), Math.sin(pitch), Math.cos(yaw) * Math.cos(pitch)).multiplyScalar(frame.dist * (1 - 0.48 * push));
  camera.position.copy(camTarget).add(off);
  camera.lookAt(camTarget);
  // move the picture down into the space under the headline (offset in pixels of the full view)
  const w = canvas.clientWidth || 1, h = canvas.clientHeight || 1;
  camera.setViewOffset(w, h, 0, shift * h * (1 - push), w, h);
  gridUniforms.uCentre.value.set(camTarget.x, camTarget.z - 0.6);
  // light, shadow and floor travel with the camera; the grid pattern itself is fixed in world space
  key.target.position.copy(camTarget);
  key.position.copy(camTarget).add(new THREE.Vector3(-3, 9, 7));
  floor.position.x = shadowCatcher.position.x = camTarget.x;
}
function moveCameraTo(r, slot, dur = 1100) {
  frame = frameFor(r);
  camGoal.copy(frame.target).add(new THREE.Vector3(slot * SLOT, 0, 0));
  const from = camTarget.clone();
  shiftFrom = shift; shiftGoal = frame.shift;
  kill("camera");
  return tween(dur, 0, (e) => { camTarget.lerpVectors(from, camGoal, e); shift = shiftFrom + (shiftGoal - shiftFrom) * e; placeCamera(); }, ease.inOut, "camera");
}

// ---------- headline typing ----------
const typedEl = document.getElementById("typed");
async function sleep(ms) {
  const end = clock() + ms;
  while (clock() < end) await new Promise((r) => setTimeout(r, RECORD ? 2 : Math.max(16, end - clock())));
}
async function typeText(text, guard) {
  for (let i = typedEl.textContent.length; i <= text.length; i++) { guard(); typedEl.textContent = text.slice(0, i); await sleep(reduceMotion ? 0 : 65); }
}
async function eraseText(guard) {
  while (typedEl.textContent.length) { guard(); typedEl.textContent = typedEl.textContent.slice(0, -1); await sleep(reduceMotion ? 0 : 32); }
}

// ---------- sequencer ----------
// Each room builds one slot further right on the grid; the camera slides over while the last room comes down behind it.
const countEl = document.getElementById("count");
let index = 0, slot = 0, runId = 0, current = null;
class Cancelled extends Error {}

async function run(startIndex, fastExit = false) {
  const id = ++runId;
  const guard = () => { if (id !== runId) throw new Cancelled(); };
  try {
    index = startIndex;
    for (;;) {
      const r = ROOMS[index];
      onRoomStart(index);
      if (countEl) countEl.textContent = `${index + 1} / ${ROOMS.length}`;
      const typing = typeText(r.label, guard);
      typing.catch(() => {});   // a skipped room cancels its typing; that is expected, not an error
      const room = await ensureRoom(r.key); guard();
      await warmRoom(r.key); guard();                       // normally done already, while the last room held
      ensureRoom(ROOMS[(index + 1) % ROOMS.length].key);   // fetch the next room while this one builds
      if (current && current !== room) { leaving = current; unbuild(current, fastExit); }   // left behind as the camera moves on
      fastExit = false;
      cancelBuild(room);
      room.pieces.forEach((h) => { h.visible = false; });
      room.group.position.x = slot * SLOT;
      current = room;
      startOrbit();
      await Promise.all([moveCameraTo(r, slot), moveMoodTo(r.mood, 1400), typing, sleep(250).then(() => build(room))]);
      guard();
      warmRoom(ROOMS[(index + 1) % ROOMS.length].key);   // get the next room ready while this one holds still
      await sleep(HOLD_MS); guard();
      await eraseText(guard); guard();
      index = (index + 1) % ROOMS.length;
      slot += 1;
    }
  } catch (e) { if (!(e instanceof Cancelled)) throw e; }
}
const go = (dir) => {
  typedEl.textContent = "";
  slot += dir;
  run((index + dir + ROOMS.length) % ROOMS.length, true);
};
document.getElementById("prev")?.addEventListener("click", () => go(-1));
document.getElementById("next")?.addEventListener("click", () => go(1));
addEventListener("keydown", (e) => { if (e.key === "ArrowLeft") go(-1); if (e.key === "ArrowRight") go(1); });

// ---------- loop ----------
function resize() {
  shadowsDirty();
  const w = canvas.clientWidth, h = canvas.clientHeight;
  renderer.setSize(w, h, false);
  camera.aspect = w / h;
  camera.fov = camera.aspect < 1 ? 50 : 36;
  camera.updateProjectionMatrix();
  if (frame) { frame = frameFor(ROOMS[index]); shift = frame.shift; camTarget.copy(frame.target).add(new THREE.Vector3(slot * SLOT, 0, 0)); placeCamera(); }
}
addEventListener("resize", () => { resize(); readScroll(); });
resize();
// skip drawing while the hero is scrolled out of view; the sequence keeps its place
// desktop: press on the build to hold it and drag to swing round it; a moment after letting go it carries on
let dragging = false;
if (matchMedia("(hover: hover) and (pointer: fine)").matches) {
  let startX = 0, startY = 0, startOrbitAt = 0, startTilt = 0, resumeTimer = 0;
  canvas.style.cursor = "grab";
  canvas.addEventListener("pointerdown", (e) => {
    if (e.button !== 0 || !frame) return;
    clearTimeout(resumeTimer);
    pause();
    dragging = true;
    startX = e.clientX; startY = e.clientY; startOrbitAt = orbit; startTilt = tilt;
    canvas.setPointerCapture(e.pointerId);
    canvas.style.cursor = "grabbing";
  });
  canvas.addEventListener("pointermove", (e) => {
    if (!dragging) return;
    // the build turns with the pointer, like grabbing a model on a table
    orbit = THREE.MathUtils.clamp(startOrbitAt - (e.clientX - startX) * 0.005, -1.2, 1.2);
    // drag down to look from higher up, up to look from lower down (about 16° to 70° above the floor)
    tilt = THREE.MathUtils.clamp(startTilt + (e.clientY - startY) * 0.004, -0.38, 0.55);
  });
  const release = () => {
    if (!dragging) return;
    dragging = false;
    canvas.style.cursor = "grab";
    resumeTimer = setTimeout(() => {
      resume();
      // carry on panning from wherever it was left, over a full pan's time
      orbitFrom = orbit; orbitStart = clock();
      tiltFrom = tilt; tiltStart = clock();   // the tilt eases back to the usual angle
    }, 1200);
  };
  canvas.addEventListener("pointerup", release);
  canvas.addEventListener("pointercancel", release);
}

let heroVisible = true;
new IntersectionObserver(([e]) => { heroVisible = e.isIntersecting; }).observe(canvas);
let onRoomStart = () => {};
function tickFrame() {
  if (!RECORD) adaptQuality(performance.now(), () => { renderer.setPixelRatio(Math.min(devicePixelRatio, quality.limit)); resize(); });
  const now = clock();
  stepTweens(now);
  if (!RECORD && (!heroVisible || covered)) return;
  if (dragging) placeCamera();
  else if (!reduceMotion && frame) {
    const k = Math.min((now - orbitStart) / ORBIT_MS, 1);
    orbit = orbitFrom + (orbitTo - orbitFrom) * (0.5 - 0.5 * Math.cos(Math.PI * k));
    if (tiltFrom) tilt = tiltFrom * (0.5 + 0.5 * Math.cos(Math.PI * Math.min((now - tiltStart) / 2000, 1)));
    placeCamera();
  }
  placeLights();
  if (shadowFrames > 0 || ++frameNo % 60 === 0) { renderer.shadowMap.needsUpdate = true; if (shadowFrames > 0) shadowFrames--; }
  renderer.render(scene, camera);
}
if (!RECORD) renderer.setAnimationLoop(tickFrame);
else {
  // one whole loop, from the second time room 1 starts to the third (so the video loops seamlessly):
  // each frame is the 3D over the page's backdrop, as the page shows it, saved as a JPEG by the local recorder
  const FPS = 30, UP = "http://127.0.0.1:5190/upload?name=";
  const out = document.createElement("canvas"), g = out.getContext("2d");
  let loops = 0, frameNo = 0, capturing = false, done = false;
  const texts = [];
  window.__modulRec = { get state() { return { loops, frameNo, capturing, done, w: out.width, h: out.height }; } };
  onRoomStart = (i) => { if (i !== 0) return; loops++; if (loops === 2) capturing = true; if (loops === 3) { capturing = false; done = true; } };
  const backdrop = (W, H) => {
    // .hero background: radial-gradient(ellipse 80% 72% at 50% 56%, #5a5a60 0%, #3e3e43 45%, #232326 78%, #0E0E0F 100%)
    g.save(); g.fillStyle = "#0E0E0F"; g.fillRect(0, 0, W, H);
    g.translate(W * 0.5, H * 0.56); g.scale(W * 0.8, H * 0.72);
    const grd = g.createRadialGradient(0, 0, 0, 0, 0, 1);
    grd.addColorStop(0, "#5a5a60"); grd.addColorStop(0.45, "#3e3e43"); grd.addColorStop(0.78, "#232326"); grd.addColorStop(1, "#0E0E0F");
    g.fillStyle = grd; g.fillRect(-2, -2, 4, 4); g.restore();
    // a moody room darkens the backdrop (.hero::before, opacity --mood)
    const m = parseFloat(heroEl.style.getPropertyValue("--mood")) || 0;
    if (m > 0) { g.fillStyle = `rgba(5,5,6,${m})`; g.fillRect(0, 0, W, H); }
  };
  (async () => {
    while (!done) {
      vnow += 1000 / FPS;
      await new Promise((r) => setTimeout(r, 6));   // let the build sequence catch up with the clock
      tickFrame();
      if (!capturing) continue;
      out.width = canvas.width; out.height = canvas.height;
      backdrop(out.width, out.height);
      g.drawImage(canvas, 0, 0);
      const blob = await new Promise((r) => out.toBlob(r, "image/jpeg", 0.93));
      frameNo++;
      await fetch(UP + `f${String(frameNo).padStart(5, "0")}.jpg`, { method: "POST", body: blob });
      texts.push(typedEl.textContent);
    }
    await fetch(UP + "timeline.json", { method: "POST", body: JSON.stringify({ fps: FPS, w: out.width, h: out.height, texts, rooms: ROOMS.map((r) => r.label) }) });
  })();
}

frame = frameFor(ROOMS[0]);
camTarget.copy(frame.target);
placeCamera();
// ?room=<key> starts the loop on that room (handy for checking one build)
const startKey = new URLSearchParams(location.search).get("room");
if (startKey) window.__modul = { THREE, scene, rooms };
const first = Math.max(0, ROOMS.findIndex((r) => r.key === startKey));

// start as soon as the first room has loaded; the headline fades in with it
ensureRoom(ROOMS[first].key).then(() => {
  document.documentElement.classList.add("hero-in");
  run(first);
});
