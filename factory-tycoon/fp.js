// First-person 3D view of the Foundry and the Pike Street districts (three.js).
// World coordinates: x east, z north, metres. three.js uses (x, y, -z).
import * as THREE from './vendor/three.module.min.js';
import { DISTRICTS, RELICS, districtAt, CHANNELS } from './district.js';
import { PRINTERS, capacity, progress, product, money } from './model.js';

export const FP_BAYS = [
  [-5, -13.5], [-8.8, -13.5], [-5, -9], [-8.8, -9], [-5, -4.5], [-8.8, -4.5],
  [5.5, -11], [9, -11], [5.5, -6.8], [9, -6.8], [5.5, -2.8], [9, -2.8],
];
const GATES = {
  foundry: { in: [0, -1.6], out: [0, 1.5] },
  market: { in: [-17, 4.6], out: [-17, 1.5] },
  garage: { in: [17, 4.6], out: [17, 1.5] },
  vault: { in: [0, 23.6], out: [0, 20.5] },
};
const EYE = 1.62, R = 0.3, TAU = Math.PI * 2;
const clamp = (v, a, b) => Math.max(a, Math.min(b, v));

function signTexture(text, { bg = '#1d2a36', fg = '#f5e7cf', w = 1024, h = 192, sub = '', stripe = '' } = {}) {
  const cv = document.createElement('canvas'); cv.width = w; cv.height = h;
  const c = cv.getContext('2d');
  c.fillStyle = bg; c.fillRect(0, 0, w, h);
  if (stripe) { c.fillStyle = stripe; c.fillRect(0, 0, 18, h); }
  c.fillStyle = fg; c.textAlign = 'center'; c.textBaseline = 'middle';
  c.font = `900 ${sub ? h * 0.46 : h * 0.56}px Inter, system-ui, sans-serif`;
  c.fillText(text, w / 2, sub ? h * 0.4 : h / 2, w - 60);
  if (sub) { c.font = `700 ${h * 0.17}px ui-monospace, monospace`; c.globalAlpha = 0.7; c.fillText(sub, w / 2, h * 0.8, w - 60); }
  const t = new THREE.CanvasTexture(cv); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 4;
  return t;
}

export class FirstPerson {
  constructor(root, game) {
    this.root = root; this.game = game;              // game: { state, onUse(st), onHint(st, near), onEnter(id), blocked() }
    this.canvas = root.querySelector('canvas');
    this.tagsEl = root.querySelector('.fp-tags');
    this.renderer = new THREE.WebGLRenderer({ canvas: this.canvas, antialias: true, powerPreference: 'high-performance' });
    this.renderer.setPixelRatio(Math.min(2, devicePixelRatio || 1));
    this.scene = new THREE.Scene();
    this.camera = new THREE.PerspectiveCamera(70, 1, 0.05, 160);
    this.camera.rotation.order = 'YXZ';
    this.scene.add(this.camera);
    this.mats = new Map();
    this.geo = new THREE.BoxGeometry(1, 1, 1);
    this.solids = [];            // AABBs {x0,z0,x1,z1}
    this.pickables = [];         // meshes with userData.station
    this.keys = new Set(); this.axis = { x: 0, z: 0 };
    this.path = []; this.t = 0; this.focus = null; this.flashCh = -1; this.flashUntil = 0;
    this.zone = '';
    this.buildStatic();
    this.dyn = new THREE.Group(); this.scene.add(this.dyn);
    this.sig = '';
    this.buildHand();
    this.resize();
    new ResizeObserver(() => this.resize()).observe(root);
    this.bind();
  }
  get s() { return this.game.state; }
  get pose() { return this.s.district.pose; }
  get active() { return this.s.district.view === 'first' && !this.game.blocked(); }

  mat(color, emissive = null) {
    const k = color + (emissive || '');
    if (!this.mats.has(k)) {
      const m = new THREE.MeshLambertMaterial({ color });
      if (emissive) { m.emissive = new THREE.Color(emissive); m.emissiveIntensity = 1; }
      this.mats.set(k, m);
    }
    return this.mats.get(k);
  }
  // Box with world-min-corner (x,z), size w×d, base y, height h.
  box(x, z, w, d, y, h, color, { solid = false, parent = this.scene, glow = null, station = null, mat = null } = {}) {
    const m = new THREE.Mesh(this.geo, mat || this.mat(color, glow));
    m.scale.set(w, h, d);
    m.position.set(x + w / 2, y + h / 2, -(z + d / 2));
    parent.add(m);
    if (solid) this.solids.push({ x0: x, z0: z, x1: x + w, z1: z + d, dyn: parent !== this.scene });
    if (station) { m.userData.station = station; this.pickables.push(m); }
    return m;
  }
  // A flat sign facing south (toward -z world) or north.
  sign(x, z, w, h, y, tex, facing = 'south', parent = this.scene) {
    const m = new THREE.Mesh(new THREE.PlaneGeometry(w, h), new THREE.MeshBasicMaterial({ map: tex, toneMapped: false }));
    m.position.set(x, y, -z);
    if (facing === 'north') m.rotation.y = Math.PI;
    if (facing === 'east') m.rotation.y = Math.PI / 2;
    if (facing === 'west') m.rotation.y = -Math.PI / 2;
    // PlaneGeometry faces +z in three = south in world. 'south' needs it to face the viewer coming from the south.
    parent.add(m);
    return m;
  }
  wallBox(x0, z0, x1, z1, h, color) { this.box(Math.min(x0, x1), Math.min(z0, z1), Math.abs(x1 - x0) || 0.3, Math.abs(z1 - z0) || 0.3, 0, h, color, { solid: true }); }
  // Rectangle enclosure with a gate on one side.
  enclosure(a, gateSide, gx0, gx1, h, color) {
    const { x, z, w, d } = a, t = 0.3;
    const side = (s, from, to) => {
      if (s === 'south') this.box(from, z, to - from, t, 0, h, color, { solid: true });
      if (s === 'north') this.box(from, z + d - t, to - from, t, 0, h, color, { solid: true });
    };
    for (const s of ['south', 'north']) {
      if (s === gateSide) { side(s, x, gx0); side(s, gx1, x + w); this.box(gx0, s === 'south' ? z : z + d - t, gx1 - gx0, t, h - 0.9, 0.9, color); }
      else side(s, x, x + w);
    }
    this.box(x, z, t, d, 0, h, color, { solid: true });
    this.box(x + w - t, z, t, d, 0, h, color, { solid: true });
  }

  buildStatic() {
    const sc = this.scene;
    // Sky gradient + fog
    const cv = document.createElement('canvas'); cv.width = 4; cv.height = 256;
    const c = cv.getContext('2d'), g = c.createLinearGradient(0, 0, 0, 256);
    g.addColorStop(0, '#27314c'); g.addColorStop(0.45, '#5b5a80'); g.addColorStop(0.62, '#c99192'); g.addColorStop(0.75, '#8a7f98'); g.addColorStop(1, '#4b5672');
    c.fillStyle = g; c.fillRect(0, 0, 4, 256);
    const sky = new THREE.CanvasTexture(cv); sky.colorSpace = THREE.SRGBColorSpace;
    sc.background = sky;
    sc.fog = new THREE.Fog('#8a7f98', 35, 110);
    sc.add(new THREE.HemisphereLight('#dfe6ff', '#56506a', 2.1));
    const sun = new THREE.DirectionalLight('#ffd7b0', 1.6); sun.position.set(-30, 40, 20); sc.add(sun);

    // Ground + roads
    this.box(-60, -60, 120, 140, -0.2, 0.2, '#4b5568');
    this.box(-27, 0, 54, 3, -0.15, 0.17, '#3d4452');
    this.box(-2.5, 3, 5, 19, -0.15, 0.17, '#3d4452');
    for (let x = -26; x < 27; x += 3) this.box(x, 1.42, 1.4, 0.16, 0.02, 0.02, '#eed198');
    for (let z = 4; z < 22; z += 3) this.box(-0.08, z, 0.16, 1.4, 0.02, 0.02, '#eed198');
    // Bounds walls (low) + skyline
    for (const [x0, z0, x1, z1] of [[-27.5, -20.5, 27.5, -20.2], [-27.5, 40.2, 27.5, 40.5], [-27.8, -20.5, -27.5, 40.5], [27.5, -20.5, 27.8, 40.5]]) this.wallBox(x0, z0, x1, z1, 1.2, '#59647a');
    const rnd = (() => { let s = 11; return () => ((s = (s * 16807) % 2147483647) - 1) / 2147483646; })();
    for (let i = 0; i < 46; i++) {
      const ang = (i / 46) * TAU, r = 58 + rnd() * 20, w = 6 + rnd() * 10, h = 8 + rnd() * 26;
      const bx = Math.cos(ang) * r, bz = 10 + Math.sin(ang) * r;
      this.box(bx - w / 2, bz - w / 2, w, w, 0, h, ['#5a6582', '#646d8a', '#54607a'][i % 3]);
      for (let k = 0; k < 4; k++) this.box(bx - w / 2 + 1 + rnd() * (w - 2), bz - w / 2 - 0.05, 0.8, 0.05, 2 + rnd() * (h - 4), 0.6, '#ffd696', { mat: this.mat('#ffd696', '#ffcf80') });
    }
    // Street lamps
    for (const [x, z] of [[-22, 3.4], [-8, 3.4], [8, 3.4], [22, 3.4], [-3, 9], [3, 15], [-3, 20]]) {
      this.box(x - 0.1, z - 0.1, 0.2, 0.2, 0, 4.2, '#3b4652', { solid: true });
      this.box(x - 0.35, z - 0.35, 0.7, 0.7, 4.2, 0.2, '#fff1c6', { mat: this.mat('#fff1c6', '#ffe6a0') });
    }

    this.buildFoundry();
    this.buildMarket();
    this.buildGarage();
    this.buildVault();
  }

  buildFoundry() {
    const a = DISTRICTS[0];
    this.box(a.x, a.z, a.w, a.d, -0.05, 0.07, '#8c9493');
    // floor tile lines + aisle lines
    for (let x = a.x + 2; x < a.x + a.w; x += 2) this.box(x - 0.02, a.z, 0.04, a.d, 0.02, 0.01, '#7b8382');
    for (let z = a.z + 2; z < a.z + a.d; z += 2) this.box(a.x, z - 0.02, a.w, 0.04, 0.02, 0.01, '#7b8382');
    this.box(-2.1, -19.6, 0.14, 19.6, 0.03, 0.01, '#f2c14e'); this.box(1.96, -19.6, 0.14, 19.6, 0.03, 0.01, '#f2c14e');
    for (let z = -19; z < 0; z += 1.6) this.box(-0.12, z, 0.24, 0.8, 0.03, 0.01, '#f4f0d8');
    this.enclosure(a, 'north', -3, 3, 5.2, '#8f5546');
    // windows on side walls
    for (let z = -18; z < -1; z += 4) {
      this.box(a.x + 0.31, z, 0.05, 2.6, 1.6, 1.8, '#a9d6e0', { mat: this.mat('#a9d6e0', '#4b7080') });
      this.box(a.x + a.w - 0.36, z, 0.05, 2.6, 1.6, 1.8, '#a9d6e0', { mat: this.mat('#a9d6e0', '#4b7080') });
    }
    // roof beams + lights
    for (let z = -18; z < 0; z += 4.5) {
      this.box(a.x, z, a.w, 0.35, 5.0, 0.35, '#5c6873');
      for (const x of [-7, 0, 7]) this.box(x - 1.2, z - 0.2, 2.4, 0.6, 4.75, 0.12, '#fff3d0', { mat: this.mat('#fff3d0', '#ffeab0') });
    }
    this.box(-11.7, -10.2, 23.4, 0.3, 5.0, 0.35, '#5c6873');
    // Big sign above the gate, facing south (inside) and north (street)
    const brand = signTexture('WOOGZMADEIT', { sub: 'PONTIAC  /  PRINT WORKS', stripe: '#ffb05c' });
    this.box(-4.2, -0.6, 8.4, 0.3, 4.3, 1.4, '#1d2a36');
    this.sign(0, -0.62, 8, 1.3, 5.0, brand, 'south');
    this.sign(0, -0.28, 8, 1.3, 5.0, brand, 'north');
    // Dispatch desk
    this.box(3, -18.2, 2.6, 1.1, 0, 0.95, '#3f6b77', { solid: true, station: { kind: 'desk' } });
    this.box(3.5, -18, 1.1, 0.12, 0.95, 0.7, '#253039');
    this.box(3.56, -18.08, 0.98, 0.05, 1.02, 0.56, '#58e3c8', { mat: this.mat('#58e3c8', '#2b8a78') });
    this.box(4.9, -18, 0.5, 0.4, 0.95, 0.14, '#e7e1cf');
    // Filament rack (relic hides behind it)
    this.box(-8.6, -18.6, 4.2, 0.8, 0, 0.08, '#3b4652', { solid: true, station: { kind: 'shelf' } });
    const spoolCols = ['#ff9b54', '#6ee0c8', '#b7a1ff', '#ffd166', '#ed93c9', '#84ddf6'];
    for (const [px] of [[-8.6], [-4.5]]) this.box(px, -18.6, 0.1, 0.8, 0, 2.6, '#3b4652');
    for (let lv = 0; lv < 3; lv++) {
      const y = 0.3 + lv * 0.85;
      this.box(-8.6, -18.6, 4.2, 0.8, y, 0.06, '#5a6772');
      for (let i = 0; i < 6; i++) this.box(-8.4 + i * 0.66, -18.45, 0.5, 0.5, y + 0.06, 0.5, spoolCols[(i + lv) % 6], { station: { kind: 'shelf' } });
    }
    // Shipping belt / dock
    this.box(6.6, -18.9, 4.6, 1.0, 0, 0.75, '#2e3a44', { solid: true, station: { kind: 'belt' } });
    this.beltTop = this.box(6.6, -18.85, 4.6, 0.9, 0.75, 0.03, '#1f272e');
    this.box(11.2, -19.1, 0.5, 1.4, 0, 1.4, '#e0a33a', { solid: true });
    this.sign(8.9, -19.8, 3.2, 0.6, 2.3, signTexture('SHIPPING', { bg: '#163c36', fg: '#9ff3df' }), 'north');
    this.box(7.2, -19.9, 3.4, 0.05, 1.0, 2.6, '#5c6a74');
    // Pallets + forklift (decor)
    for (const [x, z] of [[-11, -2.4], [-9.6, -2.4]]) { this.box(x, z, 1.2, 1.2, 0, 0.15, '#9a6f45', { solid: true }); this.box(x + 0.15, z + 0.15, 0.9, 0.9, 0.15, 0.8, '#c98d53'); }
    this.box(-11.3, -4.2, 1.2, 1.7, 0, 0.7, '#f0a830', { solid: true }); this.box(-11.1, -3.9, 0.8, 0.8, 0.7, 0.7, '#2b333a'); this.box(-11.2, -4.0, 1.0, 1.0, 1.4, 0.08, '#f0a830');
  }

  buildMarket() {
    const a = DISTRICTS[1];
    this.box(a.x, a.z, a.w, a.d, -0.05, 0.07, '#7f8a7d');
    this.enclosure(a, 'south', -20, -14, 4.2, '#4f7d72');
    this.box(-21, 2.7, 8, 0.3, 4.3, 1.2, '#1e3b33');
    this.sign(-17, 2.68, 7.6, 1.1, 4.9, signTexture('MAKER ROW', { bg: '#1e3b33', fg: '#9ff3df' }), 'south');
    this.sign(-17, 3.02, 7.6, 1.1, 4.9, signTexture('MAKER ROW', { bg: '#1e3b33', fg: '#9ff3df' }), 'north');
    // Striped stalls
    const stall = (x, z, c1, c2) => {
      this.box(x, z, 3, 1.6, 0, 1.0, '#8a6a4a', { solid: true });
      for (const dx of [0, 2.85]) this.box(x + dx, z, 0.15, 0.15, 0, 2.6, '#5a4a3a');
      for (let i = 0; i < 6; i++) this.box(x - 0.2 + i * 0.57, z - 0.4, 0.57, 2.2, 2.6, 0.15, i % 2 ? c1 : c2);
      for (let i = 0; i < 4; i++) this.box(x + 0.3 + i * 0.65, z + 0.5, 0.45, 0.45, 1.0, 0.3, ['#80e6c5', '#ff9b54', '#ffd166', '#b7a1ff'][i]);
    };
    stall(-24.5, 16.6, '#e8e4dc', '#e04f5f');
    stall(-24.5, 9.5, '#e8e4dc', '#3fc4ad');
    stall(-12.5, 16.6, '#e8e4dc', '#f0a830');
    // Jersey racks
    for (let i = 0; i < 3; i++) {
      this.box(-15.5 + i * 1.6, 10, 0.08, 0.08, 0, 1.9, '#3b4652');
      this.box(-15.4 + i * 1.6, 9.8, 0.9, 0.5, 0.8, 1.0, ['#80e6c5', '#e04f5f', '#79d9a9'][i]);
    }
    // Blueprint counter
    this.counter(-18.4, 13.6, 'market', '#73e1c6');
    // Stadium lightbox on the north wall
    this.box(-14, 21.4, 5, 0.3, 1.6, 2.2, '#2a333d');
    this.sign(-11.5, 21.35, 4.6, 1.9, 2.7, signTexture('GO 248!', { bg: '#79d9a9', fg: '#163c2c', h: 380, w: 900 }), 'south');
  }
  buildGarage() {
    const a = DISTRICTS[2];
    this.box(a.x, a.z, a.w, a.d, -0.05, 0.07, '#7d8594');
    this.enclosure(a, 'south', 14, 20, 4.6, '#466a95');
    this.box(13, 2.7, 8, 0.3, 4.7, 1.2, '#16324a');
    this.sign(17, 2.68, 7.6, 1.1, 5.3, signTexture('MOTOR WORKS', { bg: '#16324a', fg: '#9fd6ff' }), 'south');
    this.sign(17, 3.02, 7.6, 1.1, 5.3, signTexture('MOTOR WORKS', { bg: '#16324a', fg: '#9fd6ff' }), 'north');
    // Blue service lift with a car
    this.box(20, 14.5, 0.3, 4, 0, 3.4, '#2f7bd6', { solid: true });
    this.box(24.2, 14.5, 0.3, 4, 0, 3.4, '#2f7bd6', { solid: true });
    this.box(20.3, 14.8, 3.9, 3.4, 1.6, 0.15, '#2f7bd6');
    this.box(20.6, 15.1, 3.3, 2.0, 1.75, 0.6, '#e04f5f');
    this.box(21.2, 15.4, 1.9, 1.3, 2.35, 0.5, '#bfe6ff');
    for (const [dx, dz] of [[0.5, 0.9], [2.5, 0.9]]) this.box(20.6 + dx, 15.1 + dz - 1.05, 0.5, 0.25, 1.7, 0.5, '#1b2026');
    // Tool chests + tires
    for (let i = 0; i < 3; i++) this.box(10 + i * 1.3, 20.6, 1.2, 0.8, 0, 1.2, ['#e04f5f', '#f0a830', '#2f7bd6'][i], { solid: true });
    for (let i = 0; i < 4; i++) this.box(9, 8 + (i % 2) * 0.9, 0.8, 0.8, Math.floor(i / 2) * 0.35, 0.33, '#1b2026', { solid: i < 2 });
    this.counter(15.6, 13.6, 'garage', '#79bdff');
    // Checker flag wall
    for (let i = 0; i < 10; i++) for (let j = 0; j < 3; j++) this.box(14 + i * 0.4, 21.65, 0.4, 0.04, 2 + j * 0.4, 0.4, (i + j) % 2 ? '#f4f0d8' : '#1b2026');
  }
  counter(x, z, id, color) {
    this.box(x, z, 2.8, 1.0, 0, 1.05, '#2a333d', { solid: true, station: { kind: 'scan', id } });
    this.box(x + 0.8, z + 0.4, 1.2, 0.1, 1.05, 0.55, '#20262c', { station: { kind: 'scan', id } });
    this.box(x + 0.86, z + 0.34, 1.08, 0.05, 1.1, 0.45, color, { mat: this.mat(color, color), station: { kind: 'scan', id } });
    this.sign(x + 1.4, z - 0.01, 2.6, 0.38, 0.62, signTexture('BLUEPRINT COUNTER', { bg: '#20262c', fg: color, h: 120 }), 'south');
  }
  buildVault() {
    const a = DISTRICTS[3];
    this.box(a.x, a.z, a.w, a.d, -0.05, 0.07, '#4a4560');
    this.enclosure(a, 'south', -3, 3, 7, '#3b3650');
    this.box(-4.5, 21.6, 9, 0.4, 6.0, 1.4, '#2a2540');
    this.sign(0, 21.58, 8.4, 1.2, 6.7, signTexture('SIGNAL VAULT', { bg: '#2a2540', fg: '#efc4ff' }), 'south');
    this.sign(0, 22.02, 8.4, 1.2, 6.7, signTexture('SIGNAL VAULT', { bg: '#2a2540', fg: '#efc4ff' }), 'north');
    for (const x of [-9.4, 8.9]) for (let z = 24; z < 39; z += 4) this.box(x, z, 0.5, 0.5, 0, 6, '#e197f5', { mat: this.mat('#e197f5', '#9a4fb0') });
    // Rear cabinets + violet conduit leading to the token
    for (let i = 0; i < 3; i++) this.box(6.8, 32 + i * 1.3, 1.4, 1.2, 0, 2.4, '#2d2a3c', { solid: true });
    this.box(9.1, 31, 0.2, 7.6, 0.02, 0.12, '#c77dff', { mat: this.mat('#c77dff', '#a050e0') });
    // Boss platform
    this.box(-7, 30.6, 14, 4.6, 0, 0.5, '#2b2a3d', { solid: true });
    this.bossRig();
    // Relay pedestals
    this.relays = CHANNELS.map((ch, i) => this.box(-3.6 + i * 3, 30.0, 1.2, 0.6, 0.5, 0.5, ch.color, { mat: new THREE.MeshLambertMaterial({ color: ch.color, emissive: new THREE.Color(ch.color), emissiveIntensity: 0.15 }) }));
    this.box(-5, 29.1, 10, 0.25, 0, 1.0, '#20262c', { solid: true, station: { kind: 'boss' } });
    this.sign(0, 29.08, 9.6, 0.9, 0.55, signTexture('CHIEF PONTIAC.EXE', { bg: '#20262c', fg: '#f5e7cf', stripe: '#ff6b7a', h: 160 }), 'south');
  }
  bossRig() {
    const g = new THREE.Group(); this.scene.add(g); this.boss = g;
    const B = (x, y, z, w, h, d, col, glow) => this.box(x, z, w, d, y, h, col, { parent: g, glow, station: { kind: 'boss' } });
    B(-1.8, 0.5, 32, 1.4, 2.6, 1.6, '#4a4658'); B(0.4, 0.5, 32, 1.4, 2.6, 1.6, '#4a4658');
    B(-2.6, 3.1, 31.8, 5.2, 3.4, 2.2, '#58536b');
    B(-1.5, 4.3, 31.7, 3.0, 0.8, 0.1, '#ff6b7a', '#ff3b5a');
    for (let i = 0; i < 3; i++) B(-1.4 + i * 1.0, 3.5, 31.7, 0.7, 0.3, 0.1, '#e8b070');
    B(-4.4, 4.6, 32, 1.6, 1.4, 1.8, '#5d5470'); B(2.8, 4.6, 32, 1.6, 1.4, 1.8, '#5d5470');
    B(-4.3, 2.7, 32.1, 1.4, 1.9, 1.5, '#4a4658'); B(2.9, 2.7, 32.1, 1.4, 1.9, 1.5, '#4a4658');
    B(-2.0, 6.5, 32, 4.0, 2.4, 2.0, '#4f4a62');
    this.bossEyes = [B(-1.5, 7.4, 31.9, 1.2, 0.5, 0.1, '#ff6b7a', '#ff3b5a'), B(0.3, 7.4, 31.9, 1.2, 0.5, 0.1, '#ff6b7a', '#ff3b5a')];
    B(-0.9, 6.8, 31.9, 1.8, 0.25, 0.1, '#b9b9c9');
    B(-1.6, 8.9, 32.4, 0.4, 0.4, 0.4, '#ff6b7a', '#ff3b5a'); B(1.2, 8.9, 32.4, 0.4, 0.4, 0.4, '#ff6b7a', '#ff3b5a');
  }

  buildHand() {
    const h = new THREE.Group();
    const add = (x, y, z, w, hh, d, col, glow) => { const m = new THREE.Mesh(this.geo, this.mat(col, glow)); m.scale.set(w, hh, d); m.position.set(x, y, z); h.add(m); return m; };
    add(0, 0, 0, 0.16, 0.24, 0.07, '#ff9b54');
    add(0, 0.02, 0.04, 0.11, 0.12, 0.01, '#3fc4ad', '#2aa58f');
    add(0, 0.15, -0.01, 0.05, 0.08, 0.04, '#d9dde0');
    add(0.02, -0.17, 0.02, 0.13, 0.12, 0.09, '#c88a62');
    h.position.set(0.3, -0.27, -0.62); h.scale.setScalar(0.55); h.rotation.set(0.2, -0.4, 0.08);
    this.camera.add(h); this.hand = h;
    const box = new THREE.Group();
    const b = new THREE.Mesh(this.geo, this.mat('#c98d53')); b.scale.set(0.42, 0.3, 0.34); box.add(b);
    const tape = new THREE.Mesh(this.geo, this.mat('#ffd27a')); tape.scale.set(0.07, 0.305, 0.345); box.add(tape);
    box.position.set(0, -0.36, -0.75); box.scale.setScalar(0.8); box.visible = false;
    this.camera.add(box); this.carryBox = box;
  }

  // ---------- dynamic: printers, pad, relics ----------
  refresh() {
    const s = this.s;
    const sig = [s.machines.map(m => m.type).join('/'), s.expanded, s.district.relics.join('/'), s.district.patterns.join('/'), s.district.bossWon].join('|');
    if (sig === this.sig) return;
    this.sig = sig;
    this.dyn.clear();
    this.solids = this.solids.filter(b => !b.dyn);
    this.pickables = this.pickables.filter(m => !m.userData.dyn);
    this.bays = [];
    const D = (x, z, w, d, y, h, col, o = {}) => { const m = this.box(x, z, w, d, y, h, col, { ...o, parent: this.dyn }); if (o.station) m.userData.dyn = true; return m; };
    s.machines.forEach((m, i) => {
      const [cx, cz] = FP_BAYS[i], t = PRINTERS[m.type], st = { kind: 'bay', bay: i };
      const x = cx - 0.9, z = cz - 0.7;
      D(x - 0.2, z - 0.25, 2.2, 1.9, 0.005, 0.01, '#6f7778');
      D(x, z, 1.8, 1.4, 0, 0.9, '#5b6b78', { solid: true, station: st });
      const bed = { x: x + 0.45, z: z + 0.35 };
      if (m.type === 'a1') {
        D(x + 0.25, z + 0.2, 1.3, 1.0, 0.9, 0.12, '#2b3138', { station: st });
        D(x + 1.35, z + 0.25, 0.12, 0.15, 0.9, 1.3, '#d9dde0', { station: st });
        D(x + 0.25, z + 0.45, 1.2, 0.1, 1.85, 0.1, '#d9dde0', { station: st });
      } else {
        const H = m.type === 'x2' ? 1.5 : 1.25;
        D(x + 0.2, z + 0.15, 1.4, 1.1, 0.9, 0.12, '#1f252b', { station: st });
        D(x + 0.2, z + 1.2, 1.4, 0.06, 1.02, H, '#262d35', { station: st });
        D(x + 0.2, z + 0.15, 0.06, 1.1, 1.02, H, '#262d35', { station: st });
        D(x + 1.54, z + 0.15, 0.06, 1.1, 1.02, H, '#262d35', { station: st });
        D(x + 0.2, z + 0.15, 1.4, 1.1, 1.02 + H, 0.1, t.color, { station: st });
        const glass = new THREE.MeshLambertMaterial({ color: '#aadcea', transparent: true, opacity: 0.25 });
        D(x + 0.26, z + 0.12, 1.28, 0.03, 1.02, H, '#aadcea', { mat: glass });
      }
      const head = D(x + 0.6, z + 0.5, 0.25, 0.25, 1.5, 0.25, t.color);
      const print = D(bed.x, bed.z, 0.7, 0.6, 1.02, 1, '#ff9b54');
      print.visible = false;
      const light = D(x + 1.55, z + 0.05, 0.14, 0.05, 0.6, 0.14, '#6c7a86', { mat: new THREE.MeshLambertMaterial({ color: '#6c7a86', emissive: new THREE.Color('#000') }) });
      const box = D(x + 0.55, z + 0.4, 0.7, 0.6, 2.4, 0.5, '#c98d53'); box.visible = false;
      this.bays.push({ head, print, light, box, x, z });
    });
    // Build pad / annex marker
    if (s.machines.length < capacity(s)) {
      const [cx, cz] = FP_BAYS[s.machines.length];
      const st = { kind: 'pad' };
      D(cx - 1.1, cz - 0.9, 2.2, 1.8, 0, 0.06, '#55c77c', { mat: this.mat('#6be895', '#2f8f52'), station: st });
      D(cx - 0.35, cz - 0.08, 0.7, 0.16, 0.06, 0.04, '#1f4d32'); D(cx - 0.08, cz - 0.35, 0.16, 0.7, 0.06, 0.04, '#1f4d32');
      const sg = this.sign(cx, cz - 0.9, 2.2, 0.5, 2.2, signTexture('BUILD ' + money(PRINTERS.a1.cost), { bg: '#163c2a', fg: '#9ff7bf', h: 150, stripe: '#5fd48f' }), 'north', this.dyn);
      sg.userData.station = st; sg.userData.dyn = true; this.pickables.push(sg);
    }
    if (!s.expanded) {
      const st = { kind: 'annex' };
      D(3.6, -13.5, 0.12, 12.6, 0, 1.1, '#e0a33a', { solid: true, station: st });
      for (let z = -13; z < -1; z += 1.2) D(3.55, z, 0.22, 0.6, 0.3, 0.5, '#2b333a');
      const sg = this.sign(3.5, -7, 3.2, 0.6, 1.6, signTexture('ANNEX · $1,500', { bg: '#2a2540', fg: '#d9c4ff', h: 150, stripe: '#bc9cfc' }), 'west', this.dyn);
      sg.userData.station = st; sg.userData.dyn = true; this.pickables.push(sg);
    }
    // Hidden objects not yet found
    this.relicMeshes = [];
    for (const r of RELICS) {
      if (s.district.relics.includes(r.id)) continue;
      const col = { spool: '#ffd166', tape: '#e04f5f', car: '#ffb05c', token: '#c77dff' }[r.id];
      const m = D(r.x - 0.18, r.z - 0.18, 0.36, 0.36, 0.05, 0.28, col, { mat: this.mat(col, col), station: { kind: 'relic', id: r.id } });
      this.relicMeshes.push(m);
    }
  }

  // ---------- stations ----------
  stations() {
    const s = this.s, out = [];
    const add = (st, x, z, ax, az, label, reach = 2.2) => out.push({ ...st, x, z, ax, az, label, reach });
    add({ kind: 'desk' }, 4.3, -17.7, 4.3, -16.4, 'Dispatch desk');
    add({ kind: 'shelf' }, -6.5, -18.2, -6.5, -17.0, 'Filament rack');
    add({ kind: 'belt' }, 8.9, -18.4, 8.9, -17.2, 'Shipping belt');
    s.machines.forEach((m, i) => { const [x, z] = FP_BAYS[i]; add({ kind: 'bay', bay: i }, x, z, x, z + 1.35, PRINTERS[m.type].name); });
    if (s.machines.length < capacity(s)) { const [x, z] = FP_BAYS[s.machines.length]; add({ kind: 'pad' }, x, z, x, z + 1.4, 'Build pad'); }
    if (!s.expanded) add({ kind: 'annex' }, 3.6, -7, 2.6, -7, 'Foundry annex');
    add({ kind: 'scan', id: 'market' }, -17, 14.1, -17, 12.6, 'Maker Row blueprints');
    add({ kind: 'scan', id: 'garage' }, 17, 14.1, 17, 12.6, 'Motor Works blueprints');
    add({ kind: 'boss' }, 0, 29.2, 0, 27.9, 'Chief Pontiac.EXE', 2.6);
    for (const r of RELICS) if (!s.district.relics.includes(r.id)) add({ kind: 'relic', id: r.id }, r.x, r.z, r.x, r.z, 'Odd object', 1.6);
    return out;
  }
  same(a, b) { return a && b && a.kind === b.kind && a.bay === b.bay && a.id === b.id; }
  stationFor(st) { return this.stations().find(x => this.same(x, st)); }

  // Route to a station through district gates.
  goTo(st) {
    const full = this.stationFor(st); if (!full) return false;
    const p = this.pose, from = districtAt(p.x, p.z).id, to = districtAt(full.ax, full.az).id;
    const pts = [];
    if (from !== to) {
      if (GATES[from]) pts.push(GATES[from].in, GATES[from].out);
      pts.push([0, 1.5]);
      if (GATES[to]) pts.push(GATES[to].out, GATES[to].in);
    }
    pts.push([full.ax, full.az]);
    this.path = pts.map(([x, z]) => ({ x, z }));
    this.pathStation = full; this.stuck = 0;
    return true;
  }
  teleport(id) {
    const d = DISTRICTS.find(a => a.id === id);
    Object.assign(this.pose, { x: d.spawn.x, z: d.spawn.z, yaw: d.spawn.yaw, pitch: 0 });
    this.path = [];
  }

  // ---------- input ----------
  bind() {
    const root = this.root, stick = root.querySelector('.fp-stick'), nub = stick.querySelector('i');
    let sid = null, drag = null;
    const sMove = e => {
      if (e.pointerId !== sid) return;
      const r = stick.getBoundingClientRect();
      let dx = (e.clientX - r.left - r.width / 2) / (r.width * 0.36), dz = -(e.clientY - r.top - r.height / 2) / (r.width * 0.36);
      const l = Math.hypot(dx, dz); if (l > 1) { dx /= l; dz /= l; }
      this.axis = { x: dx, z: dz }; nub.style.transform = `translate(${dx * r.width * 0.3}px, ${-dz * r.width * 0.3}px)`; this.path = [];
    };
    stick.addEventListener('pointerdown', e => { e.stopPropagation(); if (!this.active) return; sid = e.pointerId; stick.setPointerCapture(sid); sMove(e); });
    stick.addEventListener('pointermove', sMove);
    const sEnd = () => { sid = null; this.axis = { x: 0, z: 0 }; nub.style.transform = ''; };
    stick.addEventListener('pointerup', sEnd); stick.addEventListener('pointercancel', sEnd);
    this.canvas.addEventListener('pointerdown', e => {
      if (!this.active || e.button !== 0) return;
      drag = { id: e.pointerId, x: e.clientX, y: e.clientY, x0: e.clientX, y0: e.clientY, moved: false };
      this.canvas.setPointerCapture(e.pointerId);
    });
    this.canvas.addEventListener('pointermove', e => {
      if (!drag || drag.id !== e.pointerId) return;
      const dx = e.clientX - drag.x, dy = e.clientY - drag.y; drag.x = e.clientX; drag.y = e.clientY;
      if (Math.hypot(drag.x - drag.x0, drag.y - drag.y0) > 6) drag.moved = true;
      if (drag.moved) { const k = e.pointerType === 'mouse' ? 0.005 : 0.0065; this.pose.yaw = (this.pose.yaw + dx * k) % TAU; this.pose.pitch = clamp(this.pose.pitch - dy * 0.0045, -0.56, 0.56); }
    });
    this.canvas.addEventListener('pointerup', e => {
      if (!drag || drag.id !== e.pointerId) return;
      const tap = !drag.moved; drag = null;
      if (!tap || !this.active) return;
      const r = this.canvas.getBoundingClientRect();
      const hit = this.pick((e.clientX - r.left) / r.width * 2 - 1, -((e.clientY - r.top) / r.height) * 2 + 1);
      if (hit) this.activate(hit);
    });
    addEventListener('keydown', e => {
      if (!this.active || e.ctrlKey || e.metaKey || e.altKey || e.target.closest?.('input,textarea,select')) return;
      const k = e.key.toLowerCase();
      if (['w', 'a', 's', 'd', 'arrowup', 'arrowdown', 'arrowleft', 'arrowright', 'shift', 'pageup', 'pagedown'].includes(k)) {
        this.keys.add(k); this.path = []; if (k.startsWith('arrow') || k.startsWith('page')) e.preventDefault();
      }
      if (k === 'e' && !e.repeat && this.focus) { e.preventDefault(); this.activate(this.focus); }
    });
    addEventListener('keyup', e => this.keys.delete(e.key.toLowerCase()));
    addEventListener('blur', () => this.keys.clear());
  }
  pick(nx, ny) {
    this.ray = this.ray || new THREE.Raycaster();
    this.ray.setFromCamera({ x: nx, y: ny }, this.camera);
    const hits = this.ray.intersectObjects(this.pickables, false);
    for (const h of hits) { if (h.distance > 40) break; return this.stationFor(h.object.userData.station); }
    return null;
  }
  activate(st) {
    const p = this.pose, d = Math.hypot(st.x - p.x, st.z - p.z), da = Math.hypot(st.ax - p.x, st.az - p.z);
    if (d < st.reach + 0.6 || da < 0.6) { this.path = []; this.game.onUse(st); }
    else this.goTo(st);
  }

  // ---------- update ----------
  collide(x, z) {
    if (x < -27.2 || x > 27.2 || z < -19.9 || z > 39.9) return true;
    for (const b of this.solids) if (x + R > b.x0 && x - R < b.x1 && z + R > b.z0 && z - R < b.z1) return true;
    return false;
  }
  update(dt) {
    this.t += dt;
    this.refresh();
    const p = this.pose, k = this.keys;
    if (this.active) {
      const turn = (k.has('arrowleft') ? -1 : 0) + (k.has('arrowright') ? 1 : 0);
      p.yaw += turn * 2.2 * dt;
      if (k.has('pageup')) p.pitch = clamp(p.pitch + dt, -0.56, 0.56);
      if (k.has('pagedown')) p.pitch = clamp(p.pitch - dt, -0.56, 0.56);
      let f = (k.has('w') || k.has('arrowup') ? 1 : 0) - (k.has('s') || k.has('arrowdown') ? 1 : 0) + this.axis.z;
      let r = (k.has('d') ? 1 : 0) - (k.has('a') ? 1 : 0) + this.axis.x;
      let mx = 0, mz = 0;
      const sin = Math.sin(p.yaw), cos = Math.cos(p.yaw);
      if (f || r) { mx = sin * f + cos * r; mz = cos * f - sin * r; }
      else if (this.path.length) {
        const tgt = this.path[0], dx = tgt.x - p.x, dz = tgt.z - p.z, dist = Math.hypot(dx, dz);
        if (dist < 0.25) {
          this.path.shift();
          if (!this.path.length && this.pathStation) { const st = this.pathStation; this.pathStation = null; this.faceTo(st.x, st.z); this.game.onUse(st); }
        } else {
          mx = dx / dist; mz = dz / dist;
          const want = Math.atan2(dx, dz), diff = Math.atan2(Math.sin(want - p.yaw), Math.cos(want - p.yaw));
          p.yaw += diff * Math.min(1, dt * 6);
        }
      }
      const len = Math.hypot(mx, mz);
      this.moving = len > 0.01;
      if (this.moving) {
        const sp = (k.has('shift') ? 6.4 : 4.2) * dt / Math.max(1, len);
        const ox = p.x, oz = p.z;
        if (!this.collide(p.x + mx * sp, p.z)) p.x += mx * sp;
        if (!this.collide(p.x, p.z + mz * sp)) p.z += mz * sp;
        if (this.path.length && Math.hypot(p.x - ox, p.z - oz) < sp * 0.15) {
          this.stuck += dt;
          if (this.stuck > 0.6) { this.path = []; const st = this.pathStation; this.pathStation = null; if (st && Math.hypot(st.x - p.x, st.z - p.z) < st.reach + 1) this.game.onUse(st); }
        } else this.stuck = 0;
      }
    }
    const zone = districtAt(p.x, p.z).id;
    if (zone !== this.zone) { this.zone = zone; this.game.onEnter(zone); }
    // Focus: what the crosshair points at, else the nearest station in reach.
    let focus = null;
    const aim = this.pick(0, 0);
    if (aim && Math.hypot(aim.x - p.x, aim.z - p.z) < 14) focus = aim;
    if (!focus || Math.hypot(focus.x - p.x, focus.z - p.z) > focus.reach + 0.6) {
      let best = null, bd = 1e9;
      for (const st of this.stations()) { const d = Math.hypot(st.ax - p.x, st.az - p.z); if (d < st.reach && d < bd) { bd = d; best = st; } }
      if (best) focus = best;
    }
    const near = focus ? Math.hypot(focus.x - p.x, focus.z - p.z) < focus.reach + 0.6 : false;
    const key = focus ? focus.kind + focus.bay + focus.id + near : '';
    if (key !== this.focusKey) { this.focusKey = key; this.game.onHint(focus, near); }
    this.focus = focus;
  }
  faceTo(x, z) { this.pose.yaw = Math.atan2(x - this.pose.x, z - this.pose.z); }
  flash(ch, ms = 380) { this.flashCh = ch; this.flashUntil = performance.now() + ms; }

  // ---------- render ----------
  resize() {
    const r = this.root.getBoundingClientRect();
    if (!r.width || !r.height) return;
    this.renderer.setSize(r.width, r.height, false);
    this.camera.aspect = r.width / r.height;
    this.camera.updateProjectionMatrix();
  }
  render(now) {
    const s = this.s, p = this.pose, cam = this.camera;
    const bob = this.moving ? Math.sin(this.t * 9) * 0.035 : 0;
    cam.position.set(p.x, EYE + bob, -p.z);
    cam.rotation.set(p.pitch, -p.yaw, 0);
    this.hand.position.y = -0.27 + bob * 0.4;
    this.carryBox.visible = s.carrying !== null;
    this.hand.visible = s.carrying === null;
    // printers
    (this.bays || []).forEach((b, i) => {
      const m = s.machines[i]; if (!m) return;
      const o = m.job ? s.orders.find(o => o.id === m.job.id) : null;
      const ready = s.orders.find(o => o.bay === i && o.status === 'Ready' && s.carrying !== o.id);
      if (o) {
        const pr = progress(m.job, now);
        b.print.visible = pr > 0.02;
        b.print.scale.y = 0.55 * pr; b.print.position.y = 1.02 + b.print.scale.y / 2;
        b.print.material = this.mat(product(o).hue);
        b.head.position.x = b.x + 0.6 + 0.1 + Math.sin(this.t * 6 + i) * 0.35;
        b.head.position.y = 1.5 + 0.15 + 0.55 * pr;
      } else b.print.visible = false;
      b.light.material.emissive.set(ready ? '#ff9b2f' : m.job ? (Math.sin(this.t * 6) > 0 ? '#2fe08a' : '#0f6a3c') : '#000000');
      b.box.visible = !!ready;
      if (ready) { b.box.position.y = 2.45 + Math.abs(Math.sin(this.t * 3)) * 0.2; b.box.rotation.y = this.t; }
    });
    for (const m of this.relicMeshes || []) { m.rotation.y = this.t * 1.5; m.position.y = 0.2 + Math.sin(this.t * 2) * 0.05; }
    // boss + relays
    const won = s.district.bossWon;
    for (const e of this.bossEyes) e.material = this.mat(won ? '#5fd48f' : '#ff6b7a', won ? '#2f9a5a' : (Math.sin(this.t * 3) > 0 ? '#ff3b5a' : '#a01f35'));
    this.boss.position.y = Math.sin(this.t * 1.2) * 0.08;
    const fl = performance.now() < this.flashUntil ? this.flashCh : -1;
    this.relays.forEach((r, i) => { r.material.emissiveIntensity = fl === i ? 1.6 : 0.15; r.scale.y = fl === i ? 0.8 : 0.5; });
    this.renderer.render(this.scene, cam);
    this.drawTags(now);
  }
  drawTags(now) {
    const s = this.s, out = [], v = new THREE.Vector3(), w = this.root.clientWidth, h = this.root.clientHeight;
    const push = (x, y, z, text, cls = '') => {
      v.set(x, y, -z).project(this.camera);
      if (v.z > 1 || Math.abs(v.x) > 1.1 || Math.abs(v.y) > 1.1) return;
      const dist = Math.hypot(x - this.pose.x, z - this.pose.z); if (dist > (w < 600 ? 9 : 22)) return;
      out.push(`<span class="fp-tag ${cls}" style="transform:translate(${((v.x + 1) / 2 * w).toFixed(0)}px,${((1 - v.y) / 2 * h).toFixed(0)}px) translate(-50%,-100%)">${text}</span>`);
    };
    s.machines.forEach((m, i) => {
      const [x, z] = FP_BAYS[i], name = PRINTERS[m.type].name;
      const ready = s.orders.find(o => o.bay === i && o.status === 'Ready' && s.carrying !== o.id);
      if (ready) push(x, 3.2, z, 'Ready · Bay ' + String(i + 1).padStart(2, '0'), 'ready');
      else if (m.job) push(x, 2.7, z, `${name} · ${Math.max(0, Math.ceil((m.job.endAt - now) / 1000))}s<i style="width:${(progress(m.job, now) * 100).toFixed(0)}%"></i>`, 'busy');
      else push(x, 2.4, z, name);
    });
    push(0, 10, 32.6, 'Chief Pontiac.EXE', s.district.bossWon ? 'ok' : 'boss');
    if (!s.district.patterns.includes('market')) push(-17, 2.4, 14.1, 'Scan blueprints', 'scan');
    if (!s.district.patterns.includes('garage')) push(17, 2.4, 14.1, 'Scan blueprints', 'scan');
    if (s.carrying !== null) push(8.9, 2.2, -18.4, 'Drop box here · +10%', 'ready');
    const html = out.join('');
    if (html !== this.tagsHTML) { this.tagsEl.innerHTML = html; this.tagsHTML = html; }
  }
}
