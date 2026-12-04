// Oakwood: the neighbourhood north of Pike Street, the delivery depot and its vans,
// town traffic, traffic lights and the street details shared by the whole map.
// Every builder takes the FirstPerson instance (f) and uses its box/cylinder/sign helpers.
// World coordinates: x east, z north (three.js position is (x, y, -z)).
import * as THREE from './vendor/three.module.min.js';
import { HOUSES, SHOPS, houseById } from './district.js';

const TAU = Math.PI * 2;
const rng = seed => () => ((seed = (seed * 16807) % 2147483647) - 1) / 2147483646;
const clamp = (v, a, b) => Math.max(a, Math.min(b, v));

// Lanes (right-hand traffic). Pike: eastbound z 0.85, westbound z 2.15.
// Elm: northbound x 28.25, southbound x 26.75. Maple: eastbound z 40.75, westbound z 42.25.
export const LANES = { pikeE: 0.85, pikeW: 2.15, elmN: 28.25, elmS: 26.75, mapleE: 40.75, mapleW: 42.25 };
export const VAN_SLOTS = [21, 23.3, 25.6];      // x of each parking bay in front of the depot (z ≈ -12)
const VAN_PARK_Z = -12;

function textTex(lines, { w = 512, h = 128, bg = '#1d2a36', fg = '#ffffff', font = 'Inter, system-ui, sans-serif', border = '', sizes = [0.5, 0.24], weights = [900, 700] } = {}) {
  const cv = document.createElement('canvas'); cv.width = w; cv.height = h;
  const c = cv.getContext('2d');
  c.fillStyle = bg; c.fillRect(0, 0, w, h);
  if (border) { c.strokeStyle = border; c.lineWidth = h * 0.06; c.strokeRect(h * 0.05, h * 0.05, w - h * 0.1, h * 0.1 > 0 ? h - h * 0.1 : h); }
  c.fillStyle = fg; c.textAlign = 'center'; c.textBaseline = 'middle';
  const n = lines.length;
  lines.forEach((t, i) => {
    c.font = `${weights[i] || 700} ${h * (sizes[i] || 0.22)}px ${font}`;
    c.fillText(t, w / 2, n === 1 ? h / 2 : h * (0.38 + i * 0.36), w - h * 0.2);
  });
  const t = new THREE.CanvasTexture(cv); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 4;
  return t;
}
function stripeTex(a, b, n = 8) {
  const cv = document.createElement('canvas'); cv.width = 128; cv.height = 32;
  const c = cv.getContext('2d');
  for (let i = 0; i < n; i++) { c.fillStyle = i % 2 ? b : a; c.fillRect((i * 128) / n, 0, 128 / n + 1, 32); }
  const t = new THREE.CanvasTexture(cv); t.colorSpace = THREE.SRGBColorSpace;
  return t;
}
function makeTownTextures(f) {
  const mk = (size, draw) => {
    const cv = document.createElement('canvas'); cv.width = cv.height = size;
    draw(cv.getContext('2d'), size);
    const t = new THREE.CanvasTexture(cv); t.colorSpace = THREE.SRGBColorSpace; t.wrapS = t.wrapT = THREE.RepeatWrapping; t.anisotropy = 8;
    return t;
  };
  const T = f.tex;
  // Painted clapboard siding (tinted per house by the material colour).
  T.siding = mk(128, (c, S) => {
    c.fillStyle = '#ffffff'; c.fillRect(0, 0, S, S);
    for (let y = 0; y < S; y += 16) { const g = c.createLinearGradient(0, y, 0, y + 16); g.addColorStop(0, '#ffffff'); g.addColorStop(0.8, '#e9e9e9'); g.addColorStop(1, '#b9b9b9'); c.fillStyle = g; c.fillRect(0, y, S, 16); }
  });
  // Asphalt roof shingles.
  T.shingle = mk(256, (c, S) => {
    const r = rng(5);
    c.fillStyle = '#ffffff'; c.fillRect(0, 0, S, S);
    for (let row = 0; row < 16; row++) {
      const y = row * 16, off = row % 2 ? 8 : 0;
      for (let x = -off; x < S; x += 16) { const v = 200 + Math.floor(r() * 55); c.fillStyle = `rgb(${v},${v},${v})`; c.fillRect(x + 1, y + 1, 15, 14); }
      c.fillStyle = '#8a8a8a'; c.fillRect(0, y + 14, S, 2);
    }
  });
  // Wooden boards (decks, porches, fences).
  T.wood = mk(128, (c, S) => {
    const r = rng(9);
    for (let y = 0; y < S; y += 16) { c.fillStyle = `hsl(28, 38%, ${44 + r() * 10}%)`; c.fillRect(0, y, S, 15); c.fillStyle = '#5a3d26'; c.fillRect(0, y + 15, S, 1); }
    c.globalAlpha = 0.15; for (let i = 0; i < 120; i++) { c.fillStyle = '#3b2515'; c.fillRect(r() * S, r() * S, 6 + r() * 20, 1); } c.globalAlpha = 1;
  });
  // A white-on-asphalt basketball court.
  T.court = mk(256, (c, S) => {
    c.fillStyle = '#3d6f8f'; c.fillRect(0, 0, S, S);
    c.strokeStyle = '#f4f0e4'; c.lineWidth = 4; c.strokeRect(8, 8, S - 16, S - 16);
    c.fillStyle = '#c4553e'; c.fillRect(S / 2 - 40, 8, 80, 90);
    c.strokeRect(S / 2 - 40, 8, 80, 90); c.beginPath(); c.arc(S / 2, 98, 40, 0, Math.PI); c.stroke();
    c.beginPath(); c.arc(S / 2, 8, 110, 0, Math.PI); c.stroke();
    c.beginPath(); c.arc(S / 2, S - 8, 40, Math.PI, 0); c.stroke();
  });
}

// Rotated box mesh centred on a world point (bakes with the static scene).
function rbox(f, x, y, z, w, h, d, mat, { rx = 0, ry = 0, rz = 0, bake = true, parent = null, shadow = true } = {}) {
  const m = new THREE.Mesh(f.geo, mat);
  m.scale.set(w, h, d); m.position.set(x, y, -z); m.rotation.set(rx, ry, rz);
  m.castShadow = shadow; m.receiveShadow = true;
  (parent || f.scene).add(m);
  if (bake && !parent) m.userData.bake = true;
  return m;
}
// A triangle-ended gable prism: x in [-0.5, 0.5], y in [0, 1], ridge along z. Only the two ends (the slabs cover the slopes).
let GABLE = null;
function gableGeo() {
  if (GABLE) return GABLE;
  const p = [-0.5, 0, 0.5, 0.5, 0, 0.5, 0, 1, 0.5, 0.5, 0, -0.5, -0.5, 0, -0.5, 0, 1, -0.5];
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(p, 3));
  g.setAttribute('uv', new THREE.Float32BufferAttribute([0, 0, 1, 0, 0.5, 1, 0, 0, 1, 0, 0.5, 1], 2));
  g.computeVertexNormals();
  return (GABLE = g);
}
// Pitched roof over a footprint centred on (cx, cz). alongX: ridge runs east-west.
function gableRoof(f, cx, cz, span, len, baseY, rise, wallMat, roofMat, alongX) {
  const g = new THREE.Group();
  g.position.set(cx, 0, -cz); g.rotation.y = alongX ? Math.PI / 2 : 0;
  const end = new THREE.Mesh(gableGeo(), wallMat); end.scale.set(span, rise, len); end.position.y = baseY; g.add(end);
  const s = span / 2 + 0.35, th = Math.atan2(rise, span / 2), L = Math.hypot(s, rise * s / (span / 2)) + 0.05;
  for (const side of [-1, 1]) {
    const m = new THREE.Mesh(f.geo, roofMat);
    m.scale.set(L, 0.14, len + 0.6);
    m.position.set(side * (s / 2 - 0.02), baseY + rise / 2 - (0.35 * Math.tan(th)) / 2 + 0.08, 0);
    m.rotation.z = -side * th;
    g.add(m);
  }
  const ridge = new THREE.Mesh(f.geo, roofMat); ridge.scale.set(0.22, 0.12, len + 0.62); ridge.position.set(0, baseY + rise + 0.06, 0); g.add(ridge);
  f.scene.add(g); g.updateMatrixWorld(true);
  for (const m of [...g.children]) { f.scene.attach(m); m.castShadow = true; m.receiveShadow = true; m.userData.bake = true; }
  f.scene.remove(g);
}

// Local frame for something with a front face: u runs along the front, v goes into the building (v < 0 is outside).
function frame(h) {
  const ns = h.face === 'south' || h.face === 'north';
  const FW = ns ? h.w : h.d, DP = ns ? h.d : h.w;
  const rect = (u0, v0, wu, dv) => h.face === 'south' ? [h.x + u0, h.z + v0, wu, dv]
    : h.face === 'north' ? [h.x + u0, h.z + h.d - v0 - dv, wu, dv]
    : h.face === 'east' ? [h.x + h.w - v0 - dv, h.z + u0, dv, wu]
    : [h.x + v0, h.z + u0, dv, wu];
  const pt = (u, v) => h.face === 'south' ? [h.x + u, h.z + v] : h.face === 'north' ? [h.x + u, h.z + h.d - v] : h.face === 'east' ? [h.x + h.w - v, h.z + u] : [h.x + v, h.z + u];
  return { FW, DP, rect, pt, ns };
}

// ---------- Oakwood ----------
export function buildTown(f) {
  makeTownTextures(f);
  const T = f.tex;
  f.winMat = f.nightMat('#3d5566', '#ffcf7a', 0.02, 1.5, { rough: 0.06 }); f.winMat.metalness = 0.6; f.winMat.userData.envBoost = 2.2;
  const inside = shopInterior();
  f.shopGlass = f.nightMat('#8aa0ab', '#ffe6b8', 0.12, 1.15, { rough: 0.05, map: inside, emap: inside }); f.shopGlass.metalness = 0.45; f.shopGlass.userData.envBoost = 1.8;
  // Roads: Elm Street (north from Pike) and Maple Avenue (east-west), with lines, curbs and crosswalks.
  const road = { tex: T.asphalt, tile: 4, shadow: false };
  f.box(26, 3, 3, 55.5, -0.15, 0.17, '#ffffff', road);
  f.box(12, 40, 14, 3, -0.15, 0.17, '#ffffff', road); f.box(29, 40, 17.5, 3, -0.15, 0.17, '#ffffff', road);
  const paint = '#eed198', white = '#f4f0e4';
  for (let z = 4.5; z < 57; z += 3) if (z < 37.5 || z > 45) f.box(27.42, z, 0.16, 1.4, 0.02, 0.02, paint, { shadow: false });
  for (let x = 13; x < 46; x += 3) if (x < 23.5 || x > 30.5) f.box(x, 41.42, 1.4, 0.16, 0.02, 0.02, paint, { shadow: false });
  for (let i = 0; i < 5; i++) {
    f.box(26.2 + i * 0.6, 38.4, 0.36, 1.3, 0.02, 0.02, white, { shadow: false });   // across Elm, south of Maple
    f.box(26.2 + i * 0.6, 43.3, 0.36, 1.3, 0.02, 0.02, white, { shadow: false });   // across Elm, north of Maple
    f.box(24.4, 40.2 + i * 0.6, 1.3, 0.36, 0.02, 0.02, white, { shadow: false });   // across Maple, west
    f.box(29.3, 40.2 + i * 0.6, 1.3, 0.36, 0.02, 0.02, white, { shadow: false });   // across Maple, east
    f.box(29.4, 0.2 + i * 0.6, 1.3, 0.36, 0.02, 0.02, white, { shadow: false });    // across Pike, east of Elm
  }
  f.box(26.1, 37.9, 1.3, 0.25, 0.02, 0.02, white, { shadow: false });              // stop line
  f.box(27.6, 43.1 + 1.3, 1.3, 0.25, 0.02, 0.02, white, { shadow: false });
  const curb = '#b8bcc2';
  f.box(25.84, 3.16, 0.16, 36.84, 0, 0.12, curb); f.box(29, 3.16, 0.16, 36.84, 0, 0.12, curb);
  f.box(25.84, 43, 0.16, 15.5, 0, 0.12, curb); f.box(29, 43, 0.16, 15.5, 0, 0.12, curb);
  f.box(12, 39.84, 13.84, 0.16, 0, 0.12, curb); f.box(29.16, 39.84, 17.3, 0.16, 0, 0.12, curb);
  f.box(12, 43, 13.84, 0.16, 0, 0.12, curb); f.box(29.16, 43, 17.3, 0.16, 0, 0.12, curb);
  // Lawns inside each block (the pavers ground shows as sidewalks around them).
  const lawn = { tex: T.grass, tile: 2, shadow: false };
  f.box(12.2, 24.2, 12.4, 14.4, -0.04, 0.06, '#ffffff', lawn);
  f.box(36.2, 24.2, 10.1, 14.4, -0.04, 0.06, '#ffffff', lawn);
  f.box(12.2, 44.4, 12.4, 13.8, -0.04, 0.06, '#ffffff', lawn);
  f.box(30.4, 44.4, 15.9, 13.8, -0.04, 0.06, '#ffffff', lawn);

  // A woodland beyond Oakwood's north and east edges, so the town doesn't end at a wall.
  const wr = rng(21);
  for (let x = 13; x < 54; x += 3.4) for (let row = 0; row < 3; row++) f.tree(x + wr() * 1.6, 60.2 + row * 3.4 + wr() * 1.2, 1.25 + wr() * 0.6);
  for (let z = 24; z < 58; z += 3.6) for (let row = 0; row < 2; row++) f.tree(48.4 + row * 3.6 + wr() * 1.2, z + wr() * 1.5, 1.2 + wr() * 0.5);
  f.box(11.5, 58.5, 46, 14, -0.04, 0.06, '#ffffff', { tex: T.grass, tile: 2, shadow: false });
  f.box(46.5, 22, 12, 36.5, -0.04, 0.06, '#ffffff', { tex: T.grass, tile: 2, shadow: false });
  for (const h of HOUSES) house(f, h);
  for (const s of SHOPS) shop(f, s);
  park(f); pond(f); garden(f); court(f); arch(f); townLamps(f);
  // Street names, stop signs, hydrants, post box, bus stop.
  streetSign(f, 29.55, 39.45, 'ELM ST', 'MAPLE AVE');
  streetSign(f, 29.75, 3.45, 'ELM ST', 'PIKE ST');
  stopSign(f, 25.55, 38.2, 'south'); stopSign(f, 29.45, 43.8, 'north');
  hydrant(f, 24.95, 39.4); hydrant(f, 29.6, 44.0); hydrant(f, 24.9, 25.0); hydrant(f, 45.8, 43.8);
  const pb = f.mat('#2f5fae', null, { rough: 0.4, metal: 0.3 });
  f.box(29.35, 37.0, 0.55, 0.5, 0, 1.05, '#fff', { mat: pb, solid: true }); f.cylinder(29.62, 37.25, 0.27, 1.05, 0.02, pb);
  f.sign(29.33, 37.25, 0.4, 0.14, 0.8, textTex(['MAIL'], { w: 256, h: 90, bg: '#2f5fae', sizes: [0.6] }), 'west');
  // Trees in the town: verge trees and back yards.
  for (const [x, z, s] of [[24.0, 26.4, 0.95], [24.0, 32.2, 1.05], [13.0, 32.6, 1.15], [21.4, 24.9, 0.85], [24.2, 50.0, 0.9], [45.4, 50.0, 1.1], [36.6, 50.1, 0.95],
    [18.6, 49.9, 1.0], [12.9, 39.0, 0.85], [45.6, 39.0, 0.9], [36.4, 39.1, 0.8], [12.9, 57.6, 1.1], [30.2, 57.6, 1.0], [35.9, 57.5, 0.95]]) f.tree(x, z, s);
}

function house(f, h) {
  const T = f.tex, F = frame(h), r = rng(h.x * 97 + h.z * 13);
  const wallMat = f.texMat(T.siding, h.wall);
  const trim = '#f6f3ec', H = 2.7, base = 0.4;
  const B = (u0, v0, wu, dv, y, hh, col, o = {}) => { const [x, z, w, d] = F.rect(u0, v0, wu, dv); return f.box(x, z, w, d, y, hh, col, o); };
  // Foundation, walls and corner boards
  B(-0.08, -0.08, F.FW + 0.16, F.DP + 0.16, 0, base, '#8d8780', { tex: T.concrete, tile: 1.5 });
  B(0, 0, F.FW, F.DP, base, H, '#ffffff', { mat: wallMat, solid: true });
  for (const u of [-0.06, F.FW - 0.1]) for (const v of [-0.06, F.DP - 0.1]) B(u, v, 0.16, 0.16, base, H, trim);
  B(-0.06, -0.06, F.FW + 0.12, F.DP + 0.12, base + H - 0.16, 0.16, trim);
  // Roof: ridge parallel to the front (gables on the sides).
  const [rx, rz, rw, rd] = F.rect(0, 0, F.FW, F.DP);
  const roofMat = f.texMat(T.shingle, h.roof, { rough: 0.85 });
  gableRoof(f, rx + rw / 2, rz + rd / 2, F.DP, F.FW, base + H, 1.7, wallMat, roofMat, F.ns);
  // Chimney
  const cu = r() < 0.5 ? 0.6 : F.FW - 1.1;
  B(cu, F.DP * 0.55, 0.55, 0.55, base + H, 2.3, '#9a5a44', { tex: T.brick, tile: 1 });
  B(cu - 0.05, F.DP * 0.55 - 0.05, 0.65, 0.65, base + H + 2.3, 0.14, '#5a4a3a');
  // Front door (the delivery station), frame, knob, transom light
  const du = F.FW / 2, doorCol = ['#7a2e2e', '#24456e', '#2f6b5a', '#5a3d6e', '#3a3f4a'][Math.floor(r() * 5)];
  B(du - 0.62, -0.08, 1.24, 0.1, base, 2.25, trim);
  B(du - 0.5, -0.12, 1.0, 0.08, base, 2.05, doorCol, { station: { kind: 'house', id: h.id } });
  B(du + 0.28, -0.18, 0.08, 0.06, base + 1.0, 0.08, '#d4b45a');
  B(du - 0.4, -0.13, 0.8, 0.05, base + 2.08, 0.12, '#fff', { mat: f.winMat });
  // Windows with frames and shutters on the front, one per side wall
  const shut = ['#2f4a5e', '#5e2f2f', '#2f5e3e', '#4a4a4a', '#6e5a2e'][Math.floor(r() * 5)];
  for (const wu of [F.FW * 0.2, F.FW * 0.8]) {
    B(wu - 0.55, -0.06, 1.1, 0.08, base + 0.85, 1.25, trim);
    B(wu - 0.45, -0.1, 0.9, 0.06, base + 0.95, 1.05, '#fff', { mat: f.winMat });
    B(wu - 0.04, -0.12, 0.08, 0.04, base + 0.95, 1.05, trim);
    B(wu - 0.45, -0.12, 0.9, 0.04, base + 1.45, 0.06, trim);
    for (const s of [-1, 1]) B(wu + s * 0.62 - 0.17, -0.1, 0.34, 0.05, base + 0.85, 1.25, shut);
    B(wu - 0.6, -0.32, 1.2, 0.26, base + 0.66, 0.2, '#6b4a33');                  // window box
    for (let i = 0; i < 6; i++) B(wu - 0.52 + i * 0.19, -0.3, 0.12, 0.2, base + 0.84, 0.12, ['#ff6b8a', '#ffd166', '#c77dff', '#ff8f5e'][(i + Math.floor(r() * 4)) % 4]);
  }
  for (const su of [-0.04, F.FW - 0.04]) {
    B(su - 0.02, F.DP / 2 - 0.55, 0.12, 1.1, base + 0.85, 1.25, trim);
    B(su - 0.05, F.DP / 2 - 0.45, 0.14, 0.9, base + 0.95, 1.05, '#fff', { mat: f.winMat });
  }
  // Porch: deck, steps, posts and a little roof
  B(du - 1.0, -1.0, 2.0, 1.0, 0, base - 0.02, '#ffffff', { tex: T.wood, tile: 1 });
  B(du - 0.7, -1.25, 1.4, 0.25, 0, 0.18, '#a8a29a', { tex: T.concrete, tile: 1 });
  for (const s of [-1, 1]) B(du + s * 0.92 - 0.06, -0.98, 0.12, 0.12, base, 2.2, trim);
  B(du - 1.15, -1.15, 2.3, 1.2, base + 2.2, 0.12, h.roof);
  B(du - 1.0, -1.0, 2.0, 0.05, base + 2.05, 0.15, trim);
  // Path to the sidewalk, flower beds, mailbox
  B(du - 0.45, -2.0, 0.9, 0.78, -0.02, 0.06, '#d9d2c2', { tex: T.concrete, tile: 1, shadow: false });
  for (const [u0, u1] of [[0.25, du - 1.15], [du + 1.15, F.FW - 0.25]]) {
    if (u1 - u0 < 0.4) continue;
    B(u0, -0.62, u1 - u0, 0.52, 0, 0.22, '#5b3f2a');
    for (let u = u0 + 0.12; u < u1 - 0.1; u += 0.24) B(u, -0.5 + r() * 0.2, 0.13, 0.13, 0.22, 0.12 + r() * 0.12, ['#ff6b8a', '#ffd166', '#ffffff', '#c77dff', '#5fbf5f'][Math.floor(r() * 5)]);
  }
  const [mx, mz] = F.pt(du + 1.3, -1.7);
  f.box(mx - 0.05, mz - 0.05, 0.1, 0.1, 0, 1.0, '#6b4a33');
  const mb = f.mat(['#2b333a', '#2f5fae', '#7a2e2e'][Math.floor(r() * 3)], null, { rough: 0.4, metal: 0.4 });
  f.box(mx - 0.22, mz - 0.22, 0.44, 0.44, 1.0, 0.26, '#fff', { mat: mb });
  f.box(mx + 0.2, mz - 0.03, 0.04, 0.06, 1.12, 0.3, '#e04f5f');
  // Address plaque beside the door
  const [px, pz] = F.pt(du + 0.85, -0.03), o = { east: [0.05, 0], west: [-0.05, 0], south: [0, -0.05], north: [0, 0.05] }[h.face];
  f.sign(px + o[0] * 2, pz + o[1] * 2, 0.62, 0.2, base + 1.55, textTex([h.addr], { w: 320, h: 100, bg: '#f6f3ec', fg: '#24323e', sizes: [0.48] }), h.face);
  // Porch light
  const [lx, lz] = F.pt(du - 0.85, -0.14);
  f.box(lx - 0.08, lz - 0.08, 0.16, 0.16, base + 1.65, 0.26, '#fff', { mat: f.lampMat, shadow: false });
  // Back-yard extras: a swing set, a shed or a barbecue (if they fit)
  const pick = r();
  const [bx, bz] = F.pt(F.FW * 0.5, F.DP + 1.0);
  if (bx > 12.6 && bx < 45.8 && bz > 24.5 && bz < 57.8 && !HOUSES.some(o => o !== h && bx > o.x - 0.8 && bx < o.x + o.w + 0.8 && bz > o.z - 0.8 && bz < o.z + o.d + 0.8)) {
    if (pick < 0.4) { f.box(bx - 0.4, bz - 0.3, 0.8, 0.6, 0, 0.75, '#3a3f4a'); f.box(bx - 0.36, bz - 0.26, 0.72, 0.52, 0.75, 0.05, '#7a7f88'); }
    else if (pick < 0.7) { f.cylinder(bx, bz, 0.9, 0.35, 0.05, f.mat('#2b6fd6', null, { rough: 0.6 })); for (let a = 0; a < 4; a++) f.cylinder(bx + Math.cos(a * 1.57) * 0.8, bz + Math.sin(a * 1.57) * 0.8, 0.03, 0, 0.35, f.mat('#2b333a')); }
    else { f.box(bx - 0.6, bz - 0.5, 1.2, 1.0, 0, 1.4, '#8a6a4a', { tex: T.wood, tile: 1 }); f.box(bx - 0.7, bz - 0.6, 1.4, 1.2, 1.4, 0.12, '#5a4a3a'); }
  }
}

function shop(f, s) {
  const T = f.tex, h = { ...s, face: 'west' }, F = frame(h), H = 3.6;
  const B = (u0, v0, wu, dv, y, hh, col, o = {}) => { const [x, z, w, d] = F.rect(u0, v0, wu, dv); return f.box(x, z, w, d, y, hh, col, o); };
  B(0, 0, F.FW, F.DP, 0, H, s.wall, { solid: true, tex: s.id === 'post' ? T.panel : T.brick, tile: s.id === 'post' ? 1 : 1.2 });
  B(-0.08, -0.08, F.FW + 0.16, F.DP + 0.16, H, 0.35, s.trim);                         // parapet
  B(0.6, 1.2, 1.2, 1.0, H, 0.7, '#9aa1a8', { tex: T.panel, tile: 1 });                  // rooftop AC
  // Shop windows and door
  const du = F.FW / 2;
  B(-0.06, -0.08, F.FW + 0.12, 0.1, 0, 0.42, s.trim);
  for (const [u0, u1] of [[0.25, du - 0.75], [du + 0.75, F.FW - 0.25]]) {
    B(u0 - 0.08, -0.08, u1 - u0 + 0.16, 0.08, 0.4, 2.15, s.trim);
    B(u0, -0.1, u1 - u0, 0.06, 0.5, 1.95, '#fff', { mat: f.shopGlass });
  }
  B(du - 0.62, -0.08, 1.24, 0.08, 0, 2.5, s.trim);
  B(du - 0.5, -0.12, 1.0, 0.06, 0, 2.3, '#fff', { mat: f.shopGlass, station: { kind: 'shop', id: s.id } });
  // Striped awning with a valance, and the name board above
  const awn = new THREE.MeshStandardMaterial({ map: stripeTex(s.awn[0], s.awn[1]), roughness: 0.8 });
  B(-0.1, -1.25, F.FW + 0.2, 1.25, 2.72, 0.1, '#fff', { mat: awn });
  B(-0.1, -1.3, F.FW + 0.2, 0.06, 2.45, 0.3, '#fff', { mat: awn });
  const [sx, sz] = F.pt(F.FW / 2, -0.06);
  f.sign(sx, sz, F.FW * 0.92, 0.62, 3.2, textTex([s.name.toUpperCase()], { w: 1024, h: 150, bg: s.trim, fg: '#fff8ea', sizes: [0.46] }), 'west');
  // Shop-specific extras
  if (s.id === 'cafe') {
    const [ax, az] = F.pt(F.FW - 0.6, -0.9);
    rbox(f, ax, 0.5, az, 0.06, 1.0, 0.55, f.mat('#2b2b2b'), { rz: 0.18 }); rbox(f, ax - 0.18, 0.5, az, 0.06, 1.0, 0.55, f.mat('#2b2b2b'), { rz: -0.18 });
    f.sign(ax + 0.07, az, 0.46, 0.8, 0.55, textTex(['COFFEE', '☕ $3'], { w: 200, h: 320, bg: '#1f2a22', fg: '#f4f0e4', sizes: [0.13, 0.12] }), 'west');
  }
  if (s.id === 'bakery') { const [bx, bz] = F.pt(du, 1.3); f.cylinder(bx, bz, 0.25, H + 0.35, 0.9, f.mat('#8a8f96')); }
  if (s.id === 'post') {
    const [fx, fz] = F.pt(F.FW + 0.35, -0.4);
    f.cylinder(fx, fz, 0.05, 0, 6.2, f.mat('#d8dde2', null, { metal: 0.7, rough: 0.3 }));
    f.flag = new THREE.Mesh(new THREE.PlaneGeometry(1.3, 0.8, 8, 1), new THREE.MeshStandardMaterial({ map: stripeTex('#b23a48', '#f4f0e4', 13), side: THREE.DoubleSide, roughness: 0.8 }));
    f.flag.position.set(fx + 0.68, 5.7, -fz); f.flag.userData.base = f.flag.geometry.attributes.position.array.slice();
    f.scene.add(f.flag);
    f.sign(sx - 0.02, sz, 2.6, 0.32, 2.98, textTex(['🚐 TOWN DELIVERIES · ORDERS HERE'], { w: 1024, h: 120, bg: '#ffd166', fg: '#24456e', sizes: [0.5] }), 'west');
  }
}

function park(f) {
  const T = f.tex, stone = '#d9d2c2';
  f.box(12.2, 28.3, 12.4, 0.8, -0.02, 0.07, stone, { tex: T.concrete, tile: 1, shadow: false });
  f.box(17.1, 24.2, 0.8, 9.2, -0.02, 0.07, stone, { tex: T.concrete, tile: 1, shadow: false });
  f.box(24.6, 28.3, 1.2, 0.8, -0.02, 0.07, stone, { tex: T.concrete, tile: 1, shadow: false });
  // Gazebo: round deck, eight posts, railing and an octagonal roof
  const gx = 17.5, gz = 28.7, wood = f.texMat(T.wood, '#ffffff'), white = f.mat('#f6f3ec');
  f.cylinder(gx, gz, 2.35, 0, 0.32, wood);
  for (let i = 0; i < 8; i++) {
    const a = (i / 8) * TAU + TAU / 16, x = gx + Math.cos(a) * 2.1, z = gz + Math.sin(a) * 2.1;
    f.box(x - 0.08, z - 0.08, 0.16, 0.16, 0.32, 2.5, '#fff', { mat: white });
    f.solids.push({ x0: x - 0.12, z0: z - 0.12, x1: x + 0.12, z1: z + 0.12 });
    const b = ((i + 0.5) / 8) * TAU + TAU / 16, mx = gx + Math.cos(b) * 2.0, mz = gz + Math.sin(b) * 2.0;
    if (i % 2) rbox(f, mx, 0.95, mz, 1.55, 0.08, 0.06, white, { ry: -b + Math.PI / 2 });
  }
  const roof = new THREE.Mesh(new THREE.ConeGeometry(2.95, 1.5, 8), f.mat('#b5543c', null, { rough: 0.7 }));
  roof.position.set(gx, 3.55, -gz); roof.rotation.y = TAU / 16; roof.castShadow = true; roof.userData.bake = true; f.scene.add(roof);
  f.cylinder(gx, gz, 0.1, 4.25, 0.5, f.mat('#d4b45a', null, { metal: 0.8, rough: 0.3 }));
  // Playground: slide and swings
  const red = f.mat('#e04f5f', null, { rough: 0.5 }), yel = f.mat('#ffd166', null, { rough: 0.5 }), steel = f.mat('#9aa1a8', null, { metal: 0.6, rough: 0.35 });
  f.box(12.8, 24.6, 3.4, 3.0, -0.02, 0.05, '#c9a26b', { shadow: false });                // wood-chip bed
  for (const [x, z] of [[13.2, 25.0], [14.2, 25.0], [13.2, 26.0], [14.2, 26.0]]) f.box(x - 0.05, z - 0.05, 0.1, 0.1, 0, 1.6, '#fff', { mat: yel });
  f.box(13.1, 24.9, 1.2, 1.2, 1.4, 0.1, '#fff', { mat: red });
  f.box(13.0, 24.85, 1.4, 1.3, 2.2, 0.08, '#fff', { mat: red });
  rbox(f, 15.35, 0.75, 25.5, 2.6, 0.06, 0.6, steel, { rz: -0.55 });
  for (const dz of [-0.32, 0.32]) rbox(f, 15.35, 0.88, 25.5 + dz, 2.6, 0.12, 0.04, yel, { rz: -0.55 });
  for (let i = 0; i < 4; i++) f.box(12.75, 25.1 + i * 0.25, 0.4, 0.05, 0.3 + i * 0.3, 0.05, '#fff', { mat: steel });
  for (const x of [19.9, 23.3]) for (const dz of [-0.55, 0.55]) rbox(f, x, 1.1, 25.6 + dz, 0.08, 2.3, 0.08, steel, { rx: dz > 0 ? 0.25 : -0.25 });
  f.box(19.85, 25.55, 3.5, 0.1, 2.15, 0.1, '#fff', { mat: steel });
  f.swings = [];
  for (const x of [20.9, 22.3]) {
    const g = new THREE.Group(); g.position.set(x, 2.2, -25.6); f.scene.add(g);
    for (const dx of [-0.22, 0.22]) rbox(f, dx, -0.8, 0, 0.02, 1.6, 0.02, steel, { parent: g, shadow: false });
    rbox(f, 0, -1.62, 0, 0.55, 0.06, 0.26, red, { parent: g });
    f.swings.push(g);
  }
  // Benches, bins, flower beds and a founders' stone
  const bench = (x, z, rot) => {
    const g = new THREE.Group(); g.position.set(x, 0, -z); g.rotation.y = rot; f.scene.add(g);
    rbox(f, 0, 0.45, 0, 1.6, 0.07, 0.45, wood, { parent: g }); rbox(f, 0, 0.75, 0.2, 1.6, 0.4, 0.06, wood, { parent: g });
    for (const dx of [-0.7, 0.7]) rbox(f, dx, 0.22, 0, 0.07, 0.44, 0.42, f.mat('#2b333a'), { parent: g });
    g.updateMatrixWorld(true); for (const m of [...g.children]) { f.scene.attach(m); m.userData.bake = true; } f.scene.remove(g);
    f.solids.push({ x0: x - 0.6, z0: z - 0.6, x1: x + 0.6, z1: z + 0.6 });
  };
  bench(20.8, 30.6, 0); bench(14.2, 30.6, 0); bench(21.2, 27.2, Math.PI); bench(42.5, 33.2, Math.PI);
  for (const [x, z] of [[18.6, 31.9], [16.4, 25.4]]) { f.cylinder(x, z, 0.24, 0, 0.8, f.mat('#2f6b5a', null, { rough: 0.5, metal: 0.4 })); }
  for (const [x, z] of [[14.6, 28.7], [21.2, 31.9], [21.1, 24.9]]) {
    f.cylinder(x, z, 0.85, 0, 0.3, f.texMat(T.concrete, '#c9c2b2'));
    f.cylinder(x, z, 0.75, 0.3, 0.06, f.mat('#4b3424'));
    const r = rng(Math.round(x * 31 + z));
    for (let i = 0; i < 14; i++) { const a = r() * TAU, d = r() * 0.62; f.box(x + Math.cos(a) * d - 0.07, z + Math.sin(a) * d - 0.07, 0.14, 0.14, 0.36, 0.1 + r() * 0.15, ['#ff6b8a', '#ffd166', '#c77dff', '#ffffff', '#ff8f5e'][i % 5]); }
  }
  f.box(22.6, 32.4, 1.0, 0.6, 0, 0.9, '#8d8780', { tex: T.concrete, tile: 1, solid: true });
  f.sign(23.1, 32.38, 0.8, 0.45, 0.55, textTex(['OAKWOOD', 'est. 1921'], { w: 256, h: 140, bg: '#6b6660', fg: '#f4f0e4', sizes: [0.3, 0.2] }), 'south');
}

function pond(f) {
  const T = f.tex, cx = 41, cz = 28.9;
  const water = f.waterMat || f.mat('#1d5f86');
  const w = new THREE.Mesh(new THREE.CylinderGeometry(1, 1, 1, 40), water);
  w.scale.set(4.1, 0.05, 3.3); w.position.set(cx, 0.03, -cz); w.receiveShadow = true; f.scene.add(w);
  const r = rng(3);
  for (let i = 0; i < 46; i++) {
    const a = (i / 46) * TAU, x = cx + Math.cos(a) * 4.25, z = cz + Math.sin(a) * 3.45, s = 0.28 + r() * 0.22;
    rbox(f, x, s / 2 - 0.04, z, s * 1.4, s, s, f.mat(['#8d8780', '#a39e96', '#7a756e'][i % 3], null, { rough: 0.95 }), { ry: r() * 3 });
  }
  for (let i = 0; i < 9; i++) { const a = r() * TAU, d = 1 + r() * 2.2; f.cylinder(cx + Math.cos(a) * d, cz + Math.sin(a) * d * 0.8, 0.25 + r() * 0.15, 0.06, 0.02, f.mat('#4f8a4a', null, { rough: 0.8 })); }
  for (let i = 0; i < 22; i++) { const a = Math.PI * (0.9 + r() * 0.6), x = cx + Math.cos(a) * (3.8 + r() * 0.5), z = cz + Math.sin(a) * (3.0 + r() * 0.4); f.box(x, z, 0.04, 0.04, 0, 0.7 + r() * 0.6, '#6f9a4a'); }
  f.solids.push({ x0: cx - 3.9, z0: cz - 3.1, x1: cx + 3.9, z1: cz + 3.1 });
  // Wooden dock
  f.box(cx - 0.6, cz - 4.6, 1.2, 2.2, 0.05, 0.16, '#ffffff', { tex: T.wood, tile: 1 });
  for (const dx of [-0.55, 0.45]) f.box(cx + dx, cz - 2.55, 0.1, 0.1, -0.2, 0.6, '#5a3d26');
  // Ducks paddle around the pond
  f.ducks = [];
  for (let i = 0; i < 4; i++) {
    const g = new THREE.Group(), body = f.mat(i === 0 ? '#ffffff' : '#a07a4a', null, { rough: 0.7 });
    rbox(f, 0, 0.12, 0, 0.22, 0.16, 0.36, body, { parent: g });
    rbox(f, 0, 0.27, -0.14, 0.13, 0.13, 0.13, f.mat(i === 0 ? '#ffffff' : '#2f6b4a', null, { rough: 0.6 }), { parent: g });
    rbox(f, 0, 0.25, -0.24, 0.07, 0.04, 0.09, f.mat('#f0a830'), { parent: g });
    f.scene.add(g); f.ducks.push({ g, a: r() * TAU, rx: 1.4 + r() * 1.6, rz: 1.0 + r() * 1.2, sp: (0.08 + r() * 0.08) * (i % 2 ? 1 : -1), cx, cz });
  }
}

function garden(f) {
  const T = f.tex;
  // Community garden: raised beds, a greenhouse and a picket fence.
  for (let i = 0; i < 4; i++) {
    const z = 51.2 + i * 1.6;
    f.box(12.8, z, 3.0, 0.9, 0, 0.35, '#ffffff', { tex: T.wood, tile: 1 });
    f.box(12.9, z + 0.08, 2.8, 0.74, 0.35, 0.03, '#4b3424');
    for (let x = 13.0; x < 15.6; x += 0.32) f.box(x, z + 0.2, 0.18, 0.18, 0.38, 0.18 + (i % 2) * 0.12, ['#5fbf5f', '#e04f5f', '#ffb347', '#4f8a4a'][i]);
  }
  const glass = new THREE.MeshStandardMaterial({ color: '#cfe8f0', roughness: 0.05, metalness: 0.1, transparent: true, opacity: 0.35 });
  f.box(16.4, 51.4, 2.4, 3.6, 0, 2.0, '#fff', { mat: glass, keep: true, solid: true, shadow: false });
  gableRoof(f, 17.6, 53.2, 2.4, 3.6, 2.0, 0.8, glass, glass, false);
  for (const x of [16.4, 18.75]) for (const z of [51.4, 54.95]) f.box(x, z, 0.05, 0.05, 0, 2.0, '#f6f3ec');
  const pick = '#f6f3ec';
  for (let z = 50.6; z < 58.1; z += 0.22) f.box(19.1, z, 0.06, 0.06, 0, 0.8, pick);
  f.box(19.08, 50.6, 0.1, 7.5, 0.55, 0.06, pick);
  for (let x = 12.3; x < 19.1; x += 0.22) f.box(x, 50.4, 0.06, 0.06, 0, 0.8, pick);
  f.box(12.3, 50.38, 6.8, 0.1, 0.55, 0.06, pick);
  // Scarecrow
  f.box(15.9, 57.0, 0.08, 0.08, 0, 1.7, '#6b4a33'); f.box(15.3, 57.0, 1.3, 0.08, 1.25, 0.08, '#6b4a33');
  f.box(15.7, 56.9, 0.5, 0.3, 0.95, 0.55, '#5b7cfa'); f.cylinder(15.94, 57.04, 0.2, 1.55, 0.3, f.mat('#e0c070'));
  f.cylinder(15.94, 57.04, 0.32, 1.82, 0.05, f.mat('#c9a26b')); f.cylinder(15.94, 57.04, 0.16, 1.85, 0.22, f.mat('#c9a26b'));
}

function court(f) {
  const T = f.tex;
  f.box(37.2, 51.0, 8.4, 6.8, -0.02, 0.07, '#ffffff', { tex: T.court, tile: 8.4, shadow: false });
  const steel = f.mat('#8a96a3', null, { metal: 0.6, rough: 0.4 });
  f.box(41.3, 57.45, 0.16, 0.16, 0, 3.0, '#fff', { mat: steel });
  f.box(40.6, 57.2, 1.6, 0.06, 2.7, 1.0, '#f4f0e4');
  f.box(41.1, 57.18, 0.6, 0.02, 2.85, 0.45, '#e04f5f');
  const rim = new THREE.Mesh(new THREE.TorusGeometry(0.24, 0.025, 6, 18), f.mat('#ff7a2e', null, { metal: 0.5, rough: 0.4 }));
  rim.rotation.x = Math.PI / 2; rim.position.set(41.38, 2.85, -56.85); f.scene.add(rim);
  const ball = new THREE.Mesh(new THREE.SphereGeometry(0.13, 12, 8), f.mat('#e0702e', null, { rough: 0.7 })); ball.position.set(39.2, 0.13, -53.6); ball.castShadow = true; f.scene.add(ball);
  for (const [x0, z0, x1, z1] of [[37.0, 50.8, 45.8, 50.84], [37.0, 50.8, 37.04, 58.0], [45.76, 50.8, 45.8, 58.0]]) {
    f.box(x0, z0, x1 - x0, z1 - z0, 0, 2.2, '#fff', { mat: new THREE.MeshStandardMaterial({ color: '#9aa1a8', transparent: true, opacity: 0.35, roughness: 0.5 }), keep: true, shadow: false });
  }
  for (const [x, z] of [[37.0, 50.8], [45.8, 50.8], [37.0, 58.0], [45.8, 58.0], [41.4, 50.8]]) f.cylinder(x, z, 0.05, 0, 2.3, steel);
}

function arch(f) {
  const T = f.tex;
  for (const x of [25.15, 29.25]) {
    f.box(x, 23.0, 0.6, 0.6, 0, 4.2, '#a5673a', { tex: T.brick, tile: 1, solid: true });
    f.box(x - 0.08, 22.92, 0.76, 0.76, 4.2, 0.2, '#5a4a3a');
    f.cylinder(x + 0.3, 23.3, 0.22, 4.4, 0.4, f.lampMat);
  }
  f.box(25.15, 23.15, 4.7, 0.3, 3.6, 0.7, '#3a2a1a', { tex: T.wood, tile: 1 });
  const t = textTex(['WELCOME TO OAKWOOD', 'HOMES · SHOPS · PARK'], { w: 1024, h: 200, bg: '#2f5a3a', fg: '#fff3d6', sizes: [0.36, 0.17] });
  f.sign(27.5, 23.13, 4.5, 0.62, 3.95, t, 'south');
  f.sign(27.5, 23.47, 4.5, 0.62, 3.95, t, 'north');
  for (const x of [24.4, 30.0]) { f.box(x, 22.7, 0.7, 1.2, 0, 0.4, '#8d8780', { tex: T.concrete, tile: 1 }); for (let i = 0; i < 8; i++) f.box(x + 0.08 + (i % 4) * 0.15, 22.85 + Math.floor(i / 4) * 0.5, 0.12, 0.12, 0.4, 0.15, ['#ff6b8a', '#ffd166'][i % 2]); }
}

function townLamps(f) {
  const poolGeo = new THREE.PlaneGeometry(1, 1).rotateX(-Math.PI / 2);
  for (const [x, z] of [[25.55, 27.4], [25.55, 33.3], [25.55, 48.0], [25.55, 56.4], [29.45, 30.4], [29.45, 47.4], [29.45, 55.2], [20.5, 43.7], [34.2, 43.7], [19.0, 39.6], [34.8, 39.6], [45.9, 39.6]]) {
    const g = f.mat('#24302a', null, { metal: 0.5, rough: 0.4 });
    f.cylinder(x, z, 0.07, 0, 3.4, g); f.cylinder(x, z, 0.14, 0, 0.35, g);
    f.box(x - 0.17, z - 0.17, 0.34, 0.34, 3.4, 0.46, '#fff', { mat: f.lampMat, shadow: false });
    f.box(x - 0.22, z - 0.22, 0.44, 0.44, 3.86, 0.1, '#24302a');
    f.solids.push({ x0: x - 0.12, z0: z - 0.12, x1: x + 0.12, z1: z + 0.12 });
    const pool = new THREE.Mesh(poolGeo, f.poolMat); pool.scale.set(6, 1, 6); pool.position.set(x, 0.06, -z); pool.renderOrder = 1; f.scene.add(pool);
  }
}

function streetSign(f, x, z, a, b) {
  f.cylinder(x, z, 0.05, 0, 3.0, f.mat('#5a636e', null, { metal: 0.6, rough: 0.4 }));
  const ta = textTex([a], { w: 320, h: 80, bg: '#2f7a4a', fg: '#ffffff', sizes: [0.55], border: '#ffffff' });
  const tb = textTex([b], { w: 320, h: 80, bg: '#2f7a4a', fg: '#ffffff', sizes: [0.55], border: '#ffffff' });
  f.sign(x, z + 0.03, 1.1, 0.26, 2.85, tb, 'north'); f.sign(x, z - 0.03, 1.1, 0.26, 2.85, tb, 'south');
  f.sign(x + 0.03, z, 1.1, 0.26, 2.55, ta, 'east'); f.sign(x - 0.03, z, 1.1, 0.26, 2.55, ta, 'west');
}
function stopSign(f, x, z, facing) {
  f.cylinder(x, z, 0.04, 0, 2.2, f.mat('#8a96a3', null, { metal: 0.6, rough: 0.4 }));
  const cv = document.createElement('canvas'); cv.width = cv.height = 128;
  const c = cv.getContext('2d'); c.fillStyle = '#c62828'; c.beginPath();
  for (let i = 0; i < 8; i++) { const a = (i / 8) * TAU + TAU / 16; c.lineTo(64 + Math.cos(a) * 62, 64 + Math.sin(a) * 62); } c.fill();
  c.strokeStyle = '#fff'; c.lineWidth = 5; c.stroke(); c.fillStyle = '#fff'; c.font = '900 40px Inter, system-ui'; c.textAlign = 'center'; c.textBaseline = 'middle'; c.fillText('STOP', 64, 66);
  const t = new THREE.CanvasTexture(cv); t.colorSpace = THREE.SRGBColorSpace;
  const m = new THREE.Mesh(new THREE.PlaneGeometry(0.62, 0.62), new THREE.MeshBasicMaterial({ map: t, transparent: true, toneMapped: false }));
  m.position.set(x, 2.2, -z + (facing === 'south' ? 0.05 : -0.05)); if (facing === 'north') m.rotation.y = Math.PI;
  f.scene.add(m);
}
function hydrant(f, x, z) {
  const m = f.mat('#d8433d', null, { rough: 0.4, metal: 0.2 });
  f.cylinder(x, z, 0.15, 0, 0.6, m); f.cylinder(x, z, 0.19, 0.55, 0.1, m); f.cylinder(x, z, 0.08, 0.65, 0.12, m);
  f.cylinder(x, z, 0.06, 0.38, 0.4, m, { axis: 'x' });
}

// ---------- details for the rest of the map ----------
export function buildDetails(f) {
  const T = f.tex;
  // Manholes and storm drains
  const iron = f.mat('#3a3f45', null, { metal: 0.6, rough: 0.5 });
  for (const [x, z] of [[-20, 1.5], [-6, 0.9], [10, 2.1], [22, 1.5], [38, 1.5], [0, 12], [27.5, 15], [27.5, 33], [20, 41.5], [27.5, 51]]) {
    f.cylinder(x, z, 0.42, 0.02, 0.02, iron);
  }
  for (const [x, z] of [[-24, 0.12], [-9, 0.12], [15, 0.12], [24, 2.85], [-11, 2.85], [26.0, 20], [28.9, 10], [25.95, 46]]) f.box(x - 0.35, z - 0.12, 0.7, 0.24, 0.01, 0.03, '#23272c');
  // Traffic lights at Pike/the avenue and Pike/Elm
  f.signals = { a: [], b: [] };
  const red = () => f.mat('#4a1010', '#ff2b2b', { glow: 0 }), amb = () => f.mat('#4a3410', '#ffb020', { glow: 0 }), grn = () => f.mat('#103a1c', '#2bff6a', { glow: 0 });
  const set = { a: { r: red(), y: amb(), g: grn() }, b: { r: red(), y: amb(), g: grn() } };
  // Separate (uncached) materials so they can be animated independently of other matching colours.
  for (const k of ['a', 'b']) for (const c of ['r', 'y', 'g']) set[k][c] = set[k][c].clone();
  f.signalMats = set;
  const pole = f.mat('#2b333a', null, { metal: 0.6, rough: 0.4 });
  const head = (x, z, y, k, facing) => {
    y -= 0.2;
    const along = facing === 'east' || facing === 'west';
    f.box(x - (along ? 0.18 : 0.22), z - (along ? 0.22 : 0.18), along ? 0.36 : 0.44, along ? 0.44 : 0.36, y, 1.15, '#1d2329');
    ['r', 'y', 'g'].forEach((c, i) => {
      const off = { south: [0, -0.2], north: [0, 0.2], east: [0.2, 0], west: [-0.2, 0] }[facing];
      const m = new THREE.Mesh(new THREE.CylinderGeometry(0.12, 0.12, 0.06, 14), set[k][c]);
      m.rotation[along ? 'z' : 'x'] = Math.PI / 2; m.position.set(x + off[0], y + 0.95 - i * 0.36, -(z + off[1])); f.scene.add(m);
    });
  };
  for (const [x, z, k, facing, cross] of [[3.1, 3.5, 'a', 'west', 'b'], [-3.1, 3.5, 'a', 'east', null], [29.7, 3.55, 'a', 'west', 'b'], [26.95, -0.45, 'a', 'east', null]]) {
    f.box(x - 0.08, z - 0.08, 0.16, 0.16, 0, 3.2, '#fff', { mat: pole });
    head(x, z, 3.2, k, facing);
    if (cross) { f.box(x - 0.9, z - 0.05, 0.9, 0.1, 3.05, 0.1, '#fff', { mat: pole }); head(x - 0.75, z, 3.15, cross, 'south'); }
  }
  // Fire hydrants, newspaper boxes, bike racks, planters and bollards on Pike Street
  for (const [x, z] of [[31.0, -0.45], [-13.2, -0.65]]) hydrant(f, x, z);
  for (const [x, z, c] of [[-16.0, -0.55, '#2f6fd6'], [-16.7, -0.55, '#e04f5f'], [13.3, -0.55, '#ffd166']]) {
    f.box(x - 0.25, z - 0.22, 0.5, 0.44, 0, 1.0, '#fff', { mat: f.mat(c, null, { rough: 0.45, metal: 0.3 }) });
    f.box(x - 0.2, z - 0.24, 0.4, 0.02, 0.7, 0.2, '#e8e4dc');
  }
  const rack = f.mat('#9aa1a8', null, { metal: 0.7, rough: 0.3 });
  for (let i = 0; i < 4; i++) {
    const t = new THREE.Mesh(new THREE.TorusGeometry(0.35, 0.03, 6, 16, Math.PI), rack);
    t.rotation.y = Math.PI / 2; t.position.set(-18.2 - i * 0.55, 0, 0.75); f.scene.add(t);
  }
  for (const x of [-2.2, 2.2]) for (const z of [-1.0]) { f.cylinder(x, z, 0.12, 0, 0.8, f.mat('#ffad5a', null, { rough: 0.4, metal: 0.3 })); f.cylinder(x, z, 0.13, 0.62, 0.08, f.mat('#2b333a')); }
  for (const [x, z] of [[-26.3, -0.75], [-12.95, -0.75]]) {
    f.box(x - 0.45, z - 0.45, 0.9, 0.9, 0, 0.6, '#8d8780', { tex: T.concrete, tile: 1, solid: true });
    f.box(x - 0.38, z - 0.38, 0.76, 0.76, 0.6, 0.04, '#4b3424');
    const r = rng(Math.round(x * 17 + 400));
    for (let i = 0; i < 6; i++) { const m = new THREE.Mesh(f.leafGeo, f.leafMats[i % 3]); m.scale.setScalar(0.22 + r() * 0.12); m.position.set(x + (r() - 0.5) * 0.5, 0.78 + r() * 0.15, -(z + (r() - 0.5) * 0.5)); m.userData.bake = true; m.castShadow = true; f.scene.add(m); }
  }
  // A bus stop on Pike Street's south side
  const glass = new THREE.MeshStandardMaterial({ color: '#cfe8f0', roughness: 0.05, transparent: true, opacity: 0.3 });
  f.box(-25.8, -1.5, 2.4, 0.06, 0, 2.2, '#fff', { mat: glass, keep: true, shadow: false });
  f.box(-25.9, -1.6, 2.6, 1.0, 2.2, 0.08, '#2b333a');
  for (const x of [-25.85, -23.5]) f.box(x, -1.55, 0.08, 0.08, 0, 2.2, '#2b333a');
  f.box(-25.6, -1.4, 2.0, 0.4, 0.42, 0.06, '#9a6f45');
  f.sign(-24.6, -1.44, 1.0, 1.4, 1.2, textTex(['ROUTE 248', 'Pike St ⇄ Oakwood'], { w: 256, h: 360, bg: '#ff9b54', fg: '#1d2a36', sizes: [0.13, 0.08] }), 'north');
}

// ---------- the delivery depot and its vans ----------
export function buildDepot(f) {
  const T = f.tex;
  f.box(19.2, -19.4, 7.2, 4.8, 0, 4.0, '#c9ccd2', { solid: true, tex: T.panel, tile: 1 });
  f.box(19.1, -19.5, 7.4, 5.0, 4.0, 0.3, '#24456e');
  for (let i = 0; i < 3; i++) {
    const x = VAN_SLOTS[i] - 1.05;
    f.box(x, -14.66, 2.1, 0.08, 0, 2.8, '#d9dde2', { tex: T.panel, tile: 0.6 });
    for (let k = 0; k < 9; k++) f.box(x, -14.7, 2.1, 0.02, 0.2 + k * 0.3, 0.04, '#9aa1a8');
    f.box(x - 0.08, -14.7, 2.26, 0.1, 2.8, 0.15, '#24456e');
  }
  f.sign(22.8, -14.56, 6.4, 0.75, 3.4, textTex(['WOOGZ DELIVERY', 'OAKWOOD ROUTE · VANS 1–3'], { w: 1024, h: 140, bg: '#24456e', fg: '#ffffff', sizes: [0.42, 0.2] }), 'north');
  for (let i = 0; i < 3; i++) { const x = VAN_SLOTS[i]; f.box(x - 1.15, -14.2, 0.1, 4.6, 0.02, 0.03, '#f4f0e4', { shadow: false }); f.box(x + 1.05, -14.2, 0.1, 4.6, 0.02, 0.03, '#f4f0e4', { shadow: false }); }
  // Depot kiosk: a station that opens the deliveries board
  f.box(18.35, -14.3, 0.8, 0.6, 0, 1.15, '#24456e', { solid: true, station: { kind: 'depot' } });
  f.box(18.4, -13.72, 0.7, 0.05, 1.15, 0.5, '#fff', { mat: f.mat('#9fe6ff', '#4fb8ff', { glow: 1.6 }), station: { kind: 'depot' } });
  f.vans = VAN_SLOTS.map((x, i) => {
    const g = vanMesh(f, i);
    g.position.set(x, 0, -VAN_PARK_Z); f.scene.add(g); g.visible = false; f.cullable(g, true);
    return { g, i, x, out: null, pop: 0 };
  });
}
function vanMesh(f, i) {
  const g = new THREE.Group();
  const body = f.mat('#f4f6f8', null, { rough: 0.35, metal: 0.3 }), blue = f.mat('#24456e', null, { rough: 0.4, metal: 0.3 });
  const glass = f.mat('#22303a', null, { rough: 0.1, metal: 0.7 }), wheel = f.mat('#1b1f24', null, { rough: 0.9 }), hub = f.mat('#c9ccd2', null, { metal: 0.8, rough: 0.3 });
  const B = (x, z, w, d, y, h, m) => f.box(x, z, w, d, y, h, '#fff', { parent: g, mat: m });
  f.box(-0.95, -2.1, 1.9, 3.0, 0.45, 2.0, '#fff', { parent: g, mat: body, r: 0.14 });   // cargo box (rear)
  f.box(-0.92, 0.9, 1.84, 1.2, 0.45, 1.35, '#fff', { parent: g, mat: body, r: 0.2 });   // cab
  B(-0.88, 1.6, 1.76, 0.5, 1.25, 0.5, glass);         // windscreen
  rbox(f, 0, 1.68, -1.45, 1.8, 0.62, 0.08, glass, { parent: g, rx: -0.35 });
  B(-0.97, -2.0, 1.94, 2.85, 1.0, 0.32, blue);        // livery stripe
  B(-0.97, -2.12, 1.94, 0.04, 0.5, 0.25, f.mat('#ffad5a'));
  B(-0.9, 2.08, 1.8, 0.06, 0.55, 0.3, f.mat('#2b333a'));
  const head = f.nightMat('#fff6d8', '#fff1c0', 0.4, 3.0), tail = f.nightMat('#7a1d24', '#ff2b3b', 0.3, 2.0);
  for (const x of [-0.7, 0.5]) { B(x, 2.08, 0.22, 0.04, 0.95, 0.18, head); B(x, -2.14, 0.22, 0.04, 1.0, 0.25, tail); }
  B(-0.5, 0.95, 1.0, 0.3, 1.8, 0.1, f.mat('#ffad5a', '#ff9b30', { glow: 1.2 }));  // roof beacon
  for (const z of [-1.3, 1.35]) for (const x of [-0.95, 0.95]) {
    const w = f.cylinder(x, z, 0.38, 0.38, 0.26, wheel, { parent: g, axis: 'x', bake: false }); w.position.set(x, 0.38, -z);
    const h = f.cylinder(x * 1.02, z, 0.18, 0.38, 0.27, hub, { parent: g, axis: 'x', bake: false }); h.position.set(x * 1.03, 0.38, -z);
  }
  const t = textTex(['WOOGZ DELIVERY', `VAN ${i + 1}`], { w: 512, h: 160, bg: '#f4f6f8', fg: '#24456e', sizes: [0.34, 0.2] });
  for (const side of [-1, 1]) {
    const s = new THREE.Mesh(new THREE.PlaneGeometry(2.5, 0.78), new THREE.MeshBasicMaterial({ map: t, toneMapped: false }));
    s.position.set(side * 0.965, 1.85, 0.55); s.rotation.y = side * Math.PI / 2; g.add(s);
  }
  // A box on the passenger seat that pops out at the door
  const box = new THREE.Mesh(f.geo, f.mat('#c99b62', null, { rough: 0.8 })); box.scale.set(0.5, 0.4, 0.5); box.position.set(0, -10, 0); g.add(box); g.userData.box = box;
  g.traverse(m => { if (m.isMesh) { m.castShadow = true; } });
  return g;
}
// Road route for a van: depot bay → Pike Street → Elm Street (→ Maple Avenue) → the house, on the right-hand lanes.
export function vanRoute(h, slotX, back = false) {
  const L = LANES, pike = back ? L.pikeW : L.pikeE, elm = back ? L.elmS : L.elmN;
  const pts = [[slotX, VAN_PARK_Z], [slotX, -0.8], [elm - 1.0, pike], [elm, pike + 1.0]];
  const onElm = Math.abs(h.ax - 27.5) < 3.5;
  if (onElm) pts.push([elm, h.az]);
  else {
    const east = h.ax > 27.5, lane = east ? (back ? L.mapleW : L.mapleE) : (back ? L.mapleE : L.mapleW);
    pts.push([elm, lane - 1.0], [elm + (east ? 1 : -1), lane], [h.ax, lane]);
  }
  return back ? pts.reverse() : pts;
}
function along(pts, t) {
  let total = 0; const seg = [];
  for (let i = 1; i < pts.length; i++) { const d = Math.hypot(pts[i][0] - pts[i - 1][0], pts[i][1] - pts[i - 1][1]); seg.push(d); total += d; }
  let d = clamp(t, 0, 1) * total;
  for (let i = 0; i < seg.length; i++) {
    if (d <= seg[i] || i === seg.length - 1) { const k = seg[i] ? d / seg[i] : 0, a = pts[i], b = pts[i + 1]; return { x: a[0] + (b[0] - a[0]) * k, z: a[1] + (b[1] - a[1]) * k, head: Math.atan2(b[0] - a[0], b[1] - a[1]) }; }
    d -= seg[i];
  }
  return { x: pts[0][0], z: pts[0][1], head: 0 };
}
const ease = t => (t < 0.5 ? 2 * t * t : 1 - Math.pow(-2 * t + 2, 2) / 2);
// Place every van from the save's delivery list (time-based, so it is right after a reload too).
export function updateVans(f, s, now, dt) {
  if (!f.vans) return;
  const owned = s.vans || 0;
  f.vans.forEach((v, i) => {
    v.g.visible = i < owned;
    if (!v.g.visible) return;
    const d = (s.deliveries || []).find(d => d.van === i);
    const box = v.g.userData.box;
    if (!d) { v.g.position.set(v.x, 0, -VAN_PARK_Z); v.g.rotation.y = 0; box.position.y = -10; v.where = null; return; }
    const h = houseById(d.town); if (!h) return;
    const pause = 2500, half = d.arrive - d.leave;
    let p, going = now < d.arrive;
    if (going) p = along(vanRoute(h, v.x), ease((now - d.leave) / half));
    else if (now < d.arrive + pause) p = along(vanRoute(h, v.x), 1);
    else p = along(vanRoute(h, v.x, true), ease((now - d.arrive - pause) / Math.max(1000, d.back - d.arrive - pause)));
    // Smooth the heading so corners look like turns.
    const want = p.head, cur = v.head ?? want;
    v.head = cur + Math.atan2(Math.sin(want - cur), Math.cos(want - cur)) * Math.min(1, dt * 6);
    v.g.position.set(p.x, 0, -p.z); v.g.rotation.y = -v.head;
    // At the door: the parcel hops out and sits on the doorstep for a moment.
    const at = now >= d.arrive && now < d.arrive + pause;
    box.position.set(0, at ? 0.2 + Math.abs(Math.sin((now - d.arrive) / 160)) * 0.25 : -10, 0);
    if (at && !v.popped) { v.popped = d.id; f.celebrate?.('relic', h.door[0], h.door[1]); }
    if (!at && v.popped && v.popped !== d.id) v.popped = null;
    v.where = { x: p.x, z: p.z, d, h, going };
  });
}

// ---------- town traffic ----------
const LOOPS = {
  elm: [[28.25, 5], [28.25, 56.2], [27.9, 57.4], [27.1, 57.4], [26.75, 56.2], [26.75, 5], [27.1, 3.6], [27.9, 3.6]],
  maple: [[13.2, 40.75], [45.0, 40.75], [45.7, 41.2], [45.7, 41.8], [45.0, 42.25], [13.2, 42.25], [12.6, 41.8], [12.6, 41.2]],
};
export function buildTraffic(f) {
  const cols = ['#e04f5f', '#3f7fd6', '#3fc4ad', '#f0a830'];
  f.traffic = [['elm', 0], ['elm', 0.5], ['maple', 0.2]].map(([loop, start], i) => {
    const g = carMesh(f, cols[i % cols.length]); f.scene.add(g); f.cullable(g);
    const pts = LOOPS[loop]; let len = 0; for (let k = 0; k < pts.length; k++) { const a = pts[k], b = pts[(k + 1) % pts.length]; len += Math.hypot(b[0] - a[0], b[1] - a[1]); }
    return { g, pts, len, d: start * len, v: 0 };
  });
}
// What you see through a shop window: warm walls, shelves of colourful stock and pendant lamps.
function shopInterior() {
  const cv = document.createElement('canvas'); cv.width = 256; cv.height = 256; const c = cv.getContext('2d');
  const g = c.createLinearGradient(0, 0, 0, 256); g.addColorStop(0, '#6b5446'); g.addColorStop(0.6, '#a07c5e'); g.addColorStop(1, '#4a3a30'); c.fillStyle = g; c.fillRect(0, 0, 256, 256);
  const cols = ['#ff9b54', '#5be0c6', '#ffd166', '#e04f5f', '#79bdff', '#bc9cfc', '#5fd48f'];
  let k = 0;
  for (const y of [70, 120, 170]) {
    c.fillStyle = '#3a2c24'; c.fillRect(14, y, 228, 7);
    for (let x = 20; x < 236; x += 16 + (k % 3) * 4) { c.fillStyle = cols[k++ % cols.length]; const h = 14 + (k * 7) % 14; c.fillRect(x, y - h, 11, h); }
  }
  c.fillStyle = '#2b211c'; c.fillRect(0, 200, 256, 56);                     // counter
  c.fillStyle = '#c9a26b'; c.fillRect(0, 200, 256, 6);
  for (const x of [60, 190]) { const r = c.createRadialGradient(x, 26, 2, x, 26, 46); r.addColorStop(0, 'rgba(255,240,200,1)'); r.addColorStop(1, 'rgba(255,240,200,0)'); c.fillStyle = r; c.fillRect(x - 46, 0, 92, 80); c.fillStyle = '#fff3d0'; c.fillRect(x - 8, 20, 16, 8); }
  const t = new THREE.CanvasTexture(cv); t.colorSpace = THREE.SRGBColorSpace; return t;
}
function carMesh(f, color) {
  const g = sedan(f, color);
  g.traverse(m => { if (m.isMesh) m.castShadow = true; });
  return g;
}
// A rounded little sedan, front toward +z (game coords), centred on the origin.
export function sedan(f, color) {
  const g = new THREE.Group(), paint = f.mat(color, null, { rough: 0.22, metal: 0.6 });
  const glass = f.mat('#1c2a35', null, { rough: 0.04, metal: 0.85 }), trim = f.mat('#22272d', null, { rough: 0.6 }), chrome = f.mat('#d9dde2', null, { rough: 0.15, metal: 0.9 });
  const B = (x, z, w, d, y, h, m, r) => f.box(x, z, w, d, y, h, '#fff', { parent: g, mat: m, r });
  B(-0.86, -1.95, 1.72, 3.9, 0.3, 0.52, paint, 0.2);                // lower body
  B(-0.74, -1.12, 1.48, 1.9, 0.7, 0.5, glass, 0.22);                // glasshouse
  B(-0.71, -0.98, 1.42, 1.55, 1.13, 0.1, paint, 0.05);              // roof
  B(-0.88, 1.83, 1.76, 0.2, 0.26, 0.2, trim, 0.07);                 // bumpers
  B(-0.88, -2.03, 1.76, 0.2, 0.26, 0.2, trim, 0.07);
  B(-0.36, 1.9, 0.72, 0.06, 0.5, 0.14, trim, 0.025);                // grille
  B(-0.88, -0.2, 0.04, 0.3, 0.72, 0.03, chrome, 0.01); B(0.84, -0.2, 0.04, 0.3, 0.72, 0.03, chrome, 0.01);
  for (const x of [-1, 1]) B(x > 0 ? 0.84 : -0.98, 0.55, 0.14, 0.1, 0.72, 0.09, paint, 0.03);   // mirrors
  const head = f.nightMat('#fff6d8', '#fff1c0', 0.4, 3.0), tail = f.nightMat('#7a1d24', '#ff2b3b', 0.3, 2.0);
  for (const x of [-0.72, 0.42]) { B(x, 1.88, 0.3, 0.06, 0.56, 0.13, head, 0.04); B(x, -1.96, 0.3, 0.06, 0.58, 0.12, tail, 0.04); }
  const wheel = f.mat('#17191c', null, { rough: 0.85 });
  for (const z of [-1.2, 1.2]) for (const x of [-0.8, 0.8]) {
    const w = f.cylinder(x, z, 0.33, 0.33, 0.24, wheel, { parent: g, axis: 'x', bake: false }); w.position.set(x, 0.33, -z);
    const h = f.cylinder(x, z, 0.17, 0.33, 0.25, chrome, { parent: g, axis: 'x', bake: false }); h.position.set(x * 1.01, 0.33, -z);
  }
  return g;
}
function loopAt(c, d) {
  const P = c.pts; d = ((d % c.len) + c.len) % c.len;
  for (let k = 0; k < P.length; k++) {
    const a = P[k], b = P[(k + 1) % P.length], L = Math.hypot(b[0] - a[0], b[1] - a[1]);
    if (d <= L) { const t = L ? d / L : 0; return { x: a[0] + (b[0] - a[0]) * t, z: a[1] + (b[1] - a[1]) * t, head: Math.atan2(b[0] - a[0], b[1] - a[1]) }; }
    d -= L;
  }
  return { x: P[0][0], z: P[0][1], head: 0 };
}
export function updateTown(f, s, now, dt) {
  // Traffic: cruise at ~6 m/s and brake for anyone (or anything) in front.
  const P = f.pose;
  for (const c of f.traffic || []) {
    const ahead = loopAt(c, c.d + 4.2);
    let blocked = Math.hypot(ahead.x - P.x, ahead.z - P.z) < 2.2;
    for (const n of f.npcs || []) if (!blocked && Math.hypot(ahead.x - n.x, ahead.z - n.z) < 1.6) blocked = true;
    for (const o of f.traffic) if (o !== c && !blocked) { const q = loopAt(o, o.d); if (Math.hypot(ahead.x - q.x, ahead.z - q.z) < 2.4) blocked = true; }
    for (const v of f.vans || []) if (v.where && !blocked && Math.hypot(ahead.x - v.where.x, ahead.z - v.where.z) < 2.6) blocked = true;
    const want = blocked ? 0 : 6;
    c.v += clamp(want - c.v, -dt * 9, dt * 3);
    c.d += c.v * dt;
    const p = loopAt(c, c.d), cur = c.head ?? p.head;
    c.head = cur + Math.atan2(Math.sin(p.head - cur), Math.cos(p.head - cur)) * Math.min(1, dt * 5);
    c.g.position.set(p.x, 0, -p.z); c.g.rotation.y = -c.head;
  }
  // Traffic lights: Pike gets 9 s green, the cross street 6 s.
  if (f.signalMats) {
    const t = (now / 1000) % 18, A = f.signalMats.a, B = f.signalMats.b;
    const ph = t < 8 ? ['g', 'r'] : t < 9.5 ? ['y', 'r'] : t < 16.5 ? ['r', 'g'] : ['r', 'y'];
    for (const [set, on] of [[A, ph[0]], [B, ph[1]]]) for (const c of ['r', 'y', 'g']) set[c].emissiveIntensity = c === on ? 3.2 : 0.05;
  }
  // Ducks, swings and the post-office flag
  for (const d of f.ducks || []) { d.a += d.sp * dt; d.g.position.set(d.cx + Math.cos(d.a) * d.rx, 0.02 + Math.sin(now / 400 + d.rx) * 0.015, -(d.cz + Math.sin(d.a) * d.rz)); d.g.rotation.y = -Math.atan2(-Math.sin(d.a) * d.rx * Math.sign(d.sp), Math.cos(d.a) * d.rz * Math.sign(d.sp)); }
  (f.swings || []).forEach((g, i) => { g.rotation.x = Math.sin(now / 900 + i * 1.7) * (i ? 0.35 : 0.12); });
  if (f.flag) {
    const pos = f.flag.geometry.attributes.position, b = f.flag.userData.base;
    for (let i = 0; i < pos.count; i++) { const x = b[i * 3] + 0.65; pos.setZ(i, Math.sin(now / 260 - x * 4) * 0.08 * x); }
    pos.needsUpdate = true;
  }
  updateVans(f, s, now, dt);
}
