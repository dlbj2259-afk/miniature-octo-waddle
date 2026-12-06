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

// Live layer: called every frame while the map is open.
export function drawMap(cv, s, fp, t) {
  const dpr = Math.min(2, window.devicePixelRatio || 1);
  const W = MAP_W, H = MAP_H;
  if (cv.width !== W * dpr) { cv.width = W * dpr; cv.height = H * dpr; }
  const c = cv.getContext('2d');
  c.setTransform(dpr, 0, 0, dpr, 0, 0);
  c.drawImage(drawBase(W, H, dpr), 0, 0, W, H);
  const P = mapper(W), now = Date.now(), pulse = 0.5 + 0.5 * Math.sin(t / 250);
  // Points of interest
  const poi = (x, z, icon, size = 13) => { c.font = `${size}px system-ui`; c.textAlign = 'center'; c.textBaseline = 'middle'; c.fillText(icon, P.x(x), P.y(z)); };
  poi(0, 32, s.district.bossWon ? '✅' : '🤖', 14);
  if (s.district.bossWon) poi(-7.5, 26, s.district.boss2Won ? '✅' : '🐍');
  poi(36.9, 15.6, s.district.boss3Won ? '✅' : '🐙');
  poi(11.3, 17, '🏁'); poi(-22.9, 11.2, '🛍️');
  poi(-20.5, 52.5, s.district.boss4Won ? '🛰️' : '🚀', 15); poi(-12, 44.7, '🔬'); poi(-5, 50.6, '🎛️', 11);
  for (const [id, x, z] of [['market', -17, 14.1], ['garage', 17, 14.1], ['harbor', 32.4, 13.6], ['sky', 6.4, 48]]) if (!s.district.patterns.includes(id)) poi(x, z, '📐', 12);
  poi(4.3, -25.7, '🧾', 11); poi(8.9, -26.4, '📦', 11);
  // Oakwood: requests, orders in the shop and the door to carry a box to
  const carried = s.carrying !== null && s.orders.find(o => o.id === s.carrying);
  for (const tOff of s.townOffers || []) { const h = houseById(tOff.house); if (h) pin(c, P, h, '#ffd166', '📮', 0.6 + pulse * 0.4); }
  for (const o of s.orders) if (o.town) { const h = houseById(o.town); if (h) pin(c, P, h, carried?.id === o.id ? '#5fe39a' : o.status === 'Ready' ? '#ff9b54' : '#79bdff', carried?.id === o.id ? '🚪' : '📦', carried?.id === o.id ? 0.7 + pulse * 0.5 : 1); }
  // Vans (from the save, so they're right even when the 3D view is off) and traffic
  for (const v of fp?.vans || []) {
    if (!v.g.visible) continue;
    const x = v.where ? v.where.x : v.x, z = v.where ? v.where.z : -20, head = v.where ? v.head || 0 : 0;
    vehicle(c, P, x, z, head, '#f4f6f8', '#24456e', 1.9, 4.2);
    if (v.where?.going) { c.strokeStyle = 'rgba(95,200,232,.7)'; c.lineWidth = 1.5; c.setLineDash([3, 3]); c.beginPath(); c.moveTo(P.x(x), P.y(z)); c.lineTo(P.x(v.where.h.door[0]), P.y(v.where.h.door[1])); c.stroke(); c.setLineDash([]); }
  }
  for (const car of fp?.blvdCars || []) { const p = car.g.position; vehicle(c, P, p.x, -p.z, car.L.dir > 0 ? Math.PI / 2 : -Math.PI / 2, '#' + car.g.children[0].material.color.getHexString(), '#1b1f24', 1.7, 3.8); }
  for (const car of fp?.traffic || []) { const p = car.g.position; vehicle(c, P, p.x, -p.z, car.head || 0, '#' + car.g.children[0].material.color.getHexString(), '#1b1f24', 1.7, 3.8); }
  // Neighbours and Biscuit
  for (const n of fp?.npcs || []) {
    c.fillStyle = (s.friends[n.name] || 0) >= 5 ? '#ffd166' : '#f4f0e4'; c.strokeStyle = '#1d2a36'; c.lineWidth = 1.2;
    c.beginPath(); c.arc(P.x(n.x), P.y(n.z), n.kid ? 2.2 : 2.8, 0, Math.PI * 2); c.fill(); c.stroke();
  }
  if (fp?.dog) { c.fillStyle = '#c9a26b'; c.beginPath(); c.arc(P.x(fp.dog.x), P.y(fp.dog.z), 1.8, 0, Math.PI * 2); c.fill(); }
  // The player, with a view cone
  const d = s.district, p = d.view === 'first' ? d.pose : DISTRICTS[0].spawn;
  c.save(); c.translate(P.x(p.x), P.y(p.z)); c.rotate(p.yaw);
  const g = c.createRadialGradient(0, 0, 2, 0, 0, 40); g.addColorStop(0, 'rgba(255,237,152,.45)'); g.addColorStop(1, 'rgba(255,237,152,0)');
  c.fillStyle = g; c.beginPath(); c.moveTo(0, 0); c.arc(0, 0, 40, -Math.PI / 2 - 0.6, -Math.PI / 2 + 0.6); c.closePath(); c.fill();
  c.fillStyle = '#ffed98'; c.strokeStyle = '#213744'; c.lineWidth = 2.5;
  const k = 1 + pulse * 0.12; c.scale(k, k);
  c.beginPath(); c.moveTo(0, -9); c.lineTo(6.5, 6.5); c.lineTo(0, 3); c.lineTo(-6.5, 6.5); c.closePath(); c.fill(); c.stroke();
  c.restore();
}
// The corner minimap: the live map, zoomed in and turned so the way you face is always up.
let full = null;
export function drawMini(cv, s, fp, t) {
  const S = cv.clientWidth; if (!S) return;
  const dpr = Math.min(2, window.devicePixelRatio || 1);
  if (cv.width !== Math.round(S * dpr)) cv.width = cv.height = Math.round(S * dpr);
  drawMap(full ||= document.createElement('canvas'), s, fp, t);
  const c = cv.getContext('2d'), P = mapper(MAP_W), p = s.district.pose, zoom = S / (44 * P.K);
  c.setTransform(dpr, 0, 0, dpr, 0, 0); c.clearRect(0, 0, S, S);
  c.save(); c.beginPath(); c.arc(S / 2, S / 2, S / 2 - 1, 0, Math.PI * 2); c.clip();
  c.fillStyle = '#1b2a33'; c.fillRect(0, 0, S, S);
  c.translate(S / 2, S / 2); c.rotate(-p.yaw); c.scale(zoom, zoom); c.translate(-P.x(p.x), -P.y(p.z));
  c.drawImage(full, 0, 0, MAP_W, MAP_H);
  // The walking route, if the player tapped somewhere to go
  const path = fp?.path || [];
  if (path.length) {
    c.strokeStyle = '#ffd166'; c.lineWidth = 2.2 / zoom; c.setLineDash([4 / zoom, 3 / zoom]); c.beginPath(); c.moveTo(P.x(p.x), P.y(p.z));
    for (const q of path) c.lineTo(P.x(q.x), P.y(q.z));
    c.stroke(); c.setLineDash([]);
  }
  c.restore();
  // Rim and a north marker that swings around as you turn
  c.strokeStyle = 'rgba(255,246,226,.85)'; c.lineWidth = 2; c.beginPath(); c.arc(S / 2, S / 2, S / 2 - 1.5, 0, Math.PI * 2); c.stroke();
  const a = -p.yaw - Math.PI / 2, r = S / 2 - 9;
  label(c, 'N', S / 2 + Math.cos(a) * r, S / 2 + Math.sin(a) * r, { size: 10, color: '#ffd166' });
}
function pin(c, P, h, col, icon, a = 1) {
  const x = P.x(h.door[0]), y = P.y(h.door[1]) - 10;
  c.globalAlpha = a;
  c.fillStyle = col; c.strokeStyle = '#1d2a36'; c.lineWidth = 1.5;
  c.beginPath(); c.arc(x, y, 8, Math.PI * 0.85, Math.PI * 2.15); c.lineTo(x, y + 12); c.closePath(); c.fill(); c.stroke();
  c.font = '9px system-ui'; c.textAlign = 'center'; c.textBaseline = 'middle'; c.fillText(icon, x, y);
  c.globalAlpha = 1;
}
function vehicle(c, P, x, z, head, body, roof, w, l) {
  c.save(); c.translate(P.x(x), P.y(z)); c.rotate(head);
  c.fillStyle = 'rgba(0,0,0,.3)'; c.fillRect(-w * P.K / 2 + 1, -l * P.K / 2 + 1, w * P.K, l * P.K);
  c.fillStyle = body; c.fillRect(-w * P.K / 2, -l * P.K / 2, w * P.K, l * P.K);
  c.fillStyle = roof; c.fillRect(-w * P.K / 2 + 1, -l * P.K / 2 + l * P.K * 0.3, w * P.K - 2, l * P.K * 0.4);
  c.fillStyle = '#fff6c0'; c.fillRect(-w * P.K / 2 + 1, -l * P.K / 2, 2, 1.5); c.fillRect(w * P.K / 2 - 3, -l * P.K / 2, 2, 1.5);
  c.restore();
}
