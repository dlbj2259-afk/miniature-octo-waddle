// The district map: a live, top-down drawing of Pontiac — roads, buildings, water, parks, Oakwood's houses,
// vans and traffic on the move, neighbours, delivery pins and the player. Drawn on a HiDPI canvas.
import { DISTRICTS, HOUSES, SHOPS, WORLD, houseById, sz, PROMENADE } from './district.js';

const X0 = WORLD.x0 - 0.5, X1 = WORLD.x1 + 0.5, Z0 = WORLD.z0 - 0.5, Z1 = WORLD.z1 + 0.5;
export const MAP_W = 760, MAP_H = Math.round(MAP_W * (Z1 - Z0) / (X1 - X0));

export function mapper(W = MAP_W) {
  const K = W / (X1 - X0);
  return { K, x: x => (x - X0) * K, y: z => (Z1 - z) * K, ix: px => px / K + X0, iz: py => Z1 - py / K };
}

const rect = (c, P, x, z, w, d) => c.rect(P.x(x), P.y(z + d), w * P.K, d * P.K);
function fillRect(c, P, x, z, w, d, col) { c.fillStyle = col; c.beginPath(); rect(c, P, x, z, w, d); c.fill(); }

function label(c, text, x, y, { size = 12, color = '#fff6e2', weight = 800, halo = 'rgba(10,18,26,.85)', align = 'center' } = {}) {
  c.font = `${weight} ${size}px Inter, system-ui, sans-serif`; c.textAlign = align; c.textBaseline = 'middle';
  c.lineWidth = 3.5; c.strokeStyle = halo; c.lineJoin = 'round'; c.strokeText(text, x, y); c.fillStyle = color; c.fillText(text, x, y);
}

// Static layer (roads, buildings, water, parks). Cached per canvas size.
let baseCache = null;
function drawBase(W, H, dpr) {
  const key = W + 'x' + H + '@' + dpr;
  if (baseCache?.key === key) return baseCache.cv;
  const cv = document.createElement('canvas'); cv.width = W * dpr; cv.height = H * dpr;
  const c = cv.getContext('2d'); c.scale(dpr, dpr);
  const P = mapper(W);
  // Ground and city blocks outside the play area
  c.fillStyle = '#1b2a33'; c.fillRect(0, 0, W, H);
  fillRect(c, P, X0, Z0, X1 - X0, WORLD.zWest + 0.5 - Z0, '#c9c5bb');
  fillRect(c, P, X0, WORLD.zWest, X1 - X0, Z1 - WORLD.zWest, '#c9c5bb');
  // The scenery below is listed in the original compact layout; Q moves anything south of Pike Street down
  // to where it is now, past the promenade.
  const Q = { ...P, y: z => P.y(sz(z)) };
  fillRect(c, P, X0, PROMENADE.z0, X1 - X0, PROMENADE.z1 - PROMENADE.z0, '#ddd5c6');
  for (let x = WORLD.x0 + 2.4; x < WORLD.x1 - 1.5; x += 6) if (!(x > -25.3 && x < -19.9) && !(x > -4.4 && x < 4.4) && !(x > 11.6 && x < 28.4)) { c.fillStyle = '#4f8a4a'; c.beginPath(); c.arc(P.x(x), P.y(-4.7), 0.9 * P.K, 0, Math.PI * 2); c.fill(); }
  // Parks and lawns
  const grass = '#8fbf6a', grass2 = '#7fb35e';
  fillRect(c, Q, -26.5, -19, 13.5, 17.5, grass);
  for (const [x, z, w, d] of [[12.2, 24.2, 12.4, 14.4], [36.2, 24.2, 10.1, 14.4], [12.2, 44.4, 12.4, 13.8], [30.4, 44.4, 15.9, 13.8]]) fillRect(c, Q, x, z, w, d, grass2);
  // Water: the waterfront, the harbour basin and the Oakwood pond
  const water = '#3f8fbf';
  fillRect(c, Q, 27.6, -19.8, 18.8, 18.9, water);
  fillRect(c, Q, 38.5, 8, 6.2, 13.7, '#2f7aa8');
  c.fillStyle = water; c.beginPath(); c.ellipse(Q.x(41), Q.y(28.9), 4.1 * Q.K, 3.3 * Q.K, 0, 0, Math.PI * 2); c.fill();
  c.fillStyle = 'rgba(255,255,255,.18)';
  for (let i = 0; i < 26; i++) { const x = 28.5 + (i * 7.3) % 17, z = -19 + (i * 5.1) % 17.5; c.fillRect(Q.x(x), Q.y(z), 6, 1.2); }
  fillRect(c, Q, 37.2, 51, 8.4, 6.8, '#3d6f8f');                                     // basketball court
  fillRect(c, Q, 13, -19.6, 13.6, 18.6, '#5d646c');                                  // parking lot
  for (let x = 14; x < 26; x += 2.6) fillRect(c, Q, x, -12.8, 0.12, 5, '#e8e4dc');
  // Roads
  const road = '#4a525b', line = '#eed198';
  for (const [x, z, w, d] of [[-27, 0, 73.5, 3], [-2.5, 3, 5, 19], [26, 3, 3, 55.5], [12, 40, 34.5, 3], [4, 40.6, 8.2, 2.6]]) fillRect(c, Q, x, z, w, d, road);
  c.strokeStyle = line; c.lineWidth = 1.2; c.setLineDash([5, 5]); c.beginPath();
  c.moveTo(Q.x(-27), Q.y(1.5)); c.lineTo(Q.x(46.5), Q.y(1.5));
  c.moveTo(Q.x(0), Q.y(3)); c.lineTo(Q.x(0), Q.y(22));
  c.moveTo(Q.x(27.5), Q.y(3)); c.lineTo(Q.x(27.5), Q.y(58.5));
  c.moveTo(Q.x(12), Q.y(41.5)); c.lineTo(Q.x(46.5), Q.y(41.5));
  c.stroke(); c.setLineDash([]);
  // Woodward Avenue: sidewalks, four lanes, a planted median and storefronts on the south side.
  fillRect(c, Q, -27.5, -38, 74, 17.5, '#b9b3a6');
  fillRect(c, Q, -27.5, -32.6, 74, 9.8, road);
  fillRect(c, Q, -27.5, -28.0, 74, 0.6, '#6f9a52');
  for (let x = -27.2, i = 0; x < 42.5; i++) { const w = 7.6 + (i % 3) * 1.4; if (x + w > 17.4 && x < 22.6) { x = 22.6; i--; continue; } fillRect(c, Q, x, -37.8, w - 0.3, 3, ['#c98d53', '#8b93a8', '#e6e2d8', '#a49c92', '#b5543c', '#7f8ba0', '#d9c8ff', '#f3e3c3'][i % 8]); x += w; }
  c.strokeStyle = '#f4f0e4'; c.lineWidth = 1; c.setLineDash([4, 5]); c.beginPath();
  for (const z of [-25.3, -30.2]) { c.moveTo(Q.x(-27.5), Q.y(z)); c.lineTo(Q.x(46.5), Q.y(z)); }
  c.stroke(); c.setLineDash([]);
  fillRect(c, Q, -23.4, -20.6, 1.6, 7, '#d9d2c2');
  fillRect(c, Q, -1.4, -20.55, 2.8, 0.9, '#ff9b54');                                // the Foundry's back door
  // Pontiac Dome: plaza, stadium, Woogz Store, parking and the gate from Woodward Avenue.
  fillRect(c, Q, -27.5, -72, 74, 34, '#cfc8ba');
  fillRect(c, Q, -27.5, -72, 4, 30, grass);
  fillRect(c, Q, 32.5, -70.5, 13.6, 29.5, '#5d646c');
  for (let z = -69; z < -42; z += 3) { fillRect(c, Q, 33, z, 4.6, 0.12, '#e8e4dc'); fillRect(c, Q, 41.4, z, 4.6, 0.12, '#e8e4dc'); }
  fillRect(c, Q, 17.6, -46, 4.8, 8, '#e3dccd'); fillRect(c, Q, -16, -45.2, 33.6, 3.2, '#e3dccd');
  c.fillStyle = '#f4f6f8'; c.beginPath(); c.arc(Q.x(18), Q.y(-58), 12.4 * Q.K, 0, Math.PI * 2); c.fill();
  c.strokeStyle = '#aeb7c2'; c.lineWidth = 2; for (const r of [12.4, 9.8, 6.6]) { c.beginPath(); c.arc(Q.x(18), Q.y(-58), r * Q.K, 0, Math.PI * 2); c.stroke(); }
  c.strokeStyle = '#ffd166'; c.lineWidth = 2.5; c.beginPath(); c.arc(Q.x(18), Q.y(-58), 6.6 * Q.K, 0, Math.PI * 2); c.stroke();
  fillRect(c, Q, -16, -54, 12, 9, '#ff9b54'); fillRect(c, Q, -15.6, -53.6, 11.2, 8.2, '#c98d53');
  fillRect(c, Q, 1, -44.6, 6, 2, '#1d2a36');
  fillRect(c, Q, 25.6, -41, 3.8, 2, '#e04f5f');
  fillRect(c, Q, 17.6, -38.3, 4.8, 0.3, '#ffd166');
  // Districts: floor colour, walls and a name
  for (const a of DISTRICTS) {
    if (a.id === 'town' || a.id === 'blvd' || a.id === 'dome') continue;
    c.fillStyle = a.color + '55'; c.beginPath(); rect(c, P, a.x, a.z, a.w, a.d); c.fill();
    c.strokeStyle = shade(a.color, 0.55); c.lineWidth = 3; c.beginPath(); rect(c, P, a.x + 0.15, a.z + 0.15, a.w - 0.3, a.d - 0.3); c.stroke();
  }
  // Foundry printer floor hints, harbour containers, vault core
  c.fillStyle = 'rgba(40,28,18,.35)';
  for (const [x, z] of [[-5, -13.5], [-8.8, -13.5], [-5, -9], [-8.8, -9], [-5, -4.5], [-8.8, -4.5], [5.5, -11], [9, -11], [5.5, -6.8], [9, -6.8], [5.5, -2.8], [9, -2.8]]) c.fillRect(Q.x(x - 0.9), Q.y(z + 0.9), 1.8 * Q.K, 1.8 * Q.K);
  for (const [z, col] of [[20.2, '#e04f5f'], [18.5, '#3fc4ad'], [16.8, '#f0a830']]) fillRect(c, P, 29.4, z, 3.6, 1.5, col);
  c.fillStyle = '#7a3fa8'; c.beginPath(); c.arc(P.x(0), P.y(32), 2.2 * P.K, 0, Math.PI * 2); c.fill();
  // Skyport: hangar, lab, launch control, pad
  fillRect(c, P, 0.5, 49.6, 10, 7.7, '#8d97a6'); fillRect(c, P, -16, 42, 8, 5.5, '#7fb6cf'); fillRect(c, P, -9, 51.2, 8, 5.8, '#e6e2d8');
  c.fillStyle = '#9aa1a8'; c.beginPath(); c.arc(P.x(-20.5), P.y(52.5), 4.2 * P.K, 0, Math.PI * 2); c.fill();
  c.strokeStyle = '#f7c948'; c.lineWidth = 2; c.beginPath(); c.arc(P.x(-1.5), P.y(45.2), 1.6 * P.K, 0, Math.PI * 2); c.stroke();
  // Depot and truck
  fillRect(c, Q, 19.2, -19.4, 7.2, 4.8, '#24456e');
  fillRect(c, Q, 12.4, -19.5, 5.7, 2.2, '#eef0f2');
  // Oakwood: houses with roofs, shops with awnings, gazebo, garden
  for (const h of HOUSES) {
    fillRect(c, P, h.x - 0.25, h.z - 0.25, h.w + 0.5, h.d + 0.5, 'rgba(0,0,0,.18)');
    fillRect(c, P, h.x, h.z, h.w, h.d, h.roof);
    c.strokeStyle = 'rgba(255,255,255,.35)'; c.lineWidth = 1; c.beginPath();
    if (h.face === 'east' || h.face === 'west') { c.moveTo(P.x(h.x + h.w / 2), P.y(h.z)); c.lineTo(P.x(h.x + h.w / 2), P.y(h.z + h.d)); }
    else { c.moveTo(P.x(h.x), P.y(h.z + h.d / 2)); c.lineTo(P.x(h.x + h.w), P.y(h.z + h.d / 2)); }
    c.stroke();
    c.fillStyle = '#f6f3ec'; c.beginPath(); c.arc(P.x(h.door[0]), P.y(h.door[1]), 1.6, 0, Math.PI * 2); c.fill();
  }
  for (const s of SHOPS) { fillRect(c, P, s.x, s.z, s.w, s.d, s.trim); fillRect(c, P, s.x - 1.2, s.z, 1.2, s.d, s.awn[0]); }
  c.fillStyle = '#b5543c'; c.beginPath(); c.arc(P.x(17.5), P.y(28.7), 2.6 * P.K, 0, Math.PI * 2); c.fill();
  for (let i = 0; i < 4; i++) fillRect(c, P, 12.8, 51.2 + i * 1.6, 3.0, 0.9, '#6b4a33');
  // Trees as dots
  c.fillStyle = '#4f8a4a';
  for (const [x, z] of [[-24.5, -16], [-16, -15.5], [-24, -9], [-15.5, -8.5], [-24.5, -3.5], [-16.5, -3], [-5.5, 6], [-5.5, 12], [-5.5, 18], [5.5, 6], [5.5, 12], [5.5, 18], [-24, 26], [-13, 25], [-24, 36],
    [24.0, 26.4], [24.0, 32.2], [13.0, 32.6], [21.4, 24.9], [24.2, 50.0], [45.4, 50.0], [36.6, 50.1], [18.6, 49.9], [12.9, 39.0], [45.6, 39.0], [36.4, 39.1]]) { c.beginPath(); c.arc(Q.x(x), Q.y(z), 1.1 * Q.K, 0, Math.PI * 2); c.fill(); }
  // Labels
  for (const a of DISTRICTS) {
    if (a.id === 'town') { label(c, 'OAKWOOD', P.x(37.5), P.y(55.6), { size: 13, color: '#e9ffd8' }); continue; }
    if (a.id === 'blvd') { label(c, 'WOODWARD AVE', Q.x(9.5), Q.y(-27.7), { size: 13, color: '#ffe7b0' }); continue; }
    if (a.id === 'dome') { label(c, 'PONTIAC DOME', Q.x(18), Q.y(-58), { size: 13, color: '#1d2a36', halo: 'rgba(255,255,255,.85)' }); label(c, 'Woogz Store', Q.x(-10), Q.y(-49.5), { size: 10 }); label(c, 'Parking', Q.x(39.3), Q.y(-56), { size: 9, color: '#dff0ff' }); continue; }
    label(c, a.short.toUpperCase(), P.x(a.x + a.w / 2), P.y(a.z + a.d / 2), { size: 13 });
  }
  label(c, 'PIKE ST', P.x(-21), P.y(1.5), { size: 9, color: '#ffe7b0' });
  label(c, 'Promenade', P.x(8), P.y(-2.4), { size: 8, color: '#6b5a40', halo: 'rgba(255,255,255,.6)' });
  label(c, 'ELM ST', P.x(27.5), P.y(12), { size: 9, color: '#ffe7b0' });
  label(c, 'MAPLE AVE', P.x(19), P.y(41.5), { size: 9, color: '#ffe7b0' });
  label(c, 'Park', Q.x(-20), Q.y(-12.5), { size: 10, color: '#effbe2' });
  label(c, 'Waterfront', Q.x(37), Q.y(-12), { size: 10, color: '#dff4ff' });
  label(c, 'Depot', Q.x(22.8), Q.y(-17), { size: 9, color: '#dff0ff' });
  label(c, 'Oakwood Green', P.x(17.5), P.y(25.2), { size: 9, color: '#effbe2' });
  label(c, 'Pond', P.x(41), P.y(28.9), { size: 9, color: '#dff4ff' });
  label(c, 'Post office', P.x(33.1), P.y(36.3), { size: 8, color: '#fff' });
  // Compass and scale bar
  c.save(); c.translate(W - 26, 28);
  c.fillStyle = 'rgba(10,18,26,.7)'; c.beginPath(); c.arc(0, 0, 17, 0, Math.PI * 2); c.fill();
  c.fillStyle = '#ffd166'; c.beginPath(); c.moveTo(0, -13); c.lineTo(5, 2); c.lineTo(-5, 2); c.fill();
  label(c, 'N', 0, 8, { size: 9 }); c.restore();
  c.fillStyle = 'rgba(10,18,26,.7)'; c.fillRect(10, H - 22, 10 * P.K + 40, 16);
  c.fillStyle = '#fff6e2'; c.fillRect(16, H - 15, 10 * P.K, 3); label(c, '10 m', 26 + 10 * P.K, H - 13.5, { size: 9, align: 'left' });
  baseCache = { key, cv };
  return cv;
}

function shade(hex, f) {
  const n = parseInt(hex.slice(1), 16), r = (n >> 16) & 255, g = (n >> 8) & 255, b = n & 255;
  const k = v => Math.max(0, Math.min(255, Math.round(v * f)));
  return `rgb(${k(r)},${k(g)},${k(b)})`;
}

// ---------- Map 2.0 ----------
// The base layer is a satellite photo of the real 3D world (fp.mapShot), so the map always matches what you walk
// through. Until the photo is ready (or with no 3D view at all) the hand-drawn plan above stands in.
// Everything live (people, cars, pins, the route, you) is drawn on top in screen space, so icons stay crisp at
// any zoom, and the same renderer draws the full-screen map and the turning corner minimap.
let SAT = null, satPending = false, LEGACY = null;
const satKey = s => [s.expanded, s.loft, s.machines.length, s.delivery ? 1 : 0, s.vans || 0, s.district.patterns.length, s.quality].join('|');
export function baseFor(s, fp) {
  if (fp?.requestMapShot && !satPending && (!SAT || SAT.key !== satKey(s))) {
    satPending = true;
    const key = satKey(s), K = s.quality === 'low' ? 9 : s.quality === 'medium' ? 12 : 16;
    const go = () => fp.requestMapShot(K, shot => { satPending = false; if (shot) { shot.key = key; shot.sat = true; SAT = shot; } else if (SAT) SAT.key = key; });
    if (SAT) setTimeout(go, 900); else go();
  }
  if (SAT) return SAT;
  if (!LEGACY) { const P = mapper(MAP_W); LEGACY = { canvas: drawBase(MAP_W, MAP_H, 2), K: P.K, x0: X0, z1: Z1, scale: 2 }; }
  return LEGACY;
}
export const mapReady = () => !!SAT;
export const WORLD_BOX = { x0: X0, x1: X1, z0: Z0, z1: Z1 };

// A view: centre (cx, cz) in world metres, sc pixels per metre, rot radians (0 = north up).
export function viewFns(W, H, V) {
  const cs = Math.cos(V.rot || 0), sn = Math.sin(V.rot || 0);
  return {
    sx: (x, z) => W / 2 + ((x - V.cx) * cs + (z - V.cz) * sn) * V.sc,
    sy: (x, z) => H / 2 + ((x - V.cx) * sn - (z - V.cz) * cs) * V.sc,
    wx: (px, py) => { const dx = (px - W / 2) / V.sc, dy = (py - H / 2) / V.sc; return V.cx + dx * cs + dy * sn; },
    wz: (px, py) => { const dx = (px - W / 2) / V.sc, dy = (py - H / 2) / V.sc; return V.cz + dx * sn - dy * cs; },
  };
}

const POI = {
  desk: ['🧾', '#ffad63'], belt: ['🚚', '#ffad63'], shelf: ['🧵', '#ffad63'], pad: ['➕', '#7cf0a6'], loft: ['🪜', '#ffad63'], annex: ['🏗️', '#ffad63'],
  scan: ['📐', '#79bdff'], boss: ['🤖', '#e197f5'], serpent: ['🐍', '#7dffb0'], race: ['🏁', '#79bdff'], kraken: ['🐙', '#5fc8e8'], stall: ['🎪', '#73e1c6'],
  lab: ['🔬', '#f7c948'], launch: ['🚀', '#f7c948'], store: ['🛍️', '#ff6b7a'], halftime: ['🎽', '#ff6b7a'], depot: ['🚐', '#79bdff'],
  post: ['📮', '#9fdc7c'], cafe: ['☕', '#9fdc7c'], bakery: ['🥐', '#9fdc7c'],
};
const STREETS = [['PIKE STREET', -16, 1.5, 0], ['PIKE STREET', 36, 1.5, 0], ['PROMENADE', -5, -4.4, 0], ['ELM STREET', 27.5, 20, 1], ['MAPLE AVENUE', 19, 41.5, 0], ['WOODWARD AVENUE', -6, -35.7, 0], ['WOODWARD AVENUE', 33, -35.7, 0]];
export const TIER_COL = h => (h >= 10 ? '#ff5d7a' : h >= 5 ? '#ffd166' : h >= 1 ? '#7cf0a6' : '#f4f0e4');

function pill(c, text, x, y, { size = 12, bg = 'rgba(12,20,30,.78)', fg = '#fff6e2', ring = null, weight = 800, pad = 6 } = {}) {
  c.font = `${weight} ${size}px Inter, system-ui, sans-serif`; c.textAlign = 'center'; c.textBaseline = 'middle';
  const w = c.measureText(text).width + pad * 2, h = size + pad;
  c.fillStyle = bg; c.beginPath(); c.roundRect(x - w / 2, y - h / 2, w, h, h / 2); c.fill();
  if (ring) { c.strokeStyle = ring; c.lineWidth = 1.5; c.stroke(); }
  c.fillStyle = fg; c.fillText(text, x, y + 0.5);
  return w;
}
function badge(c, x, y, r, icon, ring, hot = 0) {
  if (hot) { c.fillStyle = ring + '55'; c.beginPath(); c.arc(x, y, r + 4 + hot * 4, 0, Math.PI * 2); c.fill(); }
  c.fillStyle = 'rgba(12,20,30,.86)'; c.beginPath(); c.arc(x, y, r, 0, Math.PI * 2); c.fill();
  c.strokeStyle = ring; c.lineWidth = Math.max(1.5, r * 0.16); c.stroke();
  c.font = `${Math.round(r * 1.15)}px system-ui, "Apple Color Emoji", "Segoe UI Emoji"`; c.textAlign = 'center'; c.textBaseline = 'middle';
  c.fillText(icon, x, y + 1);
}

// Draw the world into a 2D context. o: { mini, layers, hover, sel, route, waypoint, guide, news(n), hits[] }.
export function drawWorld(c, W, H, V, s, fp, t, o = {}) {
  const B = baseFor(s, fp), F = viewFns(W, H, V), L = o.layers || {}, mini = !!o.mini, hits = o.hits;
  const pulse = 0.5 + 0.5 * Math.sin(t / 250), sc = V.sc;
  const on = k => L[k] !== false;
  c.fillStyle = '#121c25'; c.fillRect(0, 0, W, H);
  // Base photo
  c.save(); c.translate(W / 2, H / 2); c.rotate(V.rot || 0);
  const k = sc / B.K; c.scale(k, k); c.translate(-(V.cx - B.x0) * B.K, -(B.z1 - V.cz) * B.K);
  c.imageSmoothingEnabled = true; c.imageSmoothingQuality = 'high';
  c.drawImage(B.canvas, 0, 0, B.canvas.width / (B.scale || 1), B.canvas.height / (B.scale || 1));
  c.restore();
  // Dusk and night tint the map, so it reads like the street outside.
  const night = fp?.night || 0;
  if (night > 0.05 && o.tint !== false) { c.fillStyle = `rgba(14,22,58,${(0.42 * night).toFixed(3)})`; c.fillRect(0, 0, W, H); }
  const P = (x, z) => [F.sx(x, z), F.sy(x, z)], vis = (x, y, m = 30) => x > -m && y > -m && x < W + m && y < H + m;
  const hit = (x, y, r, item) => { if (hits) hits.push({ x, y, r, item }); };
  // District names and streets
  if (on('labels')) {
    for (const a of DISTRICTS) {
      const [x, y] = P(a.x + a.w / 2, a.z + a.d / 2 + (a.id === 'foundry' ? 0 : a.id === 'dome' ? 9 : 0));
      if (!vis(x, y, 80) || (mini && sc < 5)) continue;
      if (mini) { pill(c, a.short.toUpperCase(), x, y, { size: 8, pad: 4, bg: 'rgba(12,20,30,.55)' }); continue; }
      if (a.id === 'blvd') { hit(x, y, 40, { type: 'district', id: a.id, x: a.x + a.w / 2, z: a.z + a.d / 2 }); continue; }
      const sel = o.sel?.district === a.id;
      pill(c, a.name.toUpperCase(), x, y, { size: sc > 10 ? 13 : 11, ring: sel ? '#ffd166' : a.color, bg: sel ? 'rgba(40,30,8,.9)' : 'rgba(12,20,30,.72)' });
      hit(x, y, 40, { type: 'district', id: a.id, x: a.x + a.w / 2, z: a.z + a.d / 2 });
    }
    if (!mini && sc >= 7) for (const [n, x, z, vert] of STREETS) {
      const [px, py] = P(x, z); if (!vis(px, py)) continue;
      c.save(); c.translate(px, py); c.rotate((V.rot || 0) + (vert ? -Math.PI / 2 : 0));
      c.font = `800 ${sc > 14 ? 11 : 9}px Inter, system-ui, sans-serif`; c.textAlign = 'center'; c.textBaseline = 'middle';
      c.letterSpacing = '2px'; c.lineWidth = 3; c.strokeStyle = 'rgba(20,24,30,.8)'; c.strokeText(n, 0, 0); c.fillStyle = '#ffe7b0'; c.fillText(n, 0, 0); c.letterSpacing = '0px';
      c.restore();
    }
  }
  const stations = o.stations || fp?.stations?.() || [];
  // Printer bays: a coloured square per bay once you zoom in close enough to tell them apart.
  if (on('poi') && sc >= (mini ? 9 : 11)) {
    const now = Date.now();
    for (const st of stations) if (st.kind === 'bay') {
      if ((st.lv || 0) !== (s.district.pose?.lv || 0) && mini) continue;
      const [x, y] = P(st.x, st.z); if (!vis(x, y)) continue;
      const m = s.machines[st.bay], ready = s.orders.some(q => q.bay === st.bay && q.status === 'Ready'), jam = m?.jam > now;
      const col = jam ? '#ff4f5f' : ready ? '#ff9b2f' : m?.job ? '#2fe08a' : '#7d8794';
      const r = Math.max(3, Math.min(8, sc * 0.45));
      c.fillStyle = 'rgba(12,20,30,.8)'; c.fillRect(x - r - 1.5, y - r - 1.5, r * 2 + 3, r * 2 + 3);
      c.fillStyle = col; c.fillRect(x - r, y - r, r * 2, r * 2);
      if (st.lv) { c.fillStyle = '#fff'; c.font = `800 ${Math.round(r)}px Inter`; c.textAlign = 'center'; c.textBaseline = 'middle'; c.fillText('L', x, y + 0.5); }
      hit(x, y, r + 3, { type: 'station', st, name: `Bay ${String(st.bay + 1).padStart(2, '0')}${st.lv ? ' · Loft' : ''}`, sub: jam ? 'Jammed!' : ready ? 'Box ready' : m?.job ? 'Printing' : 'Idle' });
    }
  }
  // Points of interest
  if (on('poi')) for (const st of stations) {
    const key = st.kind === 'shop' ? st.id : st.kind;
    const def = POI[key]; if (!def) continue;
    if (st.kind === 'scan' && s.district.patterns.includes(st.id)) continue;
    if (st.kind === 'serpent' && !s.district.bossWon) continue;
    if (mini && ['desk', 'belt', 'shelf'].includes(st.kind) && sc < 6) continue;
    const [x, y] = P(st.x, st.z); if (!vis(x, y)) continue;
    const icon = st.kind === 'boss' && s.district.bossWon ? '✅' : st.kind === 'kraken' && s.district.boss3Won ? '✅' : st.kind === 'launch' && s.district.boss4Won ? '🛰️' : def[0];
    const hov = o.hover?.st && fp?.same?.(o.hover.st, st), sel = o.sel?.st && fp?.same?.(o.sel.st, st);
    const r = mini ? 7.5 : sel || hov ? 15 : 12;
    badge(c, x, y, r, icon, sel ? '#ffd166' : def[1], sel ? pulse : 0);
    if (!mini && (sc >= 12 || hov || sel)) pill(c, st.label, x, y + r + 10, { size: 10, pad: 4 });
    hit(x, y, r + 2, { type: 'station', st, name: st.label });
  }
  // Oakwood: requests, orders in the shop and the door to carry a box to
  if (on('pins')) {
    const carried = s.carrying !== null && s.orders.find(q => q.id === s.carrying);
    const pinAt = (h, col, icon, a) => { const [x, y] = P(h.door[0], h.door[1]); if (vis(x, y)) { pin2(c, x, y, col, icon, a, mini ? 0.75 : 1); hit(x, y - 12, 10, { type: 'house', h }); } };
    for (const tOff of s.townOffers || []) { const h = houseById(tOff.house); if (h) pinAt(h, '#ffd166', '📮', 0.6 + pulse * 0.4); }
    for (const q of s.orders) if (q.town) { const h = houseById(q.town); if (h) pinAt(h, carried?.id === q.id ? '#5fe39a' : q.status === 'Ready' ? '#ff9b54' : '#79bdff', carried?.id === q.id ? '🚪' : '📦', carried?.id === q.id ? 0.7 + pulse * 0.5 : 1); }
  }
  // Vans and traffic
  if (on('traffic')) {
    const car = (x, z, head, body, roof, w, l) => { const [px, py] = P(x, z); if (vis(px, py)) vehicle2(c, px, py, head + (V.rot || 0), body, roof, w * sc, l * sc); };
    for (const v of fp?.vans || []) {
      if (!v.g.visible) continue;
      const x = v.where ? v.where.x : v.x, z = v.where ? v.where.z : -20, head = v.where ? v.where.head || 0 : 0;
      car(x, z, head, '#f4f6f8', '#24456e', 1.9, 4.2);
      if (v.where?.going && !mini) { const [ax, ay] = P(x, z), [bx, by] = P(v.where.h.door[0], v.where.h.door[1]); c.strokeStyle = 'rgba(95,200,232,.8)'; c.lineWidth = 2; c.setLineDash([4, 4]); c.beginPath(); c.moveTo(ax, ay); c.lineTo(bx, by); c.stroke(); c.setLineDash([]); }
    }
    for (const q of fp?.blvdCars || []) { const p = q.g.position; car(p.x, -p.z, q.L.dir > 0 ? Math.PI / 2 : -Math.PI / 2, '#' + q.g.children[0].material.color.getHexString(), '#1b1f24', 1.7, 3.8); }
    for (const q of fp?.traffic || []) { const p = q.g.position; car(p.x, -p.z, q.head || 0, '#' + q.g.children[0].material.color.getHexString(), '#1b1f24', 1.7, 3.8); }
  }
  // Neighbours and Biscuit
  if (on('people')) {
    for (const n of fp?.npcs || []) {
      if (n.mode === 'away') continue;
      const [x, y] = P(n.x, n.z); if (!vis(x, y)) continue;
      const h = Math.min(10, s.friends[n.name] || 0), r = (n.extra ? 2.6 : n.kid ? 3.2 : 3.8) * (mini ? 0.85 : 1) * (sc > 14 ? 1.25 : 1);
      const hov = o.hover?.npc === n, sel = o.sel?.npc === n;
      c.fillStyle = n.extra ? '#c4ccd6' : TIER_COL(h); c.strokeStyle = sel ? '#ffd166' : '#0e1620'; c.lineWidth = sel ? 2.5 : 1.4;
      c.beginPath(); c.arc(x, y, r + (hov || sel ? 1.5 : 0), 0, Math.PI * 2); c.fill(); c.stroke();
      if (!n.extra && o.news?.(n)) { c.font = `800 ${mini ? 9 : 12}px Inter`; c.textAlign = 'center'; c.textBaseline = 'bottom'; c.lineWidth = 3; c.strokeStyle = '#0e1620'; c.strokeText('!', x, y - r - 1); c.fillStyle = '#ffd166'; c.fillText('!', x, y - r - 1); }
      if (!mini && (sc >= 18 || hov || sel)) pill(c, n.name + (h >= 1 && !n.extra ? ' ' + '♥'.repeat(Math.min(5, Math.ceil(h / 2))) : ''), x, y - r - 11, { size: 9, pad: 3 });
      hit(x, y, r + 4, { type: 'npc', npc: n, name: n.name });
    }
    if (fp?.dog) { const [x, y] = P(fp.dog.x, fp.dog.z); c.fillStyle = '#c9a26b'; c.strokeStyle = '#0e1620'; c.lineWidth = 1; c.beginPath(); c.arc(x, y, 2.4, 0, Math.PI * 2); c.fill(); c.stroke(); hit(x, y, 6, { type: 'station', st: { kind: 'dog' }, name: 'Biscuit the dog' }); }
  }
  // The route you're walking (or previewing), the guide's next stop and your own waypoint
  const pose = s.district.view === 'first' ? s.district.pose : DISTRICTS[0].spawn;
  const route = o.route?.length ? o.route : (fp?.path?.length ? fp.path.map(q => [q.x, q.z]) : null);
  if (route) {
    c.lineJoin = c.lineCap = 'round';
    const line = () => { c.beginPath(); c.moveTo(...P(pose.x, pose.z)); for (const q of route) c.lineTo(...P(q[0], q[1])); };
    line(); c.strokeStyle = 'rgba(14,20,30,.7)'; c.lineWidth = mini ? 5 : 7; c.stroke();
    line(); c.strokeStyle = '#ffd166'; c.lineWidth = mini ? 2.6 : 3.6; c.setLineDash(mini ? [5, 4] : [9, 6]); c.lineDashOffset = -t / 40; c.stroke(); c.setLineDash([]);
  }
  if (o.guide) {
    const [x, y] = P(o.guide.x, o.guide.z);
    if (vis(x, y)) {
      c.strokeStyle = `rgba(255,209,102,${0.4 + pulse * 0.6})`; c.lineWidth = 3; c.beginPath(); c.arc(x, y, (mini ? 9 : 14) + pulse * 6, 0, Math.PI * 2); c.stroke();
      if (!mini) pill(c, 'NEXT: ' + (o.guide.text || o.guide.label || ''), x, y - 30, { size: 11, bg: 'rgba(255,209,102,.95)', fg: '#1b1408' });
    }
  }
  if (o.waypoint) {
    const [x, y] = P(o.waypoint.x, o.waypoint.z);
    if (vis(x, y)) { pin2(c, x, y, '#c08bff', '📍', 1, mini ? 0.8 : 1.1); if (!mini) pill(c, `${o.waypoint.label || 'Waypoint'} · ${Math.round(Math.hypot(o.waypoint.x - pose.x, o.waypoint.z - pose.z))} m`, x, y + 12, { size: 10, pad: 4, ring: '#c08bff' }); }
  }
  // You
  {
    const [x, y] = P(pose.x, pose.z);
    c.save(); c.translate(x, y); c.rotate((pose.yaw || 0) + (V.rot || 0));
    const R = mini ? 34 : 54, g = c.createRadialGradient(0, 0, 2, 0, 0, R); g.addColorStop(0, 'rgba(255,237,152,.5)'); g.addColorStop(1, 'rgba(255,237,152,0)');
    c.fillStyle = g; c.beginPath(); c.moveTo(0, 0); c.arc(0, 0, R, -Math.PI / 2 - 0.55, -Math.PI / 2 + 0.55); c.closePath(); c.fill();
    const k2 = (mini ? 0.9 : 1.15) * (1 + pulse * 0.1); c.scale(k2, k2);
    c.shadowColor = 'rgba(0,0,0,.5)'; c.shadowBlur = 6;
    c.fillStyle = '#ffed98'; c.strokeStyle = '#1b2a36'; c.lineWidth = 2.5;
    c.beginPath(); c.moveTo(0, -10); c.lineTo(7, 7); c.lineTo(0, 3.5); c.lineTo(-7, 7); c.closePath(); c.fill(); c.stroke();
    c.restore();
    hit(x, y, 10, { type: 'me', name: 'You' });
  }
  return F;
}

// The corner minimap: the live map, zoomed in and turned so the way you face is always up.
export function drawMini(cv, s, fp, t, o = {}) {
  const S = cv.clientWidth; if (!S) return;
  const dpr = Math.min(2, window.devicePixelRatio || 1);
  if (cv.width !== Math.round(S * dpr)) cv.width = cv.height = Math.round(S * dpr);
  const c = cv.getContext('2d'), p = s.district.pose, sc = S / (o.span || 42);
  c.setTransform(dpr, 0, 0, dpr, 0, 0); c.clearRect(0, 0, S, S);
  c.save(); c.beginPath(); c.arc(S / 2, S / 2, S / 2 - 1, 0, Math.PI * 2); c.clip();
  const V = { cx: p.x, cz: p.z, sc, rot: -p.yaw };
  const F = drawWorld(c, S, S, V, s, fp, t, { ...o, mini: true });
  c.restore();
  // Off-screen targets (the guide's next stop, your waypoint) sit on the rim as arrows with a distance.
  for (const [tg, col] of [[o.guide, '#ffd166'], [o.waypoint, '#c08bff']]) {
    if (!tg) continue;
    const x = F.sx(tg.x, tg.z) - S / 2, y = F.sy(tg.x, tg.z) - S / 2, d = Math.hypot(x, y);
    if (d < S / 2 - 12) continue;
    const a = Math.atan2(y, x), r = S / 2 - 11;
    c.save(); c.translate(S / 2 + Math.cos(a) * r, S / 2 + Math.sin(a) * r); c.rotate(a + Math.PI / 2);
    c.fillStyle = col; c.strokeStyle = '#0e1620'; c.lineWidth = 2; c.beginPath(); c.moveTo(0, -8); c.lineTo(6, 5); c.lineTo(-6, 5); c.closePath(); c.fill(); c.stroke();
    c.restore();
    const m = Math.round(Math.hypot(tg.x - p.x, tg.z - p.z));
    label(c, m + ' m', S / 2 + Math.cos(a) * (r - 16), S / 2 + Math.sin(a) * (r - 16), { size: 9, color: col });
  }
  // Rim and a north marker that swings around as you turn
  c.strokeStyle = 'rgba(255,246,226,.85)'; c.lineWidth = 2; c.beginPath(); c.arc(S / 2, S / 2, S / 2 - 1.5, 0, Math.PI * 2); c.stroke();
  const a = -p.yaw - Math.PI / 2, r = S / 2 - 9;
  c.fillStyle = 'rgba(12,20,30,.85)'; c.beginPath(); c.arc(S / 2 + Math.cos(a) * r, S / 2 + Math.sin(a) * r, 7, 0, Math.PI * 2); c.fill();
  label(c, 'N', S / 2 + Math.cos(a) * r, S / 2 + Math.sin(a) * r, { size: 9, color: '#ffd166' });
}
function pin2(c, x, y0, col, icon, a = 1, k = 1) {
  const y = y0 - 12 * k;
  c.globalAlpha = a;
  c.fillStyle = col; c.strokeStyle = '#1d2a36'; c.lineWidth = 1.5;
  c.beginPath(); c.arc(x, y, 8.5 * k, Math.PI * 0.82, Math.PI * 2.18); c.lineTo(x, y0); c.closePath(); c.fill(); c.stroke();
  c.font = `${Math.round(10 * k)}px system-ui`; c.textAlign = 'center'; c.textBaseline = 'middle'; c.fillText(icon, x, y + 0.5);
  c.globalAlpha = 1;
}
function vehicle2(c, x, y, head, body, roof, w, l) {
  w = Math.max(4, w); l = Math.max(8, l);
  c.save(); c.translate(x, y); c.rotate(head);
  c.fillStyle = 'rgba(0,0,0,.35)'; c.fillRect(-w / 2 + 1.5, -l / 2 + 1.5, w, l);
  c.fillStyle = body; c.beginPath(); c.roundRect(-w / 2, -l / 2, w, l, Math.min(w, l) * 0.25); c.fill();
  c.fillStyle = roof; c.fillRect(-w / 2 + 1, -l / 2 + l * 0.3, w - 2, l * 0.4);
  c.fillStyle = '#fff6c0'; c.fillRect(-w / 2 + 1, -l / 2, Math.max(1.5, w * 0.2), 1.5); c.fillRect(w / 2 - 1 - Math.max(1.5, w * 0.2), -l / 2, Math.max(1.5, w * 0.2), 1.5);
  c.restore();
}

