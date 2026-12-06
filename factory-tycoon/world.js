// Isometric factory floor drawn on a <canvas>. Everything is procedural
// voxel-style boxes, so the game has no image assets to load.
import { PRINTERS, capacity, costOf, progress, product, money } from './model.js';

const TW = 64, TH = 32, ZH = 30;          // tile width/height and one unit of height, in px
const BASE = { w: 11, d: 9 }, ANNEX = { w: 14, d: 11.5 }, LOFT = { w: 14, d: 14.2 };

export const BAY_SLOTS = [
  [5.0, 1.4], [7.2, 1.4], [9.3, 1.4], [5.0, 3.9], [7.2, 3.9], [9.3, 3.9],
  [11.8, 1.4], [11.8, 3.9], [11.8, 6.4], [11.8, 8.9], [9.2, 9.7], [6.8, 9.7],
  // The Loft (drawn as an extra strip of floor in this overview)
  [0.6, 12.3], [2.8, 12.3], [5.0, 12.3], [7.2, 12.3], [9.4, 12.3], [11.6, 12.3],
];
const DESK = { x: 0.7, y: 2.6, w: 1.7, d: 1.0 };
const SHELF = { x: 1.6, y: 0.25, w: 2.2, d: 0.7 };
const BELT = { x: 2.2, y: 7.0, w: 3.8, d: 0.9 };
const PALLETS = [{ x: 7.6, y: 6.6 }, { x: 9.0, y: 6.4 }];

const shade = (hex, f) => {
  const n = parseInt(hex.slice(1), 16);
  const ch = s => Math.max(0, Math.min(255, Math.round(((n >> s) & 255) * f)));
  return `rgb(${ch(16)},${ch(8)},${ch(0)})`;
};
// Deterministic pseudo-random for the skyline.
const rand = seed => () => ((seed = (seed * 16807) % 2147483647) - 1) / 2147483646;

export class FactoryFloor {
  constructor(canvas, game) {
    this.canvas = canvas;
    this.ctx = canvas.getContext('2d');
    this.game = game;                       // { state, onUse(station), onHint(text) }
    this.zoomed = false;
    this.keys = new Set();
    this.target = null;                     // {x,y,station}
    this.stick = null;
    this.t = 0;
    this.near = null;
    this.particles = [];
    this.walkPhase = 0;
    this.moving = false;
    this.skyline = this.makeSkyline();
    this.resize();
    new ResizeObserver(() => this.resize()).observe(canvas.parentElement);
    canvas.addEventListener('pointerdown', e => this.onPointer(e));
    addEventListener('keydown', e => this.onKey(e, true));
    addEventListener('keyup', e => this.onKey(e, false));
    addEventListener('blur', () => this.keys.clear());
  }

  get s() { return this.game.state; }
  get size() { return this.s.loft ? LOFT : this.s.expanded ? ANNEX : BASE; }

  makeSkyline() {
    const r = rand(7), out = [];
    let x = -0.05;
    while (x < 1.05) {
      const w = 0.025 + r() * 0.05;
      out.push({ x, w, h: 0.05 + r() * 0.16, lit: Math.floor(r() * 6) });
      x += w + r() * 0.01;
    }
    return out;
  }

  resize() {
    const box = this.canvas.parentElement.getBoundingClientRect();
    const dpr = Math.min(2, devicePixelRatio || 1);
    this.dpr = dpr;
    this.cw = Math.max(320, box.width);
    this.ch = Math.max(240, box.height);
    this.canvas.width = Math.round(this.cw * dpr);
    this.canvas.height = Math.round(this.ch * dpr);
  }

  // ---------- projection ----------
  camera() {
    const { w, d } = this.size;
    // Bounds of the floor in un-scaled iso space (include wall height).
    const minX = -d * TW / 2 - 40, maxX = w * TW / 2 + 40;
    const minY = -3.6 * ZH - 30, maxY = (w + d) * TH / 2 + 30;
    const small = this.cw < 600, topPad = small ? 120 : 70, botPad = small ? 70 : 90;
    let scale = Math.min(this.cw / (maxX - minX), (this.ch - topPad - botPad) / (maxY - minY));
    let ox = this.cw / 2 - ((minX + maxX) / 2) * scale;
    let oy = topPad + (this.ch - topPad - botPad) / 2 - ((minY + maxY) / 2) * scale;
    if (this.zoomed) {
      const p = this.s.player, z = 1.6;
      const px = (p.x - p.y) * TW / 2, py = (p.x + p.y) * TH / 2;
      scale *= z;
      ox = this.cw / 2 - px * scale;
      oy = this.ch / 2 + 20 - py * scale;
    }
    return { scale, ox, oy };
  }
  iso(x, y, z = 0) { return [(x - y) * TW / 2, (x + y) * TH / 2 - z * ZH]; }
  toScreen(x, y, z = 0) {
    const [ix, iy] = this.iso(x, y, z), c = this.cam;
    return [ix * c.scale + c.ox, iy * c.scale + c.oy];
  }
  toTile(sx, sy) {
    const c = this.cam, ix = (sx - c.ox) / c.scale, iy = (sy - c.oy) / c.scale;
    const a = ix / (TW / 2), b = iy / (TH / 2);
    return { x: (a + b) / 2, y: (b - a) / 2 };
  }

  // ---------- drawing primitives (in iso space; ctx already scaled) ----------
  poly(pts, fill, stroke) {
    const c = this.ctx;
    c.beginPath();
    pts.forEach(([x, y, z], i) => { const [a, b] = this.iso(x, y, z); i ? c.lineTo(a, b) : c.moveTo(a, b); });
    c.closePath();
    c.fillStyle = fill; c.fill();
    if (stroke) { c.strokeStyle = stroke; c.lineWidth = 1; c.stroke(); }
  }
  box(x, y, z, w, d, h, color, opts = {}) {
    const top = opts.top || shade(color, 1.08), left = shade(color, 0.78), right = shade(color, 0.6);
    const edge = opts.edge ?? 'rgba(20,26,40,.35)';
    this.poly([[x, y + d, z], [x + w, y + d, z], [x + w, y + d, z + h], [x, y + d, z + h]], left, edge);
    this.poly([[x + w, y, z], [x + w, y + d, z], [x + w, y + d, z + h], [x + w, y, z + h]], right, edge);
    this.poly([[x, y, z + h], [x + w, y, z + h], [x + w, y + d, z + h], [x, y + d, z + h]], top, edge);
  }
  // Draw text/graphics on a face. axis 'x' = face along x at constant y, 'y' = along y at constant x.
  onFace(x, y, z, axis, draw) {
    const c = this.ctx;
    c.save();
    const [ox, oy] = this.iso(x, y, z);
    if (axis === 'x') c.transform(TW / 2, TH / 2, 0, -ZH, ox, oy);
    else c.transform(-TW / 2, TH / 2, 0, -ZH, ox, oy);
    draw(c);
    c.restore();
  }
  onTop(x, y, z, draw) {
    const c = this.ctx;
    c.save();
    const [ox, oy] = this.iso(x, y, z);
    c.transform(TW / 2, TH / 2, -TW / 2, TH / 2, ox, oy);
    draw(c);
    c.restore();
  }

  // ---------- input ----------
  onKey(e, down) {
    if (this.s.district?.view === 'first' || e.target.closest?.('input,textarea,select') || document.querySelector('.modal.open')) return;
    const k = e.key.toLowerCase();
    if (['w', 'a', 's', 'd', 'arrowup', 'arrowdown', 'arrowleft', 'arrowright'].includes(k)) {
      down ? this.keys.add(k) : this.keys.delete(k);
      if (down) this.target = null;
      if (k.startsWith('arrow')) e.preventDefault();
    }
    if (down && k === 'e' && !e.repeat && this.near) this.game.onUse(this.near);
  }
  onPointer(e) {
    if (this.s.district?.view === 'first') return;
    const r = this.canvas.getBoundingClientRect();
    const sx = e.clientX - r.left, sy = e.clientY - r.top;
    const hit = this.stationAt(sx, sy);
    if (hit) {
      const d = Math.hypot(hit.ax - this.s.player.x, hit.ay - this.s.player.y);
      if (d < 0.35 || Math.hypot(hit.x - this.s.player.x, hit.y - this.s.player.y) < 1.5) { this.game.onUse(hit); this.target = null; }
      else this.target = { x: hit.ax, y: hit.ay, station: hit };
      return;
    }
    const t = this.toTile(sx, sy), { w, d } = this.size;
    if (t.x < -0.5 || t.y < -0.5 || t.x > w + 0.5 || t.y > d + 0.5) return;
    this.target = { x: Math.max(0.3, Math.min(w - 0.3, t.x)), y: Math.max(0.3, Math.min(d - 0.3, t.y)) };
    this.ripple(this.target.x, this.target.y);
  }
  setStick(dx, dy) { this.stick = dx || dy ? { dx, dy } : null; if (this.stick) this.target = null; }
  ripple(x, y) { this.particles.push({ kind: 'ring', x, y, life: 0.6, max: 0.6 }); }
  burst(x, y, color = '#7cf0a6', text = '') {
    for (let i = 0; i < 14; i++) {
      const a = Math.random() * Math.PI * 2, v = 1 + Math.random() * 2;
      this.particles.push({ kind: 'spark', x, y, z: 1.2, vx: Math.cos(a) * v * 0.6, vy: Math.sin(a) * v * 0.6, vz: 2 + Math.random() * 2, life: 0.9, max: 0.9, color });
    }
    if (text) this.particles.push({ kind: 'text', x, y, z: 2, life: 1.6, max: 1.6, text, color });
  }

  // ---------- stations ----------
  stations() {
    const s = this.s, out = [];
    out.push({ kind: 'desk', x: DESK.x + DESK.w / 2, y: DESK.y + DESK.d / 2, ax: DESK.x + DESK.w / 2 + 0.2, ay: DESK.y + DESK.d + 0.55, label: 'Dispatch desk' });
    out.push({ kind: 'shelf', x: SHELF.x + SHELF.w / 2, y: SHELF.y + 0.4, ax: SHELF.x + SHELF.w / 2, ay: SHELF.y + SHELF.d + 0.6, label: 'Filament rack' });
    out.push({ kind: 'belt', x: BELT.x + BELT.w / 2, y: BELT.y + BELT.d / 2, ax: BELT.x + BELT.w + 0.9, ay: BELT.y + BELT.d / 2, label: 'Shipping belt' });
    s.machines.forEach((m, i) => {
      const [x, y] = BAY_SLOTS[i];
      out.push({ kind: 'bay', bay: i, x: x + 0.65, y: y + 0.55, ax: x + 0.65, ay: y + 1.65, label: `Bay ${String(i + 1).padStart(2, '0')}` });
    });
    if (s.machines.length < capacity(s)) {
      const [x, y] = BAY_SLOTS[s.machines.length];
      out.push({ kind: 'pad', x: x + 0.65, y: y + 0.55, ax: x + 0.65, ay: y + 1.65, label: 'Build pad' });
    }
    return out;
  }
  stationAt(sx, sy) {
    let best = null, bd = 1e9;
    for (const st of this.stations()) {
      const [px, py] = this.toScreen(st.x, st.y, st.kind === 'pad' ? 0 : 0.8);
      const d = Math.hypot(px - sx, py - sy);
      const r = (st.kind === 'pad' ? 34 : 44) * this.cam.scale;
      if (d < r && d < bd) { bd = d; best = st; }
    }
    return best;
  }
  obstacles() {
    const o = [DESK, SHELF, BELT, ...PALLETS.map(p => ({ x: p.x, y: p.y, w: 1.1, d: 1.1 }))];
    this.s.machines.forEach((m, i) => { const [x, y] = BAY_SLOTS[i]; o.push({ x, y, w: 1.3, d: 1.1 }); });
    return o;
  }

  // ---------- simulation ----------
  update(dt) {
    this.t += dt;
    const p = this.s.player, { w, d } = this.size;
    let mx = 0, my = 0;
    const k = this.keys;
    // Screen-relative WASD: up = toward top of screen (-x,-y in tile space).
    const up = k.has('w') || k.has('arrowup'), dn = k.has('s') || k.has('arrowdown');
    const lf = k.has('a') || k.has('arrowleft'), rt = k.has('d') || k.has('arrowright');
    if (up) { mx -= 1; my -= 1; } if (dn) { mx += 1; my += 1; }
    if (lf) { mx -= 1; my += 1; } if (rt) { mx += 1; my -= 1; }
    if (this.stick) { mx += this.stick.dx + this.stick.dy; my += this.stick.dy - this.stick.dx; }
    if (!mx && !my && this.target) {
      const dx = this.target.x - p.x, dy = this.target.y - p.y, dist = Math.hypot(dx, dy);
      if (dist < 0.12) {
        const st = this.target.station; this.target = null;
        if (st) this.game.onUse(st);
      } else { mx = dx / dist; my = dy / dist; }
    }
    const len = Math.hypot(mx, my);
    this.moving = len > 0.01;
    if (this.moving) {
      const speed = 3.6 * dt;
      mx = (mx / len) * speed; my = (my / len) * speed;
      const before = { x: p.x, y: p.y };
      this.tryMove(p, mx, 0); this.tryMove(p, 0, my);
      p.x = Math.max(0.3, Math.min(w - 0.3, p.x)); p.y = Math.max(0.3, Math.min(d - 0.3, p.y));
      if (this.target && Math.hypot(p.x - before.x, p.y - before.y) < speed * 0.2) {
        this.stuck = (this.stuck || 0) + dt;
        if (this.stuck > 0.4) { const st = this.target.station; this.target = null; this.stuck = 0; if (st && Math.hypot(st.x - p.x, st.y - p.y) < 2) this.game.onUse(st); }
      } else this.stuck = 0;
      this.walkPhase += dt * 10;
      this.facing = mx - my;
    }
    // Nearest usable station.
    let near = null, nd = 1.6;
    for (const st of this.stations()) {
      const dd = Math.hypot(st.ax - p.x, st.ay - p.y) * 0.6 + Math.hypot(st.x - p.x, st.y - p.y) * 0.4;
      if (dd < nd) { nd = dd; near = st; }
    }
    const changed = (near?.kind + near?.bay) !== (this.near?.kind + this.near?.bay);
    this.near = near;
    if (changed) this.game.onHint(near);
    for (const q of this.particles) {
      q.life -= dt;
      if (q.kind === 'spark') { q.x += q.vx * dt; q.y += q.vy * dt; q.z += q.vz * dt; q.vz -= 9 * dt; }
      if (q.kind === 'text') q.z += dt * 0.8;
    }
    this.particles = this.particles.filter(q => q.life > 0);
  }
  tryMove(p, dx, dy) {
    const nx = p.x + dx, ny = p.y + dy, r = 0.22;
    for (const o of this.obstacles()) {
      if (nx + r > o.x && nx - r < o.x + o.w && ny + r > o.y && ny - r < o.y + o.d) return;
    }
    p.x = nx; p.y = ny;
  }

  // ---------- render ----------
  render(now) {
    const c = this.ctx, s = this.s;
    this.cam = this.camera();
    c.setTransform(this.dpr, 0, 0, this.dpr, 0, 0);
    this.drawSky();
    c.save();
    c.translate(this.cam.ox, this.cam.oy);
    c.scale(this.cam.scale, this.cam.scale);
    this.drawGround();
    this.drawWalls();
    // Depth-sorted dynamic + static objects.
    const items = [];
    const add = (x, y, fn) => items.push({ k: x + y, fn });
    add(DESK.x + DESK.w, DESK.y + DESK.d, () => this.drawDesk());
    add(SHELF.x + SHELF.w, SHELF.y + SHELF.d, () => this.drawShelf());
    add(BELT.x + BELT.w * 0.5, BELT.y + BELT.d, () => this.drawBelt());
    PALLETS.forEach((p, i) => add(p.x + 1.1, p.y + 1.1, () => this.drawPallet(p, i)));
    add(9.6, 8.3, () => this.drawForklift(9.0, 7.9));
    s.machines.forEach((m, i) => { const [x, y] = BAY_SLOTS[i]; add(x + 1.3, y + 1.1, () => this.drawPrinter(m, i, x, y, now)); });
    for (let i = 0; i < s.staff; i++) {
      const sx = 1.0 + i * 0.7 + Math.sin(this.t * 0.6 + i * 2) * 0.25, sy = 4.6 + Math.cos(this.t * 0.5 + i) * 0.2;
      add(sx, sy, () => this.drawWorker(sx, sy, '#3fc4ad', Math.sin(this.t * 5 + i) * 0.3, false));
    }
    const p = s.player;
    add(p.x + 0.01, p.y + 0.01, () => this.drawWorker(p.x, p.y, '#ff8f3a', this.moving ? this.walkPhase : 0, true));
    items.sort((a, b) => a.k - b.k).forEach(i => i.fn());
    this.drawLabels(now);
    this.drawParticles();
    c.restore();
  }

  drawSky() {
    const c = this.ctx, w = this.cw, h = this.ch;
    const g = c.createLinearGradient(0, 0, 0, h);
    g.addColorStop(0, '#26304a'); g.addColorStop(0.32, '#56567a'); g.addColorStop(0.5, '#c08b8f'); g.addColorStop(0.62, '#6c7590'); g.addColorStop(1, '#4b5872');
    c.fillStyle = g; c.fillRect(0, 0, w, h);
    const horizon = h * 0.52;
    for (const b of this.skyline) {
      const bx = b.x * w, bw = b.w * w, bh = b.h * h;
      c.fillStyle = '#58637f'; c.fillRect(bx, horizon - bh, bw, bh + 4);
      c.fillStyle = 'rgba(255,214,150,.35)';
      for (let i = 0; i < b.lit; i++) c.fillRect(bx + 4 + (i * 9) % Math.max(6, bw - 8), horizon - bh + 8 + Math.floor(i / 2) * 12, 3, 4);
    }
    c.fillStyle = '#4a5670'; c.fillRect(0, horizon, w, h - horizon);
    // Road stripes
    c.strokeStyle = 'rgba(255,255,255,.06)'; c.lineWidth = 2;
    for (let i = -10; i < 30; i++) { c.beginPath(); c.moveTo(i * 80, h); c.lineTo(i * 80 + h * 1.2, horizon); c.stroke(); }
  }

  drawGround() {
    const { w, d } = this.size;
    // Sidewalk / grass rim, slab and floor.
    this.box(-0.9, -0.9, -0.55, w + 1.8, d + 1.8, 0.25, '#7d9a86', { top: '#93ae96' });
    this.box(-0.55, -0.55, -0.3, w + 1.1, d + 1.1, 0.3, '#8f979a', { top: '#a3aaa9' });
    this.poly([[0, 0, 0], [w, 0, 0], [w, d, 0], [0, d, 0]], '#8c9493', 'rgba(0,0,0,.15)');
    // Floor tiles
    const c = this.ctx;
    this.onTop(0, 0, 0, c => {
      c.strokeStyle = 'rgba(255,255,255,.05)'; c.lineWidth = 0.02;
      for (let i = 1; i < w; i++) { c.beginPath(); c.moveTo(i, 0); c.lineTo(i, d); c.stroke(); }
      for (let j = 1; j < d; j++) { c.beginPath(); c.moveTo(0, j); c.lineTo(w, j); c.stroke(); }
      // Walkway markings
      c.strokeStyle = 'rgba(245,240,220,.55)'; c.lineWidth = 0.06; c.setLineDash([0.35, 0.25]);
      c.beginPath(); c.moveTo(0.3, 6.1); c.lineTo(w - 0.3, 6.1); c.stroke();
      c.beginPath(); c.moveTo(3.6, 0.6); c.lineTo(3.6, 6.1); c.stroke();
      c.setLineDash([]);
      // Hazard edge by the belt
      c.fillStyle = 'rgba(240,190,60,.65)';
      for (let i = 0; i < 9; i++) c.fillRect(BELT.x - 0.2 + i * 0.45, BELT.y + BELT.d + 0.15, 0.22, 0.12);
      // Bay outlines
      c.strokeStyle = 'rgba(255,255,255,.18)'; c.lineWidth = 0.04;
      BAY_SLOTS.slice(0, capacity(this.s)).forEach(([x, y]) => c.strokeRect(x - 0.2, y - 0.2, 1.7, 1.5));
    });
    if (this.s.expanded) {
      this.onTop(0, 0, 0.001, c => {
        c.fillStyle = 'rgba(120,220,200,.06)'; c.fillRect(10.8, 0, w - 10.8, Math.min(d, 11.5)); c.fillRect(0, 9, 10.8, Math.min(d, 11.5) - 9);
        if (this.s.loft) { c.fillStyle = 'rgba(188,156,252,.12)'; c.fillRect(0, 11.6, w, d - 11.6); }
      });
    }
    // Bollards along the front edge
    for (let i = 1; i < w; i += 1.6) this.box(i, d + 0.15, 0, 0.18, 0.18, 0.4, '#e2a23a');
    void c;
  }

  drawWalls() {
    const { w, d } = this.size, H = 3;
    const brick = '#8f5546';
    this.box(0, -0.35, 0, w, 0.35, H, brick, { top: '#6f7d84' });
    this.box(-0.35, -0.35, 0, 0.35, d + 0.35, H, brick, { top: '#6f7d84' });
    // Windows on back wall (face y=0 along x) and left wall (face x=0 along y)
    const win = (c, n, len, skip = []) => {
      for (let i = 0; i < n; i++) {
        const x0 = 0.5 + i * (len - 1) / n;
        if (skip.includes(i)) continue;
        c.fillStyle = '#2e3d4b'; c.fillRect(x0, 1.0, (len - 1) / n - 0.3, 1.4);
        const g = c.createLinearGradient(x0, 2.4, x0, 1.0);
        g.addColorStop(0, '#7fb6c8'); g.addColorStop(1, '#bfe2e6');
        c.fillStyle = g; c.fillRect(x0 + 0.06, 1.06, (len - 1) / n - 0.42, 1.28);
        c.fillStyle = '#2e3d4b';
        c.fillRect(x0 + ((len - 1) / n - 0.3) / 2 - 0.02, 1.0, 0.04, 1.4);
        c.fillRect(x0, 1.68, (len - 1) / n - 0.3, 0.04);
      }
      // brick courses
      c.strokeStyle = 'rgba(0,0,0,.08)'; c.lineWidth = 0.02;
      for (let z = 0.25; z < 3; z += 0.25) { c.beginPath(); c.moveTo(0, z); c.lineTo(len, z); c.stroke(); }
      // pillars
      c.fillStyle = 'rgba(40,50,60,.45)';
      for (let x = 0; x <= len; x += len / n) c.fillRect(x - 0.05, 0, 0.1, 3);
    };
    this.onFace(0, 0, 0, 'x', c => win(c, Math.round(w / 2.2), w, [Math.round(w / 2.2) - 1]));
    this.onFace(0, 0, 0, 'y', c => win(c, Math.round(d / 2.4), d));
    // Garage door on back wall right end
    this.onFace(w - 2.4, 0, 0, 'x', c => {
      c.fillStyle = '#5c6a74'; c.fillRect(0, 0, 1.9, 2.3);
      c.fillStyle = 'rgba(0,0,0,.18)';
      for (let z = 0.12; z < 2.3; z += 0.18) c.fillRect(0, z, 1.9, 0.04);
      c.fillStyle = '#e0a33a'; c.fillRect(-0.12, 0, 0.1, 2.3); c.fillRect(1.92, 0, 0.1, 2.3);
    });
    // Chimneys + sign
    this.box(3.6, -0.9, H, 0.7, 0.6, 1.0, '#8c4f40');
    this.box(4.5, -0.85, H, 0.55, 0.5, 0.7, '#8c4f40');
    this.box(4.1, -0.45, H - 0.1, 4.6, 0.12, 0.95, '#1d2a36');
    this.onFace(4.1, -0.33, H - 0.1, 'x', c => {
      c.save(); c.scale(0.01, -0.01);
      c.fillStyle = '#f5e7cf'; c.font = '800 62px Inter, system-ui, sans-serif';
      c.textBaseline = 'middle'; c.fillText('WOOGZMADEIT', 22, -47, 420);
      c.restore();
      c.fillStyle = '#ffb05c'; c.fillRect(0, 0.88, 4.6, 0.05);
    });
    // Smoke
    for (let i = 0; i < 4; i++) {
      const ph = (this.t * 0.25 + i / 4) % 1;
      const [sx, sy] = this.iso(3.95 + ph * 0.6, -0.6, H + 1.1 + ph * 1.8);
      this.ctx.fillStyle = `rgba(210,215,225,${0.35 * (1 - ph)})`;
      this.ctx.beginPath(); this.ctx.arc(sx, sy, 6 + ph * 12, 0, Math.PI * 2); this.ctx.fill();
    }
  }

  drawDesk() {
    const { x, y, w, d } = DESK;
    this.box(x, y, 0, w, d, 0.75, '#3f6b77', { top: '#5d8c96' });
    this.box(x + 0.3, y + 0.15, 0.75, 0.7, 0.5, 0.06, '#2a3640');
    this.box(x + 0.4, y + 0.2, 0.81, 0.1, 0.1, 0.3, '#2a3640');
    this.box(x + 0.25, y + 0.1, 1.05, 0.8, 0.15, 0.55, '#253039');
    this.onFace(x + 0.25, y + 0.25, 1.05, 'x', c => {
      const blink = Math.sin(this.t * 3) > 0;
      c.fillStyle = '#58e3c8'; c.fillRect(0.06, 0.06, 0.68, 0.43);
      c.fillStyle = '#1b4a4a';
      for (let i = 0; i < 3; i++) c.fillRect(0.12, 0.36 - i * 0.1, 0.3 + (i % 2) * 0.2, 0.04);
      if (blink) { c.fillStyle = '#fff'; c.fillRect(0.6, 0.12, 0.06, 0.06); }
    });
    this.box(x + 1.2, y + 0.3, 0.75, 0.3, 0.25, 0.12, '#e7e1cf');
    this.box(x + w - 0.1, y + 0.3, 0, 0.45, 0.5, 0.95, '#4b5761');
  }
  drawShelf() {
    const { x, y, w, d } = SHELF;
    const posts = '#3b4652';
    for (const [px, py] of [[x, y], [x + w - 0.1, y], [x, y + d - 0.1], [x + w - 0.1, y + d - 0.1]]) this.box(px, py, 0, 0.1, 0.1, 2.1, posts);
    const spools = ['#ff9b54', '#6ee0c8', '#b7a1ff', '#ffd166', '#ed93c9', '#84ddf6'];
    const stock = Math.min(1, this.s.material / 5000);
    for (let lv = 0; lv < 3; lv++) {
      const z = 0.25 + lv * 0.7;
      this.box(x, y, z, w, d, 0.06, '#5a6772');
      const n = Math.max(lv === 0 ? 1 : 0, Math.round(5 * Math.min(1, stock * 3 - lv)));
      for (let i = 0; i < n; i++) this.box(x + 0.12 + i * 0.4, y + 0.15, z + 0.06, 0.32, 0.4, 0.38, spools[(i + lv * 2) % spools.length]);
    }
  }
  drawBelt() {
    const { x, y, w, d } = BELT;
    this.box(x, y, 0, w, d, 0.45, '#2e3a44');
    this.onTop(x, y, 0.451, c => {
      c.fillStyle = '#1f272e'; c.fillRect(0.05, 0.08, w - 0.1, d - 0.16);
      c.fillStyle = 'rgba(255,255,255,.12)';
      const off = (this.t * 0.8) % 0.4;
      for (let i = -1; i < w / 0.4; i++) c.fillRect(0.05 + i * 0.4 + off, 0.08, 0.06, d - 0.16);
    });
    this.box(x + w, y - 0.1, 0, 0.5, d + 0.2, 0.9, '#e0a33a');
    this.box(x - 0.35, y - 0.05, 0, 0.35, d + 0.1, 0.65, '#3b4652');
    // A box riding the belt for flavour when something was just shipped
    if (this.beltBox && this.beltBox.until > this.t) {
      const k = 1 - (this.beltBox.until - this.t) / 1.6;
      this.box(x + 0.2 + k * (w - 0.6), y + 0.2, 0.45, 0.5, 0.5, 0.4, '#c98d53');
    }
  }
  shipAnim() { this.beltBox = { until: this.t + 1.6 }; }
  drawPallet(p, i) {
    this.box(p.x, p.y, 0, 1.1, 1.1, 0.15, '#9a6f45');
    const stacks = i === 0 ? [[0.1, 0.1, 0], [0.55, 0.1, 0], [0.1, 0.55, 0], [0.3, 0.3, 0.42]] : [[0.15, 0.15, 0], [0.15, 0.15, 0.42]];
    for (const [dx, dy, z] of stacks) {
      this.box(p.x + dx, p.y + dy, 0.15 + z, 0.45, 0.45, 0.42, '#c98d53');
      this.onTop(p.x + dx, p.y + dy, 0.15 + z + 0.42, c => { c.fillStyle = 'rgba(80,50,20,.35)'; c.fillRect(0.2, 0, 0.05, 0.45); });
    }
  }
  drawForklift(x, y) {
    this.box(x, y, 0.1, 1.0, 0.7, 0.45, '#f0a830');
    this.box(x + 0.15, y + 0.1, 0.55, 0.5, 0.5, 0.5, '#2b333a');
    this.box(x + 0.1, y + 0.05, 1.05, 0.6, 0.6, 0.06, '#f0a830');
    this.box(x - 0.2, y + 0.1, 0, 0.08, 0.5, 1.3, '#3b4652');
    this.box(x - 0.5, y + 0.15, 0.05, 0.4, 0.4, 0.04, '#3b4652');
    for (const [dx, dy] of [[0.1, 0.62], [0.75, 0.62]]) this.box(x + dx, y + dy, 0, 0.22, 0.12, 0.22, '#1b2026');
  }

  drawPrinter(m, i, x, y, now) {
    const info = PRINTERS[m.type], s = this.s;
    const job = m.job, o = job ? s.orders.find(o => o.id === job.id) : null;
    const ready = s.orders.find(o => o.bay === i && o.status === 'Ready' && s.carrying !== o.id);
    // Table
    this.box(x, y, 0, 1.3, 1.1, 0.55, '#5b6b78', { top: '#7b8b96' });
    const bx = x + 0.15, by = y + 0.1, z = 0.55;
    const accent = info.color;
    if (m.type === 'a1') {
      this.box(bx, by + 0.05, z, 1.0, 0.8, 0.12, '#2b3138');
      this.box(bx + 0.15, by + 0.15, z + 0.12, 0.7, 0.6, 0.03, '#3d4650');
      this.drawPrint(o, job, bx + 0.25, by + 0.25, z + 0.15, now);
      this.box(bx + 0.88, by + 0.1, z, 0.1, 0.12, 0.95, '#d9dde0');
      const hz = z + 0.35 + 0.45 * (job ? 0.5 + 0.5 * Math.sin(this.t * 1.3) : 0.6);
      const hx = job ? 0.25 + 0.3 * (0.5 + 0.5 * Math.sin(this.t * 5)) : 0.4;
      this.box(bx + 0.05, by + 0.1, hz, 0.9, 0.1, 0.08, '#d9dde0');
      this.box(bx + hx, by + 0.04, hz - 0.08, 0.2, 0.2, 0.25, accent);
      this.box(bx + 0.85, by + 0.55, z + 0.12, 0.15, 0.25, 0.3, '#e9ecef');
    } else {
      const H = m.type === 'x2' ? 1.25 : 1.05, W = m.type === 'x2' ? 1.05 : 0.95;
      this.box(bx, by, z, W, 0.9, 0.12, '#1f252b');
      this.drawPrint(o, job, bx + 0.25, by + 0.25, z + 0.12, now);
      // glass enclosure: back + left frame, translucent front faces
      this.box(bx, by, z + 0.12, W, 0.06, H - 0.12, '#262d35');
      this.box(bx, by, z + 0.12, 0.06, 0.9, H - 0.12, '#262d35');
      const hx = job ? 0.2 + 0.4 * (0.5 + 0.5 * Math.sin(this.t * 6)) : 0.4;
      this.box(bx + hx, by + 0.35, z + H - 0.42, 0.22, 0.22, 0.2, accent);
      this.poly([[bx, by + 0.9, z + 0.12], [bx + W, by + 0.9, z + 0.12], [bx + W, by + 0.9, z + H], [bx, by + 0.9, z + H]], 'rgba(170,220,235,.22)', '#262d35');
      this.poly([[bx + W, by, z + 0.12], [bx + W, by + 0.9, z + 0.12], [bx + W, by + 0.9, z + H], [bx + W, by, z + H]], 'rgba(150,200,220,.18)', '#262d35');
      this.box(bx, by, z + H, W, 0.9, 0.08, '#1f252b', { top: shade(accent, 0.9) });
      if (m.type === 'x2') this.box(bx + W, by + 0.2, z, 0.12, 0.5, 0.6, accent);
    }
    // Status light
    const lit = ready ? '#ffb347' : job ? (Math.sin(this.t * 6) > 0 ? '#5df0a8' : '#2fa36b') : '#6c7a86';
    this.box(x + 1.12, y + 0.95, 0.55, 0.12, 0.12, 0.12, lit, { edge: null });
    if (ready) {
      const bob = Math.abs(Math.sin(this.t * 3)) * 0.15;
      this.box(x + 0.35, y + 0.6, 1.8 + bob, 0.55, 0.5, 0.42, '#c98d53');
      this.onTop(x + 0.35, y + 0.6, 2.22 + bob, c => { c.fillStyle = '#ffd27a'; c.fillRect(0.22, 0, 0.1, 0.5); });
    }
  }
  drawPrint(o, job, x, y, z, now) {
    if (!o || !job) return;
    const c = product(o), p = progress(job, now);
    if (p <= 0.02) return;
    this.box(x, y, z, 0.5, 0.4, 0.4 * p, c.hue, { edge: 'rgba(0,0,0,.25)' });
  }

  drawWorker(x, y, vest, phase, isPlayer) {
    const sw = Math.sin(phase) * 0.12;
    // shadow
    this.onTop(x - 0.3, y - 0.3, 0.001, c => { c.fillStyle = 'rgba(0,0,0,.22)'; c.beginPath(); c.ellipse(0.3, 0.3, 0.28, 0.28, 0, 0, Math.PI * 2); c.fill(); });
    const X = x - 0.17, Y = y - 0.12;
    this.box(X + 0.02, Y + 0.05 + sw, 0, 0.13, 0.14, 0.42, '#36475a');
    this.box(X + 0.19, Y + 0.05 - sw, 0, 0.13, 0.14, 0.42, '#36475a');
    this.box(X, Y, 0.42, 0.34, 0.26, 0.48, vest);
    this.box(X + 0.03, Y + 0.25, 0.6, 0.28, 0.02, 0.06, '#f4f0d8', { edge: null });
    this.box(X + 0.04, Y + 0.02, 0.9, 0.26, 0.22, 0.26, '#c88a62');
    this.box(X + 0.01, Y - 0.01, 1.13, 0.32, 0.28, 0.12, isPlayer ? '#f09a36' : '#f4d35e');
    this.box(X + 0.1, Y + 0.23, 1.0, 0.04, 0.02, 0.05, '#20262c', { edge: null });
    this.box(X + 0.2, Y + 0.23, 1.0, 0.04, 0.02, 0.05, '#20262c', { edge: null });
    if (isPlayer && this.s.carrying !== null) {
      this.box(X - 0.03, Y - 0.02, 1.3, 0.42, 0.34, 0.32, '#c98d53');
      this.onTop(X - 0.03, Y - 0.02, 1.62, c => { c.fillStyle = '#ffd27a'; c.fillRect(0.17, 0, 0.08, 0.34); });
    }
  }

  // Floating tags. Drawn after scene so they stay readable.
  tag(x, y, z, text, { bg = 'rgba(23,34,55,.9)', fg = '#e9f1f7', border = '#5be0c6', bar = null, barColor = '#5df0a8' } = {}) {
    const c = this.ctx, [sx, sy] = this.iso(x, y, z);
    c.font = '600 11px Inter, system-ui, sans-serif';
    const w = c.measureText(text).width + 14, h = bar === null ? 20 : 26;
    c.fillStyle = bg; c.strokeStyle = border; c.lineWidth = 1.2;
    c.beginPath(); c.roundRect(sx - w / 2, sy - h, w, h, 4); c.fill(); c.stroke();
    c.fillStyle = fg; c.textAlign = 'center'; c.textBaseline = 'middle';
    c.fillText(text, sx, sy - h + 10);
    if (bar !== null) {
      c.fillStyle = 'rgba(255,255,255,.15)'; c.fillRect(sx - w / 2 + 6, sy - 7, w - 12, 3);
      c.fillStyle = barColor; c.fillRect(sx - w / 2 + 6, sy - 7, (w - 12) * bar, 3);
    }
    c.textAlign = 'start';
  }
  drawLabels(now) {
    const s = this.s;
    s.machines.forEach((m, i) => {
      const [x, y] = BAY_SLOTS[i];
      const ready = s.orders.find(o => o.bay === i && o.status === 'Ready' && s.carrying !== o.id);
      const name = `BAY ${String(i + 1).padStart(2, '0')}`;
      if (m.jam > Date.now()) this.tag(x + 0.6, y + 0.8, 2.85, 'JAMMED · ' + name, { bg: '#ff6b7a', fg: '#2a0f12', border: '#ffd6da' });
      else if (s.power > Date.now() && m.job) this.tag(x + 0.6, y + 0.8, 2.85, 'POWER OUT', { bg: '#ff6b7a', fg: '#2a0f12', border: '#ffd6da' });
      else if (ready) this.tag(x + 0.6, y + 0.8, 2.85, 'READY · ' + name, { bg: '#ffb05c', fg: '#2a1f12', border: '#fff1d8' });
      else if (m.job) {
        const left = Math.max(0, Math.ceil((m.job.endAt - now) / 1000));
        this.tag(x + 0.6, y + 0.6, 2.2, `${name} · ${left}s`, { bar: progress(m.job, now) });
      } else this.tag(x + 0.6, y + 0.6, 2.0, name);
    });
    if (s.machines.length < capacity(s)) {
      const [x, y] = BAY_SLOTS[s.machines.length];
      const pulse = 0.5 + 0.5 * Math.sin(this.t * 3);
      this.poly([[x - 0.1, y - 0.1, 0.02], [x + 1.4, y - 0.1, 0.02], [x + 1.4, y + 1.2, 0.02], [x - 0.1, y + 1.2, 0.02]], `rgba(110,240,150,${0.12 + 0.12 * pulse})`, '#7ff0a0');
      this.box(x + 0.35, y + 0.3, 0, 0.6, 0.5, 0.12, '#55c77c', { top: '#8df5ae' });
      this.onTop(x + 0.35, y + 0.3, 0.125, c => { c.fillStyle = '#1f4d32'; c.fillRect(0.27, 0.08, 0.06, 0.34); c.fillRect(0.12, 0.22, 0.36, 0.06); });
      this.tag(x + 0.6, y + 0.6, 1.0, 'BUILD BAY · ' + money(costOf(s, 'a1')), { border: '#7ff0a0' });
    } else if (!s.expanded) {
      this.tag(8.0, 9.0, 0.3, 'ANNEX · BUILD SHOP', { border: '#bc9cfc' });
    } else if (!s.loft) {
      this.tag(7.0, 10.4, 0.3, 'LOFT · BUILD SHOP', { border: '#bc9cfc' });
    }
    this.tag(BELT.x + BELT.w / 2, BELT.y + BELT.d / 2, 1.3, s.carrying !== null ? 'DROP BOX HERE · +10%' : 'SHIPPING', { border: s.carrying !== null ? '#ffb05c' : '#5be0c6' });
    if (this.near) {
      const st = this.near, pulse = 0.6 + 0.4 * Math.sin(this.t * 5);
      this.onTop(st.x - 0.9, st.y - 0.9, 0.01, c => {
        c.strokeStyle = `rgba(255,190,100,${pulse})`; c.lineWidth = 0.05;
        c.beginPath(); c.ellipse(0.9, 0.9, 0.95, 0.95, 0, 0, Math.PI * 2); c.stroke();
      });
    }
    if (this.target && !this.target.station) {
      this.onTop(this.target.x - 0.3, this.target.y - 0.3, 0.01, c => { c.strokeStyle = 'rgba(255,255,255,.5)'; c.lineWidth = 0.04; c.beginPath(); c.ellipse(0.3, 0.3, 0.2, 0.2, 0, 0, 7); c.stroke(); });
    }
  }
  drawParticles() {
    const c = this.ctx;
    for (const q of this.particles) {
      const a = q.life / q.max;
      if (q.kind === 'ring') {
        this.onTop(q.x - 1, q.y - 1, 0.01, c => { c.strokeStyle = `rgba(255,255,255,${a})`; c.lineWidth = 0.05; c.beginPath(); c.ellipse(1, 1, 0.5 * (1 - a) + 0.1, 0.5 * (1 - a) + 0.1, 0, 0, 7); c.stroke(); });
      } else if (q.kind === 'spark') {
        const [sx, sy] = this.iso(q.x, q.y, q.z);
        c.globalAlpha = a; c.fillStyle = q.color; c.fillRect(sx - 2.5, sy - 2.5, 5, 5); c.globalAlpha = 1;
      } else if (q.kind === 'text') {
        const [sx, sy] = this.iso(q.x, q.y, q.z);
        c.globalAlpha = Math.min(1, a * 2); c.font = '800 16px Inter, system-ui, sans-serif'; c.textAlign = 'center';
        c.lineWidth = 4; c.strokeStyle = 'rgba(15,22,35,.8)'; c.strokeText(q.text, sx, sy); c.fillStyle = q.color; c.fillText(q.text, sx, sy);
        c.textAlign = 'start'; c.globalAlpha = 1;
      }
    }
  }
}
