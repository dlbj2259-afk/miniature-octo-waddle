// Model kit: smooth, detailed procedural models shared by every district (trees, people, vehicles, street
// furniture, towers, storefronts, market stalls, boats and the stadium crowd).
// Everything is built in three.js space with the model's front facing -Z (game +z), feet on y = 0.
// Geometry is cached and, where a model is made of many small parts, merged into one vertex-coloured mesh so a
// detailed model still costs only a few draw calls.
import * as THREE from './vendor/three.module.min.js';

const TAU = Math.PI * 2;
const V = new THREE.Vector3(), Q = new THREE.Quaternion(), E = new THREE.Euler(), S = new THREE.Vector3(), C = new THREE.Color();

export function rng(seed) { let s = (Math.abs(Math.floor(seed)) % 2147483646) + 1; return () => ((s = (s * 16807) % 2147483647) - 1) / 2147483646; }
// Smooth 3D value noise (deterministic), used to make shapes organic.
function h3(x, y, z) { let h = Math.sin(x * 127.1 + y * 311.7 + z * 74.7) * 43758.5453; return h - Math.floor(h); }
export function noise3(x, y, z) {
  const ix = Math.floor(x), iy = Math.floor(y), iz = Math.floor(z), fx = x - ix, fy = y - iy, fz = z - iz;
  const u = fx * fx * (3 - 2 * fx), v = fy * fy * (3 - 2 * fy), w = fz * fz * (3 - 2 * fz);
  const L = (a, b, t) => a + (b - a) * t;
  return L(L(L(h3(ix, iy, iz), h3(ix + 1, iy, iz), u), L(h3(ix, iy + 1, iz), h3(ix + 1, iy + 1, iz), u), v),
           L(L(h3(ix, iy, iz + 1), h3(ix + 1, iy, iz + 1), u), L(h3(ix, iy + 1, iz + 1), h3(ix + 1, iy + 1, iz + 1), u), v), w);
}
export const M4 = (x = 0, y = 0, z = 0, rx = 0, ry = 0, rz = 0, sx = 1, sy = sx, sz = sx) =>
  new THREE.Matrix4().compose(V.set(x, y, z), Q.setFromEuler(E.set(rx, ry, rz)), S.set(sx, sy, sz));

// Turn a non-indexed geometry into an indexed one with shared vertices, so normals come out smooth.
export function weld(geo, tol = 1e-4) {
  const src = geo.index ? geo.toNonIndexed() : geo, P = src.attributes.position, map = new Map(), pos = [], idx = [];
  for (let i = 0; i < P.count; i++) {
    const x = P.getX(i), y = P.getY(i), z = P.getZ(i), k = Math.round(x / tol) + '|' + Math.round(y / tol) + '|' + Math.round(z / tol);
    let j = map.get(k);
    if (j === undefined) { j = pos.length / 3; map.set(k, j); pos.push(x, y, z); }
    idx.push(j);
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setIndex(idx); g.computeVertexNormals();
  return g;
}

// Kit: collect positioned parts (each with a colour) and merge them into one indexed, vertex-coloured geometry.
export class Kit {
  constructor() { this.parts = []; }
  add(geo, color, m = null) { this.parts.push([geo, color == null ? null : new THREE.Color(color), m]); return this; }
  at(geo, color, x, y, z, rx, ry, rz, sx, sy, sz) { return this.add(geo, color, M4(x, y, z, rx, ry, rz, sx, sy, sz)); }
  get empty() { return !this.parts.length; }
  build({ colors = true } = {}) {
    let vc = 0, ic = 0;
    for (const [g] of this.parts) { vc += g.attributes.position.count; ic += g.index ? g.index.count : g.attributes.position.count; }
    const pos = new Float32Array(vc * 3), nor = new Float32Array(vc * 3), uv = new Float32Array(vc * 2), col = colors ? new Float32Array(vc * 3) : null;
    const idx = vc > 65535 ? new Uint32Array(ic) : new Uint16Array(ic), nm = new THREE.Matrix3();
    let vo = 0, io = 0;
    for (const [g, c, m] of this.parts) {
      const P = g.attributes.position, N = g.attributes.normal, U = g.attributes.uv, GC = g.attributes.color;
      if (m) nm.getNormalMatrix(m);
      for (let i = 0; i < P.count; i++) {
        V.fromBufferAttribute(P, i); if (m) V.applyMatrix4(m);
        pos[(vo + i) * 3] = V.x; pos[(vo + i) * 3 + 1] = V.y; pos[(vo + i) * 3 + 2] = V.z;
        if (N) { V.fromBufferAttribute(N, i); if (m) V.applyMatrix3(nm).normalize(); nor[(vo + i) * 3] = V.x; nor[(vo + i) * 3 + 1] = V.y; nor[(vo + i) * 3 + 2] = V.z; }
        if (U) { uv[(vo + i) * 2] = U.getX(i); uv[(vo + i) * 2 + 1] = U.getY(i); }
        if (col) {
          let r = 1, gg = 1, b = 1;
          if (GC) { r = GC.getX(i); gg = GC.getY(i); b = GC.getZ(i); }
          if (c) { r *= c.r; gg *= c.g; b *= c.b; }
          col[(vo + i) * 3] = r; col[(vo + i) * 3 + 1] = gg; col[(vo + i) * 3 + 2] = b;
        }
      }
      if (g.index) for (let i = 0; i < g.index.count; i++) idx[io + i] = g.index.getX(i) + vo;
      else for (let i = 0; i < P.count; i++) idx[io + i] = vo + i;
      vo += P.count; io += g.index ? g.index.count : P.count;
    }
    const out = new THREE.BufferGeometry();
    out.setAttribute('position', new THREE.BufferAttribute(pos, 3));
    out.setAttribute('normal', new THREE.BufferAttribute(nor, 3));
    out.setAttribute('uv', new THREE.BufferAttribute(uv, 2));
    if (col) out.setAttribute('color', new THREE.BufferAttribute(col, 3));
    out.setIndex(new THREE.BufferAttribute(idx, 1));
    out.computeBoundingSphere(); out.computeBoundingBox();
    return out;
  }
}

// ---------- primitive shapes (cached) ----------
const GC = new Map();
const cache = (k, make) => { if (!GC.has(k)) GC.set(k, make()); return GC.get(k); };
// Detail level: the low quality tier builds every curved primitive with fewer segments.
export const DETAIL = { lo: false };
const sg = (n, min = 4) => (DETAIL.lo ? Math.max(min, Math.round(n * 0.6)) : n);
export const sphere = (seg = 16) => (seg = sg(seg), cache('sph' + seg, () => new THREE.SphereGeometry(1, seg, Math.max(DETAIL.lo ? 4 : 6, seg * 0.6 | 0))));
export const cyl = (seg = 16, top = 1, open = false) => (seg = sg(seg, 5), cache('cyl' + seg + '|' + top + open, () => new THREE.CylinderGeometry(top, 1, 1, seg, 1, open)));
export const cone = (seg = 16) => cache('cone' + seg, () => new THREE.ConeGeometry(1, 1, seg));
export const torus = (r, t, rs = 8, ts = 20, arc = TAU) => (rs = sg(rs, 3), ts = sg(ts, 6), cache(['tor', r, t, rs, ts, arc].join('|'), () => new THREE.TorusGeometry(r, t, rs, ts, arc)));
export const capsule = (r, len, cs = 4, rs = 12) => cache(['cap', r, len, cs, rs].join('|'), () => new THREE.CapsuleGeometry(r, len, cs, rs));
export const rbox = (w, h, d, r, s = 1) => cache(['rb', w, h, d, r, s].map(v => (typeof v === 'number' ? +v.toFixed(3) : v)).join('|'), () => roundBox(w, h, d, r, s));
export const lathe = (key, pts, seg = 20) => (seg = sg(seg, 6), cache('lathe' + key + seg, () => new THREE.LatheGeometry(pts.map(([r, y]) => new THREE.Vector2(Math.max(0.0001, r), y)), seg)));
// Limb: a capsule hanging down from its pivot (top at y = 0), tapering toward the far end.
export const limb = (r, length, taper = 0.85, rs = 12) => cache(['limb', r, length, taper, rs].join('|'), () => {
  const g = new THREE.CapsuleGeometry(r, Math.max(0.001, length - 2 * r), 4, rs), P = g.attributes.position;
  for (let i = 0; i < P.count; i++) { const y = P.getY(i), t = (length / 2 - y) / length; const k = 1 + (taper - 1) * Math.min(1, Math.max(0, t)); P.setXYZ(i, P.getX(i) * k, y - length / 2, P.getZ(i) * k); }
  g.computeVertexNormals(); return g;
});
// Rounded box (bevelled edges), centred on the origin.
function roundBox(w, h, d, r, seg) {
  r = Math.max(0.001, Math.min(r, w / 2 - 0.001, h / 2 - 0.001, d / 2 - 0.001));
  const N = seg * 2 + 1, g = new THREE.BoxGeometry(w, h, d, N, N, N), P = g.attributes.position, Nm = g.attributes.normal;
  const half = [w / 2, h / 2, d / 2], c = [0, 0, 0];
  for (let i = 0; i < P.count; i++) {
    for (let a = 0; a < 3; a++) {
      const hf = half[a], v = a === 0 ? P.getX(i) : a === 1 ? P.getY(i) : P.getZ(i), k = Math.round((v + hf) / (2 * hf) * N);
      c[a] = k <= seg ? -hf + r * (k / seg) : hf - r * ((N - k) / seg);
    }
    const ix = Math.max(-half[0] + r, Math.min(half[0] - r, c[0])), iy = Math.max(-half[1] + r, Math.min(half[1] - r, c[1])), iz = Math.max(-half[2] + r, Math.min(half[2] - r, c[2]));
    const nx = c[0] - ix, ny = c[1] - iy, nz = c[2] - iz, L = Math.hypot(nx, ny, nz) || 1;
    P.setXYZ(i, ix + nx / L * r, iy + ny / L * r, iz + nz / L * r); Nm.setXYZ(i, nx / L, ny / L, nz / L);
  }
  return g;
}

// ---------- shared shader bits: wind sway for foliage ----------
export const WIND = { value: 0 };
// Wraps the game's surface shader (wear, contact shadow, snow, wet) and adds a gentle sway that grows with height.
export function windMaterial(f, mat, { amp = 0.022, flutter = 0.012, from = 1.0 } = {}) {
  mat.userData.wind = true;
  mat.onBeforeCompile = function (sh) {
    f.enhanceShader.call(this, sh);
    sh.uniforms.uWind = WIND;
    sh.vertexShader = sh.vertexShader.replace('#include <common>', '#include <common>\nuniform float uWind;')
      .replace('#include <begin_vertex>', `#include <begin_vertex>
        vec3 wOrg = vec3(0.0);
        #ifdef USE_INSTANCING
          wOrg = instanceMatrix[3].xyz;
        #endif
        wOrg += modelMatrix[3].xyz;
        float wH = max(0.0, position.y - ${from.toFixed(2)});
        float wPh = uWind * 1.15 + wOrg.x * 0.37 + wOrg.z * 0.23;
        transformed.x += (sin(wPh) * 0.7 + sin(wPh * 2.3) * 0.3) * wH * ${amp.toFixed(4)};
        transformed.z += cos(wPh * 0.8) * wH * ${(amp * 0.6).toFixed(4)};
        transformed += normal * sin(uWind * 5.5 + position.x * 4.1 + position.y * 3.3 + position.z * 3.7) * ${flutter.toFixed(4)} * min(1.0, wH);`);
  };
  mat.customProgramCacheKey = () => 'wind' + amp + flutter + from;
  f.enhance(mat);
  return mat;
}

// ---------- foliage ----------
// A lumpy leaf clump: a subdivided icosphere pushed in and out by noise, with smooth normals.
export function clump(seed = 1, detail = 2, amp = 0.2) {
  return cache(['clump', seed, detail, amp].join('|'), () => {
    const g = weld(new THREE.IcosahedronGeometry(1, detail)), P = g.attributes.position, o = seed * 13.7;
    for (let i = 0; i < P.count; i++) {
      V.fromBufferAttribute(P, i);
      const n = noise3(V.x * 1.9 + o, V.y * 1.9 + o, V.z * 1.9) * 0.75 + noise3(V.x * 4.3 - o, V.y * 4.3, V.z * 4.3 + o) * 0.25;
      V.multiplyScalar(1 + (n - 0.5) * 2 * amp); P.setXYZ(i, V.x, V.y, V.z);
    }
    g.computeVertexNormals(); return g;
  });
}
// Shade a foliage geometry: darker deep inside and underneath, sunlit and a touch warmer on top.
function shadeCrown(g, base, center, rad, { top = '#d7e88a', topK = 0.28, seed = 1 } = {}) {
  const P = g.attributes.position, N = g.attributes.normal, col = new Float32Array(P.count * 3), b = new THREE.Color(base), tc = new THREE.Color(top), o = new THREE.Color(), d = new THREE.Vector3();
  for (let i = 0; i < P.count; i++) {
    V.fromBufferAttribute(P, i); d.copy(V).sub(center);
    const out = Math.min(1, d.length() / rad), up = N.getY(i), side = d.normalize().dot(V.fromBufferAttribute(N, i));
    const ao = 0.42 + 0.58 * Math.min(1, Math.max(0, out * 0.75 + side * 0.25 + 0.12));
    const n = noise3(P.getX(i) * 2.2 + seed, P.getY(i) * 2.2, P.getZ(i) * 2.2 - seed);
    o.copy(b).lerp(tc, Math.max(0, up) * topK * (0.6 + n * 0.8)).multiplyScalar(ao * (0.88 + n * 0.24));
    col[i * 3] = o.r; col[i * 3 + 1] = o.g; col[i * 3 + 2] = o.b;
  }
  g.setAttribute('color', new THREE.BufferAttribute(col, 3));
  return g;
}
function barkColors(g, base, { birch = false, seed = 2 } = {}) {
  const P = g.attributes.position, col = new Float32Array(P.count * 3), b = new THREE.Color(base), o = new THREE.Color();
  for (let i = 0; i < P.count; i++) {
    const x = P.getX(i), y = P.getY(i), z = P.getZ(i), n = noise3(x * 9 + seed, y * 2.5, z * 9);
    o.copy(b).multiplyScalar(0.75 + n * 0.4);
    if (birch && noise3(x * 3, y * 6.5 + seed, z * 3) > 0.68) o.set('#2a2622');
    if (y < 0.25) o.multiplyScalar(0.7 + y * 1.2);
    col[i * 3] = o.r; col[i * 3 + 1] = o.g; col[i * 3 + 2] = o.b;
  }
  g.setAttribute('color', new THREE.BufferAttribute(col, 3));
  return g;
}
// Trunk + branches: a lathed, slightly wobbly trunk with a root flare and limbs reaching into the crown.
function trunkGeo(height, r0, branches, seed, color, birch = false) {
  const prof = [[r0 * 1.7, 0], [r0 * 1.15, 0.12], [r0, 0.35], [r0 * 0.86, height * 0.55], [r0 * 0.6, height * 0.92], [r0 * 0.35, height]];
  const t = new THREE.LatheGeometry(prof.map(([r, y]) => new THREE.Vector2(r, y)), 10, 0, TAU);
  const P = t.attributes.position;
  for (let i = 0; i < P.count; i++) {
    const x = P.getX(i), y = P.getY(i), z = P.getZ(i), a = Math.atan2(z, x), k = 1 + (noise3(Math.cos(a) * 2 + seed, y * 1.6, Math.sin(a) * 2) - 0.5) * 0.35;
    const bend = Math.sin(y * 0.9 + seed) * 0.05 * y;
    P.setXYZ(i, x * k + bend, y, z * k);
  }
  t.computeVertexNormals();
  const kit = new Kit().add(t, null);
  const r = rng(seed * 97 + 5);
  for (let i = 0; i < branches.length; i++) {
    const [y, len, tilt] = branches[i], ang = (i / branches.length) * TAU + r() * 0.8;
    const b = new THREE.CylinderGeometry(r0 * 0.22, r0 * 0.45, len, 7);
    b.translate(0, len / 2, 0);
    kit.add(b, null, M4(0, y, 0, 0, ang, 0).multiply(M4(0, 0, 0, 0, 0, -tilt)));
  }
  return barkColors(kit.build({ colors: false }), color, { birch, seed });
}
// Tree catalogue: each kind is one trunk geometry and one crown geometry, both vertex-coloured.
const TREE_KINDS = ['oak', 'maple', 'pine', 'birch'];
export function treeGeo(kind) {
  return cache('tree-' + kind, () => {
    const kit = new Kit(), r = rng(kind.length * 31 + 7);
    let trunk, crown, center, rad;
    if (kind === 'pine') {
      trunk = trunkGeo(4.6, 0.15, [], 3, '#6a4632');
      const tiers = 7;
      for (let i = 0; i < tiers; i++) {
        const k = i / (tiers - 1), R = 1.6 - k * 1.2, y0 = 0.85 + k * 2.75, h = 1.75 - k * 0.55;
        const prof = [[0.02, h], [R * 0.3, h * 0.72], [R * 0.68, h * 0.32], [R, 0.02], [R * 0.9, -0.08], [R * 0.4, -0.02], [0.02, 0.05]];
        const g = new THREE.LatheGeometry(prof.map(([a, b]) => new THREE.Vector2(a, b)), 16);
        const P = g.attributes.position;
        for (let j = 0; j < P.count; j++) {   // jagged, drooping branch tips
          const x = P.getX(j), y = P.getY(j), z = P.getZ(j), a = Math.atan2(z, x), rr = Math.hypot(x, z);
          const tip = Math.pow(rr / R, 2) * (0.5 + 0.5 * Math.sin(a * 9 + i * 1.7)) * 0.16 * R;
          const s = 1 + (noise3(Math.cos(a) * 3 + i, y, Math.sin(a) * 3) - 0.5) * 0.25;
          P.setXYZ(j, x * s, y - tip, z * s);
        }
        g.computeVertexNormals();
        kit.add(g, null, M4(0, y0, 0, 0, r() * TAU, 0));
      }
      crown = kit.build({ colors: false }); center = new THREE.Vector3(0, 2.8, 0); rad = 1.8;
      shadeCrown(crown, '#2f5a40', center, rad, { top: '#7fa35c', topK: 0.35, seed: 3 });
    } else {
      const birch = kind === 'birch';
      const H = birch ? 3.0 : kind === 'maple' ? 2.2 : 2.0;
      trunk = trunkGeo(H + 0.5, birch ? 0.12 : 0.17, birch ? [[1.6, 1.1, 0.5], [2.1, 0.9, 0.6]] : [[1.4, 1.2, 0.75], [1.6, 1.1, 0.85], [1.75, 1.0, 0.7], [1.9, 0.9, 0.5]], kind.length, birch ? '#e9e4da' : '#5b4332', birch);
      // Crown: clumps arranged as a big rounded mass (oak), a taller dome (maple) or a narrow column (birch).
      const blobs = [];
      if (kind === 'oak') { blobs.push([0, 2.85, 0, 1.15]); for (let i = 0; i < 6; i++) { const a = i / 6 * TAU + 0.3; blobs.push([Math.cos(a) * 0.95, 2.45 + (i % 2) * 0.35, Math.sin(a) * 0.95, 0.78 + r() * 0.18]); } for (let i = 0; i < 3; i++) { const a = i / 3 * TAU; blobs.push([Math.cos(a) * 0.5, 3.45, Math.sin(a) * 0.5, 0.7]); } }
      if (kind === 'maple') { blobs.push([0, 3.0, 0, 1.1]); for (let i = 0; i < 5; i++) { const a = i / 5 * TAU; blobs.push([Math.cos(a) * 0.8, 2.7 + r() * 0.5, Math.sin(a) * 0.8, 0.8]); } blobs.push([0, 3.85, 0, 0.75]); for (let i = 0; i < 4; i++) { const a = i / 4 * TAU + 0.6; blobs.push([Math.cos(a) * 0.55, 3.6, Math.sin(a) * 0.55, 0.6]); } }
      if (kind === 'birch') { for (let i = 0; i < 7; i++) { const a = i * 2.4; blobs.push([Math.cos(a) * 0.35, 2.6 + i * 0.38, Math.sin(a) * 0.35, 0.72 - i * 0.045]); } }
      let cx = 0, cy = 0, cz = 0;
      blobs.forEach(([x, y, z, s], i) => { kit.add(clump(i + kind.length, 2, 0.22), null, M4(x, y, z, r() * 3, r() * 3, r() * 3, s, s * (birch ? 1.15 : 0.92), s)); cx += x; cy += y; cz += z; });
      center = new THREE.Vector3(cx / blobs.length, cy / blobs.length - 0.2, cz / blobs.length); rad = birch ? 1.4 : 1.9;
      crown = kit.build({ colors: false });
      shadeCrown(crown, { oak: '#4f8a3f', maple: '#5b9442', birch: '#7aa548' }[kind], center, rad, { top: kind === 'birch' ? '#e6ef9a' : '#d3e68a', seed: kind.length });
    }
    return { trunk, crown };
  });
}
export const treeKind = (x, z, s) => { const h = Math.abs(Math.sin(x * 12.9898 + z * 78.233) * 43758.5453) % 1; return s >= 1.2 && h < 0.45 ? 'pine' : TREE_KINDS[Math.floor(h * 4)]; };

// Plant every tree registered with f.tree() as instanced meshes: two draw calls per kind for the whole city.
export function plantTrees(f, list) {
  const byKind = new Map();
  for (const t of list) { const k = t.kind || treeKind(t.x, t.z, t.s); if (!byKind.has(k)) byKind.set(k, []); byKind.get(k).push(t); }
  const barkMat = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.95 }); f.enhance(barkMat);
  const leafMat = windMaterial(f, new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.78 }), { amp: 0.018, flutter: 0.014, from: 1.4 });
  const m = new THREE.Matrix4(), tint = new THREE.Color();
  f.treeMeshes = [];
  for (const [kind, ts] of byKind) {
    const G = treeGeo(kind), trunk = new THREE.InstancedMesh(G.trunk, barkMat, ts.length), crown = new THREE.InstancedMesh(G.crown, leafMat, ts.length);
    ts.forEach((t, i) => {
      const r = rng(Math.round(t.x * 131 + t.z * 71 + 999)), s = t.s * (0.92 + r() * 0.16);
      m.compose(V.set(t.x, 0, -t.z), Q.setFromEuler(E.set(0, r() * TAU, 0)), S.set(s, s * (0.94 + r() * 0.14), s));
      trunk.setMatrixAt(i, m); crown.setMatrixAt(i, m);
      crown.setColorAt(i, tint.setHSL(0.02 * (r() - 0.5), 0, 0).setRGB(0.9 + r() * 0.18, 0.92 + r() * 0.14, 0.86 + r() * 0.16));
    });
    for (const im of [trunk, crown]) { im.castShadow = true; im.receiveShadow = true; im.computeBoundingSphere(); f.scene.add(im); f.treeMeshes.push(im); }
  }
}
// A small bush or hedge clump (vertex-coloured), for planters, gardens and yards.
export function bushGeo(seed = 1) {
  return cache('bush' + seed, () => {
    const kit = new Kit(), r = rng(seed * 7 + 3), n = 4 + (seed % 3);
    for (let i = 0; i < n; i++) { const a = i / n * TAU + r(), d = i ? 0.32 : 0, s = i ? 0.32 + r() * 0.12 : 0.45; kit.add(clump(seed + i, 2, 0.24), null, M4(Math.cos(a) * d, 0.34 + (i ? r() * 0.12 : 0.08), Math.sin(a) * d, r() * 3, r() * 3, 0, s, s * 0.85, s)); }
    const g = kit.build({ colors: false });
    return shadeCrown(g, ['#4f8a3f', '#3f7a3a', '#5d9a48'][seed % 3], new THREE.Vector3(0, 0.25, 0), 0.6, { seed });
  });
}
// Flowers: little stems with round blooms, merged (vertex colours), centred on a bed of size w × d.
export function flowerBedGeo(w, d, seed = 1, cols = ['#ff6b8a', '#ffd166', '#ffffff', '#c77dff', '#ff8f5e']) {
  return cache(['fbed', w, d, seed].join('|'), () => {
    const kit = new Kit(), r = rng(seed * 17 + 1), n = Math.max(4, Math.round(w * d * 20));
    for (let i = 0; i < n; i++) {
      const x = (r() - 0.5) * w * 0.9, z = (r() - 0.5) * d * 0.9, h = 0.12 + r() * 0.16;
      kit.at(cyl(5), '#4a7a34', x, h / 2, z, 0, 0, 0, 0.008, h, 0.008);
      kit.at(sphere(6), cols[Math.floor(r() * cols.length)], x, h, z, 0, 0, 0, 0.035 + r() * 0.02, 0.025, 0.035 + r() * 0.02);
      if (r() < 0.35) kit.at(sphere(4), '#5d9a48', x + 0.03, h * 0.5, z, 0.5, r() * 3, 0, 0.03, 0.012, 0.018);
    }
    for (let i = 0; i < Math.round(n / 5); i++) kit.add(clump(i + seed, 1, 0.25), '#4f8a3f', M4((r() - 0.5) * w * 0.85, 0.05, (r() - 0.5) * d * 0.85, 0, 0, 0, 0.09, 0.07, 0.09));
    return kit.build();
  });
}

// ---------- people ----------
// Geometry for one person, split into the rigid parts the animation system moves (hips, knees, shoulders,
// elbows, torso, head, eyes, brows, mouth). Each part is one vertex-coloured mesh.
const HAIRSTYLES = ['short', 'long', 'bun', 'curly', 'buzz', 'pony', 'short', 'side'];
const IRIS = ['#5a3a22', '#3b6a9a', '#4a7a4a', '#2a1c14', '#7a5a2a'];
const shade = (c, k) => '#' + new THREE.Color(c).multiplyScalar(k).getHexString();
function shapedSphere(seg, test) {   // a sphere with some vertices pulled inside (hidden), e.g. a hairline
  const g = new THREE.SphereGeometry(1, seg, Math.round(seg * 0.75)), P = g.attributes.position;
  for (let i = 0; i < P.count; i++) { V.fromBufferAttribute(P, i); const k = test(V.x, V.y, V.z); if (k !== 1) P.setXYZ(i, V.x * k, V.y * k, V.z * k); }
  g.computeVertexNormals(); return g;
}
export function personGeos(o) {
  const r = rng(o.seed ?? 1), hi = o.hi !== false, SEG = hi ? 14 : 10, LS = hi ? 10 : 7;
  const skin = o.skin, shirt = o.shirt, pants = o.pants, hair = o.hair;
  const style = o.style || ['tee', 'long', 'hoodie', 'jacket', 'tee'][Math.floor(r() * 5)];
  const hs = o.hairStyle || (o.hat ? 'short' : HAIRSTYLES[Math.floor(r() * HAIRSTYLES.length)]);
  const shoe = o.shoe || ['#24262c', '#e8e4dc', '#6b3d24', '#2b3a55', '#c94040'][Math.floor(r() * 5)], sole = shoe === '#e8e4dc' ? '#cfcac0' : '#ecebe6';
  const G = {};
  // Pelvis (static on the body root): hips in trouser colour.
  G.pelvis = new Kit().at(sphere(SEG), pants, 0, 0.93, 0, 0, 0, 0, 0.17, 0.12, 0.115).build();
  // Torso (pivot at the waist, y 0.96): a lathed chest, shoulders, neck, collar, belt and the outfit's details.
  const tk = new Kit();
  const tprof = [[0.152, -0.02], [0.158, 0.08], [0.172, 0.2], [0.19, 0.33], [0.198, 0.42], [0.186, 0.49], [0.145, 0.535], [0.075, 0.57], [0.001, 0.578]];
  tk.add(lathe('torso', tprof, 18), shirt, M4(0, 0, 0, 0, 0, 0, 1, 1, 0.64));
  for (const x of [-1, 1]) tk.at(sphere(SEG), shirt, x * 0.185, 0.46, 0, 0, 0, 0, 0.078, 0.07, 0.07);
  tk.at(cyl(LS), skin, 0, 0.62, 0, 0, 0, 0, 0.052, 0.14, 0.05);
  tk.add(torus(1, 0.22, 6, 18), shade(shirt, 0.82), M4(0, 0.565, 0.005, Math.PI / 2, 0, 0, 0.068, 0.068, 0.07));
  tk.add(torus(1, 0.1, 6, 24), '#2b211c', M4(0, 0.005, 0, Math.PI / 2, 0, 0, 0.158, 0.103, 0.14));
  tk.at(rbox(0.045, 0.032, 0.012, 0.004), '#c9a24a', 0, 0.005, -0.104);
  if (style === 'hoodie') {
    tk.at(sphere(SEG), shade(shirt, 0.9), 0, 0.53, 0.085, 0, 0, 0, 0.12, 0.07, 0.07);
    tk.at(rbox(0.2, 0.09, 0.02, 0.008), shade(shirt, 0.9), 0, 0.14, -0.108, 0.08, 0, 0);
    for (const x of [-0.03, 0.03]) tk.at(cyl(5), '#f4f2ee', x, 0.46, -0.122, 0.12, 0, 0, 0.004, 0.12, 0.004);
  } else if (style === 'jacket') {
    tk.at(rbox(0.07, 0.44, 0.02, 0.008), o.inner || '#f1efe9', 0, 0.28, -0.118, -0.05, 0, 0);
    for (const x of [-1, 1]) tk.at(rbox(0.05, 0.2, 0.012, 0.005), shade(shirt, 0.78), x * 0.05, 0.44, -0.12, -0.08, 0, x * 0.35);
    for (const x of [-1, 1]) tk.at(rbox(0.07, 0.006, 0.01, 0.002), shade(shirt, 0.7), x * 0.1, 0.16, -0.122);
  } else if (style === 'long') {
    for (let i = 0; i < 4; i++) tk.at(sphere(6), shade(shirt, 0.7), 0, 0.1 + i * 0.11, -0.124 - i * 0.004, 0, 0, 0, 0.008, 0.008, 0.004);
    tk.at(rbox(0.012, 0.46, 0.006, 0.003), shade(shirt, 0.88), 0, 0.28, -0.122);
  } else {
    tk.at(rbox(0.1, 0.07, 0.008, 0.004), o.print || shade(shirt, 1.35), 0, 0.33, -0.124, -0.08, 0, 0);
  }
  if (o.vest) {
    const vprof = [[0.166, 0.06], [0.18, 0.2], [0.2, 0.33], [0.208, 0.42], [0.196, 0.5]];
    tk.add(new THREE.LatheGeometry(vprof.map(([a, b]) => new THREE.Vector2(a, b)), 18), o.vest, M4(0, 0, 0, 0, 0, 0, 1, 1, 0.66));
    for (const y of [0.2, 0.32]) tk.add(torus(1, 0.06, 4, 24), '#d9dde2', M4(0, y, 0, Math.PI / 2, 0, 0, y > 0.25 ? 0.205 : 0.186, y > 0.25 ? 0.136 : 0.124, 0.08));
  }
  G.torso = tk.build();
  // Legs: thigh (hip pivot) and shin + shoe (knee pivot).
  G.thigh = new Kit().add(limb(0.096, 0.47, 0.8, LS), pants).build();
  const sk = new Kit().add(limb(0.077, 0.42, 0.8, LS), pants);
  sk.at(cyl(LS), shade(pants, 0.85), 0, -0.375, 0, 0, 0, 0, 0.066, 0.03, 0.066);
  sk.at(sphere(LS + 2), shoe, 0, -0.405, -0.045, 0, 0, 0, 0.064, 0.05, 0.135);
  sk.at(rbox(0.122, 0.034, 0.27, 0.014), sole, 0, -0.441, -0.045);
  if (shoe !== '#e8e4dc') sk.at(rbox(0.05, 0.006, 0.07, 0.003), sole, 0, -0.37, -0.1, -0.35, 0, 0);
  G.shin = sk.build();
  // Arms: upper arm (shoulder pivot) and forearm + hand (elbow pivot).
  const sleeve = style === 'tee' ? skin : shirt;
  const uk = new Kit().add(limb(0.068, 0.3, 0.84, LS), shirt);
  if (style === 'tee') uk.at(cyl(LS), shade(shirt, 0.9), 0, -0.12, 0, 0, 0, 0, 0.072, 0.03, 0.072);
  G.upper = uk.build();
  const fore = side => {
    const fk = new Kit().add(limb(style === 'tee' ? 0.05 : 0.057, 0.27, 0.82, LS), sleeve);
    if (style !== 'tee') fk.at(cyl(LS), shade(shirt, 0.82), 0, -0.25, 0, 0, 0, 0, 0.05, 0.035, 0.05);
    fk.at(sphere(LS + 2), skin, 0, -0.315, -0.004, 0, 0, 0, 0.04, 0.062, 0.027);
    fk.at(capsule(0.013, 0.03, 3, 6), skin, -side * 0.028, -0.3, -0.022, 0.4, 0, -side * 0.5);
    return fk.build();
  };
  G.fore = fore(1); G.foreL = fore(-1);
  // Head (pivot at the neck top, y 1.66): skull, jaw, ears, nose and hair.
  const hk = new Kit();
  hk.at(sphere(SEG), skin, 0, 0.015, 0.005, 0, 0, 0, 0.132, 0.15, 0.142);
  hk.at(sphere(SEG), skin, 0, -0.05, -0.018, 0, 0, 0, 0.108, 0.085, 0.11);
  for (const x of [-1, 1]) { hk.at(sphere(10), shade(skin, 0.94), x * 0.128, 0, 0.018, 0, 0, 0, 0.022, 0.042, 0.03); }
  hk.at(sphere(10), shade(skin, 0.96), 0, -0.012, -0.128, 0.25, 0, 0, 0.02, 0.034, 0.03);
  hk.at(sphere(10), shade(skin, 0.97), 0, -0.035, -0.14, 0, 0, 0, 0.018, 0.015, 0.016);
  for (const x of [-1, 1]) hk.at(sphere(8), shade(skin, 0.985), x * 0.068, -0.038, -0.1, 0, 0, 0, 0.028, 0.02, 0.016);
  const hairBase = (sc, clip = true) => shapedSphere(SEG, (x, y, z) => (clip && ((z < -0.15 && y < 0.42) || (Math.abs(x) > 0.72 && y < -0.05 && z < 0.4) || y < -0.55)) ? 0.86 : 1);
  if (hs !== 'bald') {
    const cs = hs === 'curly' ? 1.16 : hs === 'buzz' ? 1.015 : 1.065;
    let hg = hairBase(cs);
    if (hs === 'curly') {
      const P = hg.attributes.position;
      for (let i = 0; i < P.count; i++) { V.fromBufferAttribute(P, i); const n = noise3(V.x * 7, V.y * 7, V.z * 7); P.setXYZ(i, V.x * (1 + n * 0.12), V.y * (1 + n * 0.12), V.z * (1 + n * 0.12)); }
      hg.computeVertexNormals();
    }
    hk.add(hg, hair, M4(0, 0.025, 0.012, 0, 0, 0, 0.132 * cs, 0.15 * cs, 0.142 * cs));
    if (hs === 'short' || hs === 'side') hk.at(sphere(12), hair, hs === 'side' ? 0.04 : 0, 0.12, -0.1, -0.5, 0, hs === 'side' ? -0.4 : 0, 0.085, 0.035, 0.05);
    if (hs === 'long') { hk.at(sphere(SEG), hair, 0, -0.1, 0.07, 0.15, 0, 0, 0.128, 0.17, 0.075); for (const x of [-1, 1]) hk.at(sphere(12), hair, x * 0.112, -0.07, 0.0, 0, 0, x * 0.1, 0.035, 0.13, 0.06); }
    if (hs === 'bun') hk.at(sphere(14), hair, 0, 0.15, 0.08, 0, 0, 0, 0.06, 0.055, 0.06);
    if (hs === 'pony') { hk.at(sphere(10), hair, 0, 0.07, 0.15, 0, 0, 0, 0.035, 0.035, 0.035); hk.add(limb(0.033, 0.24, 0.5, 8), hair, M4(0, 0.07, 0.16, -0.35, 0, 0)); }
  }
  if (o.beard) { hk.add(shapedSphere(SEG, (x, y, z) => (y > -0.15 || z > 0.35) ? 0.85 : 1), hair, M4(0, -0.05, -0.022, 0, 0, 0, 0.114, 0.092, 0.116)); }
  if (o.glasses) {
    for (const x of [-1, 1]) hk.add(torus(1, 0.16, 6, 16), '#1d2228', M4(x * 0.05, 0.025, -0.134, 0, 0, 0, 0.026, 0.024, 0.02));
    hk.at(cyl(6), '#1d2228', 0, 0.03, -0.136, 0, 0, Math.PI / 2, 0.004, 0.05, 0.004);
    for (const x of [-1, 1]) hk.at(cyl(6), '#1d2228', x * 0.076, 0.03, -0.07, Math.PI / 2, 0, 0, 0.004, 0.13, 0.004);
  }
  G.head = hk.build();
  // Face parts with their own pivots (blink, brows up, talking).
  const iris = IRIS[Math.floor(r() * IRIS.length)];
  const ek = new Kit();
  ek.at(sphere(12), '#f7f4ee', 0, 0, 0, 0, 0, 0, 0.029, 0.026, 0.015);
  ek.at(sphere(10), iris, 0, 0, -0.0115, 0, 0, 0, 0.0165, 0.0165, 0.006);
  ek.at(sphere(8), '#101216', 0, 0, -0.0155, 0, 0, 0, 0.008, 0.008, 0.004);
  ek.at(sphere(6), '#ffffff', 0.005, 0.006, -0.018, 0, 0, 0, 0.0035, 0.0035, 0.002);
  G.eye = ek.build();
  G.brow = new Kit().add(capsule(0.0085, 0.042, 3, 6), hair, M4(0, 0, 0, 0, 0, Math.PI / 2)).build();
  G.mouth = new Kit().at(rbox(0.052, 0.016, 0.014, 0.006), '#7a2f2a', 0, 0, 0).at(rbox(0.046, 0.006, 0.012, 0.003), '#f4efe6', 0, 0.002, -0.002).build();
  G.style = style; G.hs = hs;
  return G;
}

// ---------- vehicles ----------
// Bodies are extruded from a side profile with real wheel arches, so they read as cars rather than boxes.
// Profile space: u along the car (+ = front), v up; extruded across the width. Placed so the front faces -Z.
const toCar = (w) => new THREE.Matrix4().makeRotationY(Math.PI / 2).multiply(new THREE.Matrix4().makeTranslation(0, 0, -w / 2));
const CAR_TYPES = {
  sedan: { h: 1.95, wb: 1.22, wr: 0.34, clr: 0.26, W: 1.62, belt: 0.88, beltR: 0.9, hood: 0.8, nose: 0.62, cowl: 0.95, tail: 0.42, roof: 1.36, rRoof: -0.98, fRoof: 0.3, rBase: -1.38, fBase: 0.98, cW: 1.28 },
  suv:   { h: 2.15, wb: 1.36, wr: 0.4, clr: 0.36, W: 1.7, belt: 1.08, beltR: 1.12, hood: 1.0, nose: 0.82, cowl: 1.12, tail: 0.12, roof: 1.78, rRoof: -1.86, fRoof: 0.2, rBase: -1.98, fBase: 1.02, cW: 1.42 },
  hatch: { h: 1.78, wb: 1.14, wr: 0.32, clr: 0.24, W: 1.56, belt: 0.86, beltR: 0.92, hood: 0.78, nose: 0.6, cowl: 0.9, tail: 0.14, roof: 1.38, rRoof: -1.38, fRoof: 0.2, rBase: -1.62, fBase: 0.92, cW: 1.26 },
};
function bodyProfile(T) {
  const { h, wb, wr, clr, belt, beltR, hood, nose, cowl, tail } = T, ar = wr + 0.07, s = new THREE.Shape();
  s.moveTo(-h + 0.1, clr);
  s.lineTo(-wb - ar, clr); s.absarc(-wb, wr, ar, Math.PI, 0, true); s.lineTo(-wb + ar, clr);
  s.lineTo(wb - ar, clr); s.absarc(wb, wr, ar, Math.PI, 0, true); s.lineTo(wb + ar, clr);
  s.lineTo(h - 0.14, clr);
  s.quadraticCurveTo(h + 0.03, clr + 0.01, h + 0.03, clr + 0.2);
  s.lineTo(h + 0.01, nose);
  s.quadraticCurveTo(h - 0.02, hood + 0.04, h - 0.3, hood);
  s.lineTo(cowl, belt);
  s.lineTo(-h + tail + 0.15, beltR);
  s.quadraticCurveTo(-h - 0.02, beltR + 0.01, -h - 0.02, beltR - 0.18);
  s.lineTo(-h, clr + 0.16);
  s.quadraticCurveTo(-h, clr, -h + 0.1, clr);
  return s;
}
function cabinPts(T) { return [[T.rBase, T.beltR - 0.02], [T.rRoof, T.roof], [T.fRoof, T.roof], [T.fBase, T.belt - 0.02]]; }
function quadGeo(a, b, c, d) {   // two triangles a-b-c, a-c-d
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute([...a, ...b, ...c, ...a, ...c, ...d], 3));
  g.setAttribute('uv', new THREE.Float32BufferAttribute([0, 0, 1, 0, 1, 1, 0, 0, 1, 1, 0, 1], 2));
  g.computeVertexNormals(); return g;
}
const lerpU = (p, q, v) => p[0] + (q[0] - p[0]) * ((v - p[1]) / (q[1] - p[1]));
function sideWindows(T, x, sign) {   // dark glass set into the cabin sides, split by the B-pillar
  const [A, B, Cc, D] = cabinPts(T), vb = Math.max(T.belt, T.beltR) + 0.04, vt = T.roof - 0.08, bU = (T.rRoof + T.fRoof) / 2 + 0.12;
  const f0 = lerpU(D, Cc, vb) - 0.07, f1 = lerpU(D, Cc, vt) - 0.07, r0 = lerpU(A, B, vb) + 0.07, r1 = lerpU(A, B, vt) + 0.07;
  const out = [];
  for (const poly of [[[bU + 0.05, vb], [f0, vb], [f1, vt], [bU + 0.05, vt]], [[r0, vb], [bU - 0.05, vb], [bU - 0.05, vt], [r1, vt]]]) {
    const sh = new THREE.Shape(poly.map(([u, v]) => new THREE.Vector2(sign * u, v)));
    const g = new THREE.ShapeGeometry(sh);
    g.applyMatrix4(new THREE.Matrix4().makeRotationY(sign * Math.PI / 2)); g.translate(x, 0, 0);
    out.push(g);
  }
  return out;
}
function wheelGeo(wr, tw, alloy) {
  return cache(['wheel', wr, tw, alloy].join('|'), () => {
    const k = new Kit();
    const prof = [[wr * 0.6, -tw / 2], [wr * 0.88, -tw / 2], [wr * 0.99, -tw / 2 + 0.035], [wr, 0], [wr * 0.99, tw / 2 - 0.035], [wr * 0.88, tw / 2], [wr * 0.6, tw / 2]];
    k.add(new THREE.LatheGeometry(prof.map(([a, b]) => new THREE.Vector2(a, b)), 22), '#1b1d21', M4(0, 0, 0, 0, 0, Math.PI / 2));
    const rim = alloy ? '#c9ccd2' : '#3a3f46';
    k.at(cyl(20), shade(rim, 0.55), 0, 0, 0, 0, 0, Math.PI / 2, wr * 0.62, tw * 0.9, wr * 0.62);
    k.at(torus(1, 0.08, 6, 24), rim, tw * 0.42, 0, 0, 0, Math.PI / 2, 0, wr * 0.6, wr * 0.6, wr * 0.6);
    for (let i = 0; i < 5; i++) { const a = i / 5 * TAU; k.at(rbox(0.03, wr * 0.5, 0.05, 0.012), rim, tw * 0.42, Math.sin(a) * wr * 0.28, Math.cos(a) * wr * 0.28, a, 0, 0); }
    k.at(cyl(12), rim, tw * 0.44, 0, 0, 0, 0, Math.PI / 2, wr * 0.13, 0.04, wr * 0.13);
    return k.build();
  });
}
function paintMat(f, color) {
  f.carPaints ||= new Map();
  if (!f.carPaints.has(color)) {
    const m = new THREE.MeshPhysicalMaterial({ color, roughness: 0.32, metalness: 0.45, clearcoat: 0.8, clearcoatRoughness: 0.12 });
    m.userData.envBoost = 1.5; f.enhance(m); f.carPaints.set(color, m);
  }
  return f.carPaints.get(color);
}
export function glassMat(f) {
  return f.glassMat ||= (() => { const m = new THREE.MeshPhysicalMaterial({ color: '#0f1820', roughness: 0.04, metalness: 0.2, clearcoat: 1 }); m.userData.envBoost = 2.2; f.enhance(m); return m; })();
}
export function shopGlassMat(f) {
  return f.shopGlassM ||= (() => { const m = new THREE.MeshPhysicalMaterial({ color: '#b8d0da', roughness: 0.05, metalness: 0.1, transparent: true, opacity: 0.3, depthWrite: false }); m.userData.envBoost = 2.2; m.userData.noWeather = true; f.enhance(m); return m; })();
}
function carLights(f) {
  return f.carLightMats ||= { head: f.nightMat('#f4f6f2', '#fff1c0', 0.5, 3.2, { rough: 0.15 }), tail: f.nightMat('#8a1820', '#ff2b3b', 0.45, 2.4, { rough: 0.2 }) };
}
const CARS = new Map();
function carGeos(type) {
  if (CARS.has(type)) return CARS.get(type);
  const T = CAR_TYPES[type], W = T.W, cW = T.cW, bev = 0.07;
  const body = new THREE.ExtrudeGeometry(bodyProfile(T), { depth: W, bevelEnabled: true, bevelThickness: bev, bevelSize: 0.06, bevelSegments: 3, curveSegments: 10 });
  body.applyMatrix4(toCar(W));
  const cab = new THREE.Shape(cabinPts(T).map(([u, v]) => new THREE.Vector2(u, v)));
  const cabin = new THREE.ExtrudeGeometry(cab, { depth: cW, bevelEnabled: true, bevelThickness: 0.06, bevelSize: 0.05, bevelSegments: 3, curveSegments: 6 });
  cabin.applyMatrix4(toCar(cW));
  const paint = new Kit().add(body, null).add(cabin, null);
  // Mirrors in body colour.
  for (const x of [-1, 1]) paint.at(rbox(0.16, 0.1, 0.1, 0.03), null, x * (cW / 2 + 0.13), T.belt + 0.08, -(T.fBase - 0.12));
  const P = paint.build({ colors: false });
  // Glass: side windows, windscreen and rear screen, sitting just proud of the cabin.
  const [A, B, Cc, D] = cabinPts(T), sx = cW / 2 + 0.06 + 0.004, gk = new Kit();
  for (const s of [-1, 1]) for (const g of sideWindows(T, s * sx, s)) gk.add(g, null);
  const nrm = (p, q) => { const du = q[0] - p[0], dv = q[1] - p[1], L = Math.hypot(du, dv); return [dv / L, -du / L]; };
  const wq = (p, q, o, inset) => {   // a screen between profile points p→q, pushed out along the outward normal
    const [nu, nv] = nrm(p, q), e = 0.052, x = cW / 2 + 0.02 - inset;
    const P0 = [p[0] + nu * e + (q[0] - p[0]) * 0.05, p[1] + nv * e + (q[1] - p[1]) * 0.05], P1 = [q[0] + nu * e - (q[0] - p[0]) * 0.06, q[1] + nv * e - (q[1] - p[1]) * 0.06];
    const pt = (u, v, xx) => [xx, v, -u];
    return o > 0 ? quadGeo(pt(...P0, -x), pt(...P0, x), pt(...P1, x), pt(...P1, -x)) : quadGeo(pt(...P0, x), pt(...P0, -x), pt(...P1, -x), pt(...P1, x));
  };
  gk.add(wq(D, Cc, 1, 0.04), null); gk.add(wq(A, B, -1, 0.04), null);
  const G = gk.build({ colors: false });
  // Trim: bumpers, grille, plates, handles, skirts, underbody, exhaust, wipers.
  const t = new Kit(), dark = '#22262b', chrome = '#d6dade', fz = -(T.h + 0.05), rz = T.h + 0.04;
  t.at(rbox(W + 0.16, 0.2, 0.2, 0.07), dark, 0, T.clr + 0.12, fz + 0.06);
  t.at(rbox(W + 0.16, 0.2, 0.2, 0.07), dark, 0, T.clr + 0.12, rz - 0.06);
  t.at(rbox(W * 0.42, 0.16, 0.06, 0.03), '#121417', 0, T.nose - 0.15, fz + 0.03);
  t.at(rbox(W * 0.46, 0.2, 0.04, 0.03), chrome, 0, T.nose - 0.15, fz + 0.045);
  for (let i = 0; i < 3; i++) t.at(rbox(W * 0.4, 0.012, 0.03, 0.004), '#3a3f46', 0, T.nose - 0.2 + i * 0.05, fz + 0.01);
  t.at(rbox(0.44, 0.12, 0.02, 0.01), '#f4f2ea', 0, T.clr + 0.13, fz - 0.05);
  t.at(rbox(0.44, 0.12, 0.02, 0.01), '#f4f2ea', 0, T.clr + 0.3, rz + 0.02);
  for (const s of [-1, 1]) {
    t.at(rbox(0.05, 0.08, T.h * 1.1, 0.025), dark, s * (W / 2 + 0.07), T.clr + 0.05, 0);
    for (const u of [0.1, -0.75]) t.at(rbox(0.03, 0.03, 0.16, 0.012), chrome, s * (W / 2 + 0.075), T.belt - 0.12, -u);
    t.at(rbox(0.012, Math.max(0.3, T.belt - T.clr - 0.2), 0.012, 0.004), '#15181c', s * (W / 2 + 0.072), (T.belt + T.clr) / 2, -((T.rRoof + T.fRoof) / 2 + 0.12));
    t.at(rbox(0.012, Math.max(0.3, T.belt - T.clr - 0.2), 0.012, 0.004), '#15181c', s * (W / 2 + 0.072), (T.belt + T.clr) / 2, -(T.fBase - 0.05));
  }
  t.at(rbox(W - 0.1, 0.05, T.wb * 2 - 0.4, 0.02), '#0e1012', 0, T.clr + 0.02, 0);
  t.at(cyl(10), chrome, W * 0.3, T.clr + 0.04, rz + 0.04, Math.PI / 2, 0, 0, 0.035, 0.18, 0.035);
  for (const s of [-1, 1]) t.at(rbox(0.5, 0.015, 0.025, 0.006), '#15181c', s * 0.28, T.belt + 0.06, -(T.fBase - 0.02), 0.5, 0, s * 0.15);
  const wk = new Kit(), wg = wheelGeo(T.wr, 0.24, type !== 'hatch');
  for (const u of [-T.wb, T.wb]) for (const s of [-1, 1]) wk.add(wg, null, M4(s * (W / 2 - 0.05), T.wr, -u, 0, s > 0 ? 0 : Math.PI, 0));
  // Lights: wraparound headlamps with a lit strip, and tail lamps.
  const hk = new Kit(), tk = new Kit();
  for (const s of [-1, 1]) {
    hk.at(rbox(0.36, 0.11, 0.08, 0.04), null, s * (W / 2 - 0.2), T.nose - 0.06, fz + 0.06, 0, s * 0.18, 0);
    tk.at(rbox(0.36, 0.12, 0.06, 0.04), null, s * (W / 2 - 0.18), T.beltR - 0.16, rz, 0, -s * 0.15, 0);
  }
  tk.at(rbox(W * 0.5, 0.03, 0.03, 0.012), null, 0, T.beltR - 0.14, rz + 0.01);
  const out = { paint: P, glass: G, trim: t.build(), wheels: wk.build(), head: hk.build({ colors: false }), tail: tk.build({ colors: false }), T };
  CARS.set(type, out);
  return out;
}
export const carType = color => { let h = 0; for (const ch of color) h = (h * 31 + ch.charCodeAt(0)) % 997; return ['sedan', 'suv', 'hatch', 'sedan'][h % 4]; };
export function carModel(f, color, type = carType(color)) {
  const G = carGeos(type), g = new THREE.Group(), L = carLights(f);
  const add = (geo, mat, shadow = true) => { const m = new THREE.Mesh(geo, mat); m.castShadow = shadow; m.receiveShadow = true; g.add(m); return m; };
  add(G.paint, paintMat(f, color));          // first child: the paint (the minimap reads its colour)
  add(G.glass, glassMat(f), false);
  add(G.trim, f.vcMat(0.45, 0.3));
  add(G.wheels, f.vcMat(0.6, 0.35));
  add(G.head, L.head, false); add(G.tail, L.tail, false);
  g.userData.len = G.T.h * 2; g.userData.type = type;
  return g;
}
// Delivery van: tall cargo body, sloped bonnet, sliding-door seam and big glass.
let VAN = null;
function vanGeos() {
  if (VAN) return VAN;
  const T = { h: 2.3, wb: 1.42, wr: 0.4, clr: 0.34, W: 1.86 }, ar = T.wr + 0.08, s = new THREE.Shape();
  s.moveTo(-T.h + 0.1, T.clr);
  s.lineTo(-T.wb - ar, T.clr); s.absarc(-T.wb, T.wr, ar, Math.PI, 0, true); s.lineTo(-T.wb + ar, T.clr);
  s.lineTo(T.wb - ar, T.clr); s.absarc(T.wb, T.wr, ar, Math.PI, 0, true); s.lineTo(T.wb + ar, T.clr);
  s.lineTo(T.h - 0.15, T.clr); s.quadraticCurveTo(T.h + 0.03, T.clr, T.h + 0.03, T.clr + 0.22);
  s.lineTo(T.h, 0.95); s.quadraticCurveTo(T.h - 0.05, 1.12, T.h - 0.45, 1.16);
  s.lineTo(1.45, 1.3); s.lineTo(0.85, 2.2); s.quadraticCurveTo(0.75, 2.36, 0.5, 2.36);
  s.lineTo(-T.h + 0.12, 2.36); s.quadraticCurveTo(-T.h, 2.36, -T.h, 2.24);
  s.lineTo(-T.h, T.clr + 0.12); s.quadraticCurveTo(-T.h, T.clr, -T.h + 0.1, T.clr);
  const body = new THREE.ExtrudeGeometry(s, { depth: T.W, bevelEnabled: true, bevelThickness: 0.06, bevelSize: 0.05, bevelSegments: 3, curveSegments: 10 });
  body.applyMatrix4(toCar(T.W));
  const gk = new Kit(), hw = T.W / 2 + 0.06 + 0.004;
  const pt = (u, v, x) => [x, v, -u];
  gk.add(quadGeo(pt(1.43, 1.36, -hw + 0.1), pt(1.43, 1.36, hw - 0.1), pt(0.9, 2.16, hw - 0.1), pt(0.9, 2.16, -hw + 0.1)), null);
  for (const sg of [-1, 1]) {
    const sh = new THREE.Shape([[1.32, 1.4], [0.88, 2.08], [0.25, 2.08], [0.25, 1.4]].map(([u, v]) => new THREE.Vector2(sg * u, v)));
    const g = new THREE.ShapeGeometry(sh); g.applyMatrix4(new THREE.Matrix4().makeRotationY(sg * Math.PI / 2)); g.translate(sg * hw, 0, 0); gk.add(g, null);
  }
  const t = new Kit(), dark = '#22262b';
  t.at(rbox(T.W + 0.14, 0.24, 0.2, 0.08), dark, 0, T.clr + 0.12, -(T.h + 0.06));
  t.at(rbox(T.W + 0.14, 0.24, 0.2, 0.08), dark, 0, T.clr + 0.12, T.h + 0.05);
  t.at(rbox(0.9, 0.22, 0.05, 0.03), '#121417', 0, 0.78, -(T.h + 0.05));
  t.at(rbox(0.46, 0.12, 0.02, 0.01), '#f4f2ea', 0, T.clr + 0.14, -(T.h + 0.17));
  t.at(rbox(0.012, 1.8, 0.012, 0.004), '#15181c', 0, 1.3, T.h + 0.075);
  for (const sg of [-1, 1]) {
    t.at(rbox(0.012, 1.7, 0.012, 0.004), '#15181c', sg * (hw + 0.004), 1.3, 0.25);
    t.at(rbox(0.012, 1.7, 0.012, 0.004), '#15181c', sg * (hw + 0.004), 1.3, -0.3);
    t.at(rbox(0.04, 0.03, 0.18, 0.012), '#c9ccd2', sg * (hw + 0.01), 1.25, -0.5);
    t.at(rbox(0.16, 0.22, 0.1, 0.03), dark, sg * (hw + 0.1), 1.55, -1.3);
    t.at(rbox(0.06, 0.1, T.h * 1.7, 0.03), dark, sg * (hw + 0.005), T.clr + 0.06, 0);
  }
  t.at(rbox(T.W - 0.1, 0.05, T.wb * 2 - 0.5, 0.02), '#0e1012', 0, T.clr + 0.02, 0);
  const wk = new Kit(), wg = wheelGeo(T.wr, 0.26, false);
  for (const u of [-T.wb, T.wb]) for (const sg of [-1, 1]) wk.add(wg, null, M4(sg * (T.W / 2 - 0.04), T.wr, -u, 0, sg > 0 ? 0 : Math.PI, 0));
  const hk = new Kit(), tk = new Kit();
  for (const sg of [-1, 1]) { hk.at(rbox(0.34, 0.14, 0.08, 0.04), null, sg * (T.W / 2 - 0.22), 0.98, -(T.h + 0.0)); tk.at(rbox(0.12, 0.42, 0.06, 0.03), null, sg * (T.W / 2 - 0.02), 1.1, T.h + 0.05); }
  return (VAN = { paint: body, glass: gk.build({ colors: false }), trim: t.build(), wheels: wk.build(), head: hk.build({ colors: false }), tail: tk.build({ colors: false }), T });
}
export function vanModel(f, color = '#f4f6f8') {
  const G = vanGeos(), g = new THREE.Group(), L = carLights(f);
  const add = (geo, mat, shadow = true) => { const m = new THREE.Mesh(geo, mat); m.castShadow = shadow; m.receiveShadow = true; g.add(m); return m; };
  add(G.paint, paintMat(f, color)); add(G.glass, glassMat(f), false); add(G.trim, f.vcMat(0.45, 0.3)); add(G.wheels, f.vcMat(0.6, 0.35));
  add(G.head, L.head, false); add(G.tail, L.tail, false);
  g.userData.half = G.T.W / 2 + 0.11;
  return g;
}

// ---------- street furniture ----------
// Place a merged geometry in the static city (game coords; ry turns it, 0 = front faces game +z).
export function put(f, geo, mat, x, z, y = 0, ry = 0, { bake = true, shadow = true, parent = null, scale = 1 } = {}) {
  const m = new THREE.Mesh(geo, mat);
  m.position.set(x, y, -z); m.rotation.y = ry; m.scale.setScalar(scale);
  m.castShadow = shadow; m.receiveShadow = true;
  (parent || f.scene).add(m);
  if (bake && !parent) m.userData.bake = true;
  return m;
}
const iron = '#2b333a';
// Street lamps. Built with the arm reaching toward -Z; the lens is a separate geometry (it glows at night).
export function lampGeo(style = 'street', H = 4.4) {
  return cache(['lamp', style, H].join('|'), () => {
    const k = new Kit(), lens = new Kit();
    if (style === 'post') {
      k.add(lathe('lpost' + H, [[0.16, 0], [0.16, 0.1], [0.12, 0.16], [0.1, 0.5], [0.075, 0.62], [0.06, H - 0.5], [0.075, H - 0.42], [0.075, H - 0.38], [0.05, H - 0.34]], 16), '#24302a');
      for (let i = 0; i < 8; i++) { const a = i / 8 * TAU; k.at(cyl(6), '#2d3a33', Math.cos(a) * 0.085, 0.95, Math.sin(a) * 0.085, 0, 0, 0, 0.012, 0.8, 0.012); }
      const y0 = H - 0.36;
      k.at(cyl(4, 0.9), '#24302a', 0, y0, 0, 0, Math.PI / 4, 0, 0.13, 0.04, 0.13);
      for (let i = 0; i < 4; i++) { const a = i / 4 * TAU + Math.PI / 4; k.at(cyl(6), '#24302a', Math.cos(a) * 0.15, y0 + 0.25, Math.sin(a) * 0.15, 0, 0, 0, 0.014, 0.5, 0.014); }
      k.at(cone(4), '#24302a', 0, y0 + 0.6, 0, 0, Math.PI / 4, 0, 0.3, 0.22, 0.3);
      k.at(sphere(8), '#c9a24a', 0, y0 + 0.75, 0, 0, 0, 0, 0.035, 0.05, 0.035);
      lens.at(rbox(0.2, 0.42, 0.2, 0.05), null, 0, y0 + 0.25, 0);
    } else {
      const R = style === 'blvd' ? 1.5 : 1.15;
      k.add(lathe('lst' + H, [[0.17, 0], [0.17, 0.08], [0.13, 0.12], [0.11, 0.45], [0.088, 0.56], [0.07, H - 0.4], [0.058, H]], 16), iron);
      k.at(rbox(0.16, 0.24, 0.05, 0.02), '#3d4955', 0, 1.2, -0.09);
      const curve = new THREE.CubicBezierCurve3(new THREE.Vector3(0, H - 0.25, 0), new THREE.Vector3(0, H + 0.25, 0), new THREE.Vector3(0, H + 0.3, -R * 0.5), new THREE.Vector3(0, H + 0.2, -R));
      k.add(new THREE.TubeGeometry(curve, 16, 0.04, 8), iron);
      k.at(sphere(18), '#3d4955', 0, H + 0.18, -R - 0.1, 0.06, 0, 0, 0.2, 0.08, 0.38);
      k.at(sphere(10), iron, 0, H + 0.22, -R + 0.25, 0, 0, 0, 0.07, 0.06, 0.07);
      lens.at(sphere(16), null, 0, H + 0.13, -R - 0.1, 0.06, 0, 0, 0.16, 0.035, 0.32);
    }
    return { pole: k.build(), lens: lens.build({ colors: false }), reach: style === 'post' ? 0 : (style === 'blvd' ? 1.6 : 1.25), top: H };
  });
}
export function lamp(f, x, z, ry, style = 'street', H = 4.4) {
  const L = lampGeo(style, H);
  put(f, L.pole, f.vcMat(0.45, 0.55), x, z, 0, ry);
  put(f, L.lens, f.lampMat, x, z, 0, ry, { shadow: false });
  f.solids.push({ x0: x - 0.15, z0: z - 0.15, x1: x + 0.15, z1: z + 0.15 });
  return { hx: x - Math.sin(ry) * L.reach, hz: z + Math.cos(ry) * L.reach };
}
// Park bench: cast-iron end frames and wooden slats. 1.6 m long along x.
export function benchGeo(wood = '#a8784c') {
  return cache('bench' + wood, () => {
    const k = new Kit();
    const frame = new THREE.Shape();
    frame.moveTo(-0.22, 0); frame.lineTo(-0.16, 0); frame.lineTo(-0.12, 0.38); frame.lineTo(0.16, 0.38); frame.lineTo(0.2, 0); frame.lineTo(0.26, 0);
    frame.lineTo(0.21, 0.44); frame.lineTo(-0.15, 0.46); frame.lineTo(-0.27, 0.95); frame.lineTo(-0.32, 0.93); frame.lineTo(-0.2, 0.42); frame.lineTo(-0.22, 0);
    const fg = new THREE.ExtrudeGeometry(frame, { depth: 0.05, bevelEnabled: true, bevelThickness: 0.01, bevelSize: 0.01, bevelSegments: 1 });
    for (const x of [-0.72, 0.67]) k.add(fg, iron, new THREE.Matrix4().makeRotationY(-Math.PI / 2).premultiply(new THREE.Matrix4().makeTranslation(x, 0, 0)));
    for (let i = 0; i < 5; i++) k.at(rbox(1.66, 0.04, 0.075, 0.015), shade(wood, 0.92 + (i % 2) * 0.12), 0, 0.47, -0.17 + i * 0.085);
    for (let i = 0; i < 3; i++) k.at(rbox(1.66, 0.075, 0.035, 0.015), shade(wood, 0.95 + (i % 2) * 0.1), 0, 0.6 + i * 0.12, 0.2 + i * 0.03, -0.25, 0, 0);
    for (const x of [-0.72, 0.72]) k.at(rbox(0.05, 0.04, 0.4, 0.015), iron, x, 0.66, -0.06);
    return k.build();
  });
}
export function bench(f, x, z, ry, wood) { put(f, benchGeo(wood), f.vcMat(0.7, 0.2), x, z, 0, ry); f.solids.push({ x0: x - 0.7, z0: z - 0.7, x1: x + 0.7, z1: z + 0.7 }); }
export function binGeo(color = '#2f6b5a') {
  return cache('bin' + color, () => {
    const k = new Kit(), prof = [];
    for (let i = 0; i <= 12; i++) prof.push([0.25 + (i % 2 ? 0.012 : 0), 0.05 + i * 0.065]);
    k.add(lathe('binb', [[0.2, 0], [0.24, 0.03], ...prof, [0.22, 0.86], [0.001, 0.86]], 24), color);
    k.add(lathe('binl', [[0.28, 0], [0.28, 0.05], [0.22, 0.1], [0.1, 0.16], [0.001, 0.17]], 24), shade(color, 0.8), M4(0, 0.85, 0));
    k.at(rbox(0.18, 0.08, 0.04, 0.02), '#15181c', 0, 0.9, -0.215);
    k.add(torus(1, 0.05, 6, 24), '#c9ccd2', M4(0, 0.6, 0, Math.PI / 2, 0, 0, 0.262, 0.262, 0.262));
    return k.build();
  });
}
export function hydrantGeo(color = '#d8433d') {
  return cache('hyd' + color, () => {
    const k = new Kit(), dk = shade(color, 0.75);
    k.add(lathe('hydb', [[0.17, 0], [0.17, 0.05], [0.12, 0.08], [0.11, 0.47], [0.14, 0.5], [0.14, 0.56], [0.1, 0.6], [0.095, 0.68], [0.06, 0.74], [0.025, 0.77], [0.025, 0.8], [0.001, 0.8]], 20), color);
    for (let i = 0; i < 6; i++) { const a = i / 6 * TAU; k.at(cyl(6), dk, Math.cos(a) * 0.15, 0.565, Math.sin(a) * 0.15, 0, 0, 0, 0.012, 0.02, 0.012); }
    for (const s of [-1, 1]) { k.at(cyl(12), color, s * 0.15, 0.4, 0, 0, 0, Math.PI / 2, 0.045, 0.1, 0.045); k.at(cyl(6), dk, s * 0.205, 0.4, 0, 0, 0, Math.PI / 2, 0.055, 0.03, 0.055); }
    k.at(cyl(12), color, 0, 0.36, -0.14, Math.PI / 2, 0, 0, 0.065, 0.1, 0.065); k.at(cyl(6), dk, 0, 0.36, -0.19, Math.PI / 2, 0, 0, 0.075, 0.03, 0.075);
    return k.build();
  });
}
export function bollardGeo(color = '#ffad5a') {
  return cache('boll' + color, () => new Kit().add(lathe('boll', [[0.13, 0], [0.13, 0.04], [0.11, 0.06], [0.11, 0.78], [0.08, 0.84], [0.001, 0.86]], 18), color)
    .add(torus(1, 0.06, 4, 20), '#f4f2ea', M4(0, 0.62, 0, Math.PI / 2, 0, 0, 0.112, 0.112, 0.112)).add(torus(1, 0.06, 4, 20), '#2b333a', M4(0, 0.7, 0, Math.PI / 2, 0, 0, 0.112, 0.112, 0.112)).build());
}
// Traffic signal housing with a backplate and hooded visors (lenses are added separately so they can light up).
export function signalHeadGeo() {
  return cache('sig', () => {
    const k = new Kit();
    k.at(rbox(0.36, 1.08, 0.28, 0.06), '#1d2329', 0, 0.54, 0);
    k.at(rbox(0.56, 1.28, 0.03, 0.03), '#15191d', 0, 0.54, 0.16);
    k.at(rbox(0.6, 1.32, 0.02, 0.03), '#ffcf3a', 0, 0.54, 0.175);
    const visor = new THREE.CylinderGeometry(0.15, 0.15, 0.2, 14, 1, true, -Math.PI / 2, Math.PI);
    for (let i = 0; i < 3; i++) k.add(visor, '#15191d', M4(0, 0.95 - i * 0.36, -0.24, Math.PI / 2, 0, 0));
    return k.build();
  });
}
export const poleGeo = (H, r = 0.07, color = iron) => cache(['pole', H, r, color].join('|'), () => new Kit().add(lathe('pole' + H + r, [[r * 2, 0], [r * 2, 0.06], [r * 1.4, 0.12], [r * 1.15, 0.4], [r, 0.5], [r * 0.85, H], [r * 0.6, H + 0.03], [0.001, H + 0.04]], 14), color).build());
export function planterGeo(seed = 1, w = 0.9) {
  return cache(['plant', seed, w].join('|'), () => {
    const k = new Kit();
    k.at(rbox(w, 0.6, w, 0.06, 2), '#a39d93', 0, 0.3, 0);
    k.at(rbox(w + 0.06, 0.06, w + 0.06, 0.025, 2), '#b9b3a8', 0, 0.61, 0);
    k.at(rbox(w - 0.1, 0.04, w - 0.1, 0.01, 1), '#3f2c1f', 0, 0.62, 0);
    k.add(bushGeo(seed), null, M4(0, 0.6, 0, 0, seed, 0, w * 0.75, w * 0.6, w * 0.75));
    k.add(flowerBedGeo(w * 0.8, w * 0.8, seed), null, M4(0, 0.62, 0));
    return k.build();
  });
}
export function newsBoxGeo(color) {
  return cache('news' + color, () => {
    const k = new Kit();
    k.at(rbox(0.46, 0.62, 0.4, 0.04), color, 0, 0.62, 0);
    k.at(rbox(0.5, 0.05, 0.44, 0.02), shade(color, 0.8), 0, 0.95, 0);
    k.at(rbox(0.34, 0.22, 0.02, 0.01), '#cfe3ec', 0, 0.74, -0.205);
    k.at(rbox(0.3, 0.16, 0.01, 0.005), '#f4f0e4', 0, 0.73, -0.2);
    k.at(rbox(0.06, 0.08, 0.02, 0.01), '#9aa1a8', 0.16, 0.88, -0.205);
    for (const x of [-0.18, 0.18]) for (const z of [-0.14, 0.14]) k.at(cyl(6), iron, x, 0.16, z, 0, 0, 0, 0.02, 0.32, 0.02);
    return k.build();
  });
}

// ---------- skyline towers ----------
// Facade textures: each tile is 12.8 m square = 8 bays × 4 floors (3.2 m floors), with a matching night-glow map.
function tex(size, draw) {
  const cv = document.createElement('canvas'); cv.width = cv.height = size; draw(cv.getContext('2d'), size);
  const t = new THREE.CanvasTexture(cv); t.colorSpace = THREE.SRGBColorSpace; t.wrapS = t.wrapT = THREE.RepeatWrapping; t.anisotropy = 8; return t;
}
export function facadeTextures() {
  return cache('facades', () => {
    const r = rng(41), lit = Array.from({ length: 32 }, () => (r() < 0.38 ? (r() < 0.7 ? '#ffd89a' : '#cfe6ff') : null));
    const S = 512, bw = S / 8, fh = S / 4, out = {};
    // Glass curtain wall: blue-grey panes with a sky reflection gradient, thin mullions and dark spandrel bands.
    out.glass = tex(S, (c) => {
      for (let y = 0; y < 4; y++) for (let x = 0; x < 8; x++) {
        const g = c.createLinearGradient(x * bw, y * fh, x * bw + bw, y * fh + fh);
        const k = 0.85 + ((x * 7 + y * 3) % 5) * 0.05;
        g.addColorStop(0, `rgb(${120 * k | 0},${150 * k | 0},${178 * k | 0})`); g.addColorStop(0.55, `rgb(${70 * k | 0},${96 * k | 0},${124 * k | 0})`); g.addColorStop(1, `rgb(${52 * k | 0},${70 * k | 0},${92 * k | 0})`);
        c.fillStyle = g; c.fillRect(x * bw, y * fh, bw, fh);
      }
      c.fillStyle = '#2a3440'; for (let y = 0; y < 4; y++) c.fillRect(0, y * fh + fh - 22, S, 22);
      c.fillStyle = '#c6ced6'; for (let x = 0; x <= 8; x++) c.fillRect(x * bw - 2, 0, 4, S); for (let y = 0; y <= 4; y++) { c.fillRect(0, y * fh - 2, S, 3); c.fillRect(0, y * fh + fh - 23, S, 2); }
    });
    out.glassGlow = tex(S, (c) => { c.fillStyle = '#000'; c.fillRect(0, 0, S, S); for (let y = 0; y < 4; y++) for (let x = 0; x < 8; x++) { const k = lit[y * 8 + x]; if (k) { c.fillStyle = k; c.fillRect(x * bw + 3, y * fh + 3, bw - 6, fh - 28); } } });
    // Brick: running bond with stone lintels and sills under paired sash windows.
    out.brick = tex(S, (c) => {
      c.fillStyle = '#8a5a46'; c.fillRect(0, 0, S, S);
      for (let y = 0; y < S; y += 8) for (let x = -((y / 8) % 2) * 8; x < S; x += 16) { const k = 0.85 + h3(x, y, 1) * 0.3; c.fillStyle = `rgb(${150 * k | 0},${86 * k | 0},${64 * k | 0})`; c.fillRect(x + 1, y + 1, 14, 6); }
      for (let y = 0; y < 4; y++) for (let x = 0; x < 8; x++) {
        const wx = x * bw + 14, wy = y * fh + 26, ww = bw - 28, wh = fh - 62;
        c.fillStyle = '#d9d2c2'; c.fillRect(wx - 5, wy - 9, ww + 10, 8); c.fillRect(wx - 4, wy + wh, ww + 8, 7);
        c.fillStyle = '#efe9dc'; c.fillRect(wx - 2, wy - 1, ww + 4, wh + 2);
        const g = c.createLinearGradient(wx, wy, wx, wy + wh); g.addColorStop(0, '#5e7488'); g.addColorStop(1, '#2a3644'); c.fillStyle = g; c.fillRect(wx, wy, ww, wh);
        c.fillStyle = '#efe9dc'; c.fillRect(wx, wy + wh / 2 - 2, ww, 4); c.fillRect(wx + ww / 2 - 1.5, wy, 3, wh);
      }
    });
    out.brickGlow = tex(S, (c) => { c.fillStyle = '#000'; c.fillRect(0, 0, S, S); for (let y = 0; y < 4; y++) for (let x = 0; x < 8; x++) { const k = lit[(y * 8 + x + 5) % 32]; if (k) { c.fillStyle = k; c.fillRect(x * bw + 14, y * fh + 26, bw - 28, fh - 62); } } });
    // Art-deco stone: limestone piers running full height between recessed window strips.
    out.stone = tex(S, (c) => {
      c.fillStyle = '#cfc6b4'; c.fillRect(0, 0, S, S);
      for (let y = 0; y < S; y += 32) { c.fillStyle = 'rgba(0,0,0,.06)'; c.fillRect(0, y, S, 1); }
      for (let x = 0; x < 8; x++) {
        c.fillStyle = '#8f8674'; c.fillRect(x * bw + 16, 0, bw - 32, S);
        for (let y = 0; y < 4; y++) {
          const g = c.createLinearGradient(0, y * fh, 0, y * fh + fh); g.addColorStop(0, '#4f6070'); g.addColorStop(1, '#263240');
          c.fillStyle = g; c.fillRect(x * bw + 19, y * fh + 18, bw - 38, fh - 46);
          c.fillStyle = '#b7ad98'; c.fillRect(x * bw + 16, y * fh + fh - 28, bw - 32, 10);
          c.fillStyle = '#d8cfbc'; c.fillRect(x * bw + 18, y * fh + fh - 24, bw - 36, 3);
        }
      }
      c.fillStyle = '#e2d9c6'; for (let x = 0; x <= 8; x++) c.fillRect(x * bw - 4, 0, 8, S);
    });
    out.stoneGlow = tex(S, (c) => { c.fillStyle = '#000'; c.fillRect(0, 0, S, S); for (let y = 0; y < 4; y++) for (let x = 0; x < 8; x++) { const k = lit[(y * 8 + x + 11) % 32]; if (k) { c.fillStyle = k; c.fillRect(x * bw + 19, y * fh + 18, bw - 38, fh - 46); } } });
    // Street-level shopfronts for tower podiums: lit glass between dark piers.
    out.podium = tex(256, (c, S2) => {
      c.fillStyle = '#2b3036'; c.fillRect(0, 0, S2, S2);
      for (let x = 0; x < 4; x++) { const g = c.createLinearGradient(0, 40, 0, 220); g.addColorStop(0, '#d8b98a'); g.addColorStop(1, '#6b5444'); c.fillStyle = g; c.fillRect(x * 64 + 8, 60, 48, 170); c.fillStyle = '#3a4048'; c.fillRect(x * 64 + 31, 60, 2, 170); }
      c.fillStyle = '#c9a24a'; c.fillRect(0, 24, S2, 8);
    });
    return out;
  });
}
function towerMats(f) {
  return f.towerMats ||= (() => {
    const X = facadeTextures(), M = {};
    const mk = (map, emap, rough, metal, tints) => tints.map(c => { const m = f.nightMat(c, '#ffd89a', 0.04, 1.7, { map, emap, rough }); m.metalness = metal; if (metal > 0.3) m.userData.envBoost = 2.4; return m; });
    M.glass = mk(X.glass, X.glassGlow, 0.12, 0.55, ['#ffffff', '#dfe9f2', '#cfe0e6']);
    M.brick = mk(X.brick, X.brickGlow, 0.85, 0.02, ['#ffffff', '#e8d6c8', '#d9c0b0']);
    M.stone = mk(X.stone, X.stoneGlow, 0.75, 0.04, ['#ffffff', '#efe6d6', '#e2e4e8']);
    M.podium = f.nightMat('#ffffff', '#ffd8a0', 0.35, 1.4, { map: X.podium, emap: X.podium, rough: 0.4 });
    M.trim = { glass: '#5d6672', brick: '#d9d2c2', stone: '#e2d9c6' };
    return M;
  })();
}
// Rooftop water tank on stilts (the classic New York-style tower).
export function waterTankGeo() {
  return cache('wtank', () => {
    const k = new Kit(), wood = '#7a5a44';
    k.add(lathe('wt', [[1.0, 0], [1.05, 0.05], [1.05, 2.0], [1.08, 2.05], [0.6, 2.7], [0.1, 2.9], [0.001, 2.95]], 22), wood, M4(0, 1.6, 0));
    for (const y of [0.5, 1.1, 1.7]) k.add(torus(1, 0.02, 4, 28), '#2b333a', M4(0, 1.6 + y, 0, Math.PI / 2, 0, 0, 1.07, 1.07, 1.07));
    for (let i = 0; i < 4; i++) { const a = i / 4 * TAU + Math.PI / 4; k.at(cyl(6), '#3a3f45', Math.cos(a) * 0.75, 0.8, Math.sin(a) * 0.75, 0, 0, 0, 0.06, 1.6, 0.06); }
    k.at(rbox(1.7, 0.08, 1.7, 0.02), '#3a3f45', 0, 1.6, 0);
    return k.build();
  });
}
export function hvacGeo() {
  return cache('hvac', () => {
    const k = new Kit();
    k.at(rbox(1.6, 0.9, 1.1, 0.06), '#a8afb6', 0, 0.45, 0);
    for (const x of [-0.4, 0.4]) { k.at(cyl(18), '#5e666e', x, 0.91, 0, 0, 0, 0, 0.32, 0.02, 0.32); k.add(torus(1, 0.08, 4, 20), '#7a828a', M4(x, 0.93, 0, Math.PI / 2, 0, 0, 0.32, 0.32, 0.32)); }
    for (let i = 0; i < 8; i++) k.at(rbox(0.02, 0.6, 1.0, 0.005), '#8f969d', -0.79, 0.45, -0.45 + i * 0.13);
    return k.build();
  });
}
// A tower at (bx, bz) (centre), footprint w × w, height h, in one of three styles.
export function tower(f, bx, bz, w, h, i) {
  const M = towerMats(f), r = rng(i * 53 + 17), kind = ['glass', 'brick', 'stone', 'glass', 'brick'][i % 5], mats = M[kind], mat = mats[i % mats.length], trim = M.trim[kind];
  const x0 = bx - w / 2, z0 = bz - w / 2, pod = 4.2;
  // Podium: shopfronts at street level with a canopy band.
  f.box(x0 - 0.3, z0 - 0.3, w + 0.6, w + 0.6, 0, pod, '#fff', { mat: M.podium, tex: true, tile: 6.4 });
  f.box(x0 - 0.55, z0 - 0.55, w + 1.1, w + 1.1, pod, 0.35, kind === 'glass' ? '#39414b' : trim);
  // Shaft, an optional setback, and the crown.
  const set = h > 18 && r() < 0.7, h1 = set ? h * (0.62 + r() * 0.12) : h, w2 = w * (0.7 + r() * 0.12);
  f.box(x0, z0, w, w, pod + 0.35, h1 - pod - 0.35, '#fff', { mat, tex: true, tile: 12.8 });
  if (kind !== 'glass') for (const [cx, cz] of [[x0, z0], [x0 + w, z0], [x0, z0 + w], [x0 + w, z0 + w]]) f.box(cx - 0.25, cz - 0.25, 0.5, 0.5, pod + 0.35, h1 - pod - 0.35, trim);
  f.box(x0 - 0.3, z0 - 0.3, w + 0.6, w + 0.6, h1, 0.45, trim);
  let top = h1 + 0.45, tw = w;
  if (set) {
    const s0x = bx - w2 / 2, s0z = bz - w2 / 2;
    f.box(s0x, s0z, w2, w2, top, h - h1, '#fff', { mat, tex: true, tile: 12.8 });
    f.box(s0x - 0.25, s0z - 0.25, w2 + 0.5, w2 + 0.5, h - 0.05 + 0.45, 0.4, trim);
    top = h + 0.8; tw = w2;
  }
  // Parapet and rooftop gear.
  f.box(bx - tw / 2, bz - tw / 2, tw, 0.2, top, 0.7, trim); f.box(bx - tw / 2, bz + tw / 2 - 0.2, tw, 0.2, top, 0.7, trim);
  f.box(bx - tw / 2, bz - tw / 2, 0.2, tw, top, 0.7, trim); f.box(bx + tw / 2 - 0.2, bz - tw / 2, 0.2, tw, top, 0.7, trim);
  f.box(bx - tw / 2 + 0.2, bz - tw / 2 + 0.2, tw - 0.4, tw - 0.4, top, 0.05, '#4a5058');
  const vc = f.vcMat(0.7, 0.2);
  if (kind === 'brick' && tw > 5) put(f, waterTankGeo(), vc, bx + tw / 4, bz - tw / 6, top, r() * 3);
  if (tw > 6) put(f, hvacGeo(), vc, bx - tw / 4, bz + tw / 5, top, r() * 3);
  if (kind === 'stone') {   // stepped crown and a spire
    const cw = tw * 0.5;
    f.box(bx - cw / 2, bz - cw / 2, cw, cw, top, 2.4, '#fff', { mat, tex: true, tile: 12.8 });
    f.box(bx - cw / 2 - 0.2, bz - cw / 2 - 0.2, cw + 0.4, cw + 0.4, top + 2.4, 0.3, trim);
    put(f, cache('spire', () => new Kit().add(lathe('spire', [[0.6, 0], [0.5, 0.6], [0.35, 0.7], [0.3, 2.5], [0.12, 2.7], [0.06, 5.2], [0.001, 5.4]], 12), '#c9c2b0').build()), f.vcMat(0.35, 0.6), bx, bz, top + 2.7);
  } else if (kind === 'glass' && r() < 0.6) {
    f.cylinder(bx, bz, 0.08, top, 5, f.mat('#555c68', null, { metal: 0.6, rough: 0.4 }));
    f.box(bx - 0.2, bz - 0.2, 0.4, 0.4, top + 5, 0.4, '#fff', { mat: f.blink });
  }
  return top;
}

// ---------- shared helpers for the props below ----------
const UPV = new THREE.Vector3(0, 1, 0);
// A cylinder (or any Y-aligned unit geometry) stretched between two points.
function between(k, geo, color, a, b, r) {
  const d = new THREE.Vector3().subVectors(b, a), L = d.length();
  const q = new THREE.Quaternion().setFromUnitVectors(UPV, d.normalize());
  k.add(geo, color, new THREE.Matrix4().compose(new THREE.Vector3().addVectors(a, b).multiplyScalar(0.5), q, new THREE.Vector3(r, L, r)));
}
// A corrugated steel panel in the XY plane (x across, y up from 0), ribs pushed toward +z.
function corrugated(len, h, amp = 0.028, pitch = 0.17) {
  return cache(['corr', len, h, amp, pitch].join('|'), () => {
    const n = Math.max(4, Math.round(len / pitch) * 4), pos = [], idx = [];
    for (let i = 0; i <= n; i++) { const x = -len / 2 + len * i / n, ph = i % 4, z = ph === 1 || ph === 2 ? amp : 0; pos.push(x, 0, z, x, h, z); }
    for (let i = 0; i < n; i++) { const a = i * 2; idx.push(a, a + 2, a + 1, a + 1, a + 2, a + 3); }
    const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setIndex(idx);
    const out = g.toNonIndexed(); out.computeVertexNormals(); return out;
  });
}
// Paint a vertex colour onto a geometry by a function of the vertex position.
function paintBy(geo, fn) {
  const P = geo.attributes.position, col = new Float32Array(P.count * 3);
  for (let i = 0; i < P.count; i++) { C.set(fn(P.getX(i), P.getY(i), P.getZ(i))); col[i * 3] = C.r; col[i * 3 + 1] = C.g; col[i * 3 + 2] = C.b; }
  geo.setAttribute('color', new THREE.BufferAttribute(col, 3)); return geo;
}

// ---------- box truck (front faces -Z) ----------
let TRUCK = null;
function truckGeos() {
  if (TRUCK) return TRUCK;
  const W = 2.16, s = new THREE.Shape();
  // Cab side profile: u = forward, v = up. Front wheel arch at u = 2.9.
  s.moveTo(1.2, 0.5); s.lineTo(2.28, 0.5); s.absarc(2.9, 0.5, 0.62, Math.PI, 0, true); s.lineTo(3.62, 0.5);
  s.quadraticCurveTo(3.74, 0.5, 3.74, 0.66); s.lineTo(3.74, 1.5); s.quadraticCurveTo(3.72, 1.72, 3.5, 1.8);
  s.lineTo(3.36, 1.84); s.lineTo(2.98, 2.82); s.quadraticCurveTo(2.92, 2.96, 2.75, 2.96); s.lineTo(1.3, 2.96);
  s.quadraticCurveTo(1.2, 2.96, 1.2, 2.86); s.lineTo(1.2, 0.5);
  const cab = new THREE.ExtrudeGeometry(s, { depth: W, bevelEnabled: true, bevelThickness: 0.06, bevelSize: 0.05, bevelSegments: 3, curveSegments: 10 });
  cab.applyMatrix4(toCar(W));
  // Glass
  const gk = new Kit(), hw = W / 2 + 0.064, pt = (u, v, x) => [x, v, -u];
  const nu = 0.93, nv = 0.37, e = 0.06;
  gk.add(quadGeo(pt(3.33 + nu * e, 1.92 + nv * e, -hw + 0.12), pt(3.33 + nu * e, 1.92 + nv * e, hw - 0.12), pt(3.0 + nu * e, 2.76 + nv * e, hw - 0.12), pt(3.0 + nu * e, 2.76 + nv * e, -hw + 0.12)), null);
  for (const sg of [-1, 1]) {
    const sh = new THREE.Shape([[1.98, 1.92], [3.22, 1.92], [2.92, 2.74], [1.98, 2.74]].map(([u, v]) => new THREE.Vector2(sg * u, v)));
    const g = new THREE.ShapeGeometry(sh); g.applyMatrix4(new THREE.Matrix4().makeRotationY(sg * Math.PI / 2)); g.translate(sg * hw, 0, 0); gk.add(g, null);
  }
  // Cargo box, chassis and trim (vertex coloured)
  const t = new Kit(), white = '#f1f2ef', dark = '#22262b', chrome = '#d6dade', steel = '#8d949c';
  const bz0 = -1.05, bz1 = 3.68, bl = bz1 - bz0, bc = (bz0 + bz1) / 2, by0 = 1.0, by1 = 3.55, bw = 2.36;
  t.at(rbox(bw, by1 - by0, bl, 0.05), white, 0, (by0 + by1) / 2, bc);
  for (const sx of [-1, 1]) {
    for (const y of [by0 + 0.06, by1 - 0.06]) t.at(rbox(0.06, 0.12, bl + 0.04, 0.02), '#d9dcdf', sx * (bw / 2 + 0.01), y, bc);
    for (let z = bz0 + 0.5; z < bz1 - 0.3; z += 0.62) t.at(rbox(0.035, by1 - by0 - 0.2, 0.06, 0.012), '#e2e4e6', sx * (bw / 2 + 0.012), (by0 + by1) / 2, z);
    for (const z of [bz0 + 0.03, bz1 - 0.03]) t.at(rbox(0.09, by1 - by0 + 0.02, 0.09, 0.025), '#c9ccd0', sx * (bw / 2 - 0.02), (by0 + by1) / 2, z);
    t.at(sphere(8), '#ffb03a', sx * (bw / 2 + 0.03), by0 + 0.18, bc, 0, 0, 0, 0.04, 0.03, 0.06);
    t.at(sphere(8), '#ffb03a', sx * (bw / 2 + 0.03), by1 - 0.12, bz1 - 0.15, 0, 0, 0, 0.03, 0.03, 0.05);
  }
  // Roll-up rear door
  for (let i = 0; i < 13; i++) t.at(rbox(bw - 0.24, 0.17, 0.03, 0.012), i % 2 ? '#e6e8ea' : '#dcdfe2', 0, by0 + 0.2 + i * 0.18, bz1 + 0.015);
  t.at(rbox(0.36, 0.06, 0.06, 0.02), chrome, 0, by0 + 0.28, bz1 + 0.05);
  t.at(rbox(bw - 0.1, 0.06, 0.08, 0.02), '#b8bdc2', 0, by1 - 0.04, bz1 + 0.03);
  t.at(rbox(2.0, 0.12, 0.12, 0.03), steel, 0, 0.55, bz1 + 0.05);                     // underrun bar
  for (const sx of [-1, 1]) t.at(rbox(0.08, 0.5, 0.08, 0.02), steel, sx * 0.75, 0.75, bz1 - 0.02);
  t.at(rbox(bw - 0.2, 0.12, 0.25, 0.03), '#4a5058', 0, by0 - 0.02, bz1 - 0.2);
  // Chassis, tank, steps, exhaust
  for (const sx of [-1, 1]) t.at(rbox(0.14, 0.24, 6.4, 0.03), '#1a1d21', sx * 0.5, 0.78, 0.4);
  t.at(cyl(18), '#c9ccd2', -0.95, 0.78, 0.2, Math.PI / 2, 0, 0, 0.27, 1.0, 0.27);
  for (const z of [-0.2, 0.6]) t.at(cyl(18), '#3a3f46', -0.95, 0.78, z, Math.PI / 2, 0, 0, 0.285, 0.05, 0.285);
  t.at(rbox(0.5, 0.36, 0.5, 0.04), '#2a2f35', 0.95, 0.76, 0.3);
  for (const sx of [-1, 1]) { t.at(rbox(0.36, 0.05, 0.32, 0.02), '#3a3f46', sx * (W / 2 + 0.06), 0.42, -1.55); t.at(rbox(0.36, 0.05, 0.32, 0.02), '#3a3f46', sx * (W / 2 + 0.06), 0.82, -1.55); }
  t.add(lathe('truckpipe', [[0.07, 0], [0.07, 2.2], [0.08, 2.24], [0.08, 2.4], [0.001, 2.4]], 12), chrome, M4(0.92, 1.15, -1.12));
  t.at(rbox(0.22, 0.5, 0.1, 0.03), '#2a2f35', 0.92, 1.6, -1.12);
  // Front: bumper, grille, plate, badge, wipers, roof markers, mirrors and door details
  const fz = -3.8;
  t.at(rbox(W + 0.24, 0.32, 0.28, 0.08), '#b9bec4', 0, 0.62, fz + 0.06);
  t.at(rbox(W * 0.62, 0.62, 0.06, 0.04), '#121417', 0, 1.2, fz + 0.02);
  for (let i = 0; i < 6; i++) t.at(rbox(W * 0.6, 0.035, 0.04, 0.01), chrome, 0, 0.96 + i * 0.1, fz);
  t.at(rbox(W * 0.66, 0.68, 0.035, 0.03), chrome, 0, 1.2, fz + 0.035);
  t.at(rbox(0.5, 0.12, 0.02, 0.01), '#f4f2ea', 0, 0.62, fz - 0.09);
  for (const sx of [-1, 1]) t.at(rbox(0.62, 0.016, 0.03, 0.006), '#15181c', sx * 0.36, 1.98, -3.38, 0.4, 0, sx * 0.12);
  for (let i = -1; i <= 1; i++) t.at(sphere(8), '#ffb03a', i * 0.32, 3.0, -2.8, 0, 0, 0, 0.06, 0.035, 0.04);
  for (const sx of [-1, 1]) {
    t.at(rbox(0.38, 0.04, 0.04, 0.015), '#2a2f35', sx * (W / 2 + 0.2), 2.15, -2.98);
    t.at(rbox(0.07, 0.42, 0.14, 0.03), '#1d2025', sx * (W / 2 + 0.38), 2.15, -2.98);
    t.at(rbox(0.012, 1.25, 0.012, 0.004), '#15181c', sx * (hw + 0.004), 1.4, -1.94);
    t.at(rbox(0.04, 0.035, 0.18, 0.012), chrome, sx * (hw + 0.01), 1.78, -2.1);
    t.at(rbox(0.05, 0.1, 1.3, 0.03), dark, sx * (hw - 0.01), 0.55, -2.4);
  }
  // Mud flaps
  for (const sx of [-1, 1]) t.at(rbox(0.5, 0.46, 0.02, 0.01), '#15181c', sx * 0.95, 0.42, 3.15);
  // Wheels: single fronts, twin rears
  const wk = new Kit(), wg = wheelGeo(0.5, 0.3, false);
  for (const sg of [-1, 1]) {
    wk.add(wg, null, M4(sg * 0.94, 0.5, -2.9, 0, sg > 0 ? 0 : Math.PI, 0));
    wk.add(wg, null, M4(sg * 1.0, 0.5, 2.45, 0, sg > 0 ? 0 : Math.PI, 0));
    wk.add(wg, null, M4(sg * 0.68, 0.5, 2.45, 0, sg > 0 ? 0 : Math.PI, 0));
  }
  const hk = new Kit(), tk = new Kit();
  for (const sg of [-1, 1]) {
    hk.at(rbox(0.36, 0.2, 0.08, 0.05), null, sg * (W / 2 - 0.2), 1.28, fz + 0.02);
    tk.at(rbox(0.14, 0.4, 0.05, 0.03), null, sg * (bw / 2 - 0.12), by0 + 0.35, bz1 + 0.04);
  }
  return (TRUCK = { paint: cab, glass: gk.build({ colors: false }), trim: t.build(), wheels: wk.build(), head: hk.build({ colors: false }), tail: tk.build({ colors: false }) });
}
export function truckModel(f, color = '#ff9b54') {
  const G = truckGeos(), g = new THREE.Group(), L = carLights(f);
  const add = (geo, mat, shadow = true) => { const m = new THREE.Mesh(geo, mat); m.castShadow = shadow; m.receiveShadow = true; g.add(m); return m; };
  add(G.paint, paintMat(f, color)); add(G.glass, glassMat(f), false); add(G.trim, f.vcMat(0.4, 0.25)); add(G.wheels, f.vcMat(0.6, 0.35));
  add(G.head, L.head, false); add(G.tail, L.tail, false);
  return g;
}

// ---------- market stall (front faces -Z; footprint 3 × 1.6, centred) ----------
export function stallGeo(c1, c2, seed = 1) {
  return cache(['stall', c1, c2, seed].join('|'), () => {
    const k = new Kit(), r = rng(seed * 31 + 7), wood = '#9a6c45', post = '#5a4632';
    // Counter: plank front, frame and a thick top
    k.at(rbox(2.9, 0.92, 1.3, 0.03), shade(wood, 0.8), 0, 0.46, 0.1);
    for (let i = 0; i < 12; i++) k.at(rbox(0.235, 0.86, 0.04, 0.012), shade(wood, 0.9 + (i % 3) * 0.08), -1.29 + i * 0.235, 0.47, -0.57);
    for (const y of [0.15, 0.78]) k.at(rbox(2.96, 0.08, 0.05, 0.015), shade(wood, 0.7), 0, y, -0.6);
    k.at(rbox(3.12, 0.07, 1.48, 0.025), shade(wood, 1.12), 0, 0.97, 0.06);
    // Posts and canopy frame
    const yb = 2.86, yf = 2.44, zb = 0.82, zf = -1.12, slope = Math.atan2(yb - yf, zb - zf), clen = Math.hypot(yb - yf, zb - zf);
    for (const sx of [-1, 1]) {
      k.at(rbox(0.09, yf, 0.09, 0.02), post, sx * 1.45, yf / 2, -0.62);
      k.at(rbox(0.09, yb, 0.09, 0.02), post, sx * 1.45, yb / 2, 0.75);
      k.at(rbox(0.06, 0.06, clen, 0.015), post, sx * 1.45, (yb + yf) / 2 - 0.05, (zb + zf) / 2, -slope, 0, 0);
    }
    // Striped canvas, slightly sagging between the rafters
    const N = 8, sw = 3.3 / N;
    for (let i = 0; i < N; i++) {
      const x = -1.65 + sw * (i + 0.5);
      k.at(rbox(sw + 0.005, 0.03, clen + 0.05, 0.012), i % 2 ? c1 : c2, x, (yb + yf) / 2 - 0.01 * Math.sin((i + 0.5) / N * Math.PI), (zb + zf) / 2, -slope, 0, 0);
    }
    // Scalloped valance along the front edge
    k.at(rbox(3.32, 0.16, 0.03, 0.01), c2, 0, yf - 0.06, zf - 0.02);
    for (let i = 0; i < 9; i++) k.at(cyl(16), i % 2 ? c1 : c2, -1.47 + i * 0.368, yf - 0.14, zf - 0.02, Math.PI / 2, 0, 0, 0.184, 0.024, 0.184);
    // Goods: crates of prints, little vases on a riser, a spool pyramid and a chalkboard price card
    const cols = ['#80e6c5', '#ff9b54', '#ffd166', '#b7a1ff', '#ed93c9', '#84ddf6'];
    for (let c = 0; c < 2; c++) {
      const cx = -0.95 + c * 0.75;
      k.at(rbox(0.6, 0.2, 0.42, 0.02), shade(wood, 1.05), cx, 1.1, -0.15);
      for (let j = 0; j < 3; j++) k.at(rbox(0.62, 0.035, 0.012, 0.005), shade(wood, 0.8), cx, 1.04 + j * 0.06, -0.37);
      for (let j = 0; j < 9; j++) { const rr = 0.05 + r() * 0.02; k.at(sphere(10), cols[(j + c * 2) % 6], cx - 0.2 + (j % 3) * 0.2 + (r() - 0.5) * 0.04, 1.2 + rr * 0.6, -0.28 + Math.floor(j / 3) * 0.13, 0, 0, 0, rr, rr * 0.9, rr); }
    }
    k.at(rbox(0.7, 0.14, 0.4, 0.02), shade(wood, 1.1), 0.75, 1.07, 0.05);
    k.at(rbox(0.7, 0.14, 0.2, 0.02), shade(wood, 1.1), 0.75, 1.21, 0.15);
    for (let j = 0; j < 4; j++) {
      const vx = 0.5 + j * 0.17, vy = j % 2 ? 1.28 : 1.14, vz = j % 2 ? 0.15 : -0.08, s2 = 0.85 + r() * 0.4;
      k.add(lathe('vase' + (j % 3), [[0.001, 0], [0.05, 0], [0.065, 0.05], [0.055, 0.12], [0.03, 0.17], [0.035, 0.2], [0.03, 0.2]], 14), cols[(j + seed) % 6], M4(vx, vy, vz, 0, 0, 0, s2, s2, s2));
    }
    // Spool pyramid on the right corner
    const sp = [[0, 0], [0.16, 0], [0.08, 1]];
    for (const [dx, lv] of sp) { const y = 1.07 + lv * 0.17; k.at(cyl(16), cols[(seed + lv * 2 + (dx > 0)) % 6], 1.18 + dx - 0.08, y, -0.32, Math.PI / 2, 0, 0, 0.08, 0.12, 0.08); k.at(cyl(16), '#e8e4dc', 1.18 + dx - 0.08, y, -0.32, Math.PI / 2, 0, 0, 0.088, 0.02, 0.088); }
    // Chalkboard A-frame in front
    for (const s of [-1, 1]) k.at(rbox(0.5, 0.7, 0.03, 0.01), '#2b3330', 1.0, 0.35, -1.0 + s * 0.1, s * 0.15, 0, 0);
    for (const s of [-1, 1]) k.at(rbox(0.54, 0.74, 0.02, 0.01), shade(wood, 0.9), 1.0, 0.35, -1.0 + s * 0.104, s * 0.15, 0, 0);
    // Bunting under the canopy
    for (let i = 0; i < 10; i++) { const x = -1.35 + i * 0.3, y = yf - 0.28 - Math.sin(i / 9 * Math.PI) * 0.12; k.at(cone(3), cols[i % 6], x, y, zf + 0.12, Math.PI, 0, 0, 0.09, 0.16, 0.012); }
    return k.build();
  });
}
// A tiered print display table (for the open-air corner of the market).
export function displayGeo(seed = 1) {
  return cache('disp' + seed, () => {
    const k = new Kit(), r = rng(seed + 3), cols = ['#80e6c5', '#e04f5f', '#79d9a9', '#ffd166', '#b7a1ff', '#ff9b54'];
    for (const [w, y, z] of [[1.3, 0.75, 0], [1.3, 1.0, 0.22], [1.3, 1.25, 0.44]]) { k.at(rbox(w, 0.04, 0.24, 0.012), '#e8e4dc', 0, y, z); }
    for (const sx of [-1, 1]) for (const z of [-0.1, 0.54]) k.at(cyl(8), '#3b4652', sx * 0.6, 0.65, z, 0, 0, 0, 0.02, 1.3, 0.02);
    for (let i = 0; i < 12; i++) {
      const tier = i % 3, x = -0.5 + Math.floor(i / 3) * 0.33 + (r() - 0.5) * 0.06, y = 0.77 + tier * 0.25, z = tier * 0.22, c = cols[(i + seed) % 6];
      const kind = Math.floor(r() * 4);
      if (kind === 0) k.at(rbox(0.12, 0.12, 0.12, 0.03), c, x, y + 0.06, z, 0, r() * 2, 0);
      else if (kind === 1) k.at(sphere(12), c, x, y + 0.07, z, 0, 0, 0, 0.07, 0.07, 0.07);
      else if (kind === 2) k.at(torus(0.06, 0.025, 8, 16), c, x, y + 0.085, z, 0, r() * 2, 0);
      else k.add(lathe('fig', [[0.001, 0], [0.05, 0], [0.05, 0.02], [0.025, 0.04], [0.04, 0.1], [0.03, 0.15], [0.045, 0.19], [0.001, 0.22]], 12), c, M4(x, y + 0.02, z));
    }
    return k.build();
  });
}

// ---------- garage ----------
// Rolling tool chest: drawers with chrome pulls, a lid and casters. Front faces -Z.
export function toolChestGeo(color) {
  return cache('chest' + color, () => {
    const k = new Kit(), chrome = '#d6dade';
    k.at(rbox(1.18, 1.0, 0.74, 0.04), color, 0, 0.62, 0);
    k.at(rbox(1.22, 0.06, 0.78, 0.02), '#2a2f35', 0, 1.15, 0);
    k.at(rbox(1.16, 0.08, 0.72, 0.03), '#3a3f46', 0, 0.09, 0);
    const rows = [0.18, 0.18, 0.13, 0.13, 0.1, 0.1, 0.1];
    let y = 0.16;
    for (const h of rows) {
      k.at(rbox(1.08, h - 0.018, 0.03, 0.01), shade(color, 1.08), 0, y + h / 2, -0.375);
      k.at(rbox(0.9, 0.022, 0.04, 0.01), chrome, 0, y + h - 0.03, -0.4);
      y += h;
    }
    for (const sx of [-1, 1]) { k.at(rbox(0.04, 0.04, 0.5, 0.015), chrome, sx * 0.66, 0.95, 0); for (const z of [-0.2, 0.2]) k.at(rbox(0.06, 0.06, 0.04, 0.015), chrome, sx * 0.64, 0.95, z); }
    for (const sx of [-0.5, 0.5]) for (const z of [-0.28, 0.28]) { k.at(cyl(12), '#1b1d21', sx, 0.04, z, 0, 0, Math.PI / 2, 0.045, 0.04, 0.045); k.at(rbox(0.06, 0.04, 0.06, 0.01), '#8d949c', sx, 0.08, z); }
    // Odds and ends on top: a wrench, a socket tray and a rag
    k.at(rbox(0.42, 0.04, 0.22, 0.01), '#e04f5f', -0.3, 1.2, 0.05);
    for (let i = 0; i < 6; i++) k.at(cyl(10), '#c9ccd2', -0.48 + i * 0.07, 1.245, 0.05, 0, 0, 0, 0.022, 0.05, 0.022);
    k.at(rbox(0.36, 0.018, 0.045, 0.008), '#c9ccd2', 0.25, 1.19, -0.15, 0, 0.5, 0);
    k.at(sphere(10), '#4a7ad0', 0.3, 1.2, 0.18, 0, 0, 0, 0.14, 0.03, 0.1);
    return k.build();
  });
}
// A car tyre lying flat (outer radius 0.4, height 0.3).
export function tyreGeo() {
  return cache('tyre', () => {
    const k = new Kit(), prof = [[0.22, -0.15], [0.33, -0.15], [0.39, -0.12], [0.405, 0], [0.39, 0.12], [0.33, 0.15], [0.22, 0.15], [0.21, 0], [0.22, -0.15]];
    k.add(new THREE.LatheGeometry(prof.map(([a, b]) => new THREE.Vector2(a, b)), 28), '#1d1f23', M4(0, 0.15, 0));
    for (let i = 0; i < 28; i++) { const a = i / 28 * TAU; k.at(rbox(0.03, 0.26, 0.05, 0.01), '#26292e', Math.cos(a) * 0.4, 0.15, Math.sin(a) * 0.4, 0, -a, 0); }
    return k.build();
  });
}
// Four-post lift: posts with base plates, cross beams, runways and ramps. Runways run along X.
export function liftGeo(color = '#2f7bd6') {
  return cache('lift' + color, () => {
    const k = new Kit(), Y = 1.6, steel = '#3a3f46';
    for (const x of [-2.15, 2.15]) for (const z of [-1.9, 1.9]) {
      k.at(rbox(0.32, 3.4, 0.32, 0.03), color, x, 1.7, z);
      k.at(rbox(0.5, 0.04, 0.5, 0.01), steel, x, 0.02, z);
      k.at(rbox(0.06, 3.2, 0.06, 0.01), '#d6dade', x + (x > 0 ? -0.17 : 0.17), 1.7, z);
      k.at(rbox(0.36, 0.12, 0.36, 0.03), '#ffd166', x, 3.42, z);
    }
    for (const x of [-2.15, 2.15]) { k.at(rbox(0.36, 0.3, 4.1, 0.04), color, x, Y - 0.1, 0); k.at(rbox(0.2, 0.2, 3.6, 0.03), steel, x, 3.3, 0); }
    for (const z of [-0.78, 0.78]) {
      k.at(rbox(4.0, 0.12, 0.56, 0.03), shade(color, 0.85), 0, Y, z);
      for (let i = 0; i < 14; i++) k.at(rbox(0.03, 0.02, 0.5, 0.008), '#5a6068', -1.9 + i * 0.29, Y + 0.07, z);
      for (const sx of [-1, 1]) k.at(rbox(4.0, 0.08, 0.04, 0.015), '#ffd166', 0, Y + 0.08, z + sx * 0.27);
    }
    k.at(rbox(0.3, 0.4, 0.22, 0.04), '#1d2025', 2.15, 1.0, -2.15);
    k.at(sphere(8), '#e04f5f', 2.15, 1.06, -2.27, 0, 0, 0, 0.04, 0.04, 0.02);
    k.at(sphere(8), '#58d68d', 2.15, 0.94, -2.27, 0, 0, 0, 0.04, 0.04, 0.02);
    return k.build();
  });
}

// ---------- foundry floor ----------
export function palletGeo(boxColor = '#c98d53', seed = 1) {
  return cache(['pal', boxColor, seed].join('|'), () => {
    const k = new Kit(), wood = '#a77a4c', r = rng(seed);
    for (let i = 0; i < 7; i++) k.at(rbox(1.2, 0.025, 0.13, 0.006), shade(wood, 0.92 + r() * 0.16), 0, 0.137, -0.54 + i * 0.18);
    for (const x of [-0.53, 0, 0.53]) for (const z of [-0.53, 0, 0.53]) k.at(rbox(0.12, 0.08, 0.12, 0.01), shade(wood, 0.8), x, 0.084, z);
    for (const x of [-0.53, 0, 0.53]) k.at(rbox(0.13, 0.025, 1.2, 0.006), shade(wood, 0.95), x, 0.032, 0);
    // Stacked cartons with tape, labels and a shrink-wrap band
    const boxes = [[-0.27, -0.27, 0], [0.27, -0.27, 0], [-0.27, 0.27, 0], [0.27, 0.27, 0], [-0.27, -0.27, 1], [0.27, -0.27, 1], [0.27, 0.27, 1], [-0.27, 0.27, 1]];
    for (const [x, z, lv] of boxes) {
      if (lv && r() < 0.25) continue;
      const y = 0.15 + lv * 0.4 + 0.2, c = shade(boxColor, 0.9 + r() * 0.2);
      k.at(rbox(0.52, 0.38, 0.52, 0.015), c, x, y, z, 0, (r() - 0.5) * 0.06, 0);
      k.at(rbox(0.1, 0.385, 0.525, 0.004), '#e0b878', x, y, z);
      k.at(rbox(0.16, 0.1, 0.01, 0.003), '#f4f2ea', x + 0.1, y + 0.05, z - 0.262);
    }
    return k.build();
  });
}
// Forklift (forks toward -Z).
export function forkliftGeo(color = '#f0a830') {
  return cache('fork' + color, () => {
    const k = new Kit(), dark = '#22262b', steel = '#3a3f46';
    k.at(rbox(1.15, 0.62, 1.45, 0.08), color, 0, 0.6, 0.1);
    k.add(new THREE.CylinderGeometry(0.62, 0.62, 1.12, 24, 1, false, 0, Math.PI).rotateZ(Math.PI / 2).rotateY(0), '#3a3f46', M4(0, 0.62, 0.78, 0, 0, 0, 1, 0.9, 0.55));
    k.at(rbox(1.0, 0.1, 0.9, 0.04), dark, 0, 0.94, 0.15);
    // Seat and steering wheel
    k.at(rbox(0.5, 0.12, 0.45, 0.05), '#1d2025', 0, 1.06, 0.3);
    k.at(rbox(0.5, 0.5, 0.12, 0.05), '#1d2025', 0, 1.3, 0.52, -0.15, 0, 0);
    k.at(cyl(8), steel, 0, 1.15, -0.25, -0.5, 0, 0, 0.03, 0.5, 0.03);
    k.add(torus(0.16, 0.022, 8, 22), dark, M4(0, 1.38, -0.33, -0.5 - Math.PI / 2 + Math.PI, 0, 0));
    // Overhead guard
    for (const sx of [-1, 1]) {
      k.at(rbox(0.07, 1.25, 0.07, 0.02), dark, sx * 0.5, 1.55, -0.45, -0.1, 0, 0);
      k.at(rbox(0.07, 1.25, 0.07, 0.02), dark, sx * 0.5, 1.55, 0.62);
    }
    k.at(rbox(1.1, 0.06, 1.2, 0.02), dark, 0, 2.18, 0.1);
    for (let i = 0; i < 5; i++) k.at(rbox(0.04, 0.05, 1.18, 0.01), steel, -0.4 + i * 0.2, 2.2, 0.1);
    k.at(sphere(10), '#ffb03a', 0.4, 2.27, 0.55, 0, 0, 0, 0.07, 0.06, 0.07);
    // Mast and forks
    for (const sx of [-1, 1]) k.at(rbox(0.1, 2.2, 0.12, 0.02), steel, sx * 0.38, 1.1, -0.72);
    for (const y of [0.5, 1.2, 2.1]) k.at(rbox(0.86, 0.08, 0.08, 0.02), steel, 0, y, -0.72);
    k.at(rbox(0.9, 0.45, 0.06, 0.02), '#2a2f35', 0, 0.42, -0.8);
    for (const sx of [-1, 1]) { k.at(rbox(0.1, 0.05, 0.95, 0.015), '#9aa1a8', sx * 0.25, 0.1, -1.25); k.at(rbox(0.1, 0.45, 0.05, 0.015), '#9aa1a8', sx * 0.25, 0.32, -0.8); }
    for (const sx of [-1, 1]) k.at(cyl(10), '#c9ccd2', sx * 0.3, 1.3, -0.72, 0, 0, 0, 0.03, 1.8, 0.03);
    const wg = wheelGeo(0.3, 0.24, false);
    for (const sx of [-1, 1]) { k.add(wg, null, M4(sx * 0.52, 0.3, -0.35, 0, sx > 0 ? 0 : Math.PI, 0)); k.add(wg, null, M4(sx * 0.52, 0.3, 0.65, 0, sx > 0 ? 0 : Math.PI, 0, 0.85, 0.85, 0.85)); }
    return k.build();
  });
}

// ---------- park fountain ----------
export function fountainGeo() {
  return cache('fountain', () => {
    const k = new Kit(), stone = '#b9b3a8', dk = '#a39d93';
    k.add(lathe('fbasin', [[1.62, 0.1], [1.62, 0.42], [1.7, 0.5], [1.86, 0.5], [1.9, 0.46], [1.9, 0.08], [1.96, 0.04], [1.96, 0], [0.001, 0], [0.001, 0.1]], 40), stone);
    k.add(lathe('fcentre', [[0.36, 0], [0.36, 0.08], [0.24, 0.14], [0.17, 0.3], [0.14, 0.7], [0.18, 0.78], [0.62, 0.86], [0.66, 0.92], [0.6, 0.96], [0.2, 0.9], [0.12, 0.96], [0.1, 1.25], [0.14, 1.3], [0.32, 1.36], [0.34, 1.4], [0.3, 1.43], [0.1, 1.4], [0.06, 1.5], [0.08, 1.56], [0.05, 1.62], [0.001, 1.64]], 28), dk, M4(0, 0.1, 0));
    k.add(lathe('fbowl', [[0.001, 0.9], [0.56, 0.93]], 28), '#5a90b8', M4(0, 0.1, 0));
    for (let i = 0; i < 4; i++) { const a = i / 4 * TAU + 0.4; k.at(sphere(10), stone, Math.cos(a) * 1.78, 0.56, Math.sin(a) * 1.78, 0, 0, 0, 0.09, 0.06, 0.09); }
    return k.build();
  });
}

// ---------- harbour ----------
// Shipping container, 3.6 × 1.5 × 1.5, length along X, doors at +X.
export function containerGeo(color) {
  return cache('cont' + color, () => {
    const k = new Kit(), L = 3.6, H = 1.5, D = 1.5, fr = shade(color, 0.82), cast = '#3a3f46', bar = '#b8bdc2';
    k.at(rbox(L - 0.12, H - 0.12, D - 0.12, 0.01), shade(color, 0.6), 0, H / 2, 0);
    for (const s of [-1, 1]) k.add(corrugated(L - 0.2, H - 0.2), color, M4(0, 0.1, s * (D / 2 - 0.06), 0, s > 0 ? 0 : Math.PI, 0));
    k.add(corrugated(D - 0.2, H - 0.2), color, M4(-(L / 2 - 0.06), 0.1, 0, 0, -Math.PI / 2, 0));
    k.at(rbox(L - 0.1, 0.04, D - 0.1, 0.01), shade(color, 0.95), 0, H - 0.04, 0);
    for (const x of [-1, 1]) for (const z of [-1, 1]) {
      k.at(rbox(0.1, H, 0.1, 0.012), fr, x * (L / 2 - 0.05), H / 2, z * (D / 2 - 0.05));
      for (const y of [0.05, H - 0.05]) k.at(rbox(0.13, 0.1, 0.13, 0.01), cast, x * (L / 2 - 0.05), y, z * (D / 2 - 0.05));
    }
    for (const z of [-1, 1]) for (const y of [0.05, H - 0.05]) k.at(rbox(L - 0.2, 0.09, 0.07, 0.01), fr, 0, y, z * (D / 2 - 0.04));
    for (const x of [-1, 1]) for (const y of [0.05, H - 0.05]) k.at(rbox(0.07, 0.09, D - 0.2, 0.01), fr, x * (L / 2 - 0.04), y, 0);
    // Doors with four lock bars, handles and a seam
    const dx = L / 2 - 0.03;
    for (const s of [-1, 1]) {
      k.at(rbox(0.03, H - 0.2, D / 2 - 0.1, 0.008), shade(color, 1.05), dx, H / 2, s * (D / 4 - 0.02));
      for (let i = 0; i < 4; i++) k.at(rbox(0.025, H - 0.2, 0.012, 0.004), shade(color, 0.9), dx + 0.015, H / 2, s * (0.12 + i * 0.12));
    }
    for (const z of [-0.5, -0.2, 0.2, 0.5]) {
      k.at(cyl(8), bar, dx + 0.05, H / 2, z, 0, 0, 0, 0.018, H - 0.16, 0.018);
      k.at(rbox(0.05, 0.2, 0.03, 0.01), bar, dx + 0.07, 0.55, z + 0.04, 0, 0, 0);
      for (const y of [0.15, H - 0.15]) k.at(rbox(0.04, 0.05, 0.06, 0.01), cast, dx + 0.04, y, z);
    }
    k.at(rbox(0.03, H - 0.2, 0.02, 0.005), '#1b1f26', dx + 0.02, H / 2, 0);
    k.at(rbox(0.012, 0.16, 0.36, 0.004), '#f4f2ea', dx + 0.03, H - 0.3, -0.38);
    return k.build();
  });
}
// Mooring bollard (cast iron).
export function mooringBollardGeo() { return cache('moor', () => new Kit().add(lathe('moor', [[0.2, 0], [0.2, 0.05], [0.13, 0.08], [0.11, 0.3], [0.13, 0.4], [0.19, 0.45], [0.19, 0.5], [0.12, 0.53], [0.001, 0.54]], 18), '#2b333a').build()); }
// A small motor cruiser. Bow toward -Z, deck ~0.75 m above the water at y 0.
export function boatGeo(color = '#e8e4dc', seed = 1) {
  return cache(['boat', color, seed].join('|'), () => {
    const k = new Kit(), r = rng(seed), Lh = 4.6, B = 1.8, ns = 18, m = 14;
    const half = t => (t < 0.45 ? B / 2 * (0.9 + 0.1 * t / 0.45) : B / 2 * Math.pow(Math.max(0, 1 - ((t - 0.45) / 0.55) ** 2), 0.6));
    const deckY = t => 0.72 + 0.22 * t * t, keelY = t => -0.3 + 0.52 * Math.pow(t, 3);
    const pos = [], idx = [], edge = [];
    for (let i = 0; i < ns; i++) {
      const t = i / (ns - 1), z = Lh / 2 - t * Lh, w = Math.max(0.004, half(t)), yd = deckY(t), yk = keelY(t), p = 0.55 + t * 0.6;
      for (let j = 0; j <= m; j++) {
        const a = j / m * Math.PI, sa = Math.sin(a);
        pos.push(-w * Math.cos(a) * (0.75 + 0.25 * Math.pow(1 - sa, 0.5)), yk + (yd - yk) * (1 - Math.pow(sa, p)), z);
      }
      edge.push([w, yd, z]);
    }
    for (let i = 0; i < ns - 1; i++) for (let j = 0; j < m; j++) { const a = i * (m + 1) + j, b = a + m + 1; idx.push(a, a + 1, b, b, a + 1, b + 1); }
    // Transom (stern cap)
    const c0 = pos.length / 3; pos.push(0, (deckY(0) + keelY(0)) / 2, Lh / 2);
    for (let j = 0; j < m; j++) idx.push(c0, j + 1, j);
    const hull = new THREE.BufferGeometry(); hull.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); hull.setIndex(idx); hull.computeVertexNormals();
    const hc = new THREE.Color(color), stripe = ['#1f4e8c', '#c8323c', '#1d2228', '#2c8a7a'][seed % 4];
    paintBy(hull, (x, y) => (y < 0.06 ? '#7a2b2b' : y < 0.12 ? '#1d2228' : y > 0.5 && y < 0.58 ? stripe : hc));
    k.add(hull, null);
    // Deck: a cap between the two deck edges, teak coloured
    const dp = [], di = [];
    for (const [w, yd, z] of edge) dp.push(-w * 0.98, yd - 0.02, z, w * 0.98, yd - 0.02, z);
    for (let i = 0; i < edge.length - 1; i++) { const a = i * 2; di.push(a, a + 1, a + 2, a + 2, a + 1, a + 3); }
    const deck = new THREE.BufferGeometry(); deck.setAttribute('position', new THREE.Float32BufferAttribute(dp, 3)); deck.setIndex(di); deck.computeVertexNormals();
    if (deck.attributes.normal.getY(0) < 0) { const I = deck.index; for (let i = 0; i < I.count; i += 3) { const a = I.getX(i); I.setX(i, I.getX(i + 1)); I.setX(i + 1, a); } deck.computeVertexNormals(); }
    k.add(deck, '#b8895a');
    // Rub rail along the deck edge, and a bow pulpit / side rails on stanchions
    const ev = edge.map(([w, y, z]) => [new THREE.Vector3(-w, y, z), new THREE.Vector3(w, y, z)]);
    for (let i = 0; i < ev.length - 1; i++) for (const s of [0, 1]) {
      between(k, cyl(6), '#2a2f35', ev[i][s], ev[i + 1][s], 0.03);
      if (i >= 6) { const a = ev[i][s].clone(), b = ev[i + 1][s].clone(); a.y += 0.45; b.y += 0.45; a.x *= 0.92; b.x *= 0.92; between(k, cyl(6), '#d6dade', a, b, 0.015); }
      if (i >= 6 && i % 2 === 0) { const a = ev[i][s].clone(), b = a.clone(); b.y += 0.45; b.x *= 0.92; between(k, cyl(6), '#d6dade', a, b, 0.012); }
    }
    // Cabin with wrap-around windows, sloped windscreen, roof and a mast light
    const cz = 0.35, ch = 0.55, cw = B * 0.62, y0 = deckY(0.42);
    k.at(rbox(cw, ch, 1.5, 0.08), '#f4f2ea', 0, y0 + ch / 2, cz);
    for (const s of [-1, 1]) k.at(rbox(0.02, 0.2, 1.1, 0.04), '#1b2530', s * (cw / 2 + 0.005), y0 + ch * 0.62, cz + 0.05);
    k.at(rbox(cw - 0.1, 0.24, 0.03, 0.04), '#1b2530', 0, y0 + ch * 0.62, cz + 0.755);
    k.at(rbox(cw - 0.06, 0.04, 0.5, 0.02), '#1b2530', 0, y0 + ch + 0.17, cz - 0.95, -0.6, 0, 0);
    for (const s of [-1, 1]) k.at(rbox(0.04, 0.42, 0.04, 0.01), '#f4f2ea', s * (cw / 2 - 0.03), y0 + ch + 0.17, cz - 0.95, -0.6, 0, 0);
    k.at(rbox(cw + 0.12, 0.06, 2.0, 0.03), '#f4f2ea', 0, y0 + ch + 0.36, cz - 0.15);
    k.at(cyl(8), '#d6dade', 0, y0 + ch + 0.75, cz + 0.4, 0, 0, 0, 0.025, 0.8, 0.025);
    k.at(sphere(8), '#ffffff', 0, y0 + ch + 1.17, cz + 0.4, 0, 0, 0, 0.05, 0.05, 0.05);
    k.at(rbox(0.3, 0.03, 0.02, 0.01), '#d6dade', 0, y0 + ch + 0.95, cz + 0.4);
    // Outboard motor and fenders
    k.at(rbox(0.36, 0.5, 0.4, 0.1), '#22262b', 0, 0.85, Lh / 2 + 0.18);
    k.at(rbox(0.12, 0.55, 0.16, 0.04), '#2a2f35', 0, 0.4, Lh / 2 + 0.22);
    k.at(rbox(0.3, 0.04, 0.34, 0.02), '#d6dade', 0, 1.1, Lh / 2 + 0.18);
    for (let i = 0; i < 3; i++) { const z = -0.9 + i * 0.9, w = half((Lh / 2 - z) / Lh); k.add(capsule(0.08, 0.26, 4, 10), ['#2f7bd6', '#f4f2ea', '#e04f5f'][(i + seed) % 3], M4(-w * 0.97 - 0.05, 0.5, z)); }
    // Coiled line on the foredeck
    k.add(torus(0.12, 0.025, 6, 18), '#e8d9b0', M4(0, deckY(0.75) + 0.01, -1.3, Math.PI / 2, 0, 0));
    void r;
    return k.build();
  });
}

// ---------- Biscuit the dog ----------
let DOG = null;
export function dogGeos() {
  if (DOG) return DOG;
  const fur = '#c98d53', cream = '#f0d3a8', dark = '#6b4a2b', nose = '#1d1a18';
  const b = new Kit();
  b.add(capsule(0.13, 0.3, 6, 16), fur, M4(0, 0.43, 0, Math.PI / 2, 0, 0, 1, 1, 0.98));
  b.at(sphere(16), fur, 0, 0.46, -0.17, 0, 0, 0, 0.145, 0.15, 0.15);
  b.at(sphere(16), fur, 0, 0.45, 0.18, 0, 0, 0, 0.14, 0.14, 0.14);
  b.at(sphere(14), cream, 0, 0.36, -0.12, 0, 0, 0, 0.1, 0.09, 0.2);
  b.at(sphere(14), cream, 0, 0.47, -0.27, 0.3, 0, 0, 0.09, 0.1, 0.06);
  b.add(capsule(0.085, 0.12, 4, 14), fur, M4(0, 0.54, -0.27, -0.7, 0, 0));
  b.add(torus(0.095, 0.022, 8, 22), '#e04f5f', M4(0, 0.55, -0.28, Math.PI / 2 - 0.7, 0, 0));
  b.at(cyl(14), '#ffd166', 0, 0.46, -0.37, Math.PI / 2 - 0.2, 0, 0, 0.03, 0.008, 0.03);
  b.at(sphere(12), dark, 0.06, 0.52, 0.1, 0, 0.4, 0, 0.08, 0.04, 0.1);         // a darker saddle patch
  const h = new Kit();
  h.at(sphere(18), fur, 0, 0.02, 0, 0, 0, 0, 0.125, 0.118, 0.13);
  h.add(capsule(0.062, 0.07, 6, 14), cream, M4(0, -0.035, -0.13, Math.PI / 2 + 0.15, 0, 0, 1, 0.88, 1));
  h.at(sphere(12), nose, 0, -0.015, -0.2, 0, 0, 0, 0.033, 0.024, 0.024);
  h.at(sphere(10), '#ff8fa3', 0, -0.085, -0.15, 0.3, 0, 0, 0.03, 0.01, 0.045);
  h.at(rbox(0.06, 0.006, 0.01, 0.003), nose, 0, -0.06, -0.188);
  for (const s of [-1, 1]) {
    h.at(sphere(12), '#14161a', s * 0.052, 0.045, -0.105, 0, 0, 0, 0.022, 0.024, 0.016);
    h.at(sphere(6), '#ffffff', s * 0.052 + 0.007, 0.054, -0.12, 0, 0, 0, 0.006, 0.006, 0.004);
    h.at(sphere(8), dark, s * 0.05, 0.08, -0.1, 0, 0, s * 0.3, 0.025, 0.007, 0.01);
    h.at(sphere(14), dark, s * 0.115, -0.02, 0.01, 0, 0, s * 0.35, 0.045, 0.11, 0.07);
  }
  const leg = (back) => {
    const k = new Kit();
    k.add(limb(0.048, 0.29, 0.75, 12), fur, M4(0, 0, 0));
    k.at(sphere(12), fur, 0, -0.02, back ? 0.01 : -0.01, 0, 0, 0, back ? 0.075 : 0.062, back ? 0.1 : 0.08, back ? 0.085 : 0.065);
    k.at(sphere(12), cream, 0, -0.295, -0.025, 0, 0, 0, 0.042, 0.03, 0.06);
    return k.build();
  };
  const tl = new Kit();
  tl.add(limb(0.036, 0.26, 0.45, 10), fur, M4(0, 0, 0, -2.25, 0, 0));
  tl.at(sphere(8), cream, 0, 0.17, 0.12, 0, 0, 0, 0.022, 0.022, 0.022);
  return (DOG = { body: b.build(), head: h.build(), front: leg(false), back: leg(true), tail: tl.build() });
}

// ---------- first-person glove (holds the scanner from below) ----------
export function gloveGeo() {
  return cache('glove', () => {
    const k = new Kit(), glove = '#3a4250', pad = '#262b33', accent = '#ff8a3d', sleeve = '#2f6f8f';
    k.at(sphere(16), glove, 0.012, -0.158, -0.012, 0, 0, 0.1, 0.07, 0.058, 0.05);
    k.at(sphere(12), pad, 0.012, -0.152, 0.03, 0, 0, 0.1, 0.06, 0.045, 0.018);
    // Four fingers curling up around the back of the scanner
    for (let i = 0; i < 4; i++) {
      const x = -0.05 + i * 0.033, L1 = 0.045 - Math.abs(i - 1.5) * 0.004;
      k.add(limb(0.0145, L1 + 0.01, 0.95, 10), glove, M4(x, -0.12, -0.03, Math.PI - 0.15, 0, 0));
      k.add(limb(0.0135, L1, 0.9, 10), glove, M4(x, -0.12 + L1, -0.035, Math.PI - 0.5, 0, 0));
      k.at(sphere(8), pad, x, -0.118, -0.018, 0, 0, 0, 0.016, 0.012, 0.014);
    }
    // Thumb across the front, below the screen
    k.add(limb(0.017, 0.05, 0.95, 10), glove, M4(0.07, -0.15, 0.012, 0, 0, 2.3));
    k.add(limb(0.016, 0.045, 0.85, 10), glove, M4(0.04, -0.118, 0.03, -0.4, 0, 2.0));
    // Cuff with a velcro strap, then the jacket sleeve with ribbing
    k.add(lathe('gcuff', [[0.052, 0], [0.058, 0.01], [0.058, 0.055], [0.05, 0.065]], 20), pad, M4(0.012, -0.265, -0.02));
    k.at(rbox(0.1, 0.03, 0.085, 0.012), accent, 0.012, -0.235, -0.015);
    k.add(lathe('gsleeve', [[0.075, 0], [0.072, 0.06], [0.064, 0.12], [0.058, 0.14]], 20), sleeve, M4(0.02, -0.41, -0.035));
    for (let i = 0; i < 3; i++) k.add(torus(0.058, 0.007, 6, 20), shade(sleeve, 0.8), M4(0.02, -0.275 - i * 0.008, -0.03, Math.PI / 2, 0, 0));
    return k.build();
  });
}

// ---------- Boulevard storefronts ----------
// A shop's ground floor front, w wide, built on the plane z = 0 and facing -Z. Returns frame (vertex colour),
// glass (display windows + door) and back (a backdrop behind the glass that glows warm at night).
export function shopfrontGeo(w, col, wall, { awning = true, seed = 1, h = 6 } = {}) {
  const k = new Kit(), gk = new Kit(), bk = new Kit(), r = rng(seed * 13 + 1);
  const frame = shade(col, 0.55), stone = '#cfc8bb', dark = '#1d2a36', cream = '#f4f2ea';
  k.at(rbox(w, 0.32, 0.14, 0.03), stone, 0, 0.16, -0.07);
  for (const s of [-1, 1]) {
    k.at(rbox(0.36, 3.2, 0.2, 0.03), shade(wall, 0.9), s * (w / 2 - 0.18), 1.6, -0.1);
    k.at(rbox(0.46, 0.14, 0.28, 0.03), stone, s * (w / 2 - 0.18), 3.23, -0.14);
    k.at(rbox(0.44, 0.1, 0.26, 0.03), stone, s * (w / 2 - 0.18), 0.37, -0.13);
  }
  k.at(rbox(w - 0.3, 0.78, 0.16, 0.03), dark, 0, 3.6, -0.1);
  k.at(rbox(w + 0.1, 0.12, 0.34, 0.03), stone, 0, 4.06, -0.17);
  k.at(rbox(w + 0.04, 0.06, 0.26, 0.02), shade(stone, 0.9), 0, 3.96, -0.13);
  // Cornice and parapet at the roofline, plus string-course bands between upper floors
  k.at(rbox(w + 0.2, 0.28, 0.5, 0.04), stone, 0, h - 0.1, -0.22);
  k.at(rbox(w + 0.1, 0.1, 0.4, 0.03), shade(stone, 0.88), 0, h - 0.29, -0.18);
  for (let i = 0; i < Math.floor(w / 0.9); i++) k.at(rbox(0.12, 0.14, 0.2, 0.02), shade(stone, 0.92), -w / 2 + 0.45 + i * 0.9, h - 0.4, -0.1);
  // Display window and recessed door
  const dw = 1.1, dx = (seed % 2 ? 1 : -1) * (w / 2 - 0.4 - dw / 2 - 0.25), x0 = -w / 2 + 0.4, x1 = w / 2 - 0.4;
  const spans = dx > 0 ? [[x0, dx - dw / 2 - 0.08]] : [[dx + dw / 2 + 0.08, x1]];
  for (const [a, b] of spans) {
    const ww = b - a, cx = (a + b) / 2;
    k.at(rbox(ww, 0.5, 0.12, 0.02), shade(col, 0.8), cx, 0.57, -0.06);
    k.at(rbox(ww + 0.08, 0.07, 0.22, 0.02), cream, cx, 0.84, -0.1);
    k.at(rbox(ww, 0.1, 0.1, 0.02), frame, cx, 2.92, -0.05);
    k.at(rbox(ww, 0.06, 0.08, 0.02), frame, cx, 2.42, -0.06);
    for (const e of [a, b]) k.at(rbox(0.08, 2.1, 0.1, 0.02), frame, e, 1.88, -0.05);
    const n = Math.max(1, Math.round(ww / 1.3));
    for (let i = 1; i < n; i++) k.at(rbox(0.05, 2.06, 0.07, 0.015), frame, a + ww * i / n, 1.88, -0.05);
    for (let i = 0; i < Math.round(ww / 0.45); i++) k.at(rbox(0.04, 0.4, 0.05, 0.01), frame, a + 0.2 + i * 0.45, 2.66, -0.06);
    gk.at(rbox(ww - 0.06, 2.0, 0.02, 0.005), null, cx, 1.88, -0.02);
    bk.at(rbox(ww - 0.1, 2.3, 0.02, 0.005), null, cx, 1.9, 0.56);
    // A few things on display behind the glass
    for (let i = 0; i < Math.floor(ww / 0.6); i++) { const px = a + 0.35 + i * 0.6; const ph = 0.3 + r() * 0.4; k.at(rbox(0.36, 0.5, 0.36, 0.03), '#e8e4dc', px, 0.55, 0.3); k.at(rbox(0.3, ph, 0.3, 0.04), ['#ffd166', '#80e6c5', '#ff9b54', '#b7a1ff', '#ed93c9'][(i + seed) % 5], px, 0.8 + ph / 2, 0.3); }
  }
  // The ground floor is recessed 0.6 m: side returns, a ceiling and a floor close the gap behind the glass.
  for (const sgn of [-1, 1]) k.at(rbox(0.04, 3.4, 0.62, 0.01), shade(wall, 0.8), sgn * (w / 2 - 0.04), 1.7, 0.3);
  k.at(rbox(w, 0.05, 0.62, 0.01), '#d8d2c6', 0, 3.2, 0.3);
  k.at(rbox(w, 0.05, 0.62, 0.01), '#8a7a6a', 0, 0.32, 0.3);
  k.at(rbox(dw + 0.2, 0.1, 0.14, 0.02), frame, dx, 2.55, -0.05);
  for (const s of [-1, 1]) k.at(rbox(0.08, 2.5, 0.14, 0.02), frame, dx + s * (dw / 2 + 0.06), 1.3, -0.05);
  k.at(rbox(dw, 2.3, 0.06, 0.02), frame, dx, 1.2, 0.2);
  gk.at(rbox(dw - 0.3, 1.7, 0.02, 0.005), null, dx, 1.35, 0.17);
  k.at(rbox(0.04, 0.9, 0.05, 0.015), '#d6dade', dx + (dx > 0 ? -0.36 : 0.36), 1.15, 0.13);
  k.at(rbox(dw + 0.3, 0.06, 0.5, 0.02), stone, dx, 0.03, -0.25);
  // Gooseneck sign lights over the fascia
  for (const s of [-0.3, 0.3]) {
    const lx = s * (w - 1);
    k.add(new THREE.TubeGeometry(new THREE.QuadraticBezierCurve3(new THREE.Vector3(lx, 4.15, -0.05), new THREE.Vector3(lx, 4.55, -0.15), new THREE.Vector3(lx, 4.35, -0.55)), 8, 0.018, 6), '#2b333a');
    k.at(cone(12), '#2b333a', lx, 4.3, -0.55, 0, 0, 0, 0.1, 0.12, 0.1);
  }
  // Striped awning with a scalloped valance
  if (awning) {
    const [a, b] = spans[0], aw = b - a + 0.4, acx = (a + b) / 2, y0 = 3.12, y1 = 2.62, d = 1.25, ang = Math.atan2(y0 - y1, d), L = Math.hypot(y0 - y1, d), N = Math.max(4, Math.round(aw / 0.42));
    for (let i = 0; i < N; i++) k.at(rbox(aw / N + 0.004, 0.03, L, 0.012), i % 2 ? cream : col, acx - aw / 2 + aw / N * (i + 0.5), (y0 + y1) / 2, -d / 2, ang, 0, 0);
    const vn = Math.round(aw / 0.36);
    k.at(rbox(aw, 0.16, 0.025, 0.01), col, acx, y1 - 0.07, -d - 0.01);
    for (let i = 0; i < vn; i++) k.at(cyl(14), i % 2 ? cream : col, acx - aw / 2 + aw / vn * (i + 0.5), y1 - 0.15, -d - 0.01, Math.PI / 2, 0, 0, aw / vn / 2, 0.02, aw / vn / 2);
    for (const s of [-1, 1]) k.add(new THREE.CylinderGeometry(0.012, 0.012, Math.hypot(d, 0.55), 6), '#2b333a', M4(acx + s * (aw / 2 - 0.05), (y1 + 3.2) / 2 - 0.05, -d / 2, -Math.atan2(d, 0.55), 0, 0));
  }
  return { frame: k.build(), glass: gk.build({ colors: false }), back: bk.build({ colors: false }) };
}
// Café set: a round table, two chairs and a parasol.
export function bistroGeo(col = '#e04f5f') {
  return cache('bistro' + col, () => {
    const k = new Kit(), metal = '#2b333a', cream = '#f4f2ea';
    k.add(lathe('btab', [[0.2, 0], [0.2, 0.02], [0.03, 0.05], [0.025, 0.7], [0.32, 0.71], [0.32, 0.74], [0.001, 0.745]], 20), metal);
    for (const s of [-1, 1]) {
      const z = s * 0.52;
      k.at(rbox(0.4, 0.04, 0.38, 0.015), shade(col, 0.9), 0, 0.45, z);
      for (const lx of [-0.17, 0.17]) for (const lz of [-0.15, 0.15]) k.at(cyl(6), metal, lx, 0.22, z + lz, 0, 0, 0, 0.012, 0.45, 0.012);
      k.at(rbox(0.4, 0.34, 0.03, 0.012), shade(col, 0.9), 0, 0.68, z + s * 0.19, s * 0.15, 0, 0);
    }
    k.at(cyl(8), metal, 0, 1.25, 0, 0, 0, 0, 0.018, 1.1, 0.018);
    for (let i = 0; i < 8; i++) { const a = i / 8 * TAU; k.add(new THREE.ConeGeometry(1, 1, 3, 1, true, a - TAU / 16, TAU / 8), i % 2 ? cream : col, M4(0, 2.0, 0, 0, 0, 0, 1.1, 0.42, 1.1)); }
    k.at(sphere(8), metal, 0, 2.23, 0, 0, 0, 0, 0.03, 0.03, 0.03);
    return k.build();
  });
}
// Bus shelter: steel frame, glazed back and sides, curved roof, bench and a route flag. Faces -Z.
export function busShelterGeo() {
  return cache('bus', () => {
    const k = new Kit(), steel = '#3a3f4a', pane = '#a9c3cf';
    for (const x of [-1.75, 1.75]) for (const z of [-0.55, 0.55]) k.at(rbox(0.09, 2.4, 0.09, 0.02), steel, x, 1.2, z);
    const roof = new THREE.CylinderGeometry(3.6, 3.6, 3.8, 24, 1, true, -0.2, 0.4);
    roof.rotateZ(Math.PI / 2); roof.rotateX(-Math.PI / 2); roof.translate(0, 2.5 - 3.6, 0);
    k.add(roof, '#2a333d');
    k.at(rbox(3.8, 0.08, 1.45, 0.03), steel, 0, 2.44, 0);
    k.at(rbox(3.5, 1.9, 0.03, 0.01), pane, 0, 1.3, 0.55);
    for (const x of [-1.75, 1.75]) k.at(rbox(0.03, 1.9, 1.0, 0.01), pane, x, 1.3, 0);
    k.at(rbox(3.5, 0.05, 0.05, 0.01), steel, 0, 0.35, 0.55);
    k.at(rbox(3.5, 0.05, 0.05, 0.01), steel, 0, 2.25, 0.55);
    k.at(rbox(2.8, 0.05, 0.36, 0.02), '#ff9b54', 0, 0.48, 0.32);
    for (const x of [-1.2, 0, 1.2]) k.at(rbox(0.05, 0.46, 0.3, 0.01), steel, x, 0.24, 0.32);
    k.at(rbox(0.9, 1.4, 0.06, 0.02), '#24456e', 1.1, 1.3, 0.5);
    k.at(rbox(0.8, 1.3, 0.02, 0.01), '#e8eef4', 1.1, 1.3, 0.465);
    k.at(rbox(0.06, 3.2, 0.06, 0.02), steel, -2.2, 1.6, -0.4);
    k.at(rbox(0.9, 0.45, 0.04, 0.02), '#24456e', -2.2, 2.85, -0.4);
    return k.build();
  });
}

// ---------- Oakwood house details ----------
export const FACING = { north: 0, south: Math.PI, east: -Math.PI / 2, west: Math.PI / 2 };
// Window box: a painted planter with trailing flowers. Front faces -Z, w wide, sits on y = 0.
export function flowerBoxGeo(w = 1.2, seed = 1, color = '#6b4a33') {
  return cache(['fbox', w, seed, color].join('|'), () => {
    const k = new Kit(), r = rng(seed * 5 + 3), cols = ['#ff6b8a', '#ffd166', '#c77dff', '#ff8f5e', '#ffffff'];
    k.at(rbox(w, 0.2, 0.26, 0.03), color, 0, 0.1, 0);
    k.at(rbox(w + 0.04, 0.035, 0.3, 0.012), shade(color, 1.2), 0, 0.2, 0);
    for (const s of [-1, 1]) k.at(rbox(0.04, 0.12, 0.1, 0.01), shade(color, 0.7), s * (w / 2 - 0.15), -0.06, 0.08);
    k.add(flowerBedGeo(w * 0.92, 0.22, seed, cols), null, M4(0, 0.19, 0));
    k.add(flowerBedGeo(w * 0.9, 0.2, seed + 7, cols), null, M4(0, 0.19, 0.01));
    for (let i = 0; i < Math.round(w * 4); i++) {   // trailing ivy over the front edge
      const x = -w / 2 + 0.1 + r() * (w - 0.2), L = 0.08 + r() * 0.12;
      k.at(sphere(6), '#4f8a3f', x, 0.18 - L / 2, -0.14, 0, 0, 0, 0.035, L / 2 + 0.03, 0.03);
    }
    return k.build();
  });
}
// Kerbside mailbox on a wooden post: rounded top, door toward -Z and a red flag.
export function mailboxGeo(color = '#2b333a') {
  return cache('mail' + color, () => {
    const k = new Kit(), s = new THREE.Shape();
    s.moveTo(-0.12, 0); s.lineTo(0.12, 0); s.lineTo(0.12, 0.14); s.absarc(0, 0.14, 0.12, 0, Math.PI, false); s.lineTo(-0.12, 0);
    const body = new THREE.ExtrudeGeometry(s, { depth: 0.46, bevelEnabled: true, bevelThickness: 0.01, bevelSize: 0.01, bevelSegments: 2, curveSegments: 12 });
    body.translate(0, 0, -0.23);
    k.add(body, color, M4(0, 1.0, 0));
    k.at(rbox(0.26, 0.28, 0.02, 0.01), shade(color, 1.25), 0, 1.13, -0.245);
    k.at(rbox(0.05, 0.03, 0.03, 0.01), '#d6dade', 0, 1.2, -0.265);
    k.at(rbox(0.11, 0.11, 0.7, 0.02), '#7a5a3c', 0, 0.94, 0.04);
    k.at(rbox(0.11, 1.0, 0.11, 0.02), '#6b4a33', 0, 0.5, 0.16);
    k.at(rbox(0.06, 0.26, 0.06, 0.01), '#6b4a33', 0, 0.82, 0.0, -0.7, 0, 0);
    k.at(rbox(0.02, 0.24, 0.02, 0.005), '#e04f5f', 0.135, 1.3, 0.1);
    k.at(rbox(0.02, 0.08, 0.12, 0.005), '#e04f5f', 0.135, 1.38, 0.05);
    return k.build();
  });
}
// Wall lantern: bracket, cage and a lens that lights up at night. Mounted on a wall at z = 0, facing -Z.
export function lanternGeo() {
  return cache('lantern', () => {
    const k = new Kit(), lens = new Kit(), iron = '#22272c';
    k.at(rbox(0.12, 0.2, 0.03, 0.01), iron, 0, 0, -0.015);
    k.at(rbox(0.03, 0.03, 0.14, 0.01), iron, 0, 0.02, -0.08);
    k.add(lathe('lant', [[0.001, -0.17], [0.06, -0.17], [0.07, -0.15], [0.07, -0.13]], 12), iron, M4(0, 0, -0.16));
    k.add(lathe('lantc', [[0.08, 0.06], [0.1, 0.07], [0.04, 0.14], [0.001, 0.15]], 12), iron, M4(0, 0, -0.16));
    for (let i = 0; i < 4; i++) { const a = i / 4 * TAU + Math.PI / 4; k.at(cyl(4), iron, Math.cos(a) * 0.065, -0.04, -0.16 + Math.sin(a) * 0.065, 0, 0, 0, 0.008, 0.2, 0.008); }
    lens.add(lathe('lantl', [[0.001, -0.13], [0.055, -0.13], [0.06, 0.05], [0.001, 0.06]], 12), null, M4(0, 0, -0.16));
    return { frame: k.build(), lens: lens.build({ colors: false }) };
  });
}
// Back-yard props
export function grillGeo() {
  return cache('grill', () => {
    const k = new Kit(), blk = '#24282d';
    k.add(lathe('kettle', [[0.001, 0.55], [0.18, 0.57], [0.28, 0.66], [0.3, 0.76], [0.29, 0.8]], 20), blk);
    k.add(lathe('klid', [[0.3, 0.8], [0.28, 0.9], [0.2, 0.98], [0.001, 1.01]], 20), blk);
    k.at(cyl(10), '#9aa1a8', 0, 1.02, 0, 0, 0, 0, 0.03, 0.04, 0.03);
    for (let i = 0; i < 3; i++) { const a = i / 3 * TAU; k.at(cyl(6), '#3a3f46', Math.cos(a) * 0.16, 0.3, Math.sin(a) * 0.16, Math.sin(a) * 0.25, 0, -Math.cos(a) * 0.25, 0.015, 0.62, 0.015); }
    k.at(cyl(16), '#3a3f46', 0, 0.2, 0, 0, 0, 0, 0.18, 0.015, 0.18);
    k.at(rbox(0.2, 0.03, 0.03, 0.01), '#8a6a4a', 0, 0.93, -0.26);
    return k.build();
  });
}
export function shedGeo(wall = '#8a6a4a', roofC = '#5a4a3a') {
  return cache('shed' + wall + roofC, () => {
    const k = new Kit();
    k.at(rbox(1.2, 1.4, 1.0, 0.02), wall, 0, 0.7, 0);
    for (let i = 0; i < 6; i++) k.at(rbox(0.012, 1.38, 1.01, 0.004), shade(wall, 0.85), -0.5 + i * 0.2, 0.7, 0);
    for (const s of [-1, 1]) k.at(rbox(0.8, 0.05, 1.3, 0.015), roofC, s * 0.33, 1.6, 0, 0, 0, s * -0.5);
    const gable = new THREE.Shape([[-0.6, 0], [0.6, 0], [0, 0.32]].map(([a, b]) => new THREE.Vector2(a, b)));
    for (const z of [-0.5, 0.5]) k.add(new THREE.ExtrudeGeometry(gable, { depth: 0.02, bevelEnabled: false }), wall, M4(0, 1.4, z - 0.01));
    k.at(rbox(0.6, 1.1, 0.03, 0.01), shade(wall, 1.15), 0, 0.6, -0.51);
    k.at(rbox(0.6, 0.04, 0.04, 0.01), shade(wall, 0.8), 0, 0.6, -0.53, 0, 0, 0.9);
    k.at(sphere(8), '#d4b45a', 0.22, 0.6, -0.54, 0, 0, 0, 0.025, 0.025, 0.025);
    k.at(rbox(0.3, 0.25, 0.02, 0.01), '#cfe3ec', 0.6, 0.95, 0, 0, Math.PI / 2, 0);
    return k.build();
  });
}
export function poolGeo() {
  return cache('pool', () => new Kit().add(torus(0.8, 0.14, 10, 28), '#2b6fd6', M4(0, 0.14, 0, Math.PI / 2, 0, 0))
    .add(torus(0.8, 0.12, 10, 28), '#f4f2ea', M4(0, 0.38, 0, Math.PI / 2, 0, 0))
    .add(cyl(28), '#6fc7e8', M4(0, 0.3, 0, 0, 0, 0, 0.8, 0.02, 0.8))
    .add(clump(4, 1, 0.1), '#ffd166', M4(0.3, 0.34, -0.2, 0, 0, 0, 0.12, 0.08, 0.12)).build());
}

// ---------- stadium crowd ----------
// One fan split into four instanced parts that are tinted per instance: legs (jeans), body (jersey, with dark
// mittens), head (skin) and a bobble hat. Shapes come from the same person kit as the NPCs.
let FAN = null;
export function fanGeos() {
  if (FAN) return FAN;
  const W = '#ffffff', shoe = '#3a3a3a', mitt = '#4a4a4a';
  // Low-poly on purpose: up to 90 of these are drawn at once.
  const legs = new Kit().at(sphere(8), W, 0, 0.92, 0, 0, 0, 0, 0.17, 0.12, 0.115);
  for (const x of [-0.095, 0.095]) { legs.add(limb(0.078, 0.86, 0.78, 8), W, M4(x, 0.9, 0)); legs.at(rbox(0.12, 0.09, 0.24, 0.04), shoe, x, 0.045, -0.04); }
  const body = new Kit().add(lathe('fant', [[0.15, -0.02], [0.17, 0.2], [0.195, 0.4], [0.185, 0.49], [0.14, 0.535], [0.07, 0.57], [0.001, 0.578]], 10), W, M4(0, 0.96, 0, 0, 0, 0, 1, 1, 0.66));
  body.add(torus(1, 0.22, 4, 10), '#dddddd', M4(0, 1.525, 0, Math.PI / 2, 0, 0, 0.068, 0.068, 0.07));
  for (const sx of [-1, 1]) {
    const sh = M4(sx * 0.215, 1.42, 0, 0.2, 0, sx * 0.14);
    body.at(sphere(8), W, sx * 0.19, 1.42, 0, 0, 0, 0, 0.075, 0.07, 0.07);
    body.add(limb(0.056, 0.3, 0.9, 6), W, sh);
    const el = sh.clone().multiply(M4(0, -0.29, 0, 0.55, 0, 0));
    body.add(limb(0.048, 0.27, 0.85, 6), W, el);
    body.add(sphere(6), mitt, el.clone().multiply(M4(0, -0.3, 0, 0, 0, 0, 0.05, 0.06, 0.045)));
  }
  const head = new Kit().at(sphere(10), W, 0, 1.68, 0, 0, 0, 0, 0.13, 0.15, 0.135);
  head.at(cyl(6), W, 0, 1.56, 0, 0, 0, 0, 0.05, 0.1, 0.05);
  head.add(new THREE.SphereGeometry(1, 10, 4, 0, TAU, 0, Math.PI / 2), '#4a3020', M4(0, 1.7, 0.01, -0.2, 0, 0, 0.138, 0.14, 0.142));
  for (const x of [-1, 1]) { head.at(sphere(5), '#2a1c14', x * 0.048, 1.7, -0.118, 0, 0, 0, 0.018, 0.022, 0.012); head.at(sphere(5), W, x * 0.13, 1.67, 0, 0, 0, 0, 0.025, 0.04, 0.02); }
  head.at(sphere(5), '#e8c8b0', 0, 1.655, -0.135, 0, 0, 0, 0.022, 0.026, 0.02);
  head.at(rbox(0.05, 0.012, 0.01, 0.004), '#8a4a3a', 0, 1.6, -0.122);
  const hat = new Kit();
  hat.add(new THREE.SphereGeometry(1, 12, 5, 0, TAU, 0, Math.PI / 2), W, M4(0, 1.73, 0.005, 0, 0, 0, 0.148, 0.16, 0.15));
  hat.add(torus(1, 0.2, 4, 14), '#e8e8e8', M4(0, 1.74, 0.005, Math.PI / 2, 0, 0, 0.15, 0.15, 0.16));
  hat.add(clump(3, 1, 0.25), '#f4f4f4', M4(0, 1.9, 0.01, 0, 0, 0, 0.05, 0.05, 0.05));
  return (FAN = { legs: legs.build(), body: body.build(), head: head.build(), hat: hat.build() });
}

// ---------- Skyport ----------
// Light prop plane, nose toward -Z, wheels on y = 0.
export function planeGeo() {
  return cache('plane', () => {
    const k = new Kit(), white = '#f4f6f8', red = '#e04f5f', dark = '#20262c';
    const fus = new THREE.LatheGeometry([[0.001, 0], [0.12, 0.05], [0.22, 0.8], [0.42, 2.2], [0.55, 3.0], [0.56, 3.6], [0.5, 4.1], [0.36, 4.45], [0.16, 4.6], [0.001, 4.62]].map(([a, b]) => new THREE.Vector2(a, b)), 24);
    fus.rotateX(-Math.PI / 2); fus.translate(0, 1.35, 2.3);
    paintBy(fus, (x, y, z) => (Math.abs(y - 1.3 + z * 0.02) < 0.06 ? red : z < -1.95 ? red : white));
    k.add(fus, null);
    k.at(sphere(18), '#1b2530', 0, 1.78, -0.55, 0, 0, 0, 0.42, 0.32, 0.85);
    k.at(rbox(0.05, 0.3, 0.05, 0.02), white, 0, 1.92, -0.95, 0.5, 0, 0);
    for (const s of [-1, 1]) {
      k.at(rbox(3.5, 0.1, 1.2, 0.05), white, s * 1.85, 1.45 + 0.1, -0.1, 0, 0, s * 0.06);
      k.at(rbox(0.6, 0.11, 1.21, 0.05), red, s * 3.3, 1.45 + 0.19, -0.1, 0, 0, s * 0.06);
      k.at(rbox(0.04, 0.5, 0.04, 0.01), '#9aa1a8', s * 1.4, 1.2, -0.05, 0, 0, s * 0.35);
    }
    k.at(rbox(2.6, 0.08, 0.6, 0.04), white, 0, 1.6, 1.95);
    for (const s of [-1, 1]) k.at(rbox(0.5, 0.09, 0.61, 0.04), red, s * 1.05, 1.6, 1.95);
    const fin = new THREE.Shape([[0, 0], [0.75, 0], [0.55, 1.0], [0.2, 1.0]].map(([a, b]) => new THREE.Vector2(a, b)));
    const fg = new THREE.ExtrudeGeometry(fin, { depth: 0.06, bevelEnabled: true, bevelThickness: 0.02, bevelSize: 0.02, bevelSegments: 2 });
    k.add(fg, red, M4(-0.03, 1.55, 2.45, 0, Math.PI / 2, 0));
    k.add(cone(16), red, M4(0, 1.35, -2.42, -Math.PI / 2, 0, 0, 0.18, 0.3, 0.18));
    for (const a of [0, Math.PI]) k.at(rbox(0.12, 0.85, 0.035, 0.02), dark, Math.sin(a) * 0.45, 1.35 + Math.cos(a) * 0.45, -2.36, 0, 0.25, a);
    const wg = wheelGeo(0.22, 0.14, false);
    for (const s of [-1, 1]) { k.add(wg, null, M4(s * 1.0, 0.22, -0.4, 0, s > 0 ? 0 : Math.PI, 0)); k.at(rbox(0.06, 0.85, 0.08, 0.02), '#9aa1a8', s * 0.85, 0.65, -0.4, 0, 0, s * -0.35); k.at(sphere(12), white, s * 1.0, 0.3, -0.4, 0, 0, 0, 0.1, 0.18, 0.32); }
    k.add(wheelGeo(0.1, 0.06, false), null, M4(0, 0.1, 2.0));
    k.at(rbox(0.04, 0.5, 0.04, 0.01), '#9aa1a8', 0, 0.4, 2.0, 0.4, 0, 0);
    return k.build();
  });
}
// Rocket hull (body, nose, bands, engine bell, fins), base at y = 0.
export function rocketGeo() {
  return cache('rocket', () => {
    const k = new Kit();
    const pts = [[0.001, 1.0], [0.62, 1.0], [0.72, 1.15], [0.75, 1.4]];
    for (let y = 1.6; y <= 10.2; y += 0.2) pts.push([0.75 + ((Math.abs(y - 3.1) < 0.18 || Math.abs(y - 7.6) < 0.18) ? 0.015 : 0), y]);
    for (let i = 1; i <= 14; i++) { const t = i / 14; pts.push([0.75 * Math.sqrt(1 - t * t * 0.98) * (1 - t * 0.15), 10.2 + t * 2.4]); }
    pts.push([0.001, 12.62]);
    const hull = new THREE.LatheGeometry(pts.map(([a, b]) => new THREE.Vector2(a, b)), 32);
    paintBy(hull, (x, y) => (y > 10.2 ? '#e04f5f' : Math.abs(y - 3.1) < 0.18 || Math.abs(y - 7.6) < 0.18 ? '#f7c948' : y < 1.45 ? '#3a3f4a' : y > 9.9 ? '#f7c948' : '#f4f6f8'));
    k.add(hull, null);
    k.add(new THREE.LatheGeometry([[0.36, 1.05], [0.38, 0.9], [0.48, 0.55], [0.62, 0.2], [0.64, 0.15], [0.6, 0.15]].map(([a, b]) => new THREE.Vector2(a, b)), 24), '#3a3f4a');
    const fin = new THREE.Shape([[0, 0.4], [0, 2.9], [1.0, 1.3], [1.05, 0.25], [0.6, 0.25]].map(([a, b]) => new THREE.Vector2(a, b)));
    const fg = new THREE.ExtrudeGeometry(fin, { depth: 0.07, bevelEnabled: true, bevelThickness: 0.02, bevelSize: 0.02, bevelSegments: 2 });
    fg.translate(0, 0, -0.035);
    for (let i = 0; i < 4; i++) k.add(fg, '#e04f5f', M4(Math.cos(i * TAU / 4) * 0.7, 0, Math.sin(i * TAU / 4) * 0.7, 0, -i * TAU / 4 + 0, 0));
    for (let i = 0; i < 24; i++) { const a = i / 24 * TAU; k.at(rbox(0.02, 0.012, 0.012, 0.004), '#c9ccd2', Math.cos(a) * 0.765, 6.4, Math.sin(a) * 0.765, 0, -a, 0); }
    return k.build();
  });
}
// Quadcopter frame (rotors are separate so they can spin). Rotor hubs at (±0.32, 0.12, ±0.32).
export function droneGeo(color) {
  return cache('drone' + color, () => {
    const k = new Kit(), dark = '#20262c';
    k.at(rbox(0.3, 0.1, 0.42, 0.045), color, 0, 0.06, 0);
    k.at(rbox(0.22, 0.05, 0.3, 0.02), dark, 0, 0.125, 0);
    for (const [x, z] of [[-1, -1], [1, -1], [-1, 1], [1, 1]]) {
      k.at(rbox(0.42, 0.035, 0.05, 0.015), dark, x * 0.16, 0.07, z * 0.16, 0, -Math.atan2(z, x), 0);
      k.at(cyl(12), '#3a3f46', x * 0.32, 0.08, z * 0.32, 0, 0, 0, 0.04, 0.07, 0.04);
      k.add(torus(0.19, 0.008, 4, 24), color, M4(x * 0.32, 0.12, z * 0.32, Math.PI / 2, 0, 0));
    }
    k.at(sphere(10), dark, 0, -0.02, -0.16, 0, 0, 0, 0.05, 0.05, 0.05);
    k.at(sphere(8), '#5fc8e8', 0, -0.02, -0.205, 0, 0, 0, 0.022, 0.022, 0.01);
    for (const x of [-0.1, 0.1]) { k.at(rbox(0.015, 0.012, 0.36, 0.005), dark, x, -0.06, 0); k.at(rbox(0.012, 0.07, 0.012, 0.004), dark, x, -0.02, 0.1); k.at(rbox(0.012, 0.07, 0.012, 0.004), dark, x, -0.02, -0.1); }
    return k.build();
  });
}

// ---------- blueprint counter kiosk (front faces -Z; 2.8 × 1.0, desk height 1.05) ----------
export function counterGeo(color) {
  return cache('counter' + color, () => {
    const k = new Kit(), body = '#2a333d', top = '#3d4856', dark = '#1b2026';
    k.at(rbox(2.8, 0.98, 0.96, 0.06), body, 0, 0.53, 0);
    k.at(rbox(2.92, 0.06, 1.06, 0.025), top, 0, 1.04, 0);
    k.at(rbox(2.7, 0.1, 0.9, 0.03), dark, 0, 0.05, 0.02);
    k.at(rbox(2.6, 0.04, 0.02, 0.01), color, 0, 0.93, -0.485);
    k.at(rbox(2.6, 0.02, 0.02, 0.008), color, 0, 0.14, -0.47);
    for (const s of [-1, 1]) k.at(rbox(0.05, 0.9, 0.98, 0.02), shade(body, 1.25), s * 1.41, 0.53, 0);
    // Monitor arm, keyboard, card reader and a little plant
    k.at(rbox(0.3, 0.03, 0.22, 0.01), dark, 0, 1.085, 0.06);
    k.at(rbox(0.06, 0.24, 0.05, 0.015), dark, 0, 1.2, 0.02);
    k.at(rbox(0.5, 0.02, 0.17, 0.008), '#3a3f46', -0.05, 1.08, -0.25);
    for (let i = 0; i < 4; i++) k.at(rbox(0.46, 0.008, 0.025, 0.004), '#5a6068', -0.05, 1.093, -0.31 + i * 0.04);
    k.at(rbox(0.14, 0.05, 0.2, 0.02), dark, 0.75, 1.1, -0.2, -0.3, 0, 0);
    k.at(rbox(0.06, 0.01, 0.06, 0.005), color, 0.75, 1.13, -0.22);
    k.add(lathe('cpot', [[0.001, 0], [0.07, 0], [0.09, 0.14], [0.08, 0.15], [0.001, 0.15]], 14), '#e8e4dc', M4(-1.1, 1.07, 0.15));
    k.add(clump(9, 1, 0.3), '#4f8a3f', M4(-1.1, 1.29, 0.15, 0, 0, 0, 0.12, 0.12, 0.12));
    return k.build();
  });
}

// ---------- winter wear (plain geometry: tinted by the knit material) ----------
let KNITS = null;
export function knitGeos() {
  if (KNITS) return KNITS;
  const wrap = new THREE.TorusGeometry(0.15, 0.055, 10, 32), P = wrap.attributes.position;
  for (let i = 0; i < P.count; i++) { const x = P.getX(i), y = P.getY(i), a = Math.atan2(y, x), k = 1 + Math.sin(a * 14) * 0.035; P.setXYZ(i, x * k, y * k, P.getZ(i) * (1 + Math.cos(a * 7) * 0.08)); }
  wrap.computeVertexNormals();
  const tail = new Kit().at(rbox(0.11, 0.34, 0.035, 0.015), null, 0, 0, 0);
  for (let i = 0; i < 5; i++) tail.at(cyl(4), null, -0.04 + i * 0.02, -0.2, 0, 0, 0, 0, 0.006, 0.07, 0.006);
  for (let i = 0; i < 3; i++) tail.at(rbox(0.115, 0.02, 0.038, 0.008), null, 0, 0.1 - i * 0.1, 0);
  const pts = [[0.2, 0.0], [0.2, 0.06], [0.195, 0.07]];
  for (let i = 1; i <= 10; i++) { const t = i / 10, a = t * Math.PI / 2; pts.push([0.19 * Math.cos(a) + 0.004 * (i % 2), 0.07 + 0.2 * Math.sin(a)]); }
  const beanie = new THREE.LatheGeometry(pts.map(([a, b]) => new THREE.Vector2(Math.max(0.001, a), b)), 24), B = beanie.attributes.position;
  for (let i = 0; i < B.count; i++) { const x = B.getX(i), z = B.getZ(i), y = B.getY(i); if (y < 0.065) { const a = Math.atan2(z, x), k = 1 + Math.sin(a * 24) * 0.02; B.setXYZ(i, x * k, y, z * k); } }
  beanie.computeVertexNormals();
  return (KNITS = { wrap, tail: tail.build({ colors: false }), beanie, pom: clump(11, 2, 0.3) });
}
