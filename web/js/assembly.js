// "How it works": the build of one exhibition stand, from the flat-packed kit to a busy gallery. The stand shows off
// what the system can do: a square corner on the left with an arched doorway, a curved wall on the right, and arched
// windows cut into the back wall.
// It plays itself while the section is on screen, one stage at a time, then packs out and loops:
//   0 the kit, flat-packed      1 straight sections stand up    2 corner brackets lock each frame
//   3 frames onto baseplates     4 skins slide on                5 add-ons go up
//   6 doors open: gallery light, visitors as blurred photo cut-outs
// then pack-out: the build runs back to the kit. The step list beside it (Design, Print and prep, Install, Pack-out)
// lights up in time: Design for a moment while the kit waits, then each step as it plays.
import * as THREE from "https://cdn.jsdelivr.net/npm/three@0.160.0/+esm";
import { GLTFLoader } from "https://cdn.jsdelivr.net/npm/three@0.160.0/examples/jsm/loaders/GLTFLoader.js/+esm";
import { RoomEnvironment } from "https://cdn.jsdelivr.net/npm/three@0.160.0/examples/jsm/environments/RoomEnvironment.js/+esm";
import { mergeGeometries } from "https://cdn.jsdelivr.net/npm/three@0.160.0/examples/jsm/utils/BufferGeometryUtils.js/+esm";
import { RoundedBoxGeometry } from "https://cdn.jsdelivr.net/npm/three@0.160.0/examples/jsm/geometries/RoundedBoxGeometry.js/+esm";

const section = document.getElementById("how");
const canvas = document.getElementById("build");
const pin = section.querySelector(".what-pin");

const LAST = 6;                  // stages 0-6
const PHONE_SPILL = 1.4;         // phones: how far past the screen's sides the stand may run (1 = fits whole)
const reduceMotion = matchMedia("(prefers-reduced-motion: reduce)").matches;

// ---------- helpers ----------
const clamp01 = (v) => Math.min(1, Math.max(0, v));
const ease = (v) => { v = clamp01(v); return v * v * (3 - 2 * v); };
const easeOut = (v) => 1 - Math.pow(1 - clamp01(v), 3);
const easeBack = (v) => { v = clamp01(v); const c = 1.5; return 1 + (c + 1) * Math.pow(v - 1, 3) + c * Math.pow(v - 1, 2); };
// a piece's own window inside a stage: starts at a, takes len of the stage
const win = (s, a, len) => clamp01((s - a) / len);

// ---------- the step list beside the animation: one lit at a time ----------
let shownStep = -1;
const stepEls = [...document.querySelectorAll("#how .how-steps li")];
function showStep(k) {
  if (k === shownStep) return;
  shownStep = k;
  stepEls.forEach((li, i) => li.classList.toggle("on", i === k));
}
if (reduceMotion) document.querySelector("#how .how-steps")?.classList.add("all");   // no animation: every step shows
showStep(0);

// ---------- start the 3D only when the section comes near ----------
let started = false;
const start = () => { if (!started) { started = true; near.disconnect(); init(); } };
const near = new IntersectionObserver((entries) => { if (entries.some((e) => e.isIntersecting)) start(); }, { rootMargin: "100% 0px" });
near.observe(section);
// or earlier, once the page has loaded and the browser is idle: building the scene takes a moment, and doing it
// mid-scroll would make the glide from the hero stutter
setTimeout(() => (window.requestIdleCallback || ((f) => f()))(start, { timeout: 800 }), 1000);

async function init() {
  const renderer = new THREE.WebGLRenderer({ canvas, antialias: true, alpha: true });
  renderer.setClearColor(0x000000, 0);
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
  renderer.setPixelRatio(Math.min(devicePixelRatio, quality.limit));
  renderer.outputColorSpace = THREE.SRGBColorSpace;
  renderer.toneMapping = THREE.ACESFilmicToneMapping;
  renderer.toneMappingExposure = 1.05;
  renderer.shadowMap.enabled = true;
  renderer.shadowMap.type = PHONE ? THREE.PCFShadowMap : THREE.PCFSoftShadowMap;   // phones: the cheaper shadow edge

  const scene = new THREE.Scene();
  const pmrem = new THREE.PMREMGenerator(renderer);
  scene.environment = pmrem.fromScene(new RoomEnvironment(renderer), 0.04).texture;
  pmrem.dispose();
  const camera = new THREE.PerspectiveCamera(36, 1, 0.1, 200);

  // ---------- light: studio for the build, gallery spots for the opening ----------
  const hemi = new THREE.HemisphereLight(0xffffff, 0x2a2a2e, 0.55);
  const key = new THREE.DirectionalLight(0xffffff, 2.2);
  key.position.set(-3, 9, 7);
  key.castShadow = true;
  key.shadow.mapSize.set(SAFARI ? 1024 : 2048, SAFARI ? 1024 : 2048);
  Object.assign(key.shadow.camera, { left: -6, right: 6, top: 6, bottom: -6, near: 1, far: 30 });
  key.shadow.bias = -0.0005;
  const rim = new THREE.DirectionalLight(0xdfe6ff, 0.6);
  rim.position.set(5, 4, -6);
  scene.add(hemi, key, key.target, rim);

  const Z = -1.6;                  // back wall plane
  const D = 0.0315;                // half the depth of a skinned frame
  const spots = [[-1.86, 1.4, Z], [0, 1.5, Z], [1.86, 1.4, Z], [-2.4, 1.3, Z + 1.3], [3.4, 1.3, Z + 0.6]].map(([x, y, z]) => {
    const s = new THREE.SpotLight(0xffe2bf, 0, 14, 0.34, 0.75, 1.6);
    s.position.set(x * 0.7, 4.6, Z + 3.6);
    s.target.position.set(x, y, z);
    scene.add(s, s.target);
    return s;
  });

  // the gallery: a polished floor and a far wall, faded in for the opening
  const floorMat = new THREE.MeshStandardMaterial({ color: 0x101012, roughness: 0.3, metalness: 0, envMapIntensity: 0.25, transparent: true, opacity: 0 });
  const floor = new THREE.Mesh(new THREE.PlaneGeometry(60, 60).rotateX(-Math.PI / 2), floorMat);
  floor.receiveShadow = true;
  const backMat = new THREE.MeshStandardMaterial({ color: 0x141416, roughness: 0.92, envMapIntensity: 0.15, transparent: true, opacity: 0 });
  const backdrop = new THREE.Mesh(new THREE.PlaneGeometry(60, 16), backMat);
  backdrop.position.set(0, 8, Z - 3.2);
  const shadowCatcher = new THREE.Mesh(new THREE.PlaneGeometry(40, 40).rotateX(-Math.PI / 2), new THREE.ShadowMaterial({ opacity: 0.5 }));
  shadowCatcher.position.y = 0.002;
  shadowCatcher.receiveShadow = true;
  scene.add(floor, backdrop, shadowCatcher);

  // ---------- loading (same model and texture files as the hero) ----------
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
    if (!models.has(name)) models.set(name, fetch(`models/${name}.glb.json`).then((r) => r.json()).then(({ b64 }) => {
      const bin = Uint8Array.from(atob(b64), (c) => c.charCodeAt(0));
      return gltf.parseAsync(bin.buffer, "").then((g) => withNormals(g.scene, name.includes("_skin_")));
    }));
    return models.get(name);
  };
  const loadTex = (path, srgb = true) => texLoader.loadAsync(path).then((t) => {
    if (srgb) t.colorSpace = THREE.SRGBColorSpace;
    t.flipY = false; t.anisotropy = renderer.capabilities.getMaxAnisotropy();
    return t;
  });

  // ---------- the stand: a back wall of four frames and two returns of two ----------
  const W = 1.24;
  const EMERALD = 0x0e6b4b;   // plain printed fabric on the side walls
  const walls = [
    // outside: the direction away from the audience, where the baseplates sit
    { n: 4, rotY: 0, origin: new THREE.Vector3(-2.48, 0, Z), along: new THREE.Vector3(1, 0, 0), art: "skins/skin_fern.webp" },
    { n: 2, rotY: Math.PI / 2, origin: new THREE.Vector3(-2.48 + D, 0, Z + D + 2 * W), along: new THREE.Vector3(0, 0, -1), color: EMERALD },
  ];
  const panels = [];
  walls.forEach((w, wi) => {
    for (let i = 0; i < w.n; i++) {
      const centre = w.origin.clone().addScaledVector(w.along, W * (i + 0.5));
      panels.push({
        wall: w, wi, i, along0: W * i, centre,
        quat: new THREE.Quaternion().setFromAxisAngle(new THREE.Vector3(0, 1, 0), w.rotY),
        // while floating, each frame stands clear of its neighbours: spaced along its wall, and the
        // whole wall pushed out from the middle of the stand so the corners don't tangle
        spread: w.along.clone().multiplyScalar((i - (w.n - 1) / 2) * 0.62)
          .add(new THREE.Vector3(0, 0, -1).applyAxisAngle(new THREE.Vector3(0, 1, 0), w.rotY).multiplyScalar(0.45)),
      });
    }
  });

  // the right side is a curved wall: it carries on from the end of the back wall round a quarter circle, in two
  // curved frames the same width as the straight ones
  const R = (2 * W) / (Math.PI / 2);                          // radius of the frame line
  const CURVE_C = new THREE.Vector3(2.48, 0, Z + R);           // the curve's centre
  const curveAt = (phi, out = new THREE.Vector3()) => out.set(CURVE_C.x + R * Math.sin(phi), 0, CURVE_C.z - R * Math.cos(phi));
  const curveWall = { n: 2, curved: true, color: EMERALD };   // plain fabric: the light shading round the bend shows the curve
  for (let i = 0; i < 2; i++) {
    const phi = (i + 0.5) * Math.PI / 4;                       // the middle of this frame, round the curve
    const tangent = new THREE.Vector3(Math.cos(phi), 0, Math.sin(phi)), outward = new THREE.Vector3(Math.sin(phi), 0, -Math.cos(phi));
    panels.push({
      wall: curveWall, wi: 2, i, along0: (4 + i) * W, centre: curveAt(phi), curved: true,
      // local frame: x along the curve at its middle, z into the stand (towards the curve's centre)
      quat: new THREE.Quaternion().setFromAxisAngle(new THREE.Vector3(0, 1, 0), -phi),
      spread: tangent.multiplyScalar((i - 0.5) * 0.62).add(outward.multiplyScalar(0.45)),
    });
  }
  // a slab bent round the curve, in a curved panel's local frame (the curve's centre at local (0, 0, R)):
  // a0-a1 along the frame line (metres of arc), y0-y1 up, d0-d1 across it (+ = outwards). uv(s, v, front) for the faces.
  function arcSlab(a0, a1, y0, y1, d0, d1, uv, segs = 24) {
    const pos = [], uvs = [], idx = [];
    const P = (a, y, d) => { const al = a / R, r = R + d; return [r * Math.sin(al), y, R - r * Math.cos(al)]; };
    // one face: a grid over (u, v) in 0-1, wound so it faces `want`
    const face = (at, nu, nv, want, uvOf) => {
      const start = pos.length / 3;
      for (let j = 0; j <= nv; j++) for (let i = 0; i <= nu; i++) {
        const u = i / nu, v = j / nv;
        pos.push(...at(u, v)); uvs.push(...uvOf(u, v));
      }
      const tri = [];
      for (let j = 0; j < nv; j++) for (let i = 0; i < nu; i++) {
        const a = start + j * (nu + 1) + i, b = a + 1, c = a + nu + 1, d = c + 1;
        tri.push(a, b, d, a, d, c);
      }
      // check the winding against the wanted direction at the face's middle, flip if needed
      const g = (k) => new THREE.Vector3(pos[3 * k], pos[3 * k + 1], pos[3 * k + 2]);
      const m = Math.floor(tri.length / 6 / 2) * 6;
      const n = new THREE.Vector3().crossVectors(g(tri[m + 1]).sub(g(tri[m])), g(tri[m + 2]).sub(g(tri[m])));
      const mid = g(tri[m]);
      if (n.dot(want(mid)) < 0) for (let k = 0; k < tri.length; k += 3) [tri[k + 1], tri[k + 2]] = [tri[k + 2], tri[k + 1]];
      idx.push(...tri);
    };
    const L = (a, b, t) => a + (b - a) * t;
    const inward = (q) => new THREE.Vector3(-q.x, 0, R - q.z).normalize();
    face((u, v) => P(L(a0, a1, u), L(y0, y1, v), d0), segs, 1, inward, (u, v) => uv(u, v, true));                       // front (inside)
    face((u, v) => P(L(a0, a1, u), L(y0, y1, v), d1), segs, 1, (q) => inward(q).negate(), (u, v) => uv(u, v, false));  // back
    face((u, v) => P(L(a0, a1, u), y1, L(d0, d1, v)), segs, 1, () => new THREE.Vector3(0, 1, 0), (u) => uv(u, 1, true));
    face((u, v) => P(L(a0, a1, u), y0, L(d0, d1, v)), segs, 1, () => new THREE.Vector3(0, -1, 0), (u) => uv(u, 0, true));
    const endDir = (a, sgn) => () => new THREE.Vector3(Math.cos(a / R), 0, Math.sin(a / R)).multiplyScalar(sgn);
    face((u, v) => P(a0, L(y0, y1, v), L(d0, d1, u)), 1, 1, endDir(a0, -1), (u, v) => uv(0, v, true));
    face((u, v) => P(a1, L(y0, y1, v), L(d0, d1, u)), 1, 1, endDir(a1, 1), (u, v) => uv(1, v, true));
    const geo = new THREE.BufferGeometry();
    geo.setAttribute("position", new THREE.Float32BufferAttribute(pos, 3));
    geo.setAttribute("uv", new THREE.Float32BufferAttribute(uvs, 2));
    geo.setIndex(idx); geo.computeVertexNormals();
    return geo;
  }

  // frame parts: matte black anodised aluminium, as in the hero
  const frameMat = new THREE.MeshStandardMaterial({ color: 0x2a2b2e, roughness: 0.78, metalness: 0.2, envMapIntensity: 0.45 });
  const partsSrc = await loadModel("modul_parts_1240x2480");
  const partDefs = partsSrc.children.filter((c) => c.isMesh).map((c) => ({
    geometry: c.geometry, home: c.position.clone(), role: c.name.split("_")[1],   // upright | rail | bracket
  }));
  const kit = new THREE.Group();
  scene.add(kit);
  const CRATE = { x: 0.62, z: 0.27 };
  const crate = new THREE.Group();
  {
    const ply = new THREE.MeshStandardMaterial({ color: 0xb08a5c, roughness: 0.8, envMapIntensity: 0.4 });
    const box = (w, h, d, x, y, z) => { const m = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), ply); m.position.set(x, y, z); m.castShadow = m.receiveShadow = true; crate.add(m); };
    const cw = 0.76, cd = 0.64, ch = 0.16, th = 0.015;
    box(cw, th, cd, 0, th / 2, 0);
    box(cw, ch, th, 0, ch / 2, -cd / 2); box(cw, ch, th, 0, ch / 2, cd / 2);
    box(th, ch, cd, -cw / 2, ch / 2, 0); box(th, ch, cd, cw / 2, ch / 2, 0);
  }
  crate.position.set(CRATE.x, 0, CRATE.z);
  scene.add(crate);

  // ---------- the Design step: a laptop open on the Modul Designer, on a small walnut table beside the kit ----------
  // The camera starts close on its screen, then pulls back to the kit as Print and prep begins; the table sinks away
  // and comes back for the next loop. The screen shows the Designer with this very stand in it: the Designer's panels
  // (img/designer-ui.webp, a capture with a clear background) over a render of the finished stand, made once at load.
  const lapCanvas = document.createElement("canvas");
  lapCanvas.width = 2560; lapCanvas.height = 1600;
  const uiReady = new Promise((res) => { const im = new Image(); im.onload = () => res(im); im.onerror = () => res(null); im.src = "img/designer-ui.webp"; });
  // the Designer's backdrop, its panels, and (once rendered) the stand between them
  function paintScreen(ui, stand) {
    const g = lapCanvas.getContext("2d"), W = lapCanvas.width, H = lapCanvas.height;
    g.save(); g.translate(W * 0.55, H * 0.55); g.scale(W * 0.8, H * 0.7);
    const gr = g.createRadialGradient(0, 0, 0, 0, 0, 1);
    [[0, "#5a5a60"], [0.45, "#3e3e43"], [0.8, "#232326"], [1, "#18181a"]].forEach(([o, c]) => gr.addColorStop(o, c));
    g.fillStyle = gr; g.fillRect(-2, -2, 4, 4); g.restore();
    if (stand) g.drawImage(stand, 0, 0, W, H);
    if (ui) g.drawImage(ui, 0, 0, W, H);
  }
  uiReady.then((ui) => { paintScreen(ui, null); lapTex && (lapTex.needsUpdate = true); });
  let lapTex = null;
  const LAP = { x: 2.35, z: 1.45 };   // front right of the kit: pulling back, it leaves the frame away from the words
  const desk = new THREE.Group(), lid = new THREE.Group();
  const lapScreen = new THREE.Vector3(), lapNormal = new THREE.Vector3();
  {
    const walnut = new THREE.MeshStandardMaterial({ color: 0x6e4a32, roughness: 0.5 });
    const steel = new THREE.MeshStandardMaterial({ color: 0x1c1c1e, roughness: 0.45, metalness: 0.6 });
    const alu = new THREE.MeshStandardMaterial({ color: 0x45464b, roughness: 0.32, metalness: 0.7 });
    const add = (geo, mat, x, y, z, parent = desk) => { const m = new THREE.Mesh(geo, mat); m.position.set(x, y, z); m.castShadow = m.receiveShadow = true; parent.add(m); return m; };
    const TW = 0.78, TD = 0.5, TH = 0.72;
    add(new RoundedBoxGeometry(TW, 0.03, TD, 3, 0.006), walnut, 0, TH - 0.015, 0);
    for (const sx of [-1, 1]) for (const sz of [-1, 1]) add(new THREE.BoxGeometry(0.025, TH - 0.03, 0.025), steel, sx * (TW / 2 - 0.05), (TH - 0.03) / 2, sz * (TD / 2 - 0.05));
    // the laptop, in detail: a rounded aluminium body, a keyboard of separate keys in its well, trackpad, speaker
    // grilles, hinge and feet; the lid has a glass bezel with a camera, and a glossy screen showing the Designer
    const LW = 0.304, LD = 0.215, LB = 0.0115, LH = 0.197;
    const lap = new THREE.Group(); lap.position.set(0, TH + 0.0015, 0.02); desk.add(lap);
    alu.color.set(0x8e9095); alu.roughness = 0.34; alu.metalness = 0.85;
    const black = new THREE.MeshStandardMaterial({ color: 0x0c0c0e, roughness: 0.55 });
    const keyMat = new THREE.MeshStandardMaterial({ color: 0x111113, roughness: 0.62 });
    const rrect = (w, h, r) => {   // a flat rounded rectangle, for the trackpad, keyboard well and bezel
      const sh = new THREE.Shape(), x = -w / 2, y = -h / 2;
      sh.moveTo(x + r, y); sh.lineTo(x + w - r, y); sh.quadraticCurveTo(x + w, y, x + w, y + r); sh.lineTo(x + w, y + h - r);
      sh.quadraticCurveTo(x + w, y + h, x + w - r, y + h); sh.lineTo(x + r, y + h); sh.quadraticCurveTo(x, y + h, x, y + h - r);
      sh.lineTo(x, y + r); sh.quadraticCurveTo(x, y, x + r, y);
      return new THREE.ShapeGeometry(sh, 6);
    };
    const flat = (geo, mat, x, y, z, parent) => { const m = new THREE.Mesh(geo, mat); m.rotation.x = -Math.PI / 2; m.position.set(x, y, z); m.receiveShadow = true; parent.add(m); return m; };
    // body
    add(new RoundedBoxGeometry(LW, LB, LD, 4, 0.0052), alu, 0, LB / 2, 0, lap);
    for (const fx of [-1, 1]) for (const fz of [-1, 1]) add(new THREE.CylinderGeometry(0.0045, 0.0045, 0.0015, 16), black, fx * (LW / 2 - 0.02), -0.0007, fz * (LD / 2 - 0.02), lap);
    // keyboard: a dark well and 6 rows of keys (function row half height, then 5 full rows), all instanced
    const KW = 0.262, u = KW / 15, gap = 0.0021, kz0 = -LD / 2 + 0.017;
    const rows = [
      { d: 0.55, keys: [1.5, 1, 1, 1, 1, 1, 1, 1, 1, 1, 1, 1, 1, 1.5] },
      { d: 1, keys: [1, 1, 1, 1, 1, 1, 1, 1, 1, 1, 1, 1, 1, 2] },
      { d: 1, keys: [1.5, 1, 1, 1, 1, 1, 1, 1, 1, 1, 1, 1, 1, 1.5] },
      { d: 1, keys: [1.75, 1, 1, 1, 1, 1, 1, 1, 1, 1, 1, 1, 2.25] },
      { d: 1, keys: [2.25, 1, 1, 1, 1, 1, 1, 1, 1, 1, 1, 2.75] },
      { d: 1, keys: [1, 1, 1, 1.25, 5.5, 1.25, 1, 1, 1, 1] },
    ];
    const KD = rows.reduce((a, r) => a + r.d * u, 0);
    flat(rrect(KW + 0.006, KD + 0.005, 0.004), black, 0, LB + 0.0002, kz0 + KD / 2, lap);
    const nKeys = rows.reduce((a, r) => a + r.keys.length, 0);
    const keys = new THREE.InstancedMesh(new RoundedBoxGeometry(1, 1, 1, 2, 0.14), keyMat, nKeys);
    const km = new THREE.Matrix4(), kq = new THREE.Quaternion(), ks = new THREE.Vector3(), kp = new THREE.Vector3();
    let ki = 0, kz = kz0;
    rows.forEach((r) => {
      let kx = -KW / 2;
      r.keys.forEach((wu) => {
        ks.set(wu * u - gap, 0.0011, r.d * u - gap);
        kp.set(kx + (wu * u) / 2, LB + 0.0008, kz + (r.d * u) / 2);
        keys.setMatrixAt(ki++, km.compose(kp, kq, ks));
        kx += wu * u;
      });
      kz += r.d * u;
    });
    keys.castShadow = keys.receiveShadow = true;
    lap.add(keys);
    // trackpad, a touch darker and smoother than the deck
    flat(rrect(0.124, 0.077, 0.006), new THREE.MeshStandardMaterial({ color: 0x7d7f84, roughness: 0.22, metalness: 0.6 }), 0, LB + 0.00025, LD / 2 - 0.0475, lap);
    // speaker grilles either side of the keys: rows of tiny holes
    const grille = (() => {
      const c = document.createElement("canvas"); c.width = 64; c.height = 512; const g = c.getContext("2d");
      for (let yy = 6; yy < 512; yy += 9) for (let xx = 6; xx < 64; xx += 9) { g.fillStyle = "#000"; g.beginPath(); g.arc(xx + ((yy / 9) % 2) * 4, yy, 2.1, 0, Math.PI * 2); g.fill(); }
      const tx = new THREE.CanvasTexture(c); tx.anisotropy = 8; return tx;
    })();
    for (const sx of [-1, 1]) flat(new THREE.PlaneGeometry(0.014, KD), new THREE.MeshStandardMaterial({ color: 0x000000, alphaMap: grille, transparent: true, roughness: 0.6, depthWrite: false }), sx * (KW / 2 + 0.0135), LB + 0.0003, kz0 + KD / 2, lap);
    // hinge
    const hinge = add(new THREE.CylinderGeometry(0.0042, 0.0042, LW * 0.82, 20), new THREE.MeshStandardMaterial({ color: 0x2a2b2e, roughness: 0.4, metalness: 0.7 }), 0, LB - 0.0005, -LD / 2 + 0.002, lap);
    hinge.rotation.z = Math.PI / 2;
    // the lid on its hinge at the back edge
    lid.position.set(0, LB, -LD / 2 + 0.002); lap.add(lid);
    add(new RoundedBoxGeometry(LW, LH, 0.0048, 4, 0.0022), alu, 0, LH / 2, -0.0026, lid);
    const glass = new THREE.MeshPhysicalMaterial({ color: 0x050506, roughness: 0.08, clearcoat: 1, clearcoatRoughness: 0.05 });
    const bezel = new THREE.Mesh(rrect(LW - 0.0035, LH - 0.0035, 0.009), glass); bezel.position.set(0, LH / 2, 0.0001); lid.add(bezel);
    const cam = new THREE.Mesh(new THREE.CircleGeometry(0.0013, 20), new THREE.MeshStandardMaterial({ color: 0x1c1d24, roughness: 0.2, metalness: 0.4 }));
    cam.position.set(0, LH - 0.0062, 0.0003); lid.add(cam);
    const tex = new THREE.CanvasTexture(lapCanvas);
    tex.colorSpace = THREE.SRGBColorSpace; tex.anisotropy = renderer.capabilities.getMaxAnisotropy();
    const SW = 0.2864, SH = SW / 1.6;
    const screen = new THREE.Mesh(new THREE.PlaneGeometry(SW, SH), new THREE.MeshBasicMaterial({ map: tex, toneMapped: false }));
    screen.position.set(0, LH / 2 - 0.0012, 0.0003); lid.add(screen);
    // a faint reflection across the glass: only the shine is added, so the picture stays true
    const shine = new THREE.Mesh(new THREE.PlaneGeometry(LW - 0.004, LH - 0.004), new THREE.MeshStandardMaterial({ color: 0x000000, roughness: 0.07, metalness: 0,
      blending: THREE.AdditiveBlending, transparent: true, depthWrite: false, envMapIntensity: 0.7 }));
    shine.position.set(0, LH / 2, 0.0006); lid.add(shine);
    screen.name = "lapScreen"; lapTex = tex;
  }
  desk.position.set(LAP.x, 0, LAP.z);
  desk.rotation.y = Math.atan2(1.3 - LAP.x, 3.1 - LAP.z);   // facing the flat pack's camera
  scene.add(desk);
  const LID_OPEN = -0.33, LID_SHUT = Math.PI / 2;   // radians: open about 110 degrees, or shut flat on the keyboard
  const parts = [];
  const counts = { upright: 0, rail: 0, bracket: 0 };
  const flatUpright = new THREE.Quaternion().setFromAxisAngle(new THREE.Vector3(0, 0, 1), Math.PI / 2);
  const flatBracket = new THREE.Quaternion().setFromAxisAngle(new THREE.Vector3(1, 0, 0), -Math.PI / 2);
  // the curved frames' rails, bent to the curve (same 66 x 62 mm profile)
  const curvedRail = arcSlab(-0.554, 0.554, -0.033, 0.033, -0.031, 0.031, () => [0, 0]);
  let curvedRails = 0;
  panels.forEach((p, pi) => partDefs.forEach((d) => {
    let geometry = d.geometry, home = d.home, localQuat = null;
    if (p.curved) {
      // round the curve from the frame's middle: same distance along it as on a straight frame, turned to follow it
      const al = d.home.x / R;
      if (d.role === "rail") geometry = curvedRail;
      else { home = new THREE.Vector3(R * Math.sin(al), d.home.y, R - R * Math.cos(al)); localQuat = new THREE.Quaternion().setFromAxisAngle(new THREE.Vector3(0, 1, 0), -al); }
    }
    const mesh = new THREE.Mesh(geometry, frameMat);
    mesh.castShadow = mesh.receiveShadow = true;
    kit.add(mesh);
    const curvedRail_ = p.curved && d.role === "rail";
    const k = curvedRail_ ? 0 : counts[d.role]++;
    // where it sits in the flat pack: three piles side by side on the floor, read at a glance as a kit.
    // At the back the long uprights, eight across and two high; in front of them the short rails, the
    // same; beside the rails a crate of corner brackets.
    let packPos, packQuat;
    if (d.role === "upright") { packPos = new THREE.Vector3(-0.25, 0.033 + Math.floor(k / 8) * 0.066, -0.78 + (k % 8) * 0.072); packQuat = flatUpright; }
    else if (curvedRail_) { packPos = new THREE.Vector3(-0.87, 0.033 + (curvedRails++) * 0.066, 0.66); packQuat = new THREE.Quaternion(); }   // bent rails: a stack of their own beside the straight ones
    else if (d.role === "rail") { packPos = new THREE.Vector3(-0.87, 0.033 + Math.floor(k / 8) * 0.066, 0.02 + (k % 8) * 0.072); packQuat = new THREE.Quaternion(); }
    else { packPos = new THREE.Vector3(CRATE.x - 0.255 + (k % 4) * 0.17, 0.045 + Math.floor(k / 16) * 0.062, CRATE.z - 0.21 + (Math.floor(k / 4) % 4) * 0.14); packQuat = flatBracket; }
    const sx = Math.sign(d.home.x) || 1, sy = d.home.y > 1.24 ? 1 : -1;
    const explode = d.role === "upright" ? new THREE.Vector3(sx * 0.13, 0, 0)
      : d.role === "rail" ? new THREE.Vector3(0, sy * 0.13, 0)
      : new THREE.Vector3(sx * 0.13, sy * 0.13, 0.45);   // brackets come in from the front
    parts.push({ mesh, panel: p, pi, role: d.role, home, localQuat, packPos, packQuat, explode, order: k });
  }));

  // baseplates: one at every joint, a square one at each corner. They grip the frame at its foot and
  // run out behind the wall (local -z), so from the audience's side there is nothing on the floor.
  const plateMat = new THREE.MeshStandardMaterial({ color: 0x55575c, roughness: 0.5, metalness: 0.6, envMapIntensity: 0.6 });
  const plateGeo = mergeGeometries([
    new THREE.BoxGeometry(0.14, 0.012, 0.5).translate(0, 0.006, -0.23),
    new THREE.CylinderGeometry(0.018, 0.018, 0.03, 16).translate(-0.035, 0.027, 0),
    new THREE.CylinderGeometry(0.018, 0.018, 0.03, 16).translate(0.035, 0.027, 0),
  ]);
  const cornerGeo = mergeGeometries([
    new THREE.BoxGeometry(0.44, 0.012, 0.44).translate(-0.2, 0.006, -0.2),
    new THREE.CylinderGeometry(0.018, 0.018, 0.03, 16).translate(0.0, 0.027, 0.0),
  ]);
  const plates = [];
  const addPlate = (geo, x, z, rotY) => {
    const m = new THREE.Mesh(geo, plateMat);
    m.position.set(x, 0, z); m.rotation.y = rotY;
    m.castShadow = m.receiveShadow = true; m.visible = false;
    scene.add(m);
    // they slide in from behind the wall
    plates.push({ mesh: m, home: m.position.clone(), order: plates.length, out: new THREE.Vector3(0, 0, -1).applyAxisAngle(new THREE.Vector3(0, 1, 0), rotY) });
  };
  addPlate(cornerGeo, -2.48 + 0.03, Z, 0);
  [-1.24, 0, 1.24].forEach((x) => addPlate(plateGeo, x, Z, 0));
  [Z + D + W, Z + D + 2 * W].forEach((z) => addPlate(plateGeo, -2.48 + D, z, Math.PI / 2));
  // round the curve: where it meets the back wall, at its middle joint and at its end, each square to the curve
  [0, Math.PI / 4, Math.PI / 2].forEach((phi) => { const q = curveAt(phi); addPlate(plateGeo, q.x, q.z, -phi); });

  // skins: the artwork runs across each wall's joins, as in the hero
  const skinSrc = await loadModel("modul_skin_1240x2480");
  const skinGeo = skinSrc.getObjectByProperty("isMesh", true).geometry;
  // skins can be cut to almost any shape: the front panel of the left return gets an arched doorway
  const archGeo = (await loadModel("modul_skin_arch_1240x2480")).getObjectByProperty("isMesh", true).geometry;
  const isArch = (p) => p.wi === 1 && p.i === 0;
  // how a flat skin carries the print (checked against the model): across the front left to right, top to bottom;
  // the back is the same print seen from behind, so mirrored. The curved wall and the arched windows use the same.
  const skinUV = (u, v, front) => [front ? u : 1 - u, 1 - v];
  const curvedSkinGeo = arcSlab(-W / 2, W / 2, 0, 2.48, -0.032, 0.032, skinUV, 32);
  // arched windows: the two outer panels of the back wall, a window cut in each (lit inside, a plant on the sill)
  const WIN = { w: 0.5, sill: 0.95, h: 1.05 };
  const archPath = (path, grow = 0) => {
    const r = WIN.w / 2 + grow, y0 = WIN.sill - grow, top = WIN.sill + WIN.h + grow;
    path.moveTo(-r, y0); path.lineTo(r, y0); path.lineTo(r, top - r); path.absarc(0, top - r, r, 0, Math.PI, false); path.lineTo(-r, y0);
    return path;
  };
  const windowGeo = (() => {
    const shape = new THREE.Shape([new THREE.Vector2(-W / 2, 0), new THREE.Vector2(W / 2, 0), new THREE.Vector2(W / 2, 2.48), new THREE.Vector2(-W / 2, 2.48)]);
    shape.holes.push(archPath(new THREE.Path()));
    const g = new THREE.ExtrudeGeometry(shape, { depth: 0.064, bevelEnabled: false, curveSegments: 40 }).translate(0, 0, -0.032);
    const P = g.attributes.position, U = g.attributes.uv;
    for (let i = 0; i < P.count; i++) U.setXY(i, ...skinUV((P.getX(i) + W / 2) / W, P.getY(i) / 2.48, P.getZ(i) > 0));
    return wrapEdges(g);
  })();
  const isWindow = (p) => p.wi === 0 && (p.i === 0 || p.i === 3);
  const skinShape = (p) => (p.curved ? curvedSkinGeo : isArch(p) ? archGeo : isWindow(p) ? windowGeo : skinGeo);
  const artCache = {};
  const skins = await Promise.all(panels.map(async (p) => {
    const w = p.wall;
    if (w.color) {
      // plain fabric: one flat colour with a soft sheen
      const mat = new THREE.MeshStandardMaterial({ color: w.color, emissive: w.color, emissiveIntensity: 0.14, roughness: 0.86, envMapIntensity: 0.35, transparent: true, opacity: 0 });
      const m = new THREE.Mesh(skinShape(p), mat);
      m.castShadow = m.receiveShadow = true; m.visible = false;
      m.quaternion.copy(p.quat);
      scene.add(m);
      return { mesh: m, panel: p, front: new THREE.Vector3(0, 0, 1).applyQuaternion(p.quat) };
    }
    const base = await (artCache[w.art] ||= loadTex(w.art));
    const tex = base.clone();
    const span = w.tile || 2.13;
    tex.wrapS = THREE.MirroredRepeatWrapping;
    if (w.tile) tex.wrapS = tex.wrapT = THREE.RepeatWrapping;
    tex.repeat.set(W / span, w.tile ? 2.48 / w.tile : 1);
    tex.offset.set(p.along0 / span, 0);
    tex.needsUpdate = true;
    const mat = new THREE.MeshStandardMaterial({ map: tex, emissiveMap: tex, emissive: 0xffffff, emissiveIntensity: w.tile ? 0.16 : 0.36,
      roughness: 0.82, envMapIntensity: 0.35, transparent: true, opacity: 0 });
    const m = new THREE.Mesh(skinShape(p), mat);
    m.castShadow = m.receiveShadow = true; m.visible = false;
    m.quaternion.copy(p.quat);
    scene.add(m);
    // the side of the frame facing into the stand: skins press in from there
    return { mesh: m, panel: p, front: new THREE.Vector3(0, 0, 1).applyQuaternion(p.quat) };
  }));

  // ---------- add-ons: a screen, wall shelving, a counter and a plant ----------
  const FINISH = {
    M_BlackMetal: { color: 0x18181a, roughness: 0.4, metalness: 0.7 },
    M_Chrome: { color: 0xdedede, roughness: 0.16, metalness: 1 },
    M_Rope: { color: 0x7a1622, roughness: 0.85 },
    M_Modul_White: { color: 0xeeeeea, roughness: 0.6 },
    M_LightWood: { color: 0x6e4a32, roughness: 0.5 },   // walnut, like the props
    potted_plant_04: { color: 0x5a7a40, roughness: 0.6 },
  };
  const textured = new Set(["wooden_display_shelves_01"]);
  async function dress(obj) {
    const meshes = [];
    obj.traverse((m) => { if (m.isMesh) { meshes.push(m); m.castShadow = m.receiveShadow = true; } });
    await Promise.all(meshes.map(async (m) => {
      const name = m.material.name;
      const mat = m.material = m.material.clone();
      mat.transmission = 0;
      if (textured.has(name) && m.geometry.attributes.uv) {
        const [map, normalMap, arm] = await Promise.all([loadTex(`textures/${name}_diff.webp`), loadTex(`textures/${name}_nor.webp`, false), loadTex(`textures/${name}_arm.webp`, false)]);
        Object.assign(mat, { map, normalMap, roughnessMap: arm, metalnessMap: arm, aoMap: arm, roughness: 1, metalness: 1, envMapIntensity: 0.7 });
        mat.color.set(0xffffff);
      } else if (FINISH[name]) {
        const f = FINISH[name];
        mat.map = null; mat.color.set(f.color); mat.roughness = f.roughness; mat.metalness = f.metalness || 0;
        mat.emissive?.set(0x000000);
      }
      mat.needsUpdate = true;
    }));
    return obj;
  }
  // models carry their own offsets from the Blender scene: sit each one on the floor, centred on its footprint
  async function prop(name, { x, y = 0, z, rotY = 0, from }) {
    const obj = await dress((await loadModel(name)).clone(true));
    const box = new THREE.Box3().setFromObject(obj);
    const c = box.getCenter(new THREE.Vector3());
    obj.position.sub(new THREE.Vector3(c.x, box.min.y, c.z));
    const holder = new THREE.Group();
    holder.add(obj);
    holder.rotation.y = rotY;
    holder.position.set(x, y, z);
    holder.visible = false;
    scene.add(holder);
    return { holder, home: holder.position.clone(), from: from || new THREE.Vector3(0, 0, 0.8), size: box.getSize(new THREE.Vector3()) };
  }
  // a big screen centred on the back wall, its face flush with the skin
  const TV_X = 0, TV_Y = 0.95, TV_S = 1.3;
  // floating timber shelves up the full height of the left wall's inner panel, dressed like an office:
  // books, plants, ceramics, storage boxes and a framed print
  async function wallShelves() {
    const wallX = -2.48 + 2 * D, zc = Z + D + W / 2, depth = 0.26, len = 1.12;
    const group = new THREE.Group();
    const add = (mesh) => { mesh.castShadow = mesh.receiveShadow = true; group.add(mesh); return mesh; };
    const wood = new THREE.MeshStandardMaterial({ color: 0x6e4a32, roughness: 0.5, envMapIntensity: 0.6 });   // walnut shelves
    const mat = (color, roughness = 0.6, metalness = 0) => new THREE.MeshStandardMaterial({ color, roughness, metalness, envMapIntensity: 0.5 });
    const bookColours = [0x2c3e50, 0xb8a27a, 0x7d2e2e, 0xe8e2d4, 0x3f5a46, 0x1d1d1f, 0xc46a3a, 0x8a8f96];
    const ceramics = [0xeeeae2, 0x2a2a2c, 0xc9b9a0];
    let seed = 7;
    const rand = () => ((seed = (seed * 16807) % 2147483647) / 2147483647);
    const pick = (list) => list[Math.floor(rand() * list.length)];
    const plantSrc = await loadModel("F_potted_plant_04");
    const plantObj = await dress(plantSrc.clone(true));
    const pBox = new THREE.Box3().setFromObject(plantObj), pC = pBox.getCenter(new THREE.Vector3());
    plantObj.position.sub(new THREE.Vector3(pC.x, pBox.min.y, pC.z));
    // local frame: x out from the wall, y up, z along the wall
    const items = {
      books(z, y) {
        let at = z;
        const n = 4 + Math.floor(rand() * 4);
        for (let i = 0; i < n; i++) {
          const t = 0.028 + rand() * 0.022, h = 0.19 + rand() * 0.08;
          const b = add(new THREE.Mesh(new THREE.BoxGeometry(0.17, h, t), mat(pick(bookColours), 0.75)));
          b.position.set(0.1, y + h / 2, at + t / 2); at += t + 0.002;
        }
        // the last one leans on its neighbour
        const h = 0.22, lean = add(new THREE.Mesh(new THREE.BoxGeometry(0.17, h, 0.03), mat(pick(bookColours), 0.75)));
        lean.position.set(0.1, y + h / 2 - 0.01, at + 0.06); lean.rotation.x = -0.32;
        return at + 0.12 - z;
      },
      plant(z, y) {
        const p = plantObj.clone(true); p.scale.setScalar(1.25 + rand() * 0.4);
        p.position.set(0.12, y, z + 0.1); group.add(p);
        return 0.2;
      },
      vase(z, y) {
        const h = 0.14 + rand() * 0.12, r = 0.045 + rand() * 0.02;
        const pts = [[0, 0], [r * 0.8, 0], [r, h * 0.35], [r * 0.85, h * 0.8], [r * 0.45, h * 0.92], [r * 0.5, h]].map(([a, b]) => new THREE.Vector2(a, b));
        const v = add(new THREE.Mesh(new THREE.LatheGeometry(pts, 28), mat(pick(ceramics), 0.4)));
        v.position.set(0.12, y, z + r + 0.02);
        return r * 2 + 0.06;
      },
      boxes(z, y) {
        const c = pick([0x1f1f21, 0xd8d2c4, 0x6b5a48]);
        const a = add(new THREE.Mesh(new THREE.BoxGeometry(0.2, 0.15, 0.24), mat(c, 0.8)));
        a.position.set(0.11, y + 0.075, z + 0.12);
        const b = add(new THREE.Mesh(new THREE.BoxGeometry(0.17, 0.09, 0.2), mat(c, 0.8)));
        b.position.set(0.11, y + 0.195, z + 0.12);
        return 0.3;
      },
      frame(z, y) {
        const f = add(new THREE.Mesh(new THREE.BoxGeometry(0.02, 0.3, 0.24), mat(0x1a1a1b, 0.5)));
        f.position.set(0.035, y + 0.15, z + 0.12); f.rotation.z = 0.1;
        const art = add(new THREE.Mesh(new THREE.PlaneGeometry(0.19, 0.25), mat(pick([0xd9c7a5, 0x8fa7a0, 0xc98f6b]), 0.9)));
        art.rotation.y = Math.PI / 2; art.position.set(0.047, y + 0.155, z + 0.12); art.rotation.z = 0; art.rotateOnWorldAxis(new THREE.Vector3(0, 0, 1), 0.1);
        return 0.28;
      },
      bookend(z, y) {
        const s = add(new THREE.Mesh(new THREE.SphereGeometry(0.05, 20, 14), mat(0xb08d57, 0.25, 0.9)));
        s.position.set(0.12, y + 0.05, z + 0.06);
        return 0.13;
      },
    };
    // each shelf gets its own mix, laid out along its length
    const rows = [
      ["books", "plant", "vase", "boxes"],
      ["frame", "vase", "books", "bookend"],
      ["plant", "boxes", "books", "vase"],
      ["books", "bookend", "plant", "frame"],
      ["vase", "books", "plant"],
    ];
    const levels = [0.36, 0.76, 1.16, 1.56, 1.96];
    levels.forEach((y, i) => {
      const plank = add(new THREE.Mesh(new THREE.BoxGeometry(depth, 0.03, len), wood));
      plank.position.set(depth / 2, y - 0.015, 0);
      let z = -len / 2 + 0.03;
      for (const kind of rows[i]) {
        if (z > len / 2 - 0.2) break;
        z += items[kind](z, y) + 0.04 + rand() * 0.05;
      }
    });
    group.position.set(wallX, 0, zc);
    group.visible = false;
    scene.add(group);
    return { holder: group, home: group.position.clone(), from: new THREE.Vector3(0.9, 0, 0), keepSize: true };
  }
  const tv = await prop("C_WallTV", { x: TV_X, y: TV_Y, z: Z + D - 0.012, from: new THREE.Vector3(0, 0, 0.7) });
  tv.base = TV_S;
  // the opening: a cut line traced on the skin, then the cut-out pushed through to leave a dark hole
  const holeW = tv.size.x * TV_S, holeH = tv.size.y * TV_S;
  const holeMat = new THREE.MeshBasicMaterial({ color: 0x050506, transparent: true, opacity: 0 });
  const hole = new THREE.Mesh(new THREE.PlaneGeometry(holeW, holeH), holeMat);
  hole.position.set(TV_X, TV_Y + holeH / 2, Z + D + 0.003);
  const cutMat = new THREE.LineBasicMaterial({ color: new THREE.Color(1.8, 1.8, 1.7), toneMapped: false, transparent: true, opacity: 0 });
  const cut = new THREE.LineLoop(new THREE.BufferGeometry().setFromPoints([[-1, -1], [1, -1], [1, 1], [-1, 1]].map(([a, b]) => new THREE.Vector3(a * holeW / 2, b * holeH / 2, 0.002))), cutMat);
  hole.add(cut);
  // the piece of skin that comes out
  const plugMat = new THREE.MeshStandardMaterial({ color: 0x1e2c1d, roughness: 0.85, transparent: true, opacity: 0 });
  const plug = new THREE.Mesh(new THREE.PlaneGeometry(holeW, holeH), plugMat);
  hole.add(plug);
  hole.visible = false;
  scene.add(hole);
  // the screen shows the wordmark on a soft gradient
  const screenCanvas = Object.assign(document.createElement("canvas"), { width: 1024, height: 576 });
  const sctx = screenCanvas.getContext("2d");
  const grad = sctx.createLinearGradient(0, 0, 1024, 576);
  grad.addColorStop(0, "#1b1d24"); grad.addColorStop(1, "#3b2328");
  sctx.fillStyle = grad; sctx.fillRect(0, 0, 1024, 576);
  const screenTex = new THREE.CanvasTexture(screenCanvas);
  screenTex.colorSpace = THREE.SRGBColorSpace;
  const logoImg = new Image();
  logoImg.onload = () => { const w = 520, h = w * (logoImg.height / logoImg.width || 0.12); sctx.drawImage(logoImg, 512 - w / 2, 288 - h / 2, w, h); screenTex.needsUpdate = true; };
  logoImg.src = "logo/White-Wordmark1.svg";
  tv.holder.traverse((m) => {
    if (m.isMesh && m.material.name === "M_Screen") {
      // the screen is a thin box with box UVs: project fresh ones straight onto its face
      const g = m.geometry = m.geometry.clone();
      g.computeBoundingBox();
      const { min, max } = g.boundingBox, pos = g.attributes.position;
      const uv = new Float32Array(pos.count * 2);
      for (let i = 0; i < pos.count; i++) { uv[i * 2] = (pos.getX(i) - min.x) / (max.x - min.x); uv[i * 2 + 1] = (pos.getY(i) - min.y) / (max.y - min.y); }
      g.setAttribute("uv", new THREE.BufferAttribute(uv, 2));
      m.material = new THREE.MeshBasicMaterial({ map: screenTex, toneMapped: false });
    }
  });
  const shelves = await wallShelves();
  // the counter stands inside the curve, square to it at its middle (set in a little more, so its ends clear the bend)
  const CPHI = 1.0, cIn = new THREE.Vector3(-Math.sin(CPHI), 0, Math.cos(CPHI)), cAlong = new THREE.Vector3(Math.cos(CPHI), 0, Math.sin(CPHI));
  const cAt = curveAt(CPHI).addScaledVector(cIn, D + 0.36 + 0.32), pAt = cAt.clone().addScaledVector(cAlong, -0.45);
  const counter = await prop("C_Counter", { x: cAt.x, z: cAt.z, rotY: Math.PI - CPHI, from: cIn.clone().multiplyScalar(0.9) });
  const plant = await prop("F_potted_plant_04", { x: pAt.x, y: 1.05, z: pAt.z, from: new THREE.Vector3(0, 0.6, 0) });
  if (new URLSearchParams(location.search).has("debug")) {
    // how close the counter's corners come to the curved wall's inside face (should stay positive)
    counter.holder.updateMatrixWorld(true);
    const b = new THREE.Box3().setFromObject(counter.holder.children[0]), corners = [];
    counter.holder.visible = true;
    counter.holder.children[0].traverse((m) => { if (m.isMesh) { const g = m.geometry.attributes.position; for (let i = 0; i < g.count; i += 7) corners.push(new THREE.Vector3().fromBufferAttribute(g, i).applyMatrix4(m.matrixWorld)); } });
    counter.holder.visible = false;
    window.__counterGap = Math.min(...corners.filter((q) => q.x > 2.48).map((q) => (R - 0.032) - Math.hypot(q.x - CURVE_C.x, q.z - CURVE_C.z)));
  }
  // the arched windows: a lit niche behind each (it slides in from behind the wall), a strip of light round the
  // opening and a plant on the sill, as in the planter-arch build
  const plantSrc = await loadModel("F_potted_plant_04");
  const nicheMat = new THREE.MeshStandardMaterial({ color: 0xf2ebe0, emissive: 0xffe3c0, emissiveIntensity: 0.5, roughness: 0.9, envMapIntensity: 0.3 });
  // (drawn just in front of the skin; the offset keeps the two from flickering into each other at a distance)
  const glowMat = new THREE.MeshBasicMaterial({ color: 0xfff0da, polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -4 });
  const niches = await Promise.all([0, 3].map(async (i) => {
    const g = new THREE.Group(), deep = 0.3;
    // the lining sits 3 mm inside the cut in the skin, so it alone forms the opening's edge (the two in the same place flickered)
    const liner = new THREE.Shape(); archPath(liner, 0.02); liner.holes.push(archPath(new THREE.Path(), -0.003));
    const tube = new THREE.Mesh(new THREE.ExtrudeGeometry(liner, { depth: deep + 0.028, bevelEnabled: false, curveSegments: 40 }).translate(0, 0, -deep), nicheMat);
    const back = new THREE.Mesh(new THREE.ShapeGeometry(archPath(new THREE.Shape(), 0.01), 40).translate(0, 0, -deep + 0.002), nicheMat);
    const ringShape = new THREE.Shape(); archPath(ringShape, 0.03); ringShape.holes.push(archPath(new THREE.Path(), -0.003));   // right up to the lining's edge
    const ring = new THREE.Mesh(new THREE.ShapeGeometry(ringShape, 40).translate(0, 0, 0.038), glowMat);
    const plantObj = await dress(plantSrc.clone(true));
    const box = new THREE.Box3().setFromObject(plantObj), c = box.getCenter(new THREE.Vector3()), size = box.getSize(new THREE.Vector3());
    plantObj.position.sub(new THREE.Vector3(c.x, box.min.y, c.z));
    const pot = new THREE.Group(); pot.add(plantObj); pot.scale.setScalar(0.55 / size.y);
    pot.position.set(0, WIN.sill, -deep / 2);
    tube.receiveShadow = back.receiveShadow = true;
    g.add(tube, back, ring, pot);
    g.position.set(-2.48 + W * (i + 0.5), 0, Z);
    g.visible = false;
    scene.add(g);
    return { holder: g, home: g.position.clone(), from: new THREE.Vector3(0, 0, -0.6), keepSize: true };
  }));
  // when each add-on arrives, as a share of the stage: the hole is cut first (0-0.3), then the screen goes in
  tv.at = 0.3; shelves.at = 0.45; counter.at = 0.55; plant.at = 0.62; niches[0].at = 0.5; niches[1].at = 0.58;
  const addOns = [tv, shelves, counter, plant, ...niches];

  // museum rope barriers for the opening
  const ropes = await Promise.all([-1.0, 1.0].map((x) => prop("C_Stanchions", { x, z: Z + 3.0, from: new THREE.Vector3(0, 0, 0.6) })));

  // ---------- visitors: still photo cut-outs, softened like the people in an architectural render ----------
  // Each person is a pre-blurred PNG in img/people/. Any file that is missing gets a soft grey
  // silhouette instead, so the scene still works without the photos.
  const PEOPLE = [
    // file, x, z, height in metres, "walk" or "stand" and mirror (used for the silhouettes; the photos have them baked in)
    ["person-1.png", -0.95, Z + 4.3, 1.74, "walk", false],
    ["person-2.png", -0.6, Z + 2.15, 1.66, "stand", false],
    ["person-3.png", 0.3, Z + 2.3, 1.70, "stand", true],
    ["person-4.png", 1.6, Z + 3.9, 1.72, "walk", true],
  ];
  const loadImage = (src) => new Promise((res) => { const im = new Image(); im.onload = () => res(im); im.onerror = () => res(null); im.src = src; });
  function silhouette() {
    const c = Object.assign(document.createElement("canvas"), { width: 200, height: 560 }), x = c.getContext("2d");
    x.fillStyle = "#9a9a9e";
    x.beginPath(); x.arc(100, 48, 30, 0, Math.PI * 2); x.fill();
    x.beginPath(); x.roundRect(54, 86, 92, 220, 38); x.fill();
    x.beginPath(); x.roundRect(30, 96, 26, 190, 13); x.roundRect(144, 96, 26, 190, 13); x.fill();
    x.beginPath(); x.roundRect(62, 280, 34, 280, 14); x.roundRect(104, 280, 34, 280, 14); x.fill();
    return c;
  }
  // blur at load time: a soft focus for people standing still, a sideways smear for people walking
  function soften(img, mode, mirror) {
    const h = 512, w = Math.round(img.width * h / img.height), pad = mode === "walk" ? 64 : 18;
    const c = Object.assign(document.createElement("canvas"), { width: w + pad * 2, height: h + 12 }), x = c.getContext("2d");
    if (mirror) { x.translate(c.width, 0); x.scale(-1, 1); }
    if (mode === "walk") { x.filter = "blur(2px)"; x.globalAlpha = 0.17; for (let i = -5; i <= 5; i++) x.drawImage(img, pad + i * 6, 6, w, h); }
    else { x.filter = "blur(2.5px)"; x.globalAlpha = 0.92; x.drawImage(img, pad, 6, w, h); }
    return { canvas: c, scale: 1 / h };   // metres per pixel, before the person's height
  }
  const shadowTex = (() => {
    const c = Object.assign(document.createElement("canvas"), { width: 128, height: 64 }), x = c.getContext("2d");
    const g = x.createRadialGradient(64, 32, 0, 64, 32, 64);
    g.addColorStop(0, "rgba(0,0,0,.7)"); g.addColorStop(1, "rgba(0,0,0,0)");
    x.setTransform(1, 0, 0, 0.5, 0, 16); x.fillStyle = g; x.fillRect(0, 0, 128, 128);
    return new THREE.CanvasTexture(c);
  })();
  const people = await Promise.all(PEOPLE.map(async ([file, x, z, height, mode, mirror]) => {
    // the photos in img/people/ come already blurred, mirrored and padded (see img/people/README.md);
    // only the stand-in silhouette is softened here
    const photo = await loadImage(`img/people/${file}`);
    const { canvas: c, scale } = photo ? { canvas: photo, scale: 1 / 512 } : soften(silhouette(), mode, mirror);
    const tex = new THREE.CanvasTexture(c);
    tex.colorSpace = THREE.SRGBColorSpace;
    const w = c.width * scale * height, h = c.height * scale * height;
    const mat = new THREE.MeshBasicMaterial({ map: tex, color: new THREE.Color(1.3, 1.28, 1.25), toneMapped: false,   // a touch over white: lifts the photos out of the dim gallery
      transparent: true, depthWrite: false, opacity: 0 });
    const card = new THREE.Mesh(new THREE.PlaneGeometry(w, h).translate(0, h / 2 - 6 * scale * height, 0), mat);
    const shadow = new THREE.Mesh(new THREE.PlaneGeometry(mode === "walk" ? 1.1 : 0.7, 0.35).rotateX(-Math.PI / 2),
      new THREE.MeshBasicMaterial({ map: shadowTex, transparent: true, depthWrite: false, opacity: 0 }));
    shadow.position.y = 0.004;
    const holder = new THREE.Group();
    holder.add(card, shadow);
    holder.position.set(x, 0, z);
    holder.visible = false;
    scene.add(holder);
    return { holder, card, shadow };
  }));

  // ---------- camera: one framing per stop, eased between ----------
  const SHOTS = [
    [[1.3, 2.9, 3.1], [-0.3, 0.05, -0.15]],   // 0 the flat pack, from above so the three piles read
    [[1.0, 3.0, 9.4], [0.4, 1.4, -0.7]],      // 1 straight sections, each frame floating apart: front-on, the whole stand in view
    [[-2.3, 2.3, 6.6], [-0.2, 1.35, -1.0]],   // 2 corners lock (back far enough that the near wall stays clear of the words)
    [[-3.9, 3.9, -7.5], [-0.2, 0.55, -1.2]],  // 3 round the back, from above: the baseplates sit behind the walls, one under every joint
    [[2.9, 1.7, 4.9], [-0.8, 1.2, -0.7]],     // 4 skins, from the right so the arched doorway faces us (kept clear of the words)
    [[1.9, 1.6, 5.7], [-0.85, 1.15, -0.8]],   // 5 add-ons: from the right, facing the shelf wall and the screen (kept clear of the words)
    [[-2.4, 1.7, 7.0], [0.4, 1.1, -0.5]],     // 6 the gallery, from the front left: the curved wall sweeps round towards us
  ].map(([p, t]) => [new THREE.Vector3(...p), new THREE.Vector3(...t)]);
  const camTgt = new THREE.Vector3(), sph = new THREE.Spherical(), sphA = new THREE.Spherical(), sphB = new THREE.Spherical();

  let w = 0, h = 0, portrait = false;
  function resize() {
    const r = pin.getBoundingClientRect();
    if (r.width === w && r.height === h) return;
    w = r.width; h = r.height; portrait = w < 900;
    renderer.setSize(w, h, false);
    camera.aspect = w / h;
    camera.updateProjectionMatrix();
    fits = null;   // re-fit every shot to the new screen
  }

  // ---------- framing: every shot fits the whole stand into the space the words leave free ----------
  // Each shot keeps its angle; its distance and a sideways/vertical slide of the picture are worked out from the
  // stand itself: the flat pack for the first shot, the finished stand for the rest, plus the visitors at the end.
  const cornersOf = (obj, out) => {
    obj.updateMatrixWorld(true);
    const b = new THREE.Box3().setFromObject(obj);
    if (b.isEmpty()) return;
    for (let i = 0; i < 8; i++) out.push(new THREE.Vector3(i & 1 ? b.max.x : b.min.x, i & 2 ? b.max.y : b.min.y, i & 4 ? b.max.z : b.min.z));
  };
  let shotPts = null, fits = null, measuring = false;
  function measure() {
    // the pieces as they stand at the end of each stage (in stages 1-2 the frames float apart, wider than the finished stand)
    const keep = t;
    measuring = true;   // pose() places the pieces but leaves the camera alone while measuring
    shotPts = SHOTS.map((_, k) => {
      t = k; pose(0);
      const pts = [];
      parts.forEach((p) => cornersOf(p.mesh, pts));
      if (k < 3) cornersOf(crate, pts);
      if (k >= 3) plates.forEach((pl) => cornersOf(pl.mesh, pts));
      if (k >= 4) skins.forEach((q) => cornersOf(q.mesh, pts));
      if (k >= 5) addOns.forEach((o) => cornersOf(o.holder, pts));
      if (k >= 6) { ropes.forEach((r) => cornersOf(r.holder, pts)); people.forEach((q) => cornersOf(q.holder, pts)); }
      return pts;
    });
    t = keep; measuring = false;
  }
  // the free part of the screen, in NDC: right of the words on wide screens, above them on phones; below the header bar
  function freeArea() {
    const box = pin.getBoundingClientRect();
    const words = [...section.querySelectorAll(".what-copy > *")].map((e) => e.getBoundingClientRect()).filter((b) => b.width);
    const top = 1 - 2 * (88 / h);
    if (!portrait) {
      const right = Math.max(...words.map((b) => b.right)) - box.left + 40;
      return { x0: -1 + 2 * right / w, x1: 0.97, y0: -0.92, y1: top };
    }
    const above = Math.min(...words.map((b) => b.top)) - box.top - 12;
    // phones: the stand is wide and the screen narrow, so fitting it whole left it a thin strip; let its ends run off
    return { x0: -0.96 * PHONE_SPILL, x1: 0.96 * PHONE_SPILL, y0: 1 - 2 * above / h, y1: top };
  }
  function fitShots() {
    const area = freeArea(), sx = (area.x1 - area.x0) / 2, sy = (area.y1 - area.y0) / 2;
    camera.clearViewOffset();
    const fitView = (pts, dir) => {
      const centre = new THREE.Box3().setFromPoints(pts).getCenter(new THREE.Vector3()), v = new THREE.Vector3();
      const spread = (d) => {
        camera.position.copy(centre).addScaledVector(dir, d); camera.lookAt(centre); camera.updateMatrixWorld();
        let x0 = Infinity, x1 = -Infinity, y0 = Infinity, y1 = -Infinity;
        for (const q of pts) { v.copy(q).project(camera); x0 = Math.min(x0, v.x); x1 = Math.max(x1, v.x); y0 = Math.min(y0, v.y); y1 = Math.max(y1, v.y); }
        return { x0, x1, y0, y1 };
      };
      let lo = 1, hi = 60;
      for (let k = 0; k < 26; k++) {
        const mid = (lo + hi) / 2, q = spread(mid);
        if ((q.x1 - q.x0) / 2 <= sx * 0.94 && (q.y1 - q.y0) / 2 <= sy * 0.94) hi = mid; else lo = mid;
      }
      const q = spread(hi);
      return { centre, dir, dist: hi, dx: (area.x0 + area.x1) / 2 - (q.x0 + q.x1) / 2, dy: (area.y0 + area.y1) / 2 - (q.y0 + q.y1) / 2 };
    };
    fits = SHOTS.map(([pos, aim], i) => fitView(shotPts[i], new THREE.Vector3().subVectors(pos, aim).normalize()));
    // halfway through each move: the view from between the two angles must hold both stages' pieces,
    // so the camera eases out a little mid-move instead of cutting the stand off
    mids = fits.slice(0, -1).map((A, i) => {
      const B = fits[i + 1], a = new THREE.Spherical().setFromVector3(A.dir), b = new THREE.Spherical().setFromVector3(B.dir);
      let dT = b.theta - a.theta; dT -= Math.round(dT / (2 * Math.PI)) * 2 * Math.PI;
      const dir = new THREE.Vector3().setFromSpherical(new THREE.Spherical(1, (a.phi + b.phi) / 2, a.theta + dT / 2));
      return fitView([...shotPts[i], ...shotPts[i + 1]], dir);
    });
  }
  let mids = null, pathKeys = null, pathFor = null;
  // per-shot values for the camera path; the angle round the stand is unwrapped so it never spins the long way
  function path() {
    if (pathFor === fits) return pathKeys;
    const K = { cx: [], cy: [], cz: [], dist: [], phi: [], theta: [], dx: [], dy: [] }, sp = new THREE.Spherical();
    fits.forEach((F, i) => {
      sp.setFromVector3(F.dir);
      let th = sp.theta;
      if (i) { const prev = K.theta[i - 1]; th -= Math.round((th - prev) / (2 * Math.PI)) * 2 * Math.PI; }
      K.cx.push(F.centre.x); K.cy.push(F.centre.y); K.cz.push(F.centre.z);
      K.dist.push(F.dist); K.phi.push(sp.phi); K.theta.push(th); K.dx.push(F.dx); K.dy.push(F.dy);
    });
    pathFor = fits; return (pathKeys = K);
  }
  // a cardinal spline at half tension: smooth through each shot without swinging wide of it
  const catmull = (p0, p1, p2, p3, f) => {
    const f2 = f * f, f3 = f2 * f, m1 = 0.25 * (p2 - p0), m2 = 0.25 * (p3 - p1);
    return (2 * f3 - 3 * f2 + 1) * p1 + (f3 - 2 * f2 + f) * m1 + (-2 * f3 + 3 * f2) * p2 + (f3 - f2) * m2;
  };

  // ---------- timeline: plays on its own ----------
  // one continuous move: the build slows as it reaches each stage (to SLOW of full pace) and picks up again between them,
  // never stopping until the finished gallery, which holds, fades out, and the build starts again
  const SPEED = 0.62, SLOW = 0.32, HOLD_END = 3, FADE = 0.4;   // stages per second at full pace, seconds
  const HOLD_START = 6.5;                                        // the Design step: in to the laptop, a look at the screen, back out to the kit
  const PREP_HOLD = 3;                                           // and rests once the sections stand, for Print and prep
  const PACK = 1.7, PACK_SLOW = 0.55, PACK_HOLD = 0.6;           // pack-out: quicker, easing less at each stage
  const DESIGN_IN = 1.5;                                         // by here the table is up, the lid open and the camera on the screen
  let phase = "build", wait = DESIGN_IN, rest = 0;               // build | pack; wait = seconds into Design (starts on the laptop); rest = at stage 1
  let t = 0, goal = 0, held = 0, fading = 0, last = performance.now(), visible = false, playing = false, ratio = 0;   // playing: most of the section is on screen and not covered
  let frozen = false;   // ?debug: __modulBuild.seek() holds the build on one stage
  // hovering a step in the list: jump there (a quick fade hides the cut) and stay on it until the mouse leaves
  // hoverStep: the step the mouse chose, held at the end of its part until 2 s after the mouse leaves (releaseIn).
  // A quick sweep over the list fades the picture out and keeps it dark until the mouse settles on one step.
  let hoverStep = null, jumpTo = null, jumpAt = 0, releaseIn = null;
  const SETTLE = 0.25, RELEASE = 2;              // seconds on one step before it plays; wait after leaving
  const atEnd = (k) => k === 0 ? phase === "build" && t === 0 && wait >= DESIGN_PIN : k === 1 ? phase === "build" && t === 1
    : k === 2 ? phase === "build" && t === LAST : phase === "pack" && t === 0;
  const DESIGN_PIN = HOLD_START - 1.7;            // the Design hold stops while still close in on the laptop
  const jump = (k) => {
    phase = k === 3 ? "pack" : "build"; held = 0;
    wait = k === 0 ? DESIGN_IN : HOLD_START; rest = k >= 2 ? PREP_HOLD : 0;   // Design: straight onto the laptop, open and close in
    t = k === 3 ? LAST : k === 2 ? 3 : 0; goal = Math.round(t);   // Install: from where the skins start going on
  };
  function advance(dt) {
    if (reduceMotion) { t = goal = LAST; return; }
    if (frozen || !playing) return;               // waits on step one until it's properly in view
    if (fading) {                                   // fade out, restart from the kit, fade back in
      fading += dt;
      if (fading >= FADE && jumpTo !== null) {
        if (performance.now() - jumpAt < SETTLE * 1000) { fading = FADE; canvas.style.opacity = "0"; return; }   // still moving: stay dark
        jump(jumpTo); jumpTo = null;
      }
      canvas.style.transition = "none";            // the page's own fade-in transition would lag behind
      canvas.style.opacity = String(Math.min(1, Math.abs(1 - fading / FADE)));
      if (fading >= 2 * FADE) { fading = 0; canvas.style.opacity = canvas.style.transition = ""; }
      return;
    }
    if (hoverStep !== null && releaseIn !== null && atEnd(hoverStep)) {   // let go: 2 s at the end of the step, then on to the next
      releaseIn -= dt;
      if (releaseIn <= 0) {
        const k = hoverStep; hoverStep = releaseIn = null;
        if (k === 1) rest = PREP_HOLD; else if (k === 2) held = HOLD_END; else if (k === 3) held = PACK_HOLD;   // the 2 s was its rest
      }
    }
    const k = Math.sin(Math.PI * (t % 1)) ** 2;     // 0 at each stage, 1 halfway between
    if (phase === "build") {
      if (t === 0 && wait < HOLD_START) { if (hoverStep !== 0 || wait < DESIGN_PIN) wait += dt; return; }
      if (t === 1 && rest < PREP_HOLD) { if (hoverStep !== 1) rest += dt; return; }   // the sections stand: Print and prep stays lit a while
      if (t < LAST) {
        const next = Math.min(LAST, t + SPEED * (SLOW + (1 - SLOW) * k) * dt);
        t = t < 1 && next >= 1 && rest < PREP_HOLD ? 1 : next;   // land exactly on stage 1 for the rest
        goal = Math.min(LAST, Math.round(t)); held = 0;
        return;
      }
      goal = LAST; if (hoverStep !== 2) held += dt;
      if (held >= HOLD_END) { phase = "pack"; held = 0; }
      return;
    }
    // pack-out: the build runs back to the flat pack, then starts again
    if (t > 0) {
      t = Math.max(0, t - SPEED * PACK * (PACK_SLOW + (1 - PACK_SLOW) * k) * dt);
      goal = Math.max(0, Math.round(t));
      return;
    }
    if (hoverStep !== 3) held += dt;
    if (held >= PACK_HOLD) { phase = "build"; held = 0; wait = 0; rest = 0; }
  }
  // which step the list shows: design (the kit waiting), print and prep (the kit lifting), install, pack-out
  const stepNow = () => reduceMotion ? 2 : phase === "pack" ? 3 : t === 0 && wait < HOLD_START ? 0 : t < 1 || (t === 1 && rest < PREP_HOLD) ? 1 : 2;
  const tmpM = new THREE.Matrix4(), tmpQ = new THREE.Quaternion(), v1 = new THREE.Vector3(), v2 = new THREE.Vector3(), up = new THREE.Vector3(0, 1, 0);

  function placeLaptop() {
    const design = phase === "build" && t === 0 && !reduceMotion;
    const s = design ? wait : HOLD_START;
    const rise = design ? ease(win(s, 0, 0.8)) : 0;
    const sink = phase === "build" ? 1 - ease(win(t, 0, 0.25)) : 0;   // as Print and prep starts, the table goes down
    const k = design ? rise : sink;
    desk.visible = k > 0.001 && !reduceMotion;
    desk.position.y = -0.95 * (1 - k);
    const open = design ? ease(win(s, 0.2, 0.7)) * (1 - ease(win(s, HOLD_START - 1.1, 0.9))) : 0;
    lid.rotation.x = THREE.MathUtils.lerp(LID_SHUT, LID_OPEN, open);
    desk.updateMatrixWorld(true);
    const scr = desk.getObjectByName("lapScreen");
    scr.getWorldPosition(lapScreen);
    lapNormal.set(0, 0, 1).applyQuaternion(scr.getWorldQuaternion(tmpQ));
    if (!design) return 0;
    return win(s, 0.3, 1.2) * (1 - win(s, HOLD_START - 1.7, 1.7));
  }
  function pose(time) {
    const s1 = clamp01(t), s2 = clamp01(t - 1), s3 = clamp01(t - 2), s4 = clamp01(t - 3), s5 = clamp01(t - 4), ex = ease(t - 5);

    // frames float, spread apart, until they come down onto the baseplates
    const settle = ease(win(s3, 0.35, 0.65));
    panels.forEach((p) => {
      p.pos = (p.pos || new THREE.Vector3()).copy(p.centre).addScaledVector(p.spread, 1 - settle);
      p.pos.y += 0.38 * (1 - settle);
      p.matrix = (p.matrix || new THREE.Matrix4()).compose(p.pos, p.quat, new THREE.Vector3(1, 1, 1));
    });
    parts.forEach((part) => {
      const { mesh, panel, role } = part;
      // 1: uprights and rails lift out of the pack into place, a little apart; 2: brackets push in and close them up
      const lift = role === "bracket" ? 0 : easeOut(win(s1, (part.pi / panels.length) * 0.45 + (role === "rail" ? 0.08 : 0), 0.5));
      const brk = role === "bracket" ? win(s2, (part.pi / panels.length) * 0.4 + (part.order % 4) * 0.02, 0.45) : 0;
      const close = ease(win(s2, 0.35 + (part.pi / panels.length) * 0.3, 0.35));
      // local position inside the frame
      v1.copy(part.home).addScaledVector(part.explode, 1 - close);
      if (role === "bracket") {
        // brackets arrive in front of their corner, then slide back into it as the frame closes
        v1.copy(part.home).add(v2.set(part.explode.x * (1 - close), part.explode.y * (1 - close), part.explode.z * (1 - ease(win(brk, 0.55, 0.45)))));
      }
      v1.applyMatrix4(panel.matrix);
      const k = role === "bracket" ? easeOut(win(brk, 0, 0.6)) : lift;
      mesh.position.lerpVectors(part.packPos, v1, k);
      mesh.position.y += Math.sin(Math.PI * k) * (role === "bracket" ? 0.35 : 0.6);
      tmpQ.copy(panel.quat); if (part.localQuat) tmpQ.multiply(part.localQuat);
      mesh.quaternion.slerpQuaternions(part.packQuat, tmpQ, k);
    });

    // the bracket crate sinks away once it's empty
    const crateGone = ease(win(s3, 0, 0.3));
    crate.visible = crateGone < 1;
    crate.scale.set(1, Math.max(0.001, 1 - crateGone), 1);

    // 3: baseplates slide in from behind the walls, under each joint
    plates.forEach((pl) => {
      const k = win(s3, pl.order * 0.035, 0.4);
      pl.mesh.visible = k > 0;
      pl.mesh.position.copy(pl.home).addScaledVector(pl.out, (1 - easeOut(k)) * 1.4);
      pl.mesh.scale.setScalar(Math.max(0.001, easeBack(k)));
    });

    // 4: skins come in face-on and press into the front of each frame: the rubber tabs round
    // the edge of the print push into the slots in the frame, so it ends flush with no gaps
    skins.forEach((s, i) => {
      const k = win(s4, i * 0.07, 0.5);
      s.mesh.visible = k > 0;
      s.mesh.material.opacity = ease(k * 2.5);
      s.mesh.material.transparent = k < 1;
      s.mesh.material.depthWrite = k >= 1;
      const travel = 1 - easeOut(win(k, 0, 0.8));          // glide in, stopping just proud of the frame
      const press = 1 - ease(win(k, 0.8, 0.2));             // then the last push home
      s.mesh.position.copy(s.panel.pos).addScaledVector(s.front, travel * 1.1 + press * 0.05);
    });

    // 5: add-ons go up. First the opening for the screen: a cut line traces round, the piece of skin
    // pops out towards us and drops away, leaving the hole the screen then slides into, flush.
    const trace = win(s5, 0, 0.12), pop = win(s5, 0.12, 0.18);
    hole.visible = s5 > 0;
    cutMat.opacity = ease(trace) * (1 - ease(win(s5, 0.2, 0.1)));
    holeMat.opacity = ease(win(s5, 0.1, 0.06));
    plugMat.opacity = pop > 0 ? 1 - ease(win(pop, 0.5, 0.5)) : 0;
    plug.visible = pop > 0 && pop < 1;
    plug.position.set(0, -easeOut(win(pop, 0.35, 0.65)) * 0.5, 0.004 + easeOut(pop) * 0.35);
    plug.rotation.x = -ease(win(pop, 0.35, 0.65)) * 0.9;
    addOns.forEach((a) => {
      const k = win(s5, a.at, 0.38);
      a.holder.visible = k > 0;
      a.holder.position.copy(a.home).addScaledVector(a.from, 1 - easeOut(k));
      // the screen keeps its size and slides straight in; the rest grow slightly as they arrive
      a.holder.scale.setScalar(a === tv ? TV_S : a.keepSize ? 1 : Math.max(0.001, 0.7 + 0.3 * easeOut(k)));
    });

    // 6: doors open: the studio light drops, gallery spots come up, people pass through
    ropes.forEach((r, i) => {
      const k = win(ex, 0.1 + i * 0.1, 0.4);
      r.holder.visible = k > 0;
      r.holder.position.copy(r.home).addScaledVector(r.from, 1 - easeOut(k));
    });
    hemi.intensity = 0.55 - 0.4 * ex;
    key.intensity = 2.2 - 1.6 * ex;
    rim.intensity = 0.6 - 0.3 * ex;
    spots.forEach((s) => (s.intensity = 38 * ex));
    floorMat.opacity = ex; backMat.opacity = ex;
    floor.visible = backdrop.visible = ex > 0.001;
    // visitors fade in once the room is lit, each card turned to face the camera
    people.forEach((p, i) => {
      const k = ease(win(ex, 0.35 + i * 0.06, 0.4));
      p.holder.visible = k > 0;
      p.card.material.opacity = 0.95 * k;
      p.shadow.material.opacity = 0.5 * k;
    });

    // camera between the two nearest shots, with a slow drift so the build always reads as 3D
    const a = Math.min(LAST - 1, Math.floor(t)), f = clamp01(t - a);
    // swing round the target rather than cutting straight across, so moving between the front and
    // the back of the stand never passes the camera through a wall
    if (measuring) return;
    if (!shotPts) measure();
    if (!fits) fitShots();
    const A = fits[a], B = fits[a + 1], M = mids[a], bulge = Math.sin(Math.PI * f);
    // a smooth path through all the shots (Catmull-Rom), plus whatever the halfway view needs on top
    const lerp = THREE.MathUtils.lerp, K = path(), i0 = Math.max(0, a - 1), i3 = Math.min(LAST, a + 2);
    const cr = (key) => catmull(K[key][i0], K[key][a], K[key][a + 1], K[key][i3], f);
    camTgt.set(cr("cx"), cr("cy"), cr("cz")).add(v2.lerpVectors(A.centre, B.centre, 0.5).sub(M.centre).multiplyScalar(-bulge));
    sph.set(cr("dist") + Math.max(0, M.dist - lerp(A.dist, B.dist, 0.5)) * bulge, cr("phi"), cr("theta"));
    v1.setFromSpherical(sph);
    if (!reduceMotion) v1.applyAxisAngle(up, Math.sin(time * 0.12) * 0.05);
    camera.position.copy(camTgt).add(v1);
    camera.lookAt(camTgt);
    // slide the picture into the free space (beside the words, or above them on phones)
    const dx = cr("dx") + (M.dx - lerp(A.dx, B.dx, 0.5)) * bulge, dy = cr("dy") + (M.dy - lerp(A.dy, B.dy, 0.5)) * bulge;
    // the Design step: rise, open, push in to the screen, hold, pull back to the kit (see placeLaptop)
    const L = placeLaptop();
    if (L > 0) {
      const area = freeArea(), fw = (area.x1 - area.x0) / 2, fh = (area.y1 - area.y0) / 2, tf = Math.tan(THREE.MathUtils.degToRad(camera.fov / 2));
      const d = Math.max(0.33 / (fw * 0.86 * 2 * tf * camera.aspect), 0.26 / (fh * 0.86 * 2 * tf));
      v2.copy(lapNormal).multiplyScalar(Math.cos(0.3)).addScaledVector(up, Math.sin(0.3)).normalize();
      const lp = v1.copy(lapScreen).addScaledVector(v2, d);
      const e = ease(L);
      camera.position.lerp(lp, e);
      camTgt.lerp(lapScreen, e);
      camera.lookAt(camTgt);
      camera.setViewOffset(w, h, -THREE.MathUtils.lerp(dx, (area.x0 + area.x1) / 2, e) * w / 2, THREE.MathUtils.lerp(dy, (area.y0 + area.y1) / 2, e) * h / 2, w, h);
    }
    people.forEach((p) => { if (p.holder.visible) p.card.rotation.y = Math.atan2(camera.position.x - p.holder.position.x, camera.position.z - p.holder.position.z); });
  }

  // always starts from step one: the clock only runs once half the section is on screen, and the build goes back
  // to the flat kit (Design) whenever the section leaves the screen, so a reload or a return plays it from the top
  const restart = () => {
    phase = "build"; wait = DESIGN_IN; rest = 0; t = goal = 0; held = 0; fading = 0; jumpTo = null; hoverStep = releaseIn = null;   // back on the laptop screen
    canvas.style.opacity = canvas.style.transition = "";
    showStep(0);
  };
  if (!reduceMotion && matchMedia("(hover: hover)").matches) {
    stepEls.forEach((li, i) => li.addEventListener("pointerenter", (e) => {
      if (e.pointerType !== "mouse" || frozen) return;
      hoverStep = i; releaseIn = null;
      const onLaptop = i === 0 && wait >= DESIGN_IN && wait <= DESIGN_PIN;
      if (jumpTo === null && stepNow() === i && (i !== 0 || onLaptop)) return;   // already on it: just hold
      jumpTo = i; jumpAt = performance.now();
      if (!fading) fading = 1e-6;
      else if (fading > FADE) fading = 2 * FADE - fading;   // fading back in: turn round at the same brightness
    }));
    stepEls[0]?.parentElement.addEventListener("pointerleave", () => { if (hoverStep !== null) releaseIn = RELEASE; });
  }
  function frame(now) {
    const dt = Math.min(0.5, (now - last) / 1000); last = now;   // real time, so a slow device still plays at the same pace
    // covered by the next section sliding over it: skip the drawing and go back to step one for next time
    const over = section.nextElementSibling?.getBoundingClientRect().top;
    if (over !== undefined && over <= 0) { if (!frozen && (t || wait !== DESIGN_IN || phase !== "build")) restart(); last = now; if (visible) requestAnimationFrame(frame); return; }
    playing = ratio >= 0.5 && (over === undefined || over > innerHeight / 2);
    adaptQuality(now, () => { renderer.setPixelRatio(Math.min(devicePixelRatio, quality.limit)); w = 0; });   // w = 0: resize() re-sizes
    resize();
    advance(dt);
    showStep(jumpTo ?? stepNow());
    pose(now / 1000);
    renderer.render(scene, camera);
    if (visible) requestAnimationFrame(frame);
  }
  new IntersectionObserver((entries) => {
    const e = entries[entries.length - 1], was = visible;
    visible = e.isIntersecting;
    ratio = e.intersectionRatio;
    if (!visible && was && !frozen) restart();
    if (visible && !was) { last = performance.now(); requestAnimationFrame(frame); }
  }, { threshold: [0, 0.5] }).observe(section);
  try {
    resize();
    const keep = t;
    t = LAST; pose(0); renderer.compile(scene, camera); renderer.render(scene, camera);   // every piece showing: every shader
    t = keep; pose(0); renderer.render(scene, camera);
  } catch (e) { console.warn("How it works: warm-up skipped", e); }
  // the laptop's screen: the finished stand, add-ons up, seen from the Designer's own angle, under its panels
  try {
    const ui = await uiReady;
    const W = lapCanvas.width, H = lapCanvas.height, keepT = t, keepRatio = renderer.getPixelRatio();
    const snapCam = new THREE.PerspectiveCamera(36, W / H, 0.1, 300);
    const aim = new THREE.Vector3(0.85, 0.6, Z + 1.1), yaw = 0.55, pitch = 0.66, dist = 9.6;
    snapCam.position.set(aim.x + Math.sin(yaw) * Math.cos(pitch) * dist, aim.y + Math.sin(pitch) * dist, aim.z + Math.cos(yaw) * Math.cos(pitch) * dist);
    snapCam.lookAt(aim);
    snapCam.setViewOffset(W, H, -W * 0.11, -H * 0.02, W, H);   // the stand sits right of the panels, as in the Designer
    const grid = new THREE.GridHelper(0.62 * 60, 60, 0x3a3a3f, 0x26262a);
    grid.material.transparent = true; grid.material.opacity = 0.7; grid.position.set(0.62 * 0.5, 0.001, Z);
    t = 5; pose(0); desk.visible = false; scene.add(grid);
    renderer.setPixelRatio(1); renderer.setSize(W, H, false);
    renderer.render(scene, snapCam);
    paintScreen(ui, renderer.domElement);   // copied straight off the canvas, before the page shows it
    scene.remove(grid); grid.geometry.dispose(); grid.material.dispose();
    renderer.setPixelRatio(keepRatio); w = 0; resize();
    t = keepT; pose(0); renderer.render(scene, camera);
    if (lapTex) lapTex.needsUpdate = true;
  } catch (e) { console.warn("How it works: laptop screen skipped", e); }
  section.classList.add("ready");
  // ?debug: window.__modulBuild.seek(stage) jumps straight to a stage, for checking shots
  if (new URLSearchParams(location.search).has("debug")) {
    window.__modulBuild = { lapCanvas, get state() { return { phase, wait: +wait.toFixed(2), t: +t.toFixed(2), goal, held, fading, visible }; }, extent(k) { const v = new THREE.Vector3(); let x0 = 9, x1 = -9, y0 = 9, y1 = -9; for (const q of shotPts[k]) { v.copy(q).project(camera); x0 = Math.min(x0, v.x); x1 = Math.max(x1, v.x); y0 = Math.min(y0, v.y); y1 = Math.max(y1, v.y); } return { x0: +x0.toFixed(2), x1: +x1.toFixed(2), y0: +y0.toFixed(2), y1: +y1.toFixed(2) }; }, get fit() { return { area: freeArea(), w, h, fits: fits && fits.map((f) => ({ dist: +f.dist.toFixed(2), dx: +f.dx.toFixed(2), dy: +f.dy.toFixed(2) })), pts: shotPts && shotPts.map((q) => q.length) }; }, seek(v, time = performance.now() / 1000) { phase = "build"; wait = HOLD_START; t = goal = v; held = 0; frozen = true; showStep(Math.round(v)); resize(); pose(time); renderer.render(scene, camera); } };
  }
}
