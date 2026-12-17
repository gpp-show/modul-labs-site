// Hand-built furniture and set dressing for the hero rooms. Everything is made from simple shapes in a
// matched palette (walnut, blackened steel, stone, muted fabrics), so each room reads as a tidy,
// designed space rather than a pile of mismatched scanned props.
// Units are metres. Each prop sits on the floor at its origin and faces +z (towards the visitor).
import * as THREE from "https://cdn.jsdelivr.net/npm/three@0.160.0/+esm";
import { RoundedBoxGeometry } from "https://cdn.jsdelivr.net/npm/three@0.160.0/examples/jsm/geometries/RoundedBoxGeometry.js/+esm";
import { RectAreaLightUniformsLib } from "https://cdn.jsdelivr.net/npm/three@0.160.0/examples/jsm/lights/RectAreaLightUniformsLib.js/+esm";
import { mergeGeometries } from "https://cdn.jsdelivr.net/npm/three@0.160.0/examples/jsm/utils/BufferGeometryUtils.js/+esm";
RectAreaLightUniformsLib.init();

// a long, thin area light: reads as an LED strip (an even line of light), not a spot.
// sits at (x,y,z) and faces toward the point (tx,ty,tz)
function stripLight(p, w, x, y, z, tx, ty, tz, intensity, color = 0xffb877) {
  const l = new THREE.RectAreaLight(color, intensity, w, 0.02);
  l.position.set(x, y, z);
  l.lookAt(tx, ty, tz);
  p.add(l);
  return l;
}

// ---------- materials ----------
const matCache = new Map();
function M(color, roughness = 0.6, metalness = 0, extra = {}) {
  const key = JSON.stringify([color, roughness, metalness, extra]);
  if (!matCache.has(key)) {
    const m = new THREE.MeshStandardMaterial({ color, roughness, metalness, envMapIntensity: 0.6, ...extra });
    if (extra.emissive !== undefined) m.emissive = new THREE.Color(extra.emissive);
    matCache.set(key, m);
  }
  return matCache.get(key);
}
// ---------- surfaces: small textures drawn once in a canvas, shared by every prop ----------
// (greyscale around white, so they shade the material's own colour rather than replace it)
const texCache = new Map();
function canvasTex(key, size, draw, { repeat = 1, color = true } = {}) {
  if (texCache.has(key)) return texCache.get(key);
  const c = document.createElement("canvas"); c.width = c.height = size;
  draw(c.getContext("2d"), size, rng(key.length * 97 + size));
  const t = new THREE.CanvasTexture(c);
  t.wrapS = t.wrapT = THREE.RepeatWrapping; t.repeat.set(repeat, repeat); t.anisotropy = 8;
  if (color) t.colorSpace = THREE.SRGBColorSpace;
  texCache.set(key, t);
  return t;
}
// walnut grain: long wavy streaks with the odd darker figure
const grainTex = () => canvasTex("grain", 512, (x, S, r) => {
  x.fillStyle = "#e4e4e4"; x.fillRect(0, 0, S, S);
  for (let i = 0; i < 170; i++) {
    const y0 = r() * S, amp = 2 + r() * 7, f = 0.004 + r() * 0.01, ph = r() * 6, v = 150 + r() * 95;
    x.strokeStyle = `rgba(${v},${v},${v},${0.18 + r() * 0.35})`; x.lineWidth = 0.6 + r() * 2.2;
    x.beginPath();
    for (let px = -8; px <= S + 8; px += 8) { const py = y0 + Math.sin(px * f + ph) * amp + Math.sin(px * f * 3.1) * amp * 0.25; px < 0 ? x.moveTo(px, py) : x.lineTo(px, py); }
    x.stroke();
  }
});
// woven fabric: a fine crosshatch with slub noise (used as a bump map, so it reads as texture, not pattern)
const weaveTex = () => canvasTex("weave", 256, (x, S, r) => {
  x.fillStyle = "#808080"; x.fillRect(0, 0, S, S);
  for (let i = 0; i < S; i += 4) {
    for (let j = 0; j < S; j += 4) {
      const up = ((i + j) / 4) % 2 === 0, v = 110 + r() * 50 + (up ? 30 : -10);
      x.fillStyle = `rgb(${v},${v},${v})`; x.fillRect(i, j, up ? 4 : 3, up ? 3 : 4);
    }
  }
}, { repeat: 6, color: false });
// brushed metal: fine streaks in one direction, for the roughness
const brushTex = () => canvasTex("brush", 256, (x, S, r) => {
  x.fillStyle = "#7a7a7a"; x.fillRect(0, 0, S, S);
  for (let i = 0; i < 900; i++) { const v = 90 + r() * 90; x.fillStyle = `rgba(${v},${v},${v},.5)`; x.fillRect(r() * S, r() * S, 20 + r() * 120, 1); }
}, { color: false });
// stone: soft cloud plus fine flecks
const speckleTex = () => canvasTex("speckle", 512, (x, S, r) => {
  x.fillStyle = "#f2f2f2"; x.fillRect(0, 0, S, S);
  for (let i = 0; i < 60; i++) { const g2 = x.createRadialGradient(r() * S, r() * S, 0, r() * S, r() * S, 40 + r() * 90); g2.addColorStop(0, "rgba(200,200,200,.18)"); g2.addColorStop(1, "rgba(200,200,200,0)"); x.fillStyle = g2; x.fillRect(0, 0, S, S); }
  for (let i = 0; i < 2600; i++) { const v = 120 + r() * 110; x.fillStyle = `rgba(${v},${v},${v},${0.3 + r() * 0.5})`; x.fillRect(r() * S, r() * S, 1 + r() * 1.6, 1 + r() * 1.6); }
});
const named = new Map();
const once = (key, make) => { if (!named.has(key)) named.set(key, make()); return named.get(key); };
const WOOD = () => once("wood", () => new THREE.MeshStandardMaterial({ color: 0x7c533a, roughness: 0.48, map: grainTex(), bumpMap: grainTex(), bumpScale: 0.6, envMapIntensity: 0.6 }));       // walnut: table tops, shelves, desks, chair legs (the studio's pick over oak)
const WALNUT = () => once("walnut", () => new THREE.MeshStandardMaterial({ color: 0x66432d, roughness: 0.5, map: grainTex(), bumpMap: grainTex(), bumpScale: 0.6, envMapIntensity: 0.6 }));
const STEEL = () => M(0x1c1c1e, 0.42, 0.6);
const BRASS = () => once("brass", () => new THREE.MeshStandardMaterial({ color: 0xb8925a, roughness: 0.32, metalness: 1, roughnessMap: brushTex(), envMapIntensity: 0.8 }));
const STONE = () => once("stone", () => new THREE.MeshStandardMaterial({ color: 0xe2dacd, roughness: 0.4, map: speckleTex(), envMapIntensity: 0.6 }));
// upholstery: a woven bump and a soft sheen at the edges, as real fabric catches the light
const FABRIC = (color) => once("fab" + color, () => {
  const c = new THREE.Color(color);
  return new THREE.MeshPhysicalMaterial({ color, roughness: 0.92, bumpMap: weaveTex(), bumpScale: 0.5, sheen: 0.7, sheenRoughness: 0.75,
    sheenColor: c.clone().lerp(new THREE.Color(0xffffff), 0.45), envMapIntensity: 0.5 });
});
// glazed ceramic, for pots and vases
const CERAMIC = (color) => once("cer" + color, () => new THREE.MeshPhysicalMaterial({ color, roughness: 0.45, clearcoat: 0.6, clearcoatRoughness: 0.25, envMapIntensity: 0.7 }));
const GLOW = (c = 0xfff0d6, i = 1.2) => M(c, 0.4, 0, { emissive: c, emissiveIntensity: i });

// ---------- shape helpers ----------
const g = () => new THREE.Group();
function mesh(geo, mat, x = 0, y = 0, z = 0, parent) {
  const m = new THREE.Mesh(geo, mat);
  m.position.set(x, y, z);
  if (parent) parent.add(m);
  return m;
}
// box by size, positioned by its centre
const box = (p, w, h, d, mat, x, y, z) => mesh(new THREE.BoxGeometry(w, h, d), mat, x, y, z, p);
const rbox = (p, w, h, d, r, mat, x, y, z) => mesh(new RoundedBoxGeometry(w, h, d, 3, Math.min(r, w / 2, h / 2, d / 2)), mat, x, y, z, p);
const cyl = (p, rt, rb, h, mat, x, y, z, seg = 32) => mesh(new THREE.CylinderGeometry(rt, rb, h, seg), mat, x, y, z, p);
const sph = (p, r, mat, x, y, z) => mesh(new THREE.SphereGeometry(r, 24, 16), mat, x, y, z, p);
// a thin rod from a to b
function rod(p, a, b, r, mat) {
  const A = new THREE.Vector3(...a), B = new THREE.Vector3(...b);
  const m = mesh(new THREE.CylinderGeometry(r, r, A.distanceTo(B), 12), mat, 0, 0, 0, p);
  m.position.copy(A).add(B).multiplyScalar(0.5);
  m.quaternion.setFromUnitVectors(new THREE.Vector3(0, 1, 0), B.clone().sub(A).normalize());
  return m;
}
// seeded random, so the styling is the same on every visit
function rng(seed = 1) {
  return () => { seed |= 0; seed = (seed + 0x6d2b79f5) | 0; let t = Math.imul(seed ^ (seed >>> 15), 1 | seed);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; };
}

// ---------- small dressing ----------
const BOOK_COLS = [0xe9e3d6, 0x2b2b2d, 0xb59a74, 0x6f7a63, 0x8c3b2e, 0xcfc4b0, 0x3d4a5c];
function books(p, x, y, z, width, rand, depth = 0.18) {
  let cx = x - width / 2;
  while (cx < x + width / 2 - 0.03) {
    const w = 0.025 + rand() * 0.025, h = 0.19 + rand() * 0.09;
    box(p, w, h, depth, M(BOOK_COLS[(rand() * BOOK_COLS.length) | 0], 0.8), cx + w / 2, y + h / 2, z);
    cx += w + 0.002;
  }
}
function vase(p, x, y, z, rand, tone) {
  const c = tone ?? [0xe8e2d6, 0x2a2a2c, 0xb07a52, 0x9aa38f][(rand() * 4) | 0];
  if (rand() < 0.5) { const r = 0.05 + rand() * 0.03; sph(p, r, M(c, 0.35), x, y + r, z); }
  else { const h = 0.14 + rand() * 0.12; cyl(p, 0.035, 0.05, h, M(c, 0.35), x, y + h / 2, z); }
}
// ---------- plants ----------
// a leaf: a pointed oval, cupped across and arched along its length, with veins in its texture
const leafTex = () => canvasTex("leaf", 256, (x, S) => {
  x.fillStyle = "#cfd9c4"; x.fillRect(0, 0, S, S);
  const gr = x.createLinearGradient(0, 0, S, 0); gr.addColorStop(0, "rgba(255,255,255,.0)"); gr.addColorStop(0.5, "rgba(255,255,255,.35)"); gr.addColorStop(1, "rgba(255,255,255,.0)");
  x.fillStyle = gr; x.fillRect(0, 0, S, S);
  x.strokeStyle = "rgba(235,245,220,.9)"; x.lineWidth = 3; x.beginPath(); x.moveTo(S / 2, S); x.lineTo(S / 2, 0); x.stroke();
  x.lineWidth = 1.4; x.strokeStyle = "rgba(225,238,210,.6)";
  for (let v = 0.12; v < 0.95; v += 0.11) for (const sd of [-1, 1]) { x.beginPath(); x.moveTo(S / 2, S * (1 - v)); x.quadraticCurveTo(S / 2 + sd * S * 0.2, S * (1 - v - 0.05), S / 2 + sd * S * 0.42, S * (1 - v - 0.14)); x.stroke(); }
});
const leafGeoCache = new Map();
function leafGeo(len, wid, arch) {
  const key = [len, wid, arch].map((n) => n.toFixed(3)).join();
  if (leafGeoCache.has(key)) return leafGeoCache.get(key);
  const geo = new THREE.PlaneGeometry(wid, len, 4, 8), pos = geo.attributes.position;
  for (let i = 0; i < pos.count; i++) {
    const u = pos.getX(i) / wid, v = Math.min(1, Math.max(0, pos.getY(i) / len + 0.5));   // u -0.5..0.5 across, v 0..1 base to tip (clamped: float32 can land a hair outside)
    const shape = Math.max(0, Math.sin(Math.PI * Math.min(1, v * 1.08))) ** 0.75;          // pointed oval outline
    pos.setX(i, u * wid * shape);
    pos.setY(i, v * len);
    pos.setZ(i, -Math.abs(u) * wid * 0.35 * shape + Math.sin(v * Math.PI * 0.5) * arch * len);   // cupped, and arching over
  }
  geo.computeVertexNormals();
  leafGeoCache.set(key, geo);
  return geo;
}
const LEAF = (tone) => once("leaf" + tone, () => new THREE.MeshStandardMaterial({ color: tone, roughness: 0.55, map: leafTex(), side: THREE.DoubleSide, envMapIntensity: 0.5 }));
// a plant of n leaves on stems from (0, base, 0), reaching up to about h; returns one merged mesh per leaf tone
// front: leaves only towards the front and sides (+z), for plants that stand against a wall
function foliage(p, x, y, z, { n = 12, h = 0.3, spread = 0.18, len = 0.12, wid = 0.06, seed = 7, droop = 0.6, front = false } = {}) {
  const r = rng(seed), tones = [0x3f6a35, 0x4d7a3f, 0x355d2e], buckets = tones.map(() => []), stems = [];
  const m = new THREE.Matrix4(), q = new THREE.Quaternion(), e = new THREE.Euler(), sc = new THREE.Vector3(1, 1, 1);
  for (let i = 0; i < n; i++) {
    const a = front ? -0.25 + (i / Math.max(1, n - 1)) * (Math.PI + 0.5) + (r() - 0.5) * 0.3 : (i / n) * Math.PI * 2 + r() * 0.6;
    const t = 0.35 + r() * 0.65, rad = spread * (0.25 + 0.75 * t);
    const tip = new THREE.Vector3(Math.cos(a) * rad, h * (0.45 + 0.55 * (1 - t * 0.6)) * (0.8 + r() * 0.3), Math.sin(a) * rad);
    stems.push(tip);
    const L = len * (0.75 + r() * 0.5), W = wid * (0.8 + r() * 0.4);
    e.set(-(0.35 + droop * t + r() * 0.3), -a + Math.PI / 2, (r() - 0.5) * 0.5, "YXZ");
    m.compose(tip, q.setFromEuler(e), sc);
    buckets[i % tones.length].push(leafGeo(L, W, 0.25 + r() * 0.2).clone().applyMatrix4(m));
  }
  const grp = g(); grp.position.set(x, y, z); grp.userData.foliage = true; p.add(grp);
  buckets.forEach((list, k) => { if (list.length) mesh(mergeGeometries(list), LEAF(tones[k]), 0, 0, 0, grp); });
  stems.forEach((tip) => rod(grp, [0, 0, 0], [tip.x * 0.92, tip.y * 0.92, tip.z * 0.92], 0.0035 * (h / 0.3) ** 0.5, M(0x4a5a32, 0.8)));
  return grp;
}
// a clay pot with a rim and soil
function pot(p, x, y, z, r, h, tone = 0xe8e2d6) {
  const mat = CERAMIC(tone);
  const body = mesh(new THREE.LatheGeometry([new THREE.Vector2(0, 0), new THREE.Vector2(r * 0.72, 0), new THREE.Vector2(r * 0.95, h * 0.85), new THREE.Vector2(r, h * 0.86),
    new THREE.Vector2(r, h), new THREE.Vector2(r * 0.9, h), new THREE.Vector2(r * 0.9, h * 0.9)], 32), mat, x, y, z, p);
  body.material.side = THREE.DoubleSide;
  cyl(p, r * 0.9, r * 0.9, 0.004, M(0x2b2219, 0.95), x, y + h * 0.92, z, 24);
  return body;
}
function sprig(p, x, y, z, s = 1) {
  pot(p, x, y, z, 0.06 * s, 0.1 * s);
  foliage(p, x, y + 0.09 * s, z, { n: 11, h: 0.2 * s, spread: 0.08 * s, len: 0.08 * s, wid: 0.045 * s, seed: Math.round((x * 31 + z * 17 + s * 7) * 100), front: true });
}
function bottle(p, x, y, z, c, h = 0.3) {
  const glass = M(c, 0.12, 0, { transparent: true, opacity: 0.85 });
  cyl(p, 0.036, 0.036, h * 0.68, glass, x, y + h * 0.34, z, 20);
  cyl(p, 0.012, 0.03, h * 0.18, glass, x, y + h * 0.77, z, 16);
  cyl(p, 0.013, 0.013, h * 0.1, M(0x1c1c1e, 0.4), x, y + h * 0.91, z, 12);
}

// ---------- furniture ----------
const P = {};

// a woven rug: the weave as a bump, a tonal border band, slightly rounded corners
const rugTex = (round) => canvasTex(round ? "rugR" : "rug", 512, (x, S, r) => {
  x.fillStyle = "#f4f4f4"; x.fillRect(0, 0, S, S);
  for (let i = 0; i < 5000; i++) { const v = 200 + r() * 55; x.fillStyle = `rgba(${v},${v},${v},.5)`; x.fillRect(r() * S, r() * S, 2 + r() * 3, 1); }
  x.strokeStyle = "rgba(150,150,150,.55)"; x.lineWidth = S * 0.025;
  if (round) { x.beginPath(); x.arc(S / 2, S / 2, S * 0.43, 0, Math.PI * 2); x.stroke(); }
  else x.strokeRect(S * 0.06, S * 0.06, S * 0.88, S * 0.88);
});
P.rug = ({ w = 2.4, d = 1.6, color = 0xc4b49c, round = false }) => {
  const p = g();
  const mat = once("rug" + color + round, () => new THREE.MeshStandardMaterial({ color, roughness: 0.97, map: rugTex(round), bumpMap: weaveTex(), bumpScale: 0.8, envMapIntensity: 0.4 }));
  if (round) cyl(p, w / 2, w / 2, 0.012, mat, 0, 0.006, 0, 64);   // the cap takes the texture as a disc, so the border runs round the edge
  else rbox(p, w, 0.012, d, 0.006, mat, 0, 0.006, 0);
  return p;
};

P.tableRect = ({ w = 2.2, d = 0.95, h = 0.74 }) => {
  const p = g();
  rbox(p, w, 0.04, d, 0.012, WOOD(), 0, h - 0.02, 0);
  // sled legs: a slim steel frame at each end
  for (const sx of [-1, 1]) {
    const x = sx * (w / 2 - 0.14);
    box(p, 0.03, h - 0.04, 0.03, STEEL(), x, (h - 0.04) / 2, d / 2 - 0.1);
    box(p, 0.03, h - 0.04, 0.03, STEEL(), x, (h - 0.04) / 2, -d / 2 + 0.1);
    box(p, 0.03, 0.03, d - 0.17, STEEL(), x, 0.015, 0);
    box(p, 0.03, 0.03, d - 0.17, STEEL(), x, h - 0.055, 0);
  }
  return p;
};

P.tableRound = ({ r = 0.5, h = 0.74, top = "wood" }) => {
  const p = g();
  cyl(p, r, r, 0.035, top === "stone" ? STONE() : WOOD(), 0, h - 0.018, 0, 48);
  cyl(p, 0.04, 0.04, h - 0.05, STEEL(), 0, (h - 0.05) / 2 + 0.02, 0);
  cyl(p, 0.26, 0.28, 0.025, STEEL(), 0, 0.012, 0, 40);
  return p;
};

P.chair = ({ color = 0x8a7a66 }) => {
  const p = g(), fab = FABRIC(color);
  rbox(p, 0.46, 0.06, 0.44, 0.025, fab, 0, 0.47, 0.01);
  const back = rbox(p, 0.44, 0.3, 0.05, 0.025, fab, 0, 0.78, -0.2);
  back.rotation.x = -0.12;
  for (const [x, z] of [[-0.19, 0.18], [0.19, 0.18], [-0.19, -0.17], [0.19, -0.17]]) cyl(p, 0.013, 0.011, 0.45, WOOD(), x, 0.225, z, 12);
  rod(p, [-0.19, 0.44, -0.17], [-0.19, 0.66, -0.2], 0.012, WOOD());
  rod(p, [0.19, 0.44, -0.17], [0.19, 0.66, -0.2], 0.012, WOOD());
  return p;
};

P.stool = ({ h = 0.78, color = 0x2b2b2d }) => {
  const p = g();
  rbox(p, 0.38, 0.05, 0.38, 0.024, FABRIC(color), 0, h - 0.025, 0);   // a padded seat
  cyl(p, 0.17, 0.17, 0.012, STEEL(), 0, h - 0.056, 0, 32);
  for (let i = 0; i < 4; i++) {
    const a = Math.PI / 4 + (i * Math.PI) / 2;
    rod(p, [Math.cos(a) * 0.13, h - 0.05, Math.sin(a) * 0.13], [Math.cos(a) * 0.2, 0, Math.sin(a) * 0.2], 0.012, BRASS());
  }
  const ring = mesh(new THREE.TorusGeometry(0.165, 0.008, 8, 40), BRASS(), 0, h * 0.36, 0, p);
  ring.rotation.x = Math.PI / 2;
  return p;
};

function upholstered(p, w, color, arms = true) {
  const fab = FABRIC(color), d = 0.88;
  rbox(p, w, 0.22, d, 0.04, fab, 0, 0.19, 0);
  const n = Math.max(1, Math.round((w - 0.36) / 0.7)), cw = (w - (arms ? 0.36 : 0.04)) / n;
  for (let i = 0; i < n; i++) rbox(p, cw - 0.01, 0.13, d - 0.24, 0.05, fab, -((n - 1) * cw) / 2 + i * cw, 0.365, 0.08);
  rbox(p, w, 0.46, 0.22, 0.06, fab, 0, 0.53, -d / 2 + 0.11);
  if (arms) for (const s of [-1, 1]) rbox(p, 0.18, 0.5, d, 0.06, fab, s * (w / 2 - 0.09), 0.33, 0);
  for (const [x, z] of [[-w / 2 + 0.08, d / 2 - 0.08], [w / 2 - 0.08, d / 2 - 0.08], [-w / 2 + 0.08, -d / 2 + 0.08], [w / 2 - 0.08, -d / 2 + 0.08]])
    cyl(p, 0.022, 0.016, 0.08, WALNUT(), x, 0.04, z, 16);
  // throw cushions against the back, leaning a little
  const pillows = w > 1.2 ? [[-w / 2 + 0.42, 0.18], [w / 2 - 0.42, -0.14]] : [[0, 0.1]];
  const tones = [0x6f7a63, 0xb59a74, 0x8c3b2e];
  pillows.forEach(([x, rz], i) => {
    const c = rbox(p, 0.42, 0.42, 0.13, 0.065, FABRIC(tones[(i + Math.round(w * 10)) % 3]), x, 0.6, -d / 2 + 0.3);
    c.rotation.set(-0.28, 0, rz);
  });
}
P.sofa = ({ w = 2.2, color = 0xc9bca7 }) => { const p = g(); upholstered(p, w, color); return p; };
P.armchair = ({ color = 0x7b5a43 }) => { const p = g(); upholstered(p, 0.86, color); return p; };

P.coffeeRound = ({ r = 0.45, h = 0.36 }) => {
  const p = g();
  cyl(p, r, r, 0.04, STONE(), 0, h - 0.02, 0, 48);
  cyl(p, r * 0.55, r * 0.6, h - 0.04, STONE(), 0, (h - 0.04) / 2, 0, 40);
  // a couple of books and a bowl, squared up
  box(p, 0.24, 0.025, 0.18, M(0x2b2b2d, 0.8), -0.12, h + 0.012, 0.04);
  box(p, 0.2, 0.025, 0.15, M(0xcfc4b0, 0.8), -0.12, h + 0.037, 0.04);
  cyl(p, 0.09, 0.05, 0.06, M(0x2a2a2c, 0.35), 0.17, h + 0.03, -0.06, 32);
  return p;
};

P.sideTable = ({ r = 0.22, h = 0.52, plant = true }) => {
  const p = g();
  cyl(p, r, r, 0.025, WALNUT(), 0, h - 0.012, 0, 40);
  cyl(p, 0.025, 0.025, h - 0.03, STEEL(), 0, (h - 0.03) / 2 + 0.01, 0, 12);
  cyl(p, 0.16, 0.16, 0.015, STEEL(), 0, 0.008, 0, 32);
  if (plant) sprig(p, 0, h, 0, 0.9);
  return p;
};

P.pouf = ({ r = 0.3, color = 0xd9cbb5 }) => {
  const p = g();
  rbox(p, r * 2, 0.4, r * 2, 0.18, FABRIC(color), 0, 0.2, 0);
  // a seam round the middle and a button on top
  const seam = mesh(new THREE.TorusGeometry(r * 0.99, 0.006, 8, 64), FABRIC(color), 0, 0.2, 0, p); seam.rotation.x = Math.PI / 2;
  sph(p, 0.022, FABRIC(color), 0, 0.395, 0).scale.y = 0.45;
  return p;
};

P.bench = ({ w = 1.4, color = 0xe2d6c3 }) => {
  const p = g();
  rbox(p, w, 0.12, 0.42, 0.05, FABRIC(color), 0, 0.42, 0);
  for (const s of [-1, 1]) {
    rod(p, [s * (w / 2 - 0.1), 0, 0.14], [s * (w / 2 - 0.1), 0.36, 0.14], 0.014, BRASS());
    rod(p, [s * (w / 2 - 0.1), 0, -0.14], [s * (w / 2 - 0.1), 0.36, -0.14], 0.014, BRASS());
    rod(p, [s * (w / 2 - 0.1), 0.36, 0.14], [s * (w / 2 - 0.1), 0.36, -0.14], 0.014, BRASS());
  }
  return p;
};

P.floorLamp = () => {
  const p = g();
  cyl(p, 0.16, 0.16, 0.02, STEEL(), 0, 0.01, 0, 32);
  cyl(p, 0.012, 0.012, 1.45, STEEL(), 0, 0.74, 0, 12);
  const shade = cyl(p, 0.17, 0.22, 0.26, once("shade", () => new THREE.MeshStandardMaterial({ color: 0xf1e8d8, roughness: 0.85, bumpMap: weaveTex(), bumpScale: 0.3,
    emissive: 0xffd9a0, emissiveIntensity: 0.65, side: THREE.DoubleSide })), 0, 1.5, 0, 48);
  shade.geometry = new THREE.CylinderGeometry(0.17, 0.22, 0.26, 48, 1, true);   // open top and bottom, like a real shade
  sph(p, 0.04, GLOW(0xfff1d8, 2), 0, 1.47, 0);
  return p;
};

// pendants hang from their origin (the ceiling point) down by `drop`
P.pendant = ({ drop = 0.9, type = "globe", len = 1.6, light = 0 }) => {
  const p = g();
  // light > 0: a real warm spot shining down from the shade, for moody rooms
  if (light) {
    const spot = new THREE.SpotLight(0xffc68a, light, 7, 1.0, 0.9, 2);
    spot.position.set(0, -drop - 0.1, 0);
    spot.target.position.set(0, -drop - 3, 0);
    p.add(spot, spot.target);
  }
  if (type === "linear") {
    for (const s of [-1, 1]) cyl(p, 0.003, 0.003, drop, STEEL(), s * (len / 2 - 0.15), -drop / 2, 0, 6);
    box(p, len, 0.035, 0.06, STEEL(), 0, -drop, 0);
    box(p, len - 0.04, 0.006, 0.04, GLOW(0xfff3dd, 1.6), 0, -drop - 0.02, 0);
  } else {
    cyl(p, 0.003, 0.003, drop, STEEL(), 0, -drop / 2, 0, 6);
    if (type === "dome") {
      cyl(p, 0.04, 0.2, 0.16, STEEL(), 0, -drop - 0.06, 0, 40);
      cyl(p, 0.17, 0.17, 0.004, GLOW(), 0, -drop - 0.14, 0, 40);
    } else {
      cyl(p, 0.025, 0.025, 0.04, BRASS(), 0, -drop, 0, 16);
      sph(p, 0.15, GLOW(0xfff1d8, 1.1), 0, -drop - 0.16, 0);
    }
  }
  return p;
};

P.credenza = ({ w = 1.8, h = 0.56 }) => {
  const p = g(), d = 0.42;
  box(p, w, h - 0.12, d, WALNUT(), 0, 0.12 + (h - 0.12) / 2, 0);
  const n = Math.round(w / 0.45);
  for (let i = 1; i < n; i++) box(p, 0.006, h - 0.16, 0.004, M(0x2a1c13, 0.6), -w / 2 + (i * w) / n, 0.12 + (h - 0.12) / 2, d / 2 + 0.001);
  for (const s of [-1, 1]) for (const z of [-1, 1]) cyl(p, 0.015, 0.015, 0.12, STEEL(), s * (w / 2 - 0.06), 0.06, z * (d / 2 - 0.05), 10);
  const r = rng(7);
  vase(p, -w / 2 + 0.2, h, 0, r, 0xe8e2d6);
  sprig(p, w / 2 - 0.22, h, 0.02, 0.9);
  return p;
};

P.shelf = ({ w = 1.2, h = 1.9, levels = 5, d = 0.34, seed = 3 }) => {
  const p = g(), r = rng(seed);
  for (const x of [-w / 2 + 0.015, w / 2 - 0.015]) for (const z of [-d / 2 + 0.015, d / 2 - 0.015]) box(p, 0.025, h, 0.025, STEEL(), x, h / 2, z);
  for (let i = 0; i < levels; i++) {
    const y = 0.08 + (i * (h - 0.12)) / (levels - 1);
    box(p, w - 0.03, 0.025, d, WOOD(), 0, y, 0);
    if (i === levels - 1) continue;
    // each shelf gets one arrangement: books on one side, an object or two on the other
    const left = r() < 0.5;
    books(p, left ? -w / 4 : w / 4, y + 0.013, 0, w * 0.38, r);
    const ox = left ? w / 4 : -w / 4;
    if (r() < 0.35) sprig(p, ox, y + 0.013, 0, 0.8);
    else { vase(p, ox - 0.07, y + 0.013, 0, r); vase(p, ox + 0.08, y + 0.013, 0.02, r); }
  }
  return p;
};

// screen: false leaves the monitor off (How it works builds its own, with a live picture on it)
P.desk = ({ w = 1.4, d = 0.7, h = 0.74, seed = 5, screen = true }) => {
  const p = g(), r = rng(seed);
  box(p, w, 0.03, d, WOOD(), 0, h - 0.015, 0);
  for (const s of [-1, 1]) {
    const x = s * (w / 2 - 0.05);
    box(p, 0.03, h - 0.03, 0.03, STEEL(), x, (h - 0.03) / 2, d / 2 - 0.06);
    box(p, 0.03, h - 0.03, 0.03, STEEL(), x, (h - 0.03) / 2, -d / 2 + 0.06);
    box(p, 0.03, 0.03, d - 0.1, STEEL(), x, h - 0.045, 0);
  }
  box(p, w - 0.1, 0.03, 0.03, STEEL(), 0, h - 0.045, -d / 2 + 0.06);
  // monitor, keyboard, a notebook and a small plant
  const top = h;
  if (screen) {
    cyl(p, 0.09, 0.09, 0.01, STEEL(), 0, top + 0.005, -0.18, 24);
    box(p, 0.03, 0.3, 0.02, STEEL(), 0, top + 0.16, -0.2);
    box(p, 0.62, 0.36, 0.025, M(0x18181a, 0.35, 0.3), 0, top + 0.36, -0.18);
    box(p, 0.58, 0.32, 0.002, M(0x2c3644, 0.2, 0, { emissive: 0x3a4a5e, emissiveIntensity: 0.6 }), 0, top + 0.36, -0.166);
  }
  box(p, 0.42, 0.012, 0.13, M(0xe9e6e0, 0.5), 0, top + 0.006, 0.1);
  box(p, 0.15, 0.012, 0.21, M(r() < 0.5 ? 0x2b2b2d : 0xb59a74, 0.8), w / 2 - 0.28, top + 0.006, 0.08);
  sprig(p, -w / 2 + 0.18, top, -0.18, 0.8);
  return p;
};

P.officeChair = ({ color = 0x2f2f31 }) => {
  const p = g(), fab = M(color, 0.85);
  for (let i = 0; i < 5; i++) {
    const a = (i / 5) * Math.PI * 2;
    rod(p, [0, 0.07, 0], [Math.cos(a) * 0.3, 0.05, Math.sin(a) * 0.3], 0.016, STEEL());
    sph(p, 0.025, STEEL(), Math.cos(a) * 0.3, 0.025, Math.sin(a) * 0.3);
  }
  cyl(p, 0.025, 0.025, 0.36, M(0x8a8a8c, 0.3, 1), 0, 0.25, 0, 12);
  rbox(p, 0.5, 0.08, 0.48, 0.035, fab, 0, 0.47, 0);
  const back = rbox(p, 0.46, 0.5, 0.06, 0.03, fab, 0, 0.82, -0.25);
  back.rotation.x = -0.1;
  for (const s of [-1, 1]) { rod(p, [s * 0.24, 0.5, 0.05], [s * 0.24, 0.66, 0.05], 0.012, STEEL()); box(p, 0.05, 0.02, 0.24, STEEL(), s * 0.24, 0.67, 0.02); }
  return p;
};

P.vanity = ({ w = 2.6, h = 0.76, d = 0.45 }) => {
  const p = g(), r = rng(11);
  box(p, w, 0.035, d, STONE(), 0, h - 0.018, 0);
  box(p, w - 0.04, 0.12, d - 0.04, WALNUT(), 0, h - 0.095, -0.01);
  for (const s of [-1, 1]) for (const z of [-1, 1]) cyl(p, 0.015, 0.015, h - 0.155, STEEL(), s * (w / 2 - 0.06), (h - 0.155) / 2, z * (d / 2 - 0.06), 10);
  // a tray of bottles at each station, laid out the same way
  for (const x of [-w / 4, w / 4]) {
    box(p, 0.3, 0.012, 0.16, BRASS(), x + 0.35, h + 0.006, -0.08);
    for (let i = 0; i < 3; i++) bottle(p, x + 0.26 + i * 0.09, h + 0.012, -0.08, [0xe8e2d6, 0x8a4b16, 0x2a2a2c][i], 0.12 + r() * 0.05);
  }
  sprig(p, 0, h, -0.1, 0.9);
  return p;
};

// a soft vertical light wash: brightest at `from` (0 = top, 1 = bottom) and fading out the other way
const washTex = new Map();
function wash(from) {
  if (!washTex.has(from)) {
    const c = document.createElement("canvas"); c.width = 4; c.height = 128;
    const x = c.getContext("2d"), gr = x.createLinearGradient(0, from ? 128 : 0, 0, from ? 0 : 128);
    gr.addColorStop(0, "rgba(255,255,255,1)"); gr.addColorStop(0.35, "rgba(255,255,255,.35)"); gr.addColorStop(1, "rgba(255,255,255,0)");
    x.fillStyle = gr; x.fillRect(0, 0, 4, 128);
    const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; washTex.set(from, t);
  }
  return washTex.get(from);
}
const washMat = (from, color, opacity) => new THREE.MeshBasicMaterial({ map: wash(from), color, transparent: true, opacity,
  blending: THREE.AdditiveBlending, depthWrite: false, toneMapped: false });

P.barTop = ({ w = 5.0, d = 0.62, h = 1.24, top = "stone", led = false, face = 0.24 }) => {
  const p = g();
  box(p, w, 0.05, d, top === "black" ? M(0x141416, 0.3, 0.1) : STONE(), 0, h + 0.025, 0);
  if (led) {
    // warm LED strips tucked under the top's front lip and along the kick, washing light over the bar front
    const warm = 0xffb877;
    box(p, w - 0.04, 0.012, 0.02, GLOW(warm, 3), 0, h - 0.008, face + 0.02);
    box(p, w - 0.04, 0.012, 0.02, GLOW(warm, 2.2), 0, 0.012, face + 0.02);
    const top_ = mesh(new THREE.PlaneGeometry(w - 0.04, h * 0.62), washMat(0, warm, 0.55), 0, h - (h * 0.62) / 2 - 0.01, face + 0.004, p);
    const bot = mesh(new THREE.PlaneGeometry(w - 0.04, h * 0.3), washMat(1, warm, 0.35), 0, (h * 0.3) / 2 + 0.01, face + 0.004, p);
    const pool = mesh(new THREE.PlaneGeometry(w, 0.7), washMat(0, warm, 0.3), 0, 0.003, face + 0.36, p);
    pool.rotation.x = -Math.PI / 2;
    [top_, bot, pool].forEach((m) => (m.userData.noShadow = true));
    // a little real light from the strips, so the floor and stool legs pick up the glow
    for (const x of [-w / 3, 0, w / 3]) {
      const l = new THREE.PointLight(warm, 0.9, 1.8, 2);
      l.position.set(x, 0.25, face + 0.35);
      p.add(l);
    }
  }
  box(p, w - 0.06, h - 0.02, 0.06, M(0x1c1c1e, 0.6), 0, (h - 0.02) / 2, -d / 2 + 0.05);   // back of the bar, staff side
  // glassware, squared up along the top
  const glass = M(0xdfe8ea, 0.08, 0, { transparent: true, opacity: 0.5 });
  for (let i = 0; i < 6; i++) {
    const x = -w / 2 + 0.6 + i * ((w - 1.2) / 5);
    cyl(p, 0.035, 0.025, 0.1, glass, x, h + 0.1, 0.05, 20);
    cyl(p, 0.004, 0.004, 0.08, glass, x, h + 0.09, 0.05, 8);
  }
  return p;
};

P.backBar = ({ w = 3.0, led = false }) => {
  const p = g(), r = rng(21);
  // low cabinet and three floating shelves lined with bottles
  box(p, w, 0.9, 0.45, WALNUT(), 0, 0.45, 0.2);
  box(p, w + 0.02, 0.03, 0.47, M(0x141416, 0.3, 0.1), 0, 0.915, 0.2);   // black stone, matching the bar top
  const tones = [0x8a4b16, 0x3f5d3a, 0xdedad0, 0x6b2430, 0x9b7a3c];
  for (let s = 0; s < 3; s++) {
    const y = 1.25 + s * 0.38;
    box(p, w, 0.03, 0.24, WALNUT(), 0, y, 0.12);
    if (led) {
      // warm strip under each shelf, washing the tiles below it
      box(p, w - 0.06, 0.008, 0.015, GLOW(0xffb877, 2.6), 0, y - 0.02, 0.04);
      stripLight(p, w - 0.06, 0, y - 0.025, 0.04, 0, y - 1, 0.02, 3);
      const wsh = mesh(new THREE.PlaneGeometry(w - 0.04, 0.34), washMat(0, 0xffb877, 0.42), 0, y - 0.19, 0.006, p);
      wsh.userData.noShadow = true;
      // an up-facing LED channel along the back of each shelf, behind the bottles,
      // throwing light up the tiles so the bottles read in silhouette
      box(p, w - 0.04, 0.016, 0.02, M(0x1a1a1c, 0.4, 0.6), 0, y + 0.023, 0.022);
      box(p, w - 0.06, 0.003, 0.012, GLOW(0xffc48a, 4), 0, y + 0.032, 0.022);
      stripLight(p, w - 0.06, 0, y + 0.036, 0.022, 0, y + 1, -0.2, 5);
      const back = mesh(new THREE.PlaneGeometry(w - 0.04, 0.34), washMat(1, 0xffc48a, 1.0), 0, y + 0.032 + 0.17, 0.005, p);
      back.userData.noShadow = true;
    }
    for (let x = -w / 2 + 0.12; x < w / 2 - 0.1; x += 0.11) bottle(p, x, y + 0.015, 0.12, tones[(r() * tones.length) | 0], 0.26 + r() * 0.06);
  }
  return p;
};

// a photographer's softbox on a light stand: tapered black fabric hood, white diffuser face, a strobe head
// behind it on a tilting mount. It faces +z (the subject), so from behind it still reads as a studio light.
P.softbox = () => {
  const p = g();
  const fabric = M(0x161618, 0.92, 0, { side: THREE.DoubleSide }), metal = M(0x2a2b2e, 0.4, 0.6), chrome = M(0xb9bcc0, 0.25, 1);
  // tripod stand: three splayed legs, a slim telescopic pole
  for (let i = 0; i < 3; i++) { const a = (i / 3) * Math.PI * 2 + Math.PI / 6; rod(p, [0, 0.62, 0], [Math.cos(a) * 0.42, 0.005, Math.sin(a) * 0.42], 0.009, STEEL()); }
  for (let i = 0; i < 3; i++) { const a = (i / 3) * Math.PI * 2 + Math.PI / 6; rod(p, [0, 0.36, 0], [Math.cos(a) * 0.24, 0.5, Math.sin(a) * 0.24], 0.006, STEEL()); }
  cyl(p, 0.016, 0.016, 0.8, STEEL(), 0, 0.98, 0, 12);
  cyl(p, 0.011, 0.011, 0.5, chrome, 0, 1.6, 0, 12);
  cyl(p, 0.022, 0.022, 0.05, metal, 0, 1.38, 0, 12);                 // height lock
  // the head tilts down a little towards the subject
  const head = g(); head.position.set(0, 1.86, 0); head.rotation.x = 0.22; p.add(head);
  // yoke: a U bracket from the pole round the strobe body
  box(head, 0.03, 0.02, 0.2, metal, 0, -0.09, -0.32);
  for (const s of [-1, 1]) box(head, 0.012, 0.12, 0.03, metal, s * 0.1, -0.04, -0.32);
  // strobe body behind the speed ring, with a small handle and a lit status panel on the back
  const strobe = mesh(new THREE.CylinderGeometry(0.085, 0.085, 0.26, 28).rotateX(Math.PI / 2), metal, 0, 0, -0.34, head);
  mesh(new THREE.CylinderGeometry(0.06, 0.06, 0.01, 24).rotateX(Math.PI / 2), M(0x0d0d0e, 0.5), 0, 0, -0.475, head);
  box(head, 0.05, 0.03, 0.004, GLOW(0x6fd3ff, 1.2), 0, 0.01, -0.478);
  rod(head, [0, 0.085, -0.42], [0, 0.13, -0.38], 0.008, metal); rod(head, [0, 0.13, -0.38], [0, 0.13, -0.28], 0.008, metal); rod(head, [0, 0.13, -0.28], [0, 0.085, -0.25], 0.008, metal);
  // speed ring and the tapered hood: narrow at the strobe, 80 cm square at the face
  mesh(new THREE.CylinderGeometry(0.1, 0.1, 0.03, 28).rotateX(Math.PI / 2), chrome, 0, 0, -0.21, head);
  const hood = new THREE.CylinderGeometry(0.4 * Math.SQRT2, 0.08 * Math.SQRT2, 0.42, 4, 1, true).rotateY(Math.PI / 4).rotateX(Math.PI / 2);
  mesh(hood, fabric, 0, 0, 0, head);
  // the four support rods show as faint seams down the hood
  for (const [x, y] of [[1, 1], [1, -1], [-1, 1], [-1, -1]]) rod(head, [x * 0.08, y * 0.08, -0.205], [x * 0.4, y * 0.4, 0.205], 0.006, M(0x222224, 0.7));
  // diffuser: a lit white face set just inside a black fabric rim
  for (const [w, h, x, y] of [[0.82, 0.025, 0, 0.4], [0.82, 0.025, 0, -0.4], [0.025, 0.82, 0.4, 0], [0.025, 0.82, -0.4, 0]]) box(head, w, h, 0.03, fabric, x, y, 0.205);
  box(head, 0.78, 0.78, 0.004, GLOW(0xfffaf0, 1.25), 0, 0, 0.2);
  strobe.userData.noShadow = false;
  return p;
};






// two brass posts with a velvet rope slung between them, along local x
P.ropeLine = ({ len = 1.8, color = 0x6b1420 }) => {
  const p = g(), rope = M(color, 0.85);
  for (const x of [-len / 2, len / 2]) {
    cyl(p, 0.14, 0.15, 0.03, BRASS(), x, 0.015, 0, 32);
    cyl(p, 0.025, 0.025, 0.92, BRASS(), x, 0.48, 0, 16);
    sph(p, 0.045, BRASS(), x, 0.96, 0);
  }
  const curve = new THREE.QuadraticBezierCurve3(new THREE.Vector3(-len / 2, 0.9, 0), new THREE.Vector3(0, 0.55, 0), new THREE.Vector3(len / 2, 0.9, 0));
  mesh(new THREE.TubeGeometry(curve, 32, 0.022, 10), rope, 0, 0, 0, p);
  return p;
};

// an LED cove along the top of a wall: a warm strip with light grazing down the surface below it
// a trade-stand reception counter: white printed front, walnut top with a strip of light under its lip, a recessed kick
P.counter = ({ w = 1.6, d = 0.6, h = 1.05 }) => {
  const p = g();
  box(p, w, h - 0.1, d, M(0xf2f0eb, 0.7), 0, 0.1 + (h - 0.1) / 2, 0);                  // body
  box(p, w - 0.06, 0.1, d - 0.06, M(0x161618, 0.6), 0, 0.05, -0.02);                 // recessed kick
  rbox(p, w + 0.06, 0.04, d + 0.08, 0.01, WOOD(), 0, h + 0.02, 0.01);                // top, overhanging the front
  box(p, w - 0.02, 0.01, 0.015, GLOW(0xfff0d6, 2.4), 0, h - 0.006, d / 2 + 0.03);   // light under the lip
  box(p, 0.34, 0.24, 0.02, M(0x1c1c1e, 0.35, 0.2), -w / 2 + 0.3, h + 0.16, -0.1);     // tablet on a stand, staff side
  box(p, 0.03, 0.12, 0.03, M(0x1c1c1e, 0.4, 0.3), -w / 2 + 0.3, h + 0.06, -0.08);
  box(p, 0.24, 0.01, 0.17, M(0xe9e4da, 0.8), w / 2 - 0.35, h + 0.045, 0.06);           // a stack of brochures
  box(p, 0.24, 0.01, 0.17, M(0x2f6f86, 0.7), w / 2 - 0.35, h + 0.055, 0.06);
  return p;
};

// a freestanding arch: straight legs and a half-round top, skinned in fabric, aluminium edges on both faces, and a warm
// LED strip running up one leg, over the top and down the other on its underside
P.arch = ({ span = 3.6, height = 3.0, band = 0.32, depth = 0.62, color = 0xe6ddd0 }) => {
  const p = g(), r = span / 2, y0 = height - r, ri = r - band;
  // a band between two radii: up the left leg, over the top, down the right, back up inside and over
  const shape = (ro, rin) => {
    const s = new THREE.Shape();
    s.moveTo(-ro, 0); s.lineTo(-ro, y0); s.absarc(0, y0, ro, Math.PI, 0, true); s.lineTo(ro, 0);
    s.lineTo(rin, 0); s.lineTo(rin, y0); s.absarc(0, y0, rin, 0, Math.PI, false); s.lineTo(-rin, 0); s.closePath();
    return s;
  };
  const solid = (sh, d, mat) => new THREE.Mesh(new THREE.ExtrudeGeometry(sh, { depth: d, bevelEnabled: false, curveSegments: 48 }).translate(0, 0, -d / 2), mat);
  p.add(solid(shape(r, ri), depth, M(color, 0.85, 0, { emissive: color, emissiveIntensity: 0.06 })));
  // aluminium edges round the outer and inner curve, on both faces
  const edge = M(0x2a2b2e, 0.6, 0.3);
  for (const rad of [r, ri]) for (const z of [-1, 1]) {
    const rim = solid(shape(rad + 0.004, rad - 0.012), 0.016, edge);   // a fine aluminium edge on each face
    rim.position.z = z * (depth / 2 - 0.006);
    p.add(rim);
  }
  // the light strip on the underside: a thin glowing band standing just inside the inner edge
  const glow = solid(shape(ri - 0.002, ri - 0.03), 0.07, GLOW(0xffc98a, 3));
  glow.userData.noShadow = true;
  p.add(glow);
  return p;
};

P.wallWash = ({ w = 4.96, h = 2.48, reach = 1.5, power = 4 }) => {
  const p = g(), warm = 0xffb877;
  box(p, w, 0.05, 0.08, M(0x141416, 0.6), 0, h - 0.025, 0.04);                 // slim black cove profile
  box(p, w - 0.04, 0.008, 0.02, GLOW(warm, 3), 0, h - 0.055, 0.05);
  const wsh = mesh(new THREE.PlaneGeometry(w - 0.04, reach), washMat(0, warm, 0.6), 0, h - 0.05 - reach / 2, 0.004, p);
  wsh.userData.noShadow = true;
  // one long area light grazing down the wall: an even line of light, no spot pools
  stripLight(p, w - 0.04, 0, h - 0.07, 0.1, 0, h - 1.2, -0.35, power * 1.5, warm);
  return p;
};

// ---------- extras for the Designer ----------
// a TV on a floor stand: a slim steel foot and post, the screen switched on with a soft Modul-dark glow
let tvTex = null;
const tvGlow = () => tvTex || (tvTex = (() => {
  const c = Object.assign(document.createElement("canvas"), { width: 256, height: 144 }), x = c.getContext("2d");
  const gr = x.createLinearGradient(0, 0, 256, 144);
  gr.addColorStop(0, "#1b2a44"); gr.addColorStop(0.55, "#3a2a5a"); gr.addColorStop(1, "#0e0e12");
  x.fillStyle = gr; x.fillRect(0, 0, 256, 144);
  x.fillStyle = "rgba(237,237,234,.85)"; x.font = "600 22px Helvetica, Arial, sans-serif"; x.textAlign = "center"; x.fillText("MODUL", 128, 80);
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; return t;
})());
P.tvStand = ({ w = 1.22, h = 0.7 }) => {
  const p = g();
  box(p, 0.7, 0.03, 0.5, STEEL(), 0, 0.015, 0);
  box(p, 0.08, 1.45, 0.05, STEEL(), 0, 0.75, -0.02);
  box(p, w + 0.03, h + 0.03, 0.05, M(0x111113, 0.35, 0.3), 0, 1.32, 0.02);
  const screen = new THREE.MeshStandardMaterial({ color: 0x050505, roughness: 0.25, emissive: 0xffffff, emissiveMap: tvGlow(), emissiveIntensity: 0.9 });
  mesh(new THREE.PlaneGeometry(w, h), screen, 0, 1.32, 0.046, p).userData.noShadow = true;
  return p;
};
// a floor plant: a stone pot and a loose, leafy crown
P.floorPlant = ({ h = 1.3, seed = 3 }) => {
  const p = g(), r = rng(seed);
  pot(p, 0, 0, 0, 0.2, 0.42, 0xddd5c7);
  r();
  foliage(p, 0, 0.4, 0, { n: 22, h: h - 0.4, spread: 0.36, len: 0.26, wid: 0.15, seed, droop: 0.7 });
  foliage(p, 0, 0.4, 0, { n: 10, h: (h - 0.4) * 0.6, spread: 0.2, len: 0.22, wid: 0.13, seed: seed + 11, droop: 0.9 });
  foliage(p, 0, 0.4, 0, { n: 9, h: (h - 0.4) * 0.32, spread: 0.3, len: 0.2, wid: 0.12, seed: seed + 23, droop: 1.15 });   // low leaves, so no bare stems show
  return p;
};

// ---------- stage ----------
// a stage deck: black top, a black skirt all round, a warm LED line along the front lip and treads down at one end.
// Centred on its origin: it runs from -d/2 (back) to +d/2 (the front lip, towards the audience)
P.stageDeck = ({ w = 8, d = 3.2, h = 0.6, steps = 1 }) => {
  const p = g(), top = M(0x262628, 0.55), skirt = M(0x111112, 0.95);
  box(p, w, 0.04, d, top, 0, h - 0.02, 0);
  box(p, w, h - 0.04, 0.012, skirt, 0, (h - 0.04) / 2, d / 2 - 0.006);
  box(p, w, h - 0.04, 0.012, skirt, 0, (h - 0.04) / 2, -d / 2 + 0.006);
  for (const s of [-1, 1]) box(p, 0.012, h - 0.04, d, skirt, s * (w / 2 - 0.006), (h - 0.04) / 2, 0);
  box(p, w - 0.02, 0.012, 0.012, GLOW(0xffc98a, 2.2), 0, h - 0.05, d / 2 + 0.004);   // LED line under the lip
  if (steps) {
    const sx = w / 2 - 0.75, n = 3, rise = h / (n + 1), run = 0.3;
    for (let i = 1; i <= n; i++) box(p, 0.9, rise * i, run, top, sx, (rise * i) / 2, d / 2 + run * (n - i) + run / 2);
  }
  return p;
};

// a lectern: a slim walnut column on a steel foot, a sloped reading top and a gooseneck mic
P.lectern = () => {
  const p = g();
  box(p, 0.5, 0.02, 0.4, STEEL(), 0, 0.01, 0);
  rbox(p, 0.42, 1.0, 0.3, 0.02, WALNUT(), 0, 0.52, 0);
  const lid = rbox(p, 0.58, 0.04, 0.42, 0.015, WALNUT(), 0, 1.07, 0.02);
  lid.rotation.x = 0.22;
  box(p, 0.3, 0.008, 0.012, GLOW(0xffd9a8, 1.4), 0, 0.98, 0.156);   // a thin light line on the front
  rod(p, [0.12, 1.1, -0.06], [0.1, 1.32, 0.1], 0.006, STEEL());
  sph(p, 0.018, STEEL(), 0.1, 1.33, 0.11);
  return p;
};

// stage lighting: small moving heads along the front lip washing the backdrop in colour, and a warm key from out
// front. fixtures: [x, y, z, aimX, aimY, aimZ, colour]; key: [x, y, z, aimX, aimY, aimZ] (lights only, no rig in view)
P.stageLights = ({ fixtures = [], key = null, power = 30, keyPower = 26 }) => {
  const p = g(), body = M(0x151516, 0.5, 0.4);
  for (const [x, y, z, ax, ay, az, c] of fixtures) {
    const f = g(); f.position.set(x, y, z); p.add(f);
    box(f, 0.22, 0.05, 0.18, body, 0, 0.025, 0);
    const head = g(); head.position.set(0, 0.16, 0); f.add(head);
    rod(f, [-0.1, 0.05, 0], [-0.1, 0.2, 0], 0.012, body); rod(f, [0.1, 0.05, 0], [0.1, 0.2, 0], 0.012, body);
    const can = cyl(head, 0.075, 0.09, 0.2, body, 0, 0, 0, 24);
    const lens = cyl(head, 0.07, 0.07, 0.004, GLOW(c, 3), 0, 0.101, 0, 24);
    lens.userData.noShadow = true;
    // point the head (its +y) at the aim
    head.quaternion.setFromUnitVectors(new THREE.Vector3(0, 1, 0), new THREE.Vector3(ax - x, ay - y - 0.16, az - z).normalize());
    const s = new THREE.SpotLight(c, power, 10, 0.5, 0.75, 1.5);
    s.position.set(x, y + 0.2, z);
    s.target.position.set(ax, ay, az);
    p.add(s, s.target);
  }
  if (key) {
    const [x, y, z, ax, ay, az] = key;
    const s = new THREE.SpotLight(0xffe4c4, keyPower, 14, 0.55, 0.8, 1.4);
    s.position.set(x, y, z); s.target.position.set(ax, ay, az);
    p.add(s, s.target);
  }
  return p;
};

export function makeProp(kind, opts = {}) {
  const make = P[kind.slice(2)];
  if (!make) throw new Error(`unknown prop ${kind}`);
  const obj = make(opts);
  obj.traverse((m) => { if (m.isMesh && !m.userData.noShadow) { m.castShadow = true; m.receiveShadow = true; } });
  return obj;
}
