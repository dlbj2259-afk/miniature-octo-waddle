// Easter eggs: 25 hidden objects in the 3D world, secret codes, odd achievements and hidden UI clicks.
// buildEggs/updateEggs run inside the first-person view; createEggs is the game-side logic (rewards, journal).
import * as THREE from './vendor/three.module.min.js';
import { roundedBox } from './fp.js';
import { EGGS, EGG_PAY, eggById, HOUSES, sz } from './district.js';

// [x, z, approach x, approach z]: checked against the walk grid so every spot can be reached.
const GNOME_SPOTS = [[16.6, 51.0, 16.6, 50.0], [24.8, 45.1, 25.8, 45.1], [36.4, 56.8, 36.4, 55.8], [44.6, 38.6, 43.6, 39.2], [12.9, 33.6, 11.9, 33.6]];

function canvasTex(draw, w = 256, h = 128) {
  const cv = document.createElement('canvas'); cv.width = w; cv.height = h; draw(cv.getContext('2d'), w, h);
  const t = new THREE.CanvasTexture(cv); t.colorSpace = THREE.SRGBColorSpace; return t;
}

// ---------- 3D ----------
export function buildEggs(f) {
  const spots = f.eggSpots = [], fx = f.eggFx = {};
  const M = (c, o = {}) => f.mat(c, o.glow ? (o.e || c) : null, { rough: o.rough ?? 0.6, metal: o.metal ?? 0.05, glow: o.glow });
  // Spots south of Pike Street are listed in the original layout: sz() moves them south with the scenery.
  const spot = (id, x, z, ax = x, az = z, reach = 2.0, y = 0) => {
    z = sz(z); az = sz(az);
    const g = new THREE.Group(); g.position.set(x, y, -z); f.scene.add(g); f.cullable(g);
    const e = { id, x, z, ax, az, reach, g }; spots.push(e); return g;
  };
  const tag = (g, id) => g.traverse(m => { if (m.isMesh) { m.userData.station = { kind: 'egg', id }; f.pickables.push(m); m.castShadow = true; m.receiveShadow = true; } });
  const part = (g, x, y, z, w, h, d, mat, r = 0.02) => { const m = new THREE.Mesh(roundedBox(w, h, d, r, 1), typeof mat === 'string' ? M(mat) : mat); m.position.set(x, y + h / 2, -z); g.add(m); return m; };
  const ball = (g, x, y, z, r, mat, sx = 1, sy = 1, sz = 1, seg = 16) => { const m = new THREE.Mesh(new THREE.SphereGeometry(r, seg, Math.max(8, seg / 2)), typeof mat === 'string' ? M(mat) : mat); m.position.set(x, y, -z); m.scale.set(sx, sy, sz); g.add(m); return m; };
  const cyl = (g, x, y, z, r, h, mat, axis = 'y', r2 = r, seg = 16) => { const m = new THREE.Mesh(new THREE.CylinderGeometry(r2, r, h, seg), typeof mat === 'string' ? M(mat) : mat); if (axis === 'x') m.rotation.z = Math.PI / 2; if (axis === 'z') m.rotation.x = Math.PI / 2; m.position.set(x, y + (axis === 'y' ? h / 2 : 0), -z); g.add(m); return m; };
  const plane = (g, x, y, z, w, h, tex, rotY = 0, glow = 0.4) => { const m = new THREE.Mesh(new THREE.PlaneGeometry(w, h), new THREE.MeshStandardMaterial({ map: tex, emissiveMap: tex, emissive: new THREE.Color('#ffffff'), emissiveIntensity: glow, roughness: 0.6, transparent: true })); m.position.set(x, y, -z); m.rotation.y = rotY; g.add(m); return m; };

  // 1. Rubber duck in the park fountain
  { const g = spot('duck', -20.4, -8.6, -22.3, -8.6, 2.8, 0.52); const y = M('#ffd23a', { rough: 0.35 });
    ball(g, 0, 0.07, 0, 0.11, y, 1.25, 0.8, 1); ball(g, 0, 0.17, 0.06, 0.07, y); cyl(g, 0, 0.16, 0.13, 0.025, 0.05, M('#ff8a2a'), 'z');
    for (const x of [-0.035, 0.035]) ball(g, x, 0.19, 0.115, 0.012, '#111');
    tag(g, 'duck'); fx.duck = g; }
  // 2. Fairy door on a park tree
  { const g = spot('fairy', -24.33, -16, -23.2, -16, 2.0); g.rotation.y = -Math.PI / 2;
    part(g, 0, 0, 0, 0.2, 0.3, 0.03, M('#3f8a5a', { rough: 0.6 }), 0.012); ball(g, 0, 0.3, 0, 0.1, M('#3f8a5a', { rough: 0.6 }), 1, 0.5, 0.15); part(g, 0, 0, 0.01, 0.26, 0.04, 0.05, M('#9a9288'), 0.01);
    ball(g, 0.06, 0.14, 0.02, 0.012, M('#ffd166', { metal: 0.8, rough: 0.3 }));
    fx.fairyWin = ball(g, 0, 0.22, 0.02, 0.03, f.nightMat('#ffe7a8', '#ffcf6a', 0.05, 3));
    cyl(g, 0.2, 0, 0.1, 0.012, 0.08, '#f2e8d8'); ball(g, 0.2, 0.09, 0.1, 0.04, M('#e04f5f'), 1, 0.55, 1);
    tag(g, 'fairy'); }
  // 3. Crop circles (and a UFO that only comes at night)
  { const g = spot('crop', -17, -12.2, -17, -12.2, 2.4);
    const ringMat = new THREE.MeshStandardMaterial({ color: '#7fa055', roughness: 1, transparent: true, opacity: 0.85 });
    for (const [r0, r1] of [[0.25, 0.4], [0.7, 0.85], [1.15, 1.3]]) { const m = new THREE.Mesh(new THREE.RingGeometry(r0, r1, 40).rotateX(-Math.PI / 2), ringMat); m.position.y = 0.025; g.add(m); }
    const hit = new THREE.Mesh(new THREE.CylinderGeometry(1.3, 1.3, 0.04, 24), new THREE.MeshBasicMaterial({ visible: false })); hit.position.y = 0.02; g.add(hit);
    tag(g, 'crop');
    const u = new THREE.Group(); u.position.set(-17, 30, 12.2); u.visible = false; f.scene.add(u);
    const hull = new THREE.MeshStandardMaterial({ color: '#c9d3dc', metalness: 0.85, roughness: 0.25 });
    ball(u, 0, 0, 0, 1.6, hull, 1, 0.22, 1, 32); ball(u, 0, 0.25, 0, 0.6, new THREE.MeshStandardMaterial({ color: '#7fffd4', emissive: new THREE.Color('#3dffb0'), emissiveIntensity: 1.5, transparent: true, opacity: 0.8 }), 1, 0.8, 1);
    for (let k = 0; k < 8; k++) { const a = k / 8 * Math.PI * 2; ball(u, Math.cos(a) * 1.35, -0.05, Math.sin(a) * 1.35, 0.08, new THREE.MeshBasicMaterial({ color: k % 2 ? '#ff5af0' : '#5af0ff' })); }
    const beam = new THREE.Mesh(new THREE.CylinderGeometry(0.4, 1.4, 6, 24, 1, true), new THREE.MeshBasicMaterial({ color: '#9fffe0', transparent: true, opacity: 0.25, blending: THREE.AdditiveBlending, depthWrite: false, side: THREE.DoubleSide }));
    beam.position.y = -3.1; u.add(beam);
    fx.ufo = { g: u, beam, t: -1 }; }
  // 4. Founder bust in the Foundry
  { const g = spot('bust', -11.0, -6.5, -10.0, -6.5, 1.8); g.rotation.y = -Math.PI / 2;
    const stone = M('#b9b4aa', { rough: 0.7 });
    part(g, 0, 0, 0, 0.5, 1.0, 0.5, stone, 0.04); part(g, 0, 1.0, 0, 0.32, 0.12, 0.26, stone, 0.03); part(g, 0, 1.12, 0, 0.42, 0.22, 0.26, stone, 0.08);
    ball(g, 0, 1.52, 0, 0.17, stone, 0.95, 1.1, 1); ball(g, 0, 1.65, 0, 0.19, M('#d9b24a', { metal: 0.8, rough: 0.3 }), 1, 0.55, 1);
    part(g, 0, 0.55, 0.255, 0.34, 0.12, 0.01, M('#c9a24a', { metal: 0.8, rough: 0.3 }), 0.004);
    tag(g, 'bust'); }
  // 5. Spaghetti bin of failed prints
  { const g = spot('spaghetti', -11.0, -12, -10.0, -12, 1.8);
    cyl(g, 0, 0, 0, 0.32, 0.6, M('#3a4752', { rough: 0.5, metal: 0.4 }), 'y', 0.36, 20);
    const knot = new THREE.Mesh(new THREE.TorusKnotGeometry(0.2, 0.025, 120, 8, 3, 7), M('#ffd166', { rough: 0.5 }));
    knot.position.y = 0.66; knot.scale.y = 0.6; g.add(knot);
    const knot2 = new THREE.Mesh(new THREE.TorusKnotGeometry(0.16, 0.02, 100, 8, 2, 5), M('#ff7a59', { rough: 0.5 })); knot2.position.set(0.05, 0.72, 0); knot2.rotation.set(1, 0.4, 0); g.add(knot2);
    tag(g, 'spaghetti'); }
  // 6. DO NOT PRESS
  { const g = spot('redbutton', 11.2, -9, 10.1, -9, 1.8); g.rotation.y = Math.PI / 2;
    cyl(g, 0, 0, 0, 0.05, 1.0, M('#2b333a', { metal: 0.6, rough: 0.4 }));
    part(g, 0, 1.0, 0, 0.3, 0.16, 0.3, M('#ffcc33', { rough: 0.5 }), 0.03);
    fx.button = cyl(g, 0, 1.16, 0, 0.09, 0.07, M('#e0242f', { rough: 0.3, glow: 0.6, e: '#ff2030' }));
    const sign = canvasTex((c, w, h) => { c.fillStyle = '#1a1a1a'; c.fillRect(0, 0, w, h); c.fillStyle = '#ffcc33'; for (let x = -h; x < w; x += 40) { c.beginPath(); c.moveTo(x, h); c.lineTo(x + 20, h); c.lineTo(x + 20 + h * 0.3, h - 18); c.lineTo(x + h * 0.3, h - 18); c.fill(); } c.fillStyle = '#ff3b3b'; c.font = 'bold 44px Inter, sans-serif'; c.textAlign = 'center'; c.fillText('DO NOT', w / 2, 52); c.fillText('PRESS', w / 2, 96); });
    plane(g, 0, 0.75, 0.06, 0.3, 0.15, sign, 0, 0.3);
    tag(g, 'redbutton'); }
  // 7. Retro arcade cabinet
  { const g = spot('arcade', -25.3, 12, -24.2, 12, 1.9); g.rotation.y = -Math.PI / 2;
    const body = M('#4b2a7a', { rough: 0.45 });
    part(g, 0, 0, 0, 0.72, 1.0, 0.66, body, 0.03); part(g, 0, 1.0, -0.12, 0.72, 0.8, 0.42, body, 0.03); part(g, 0, 0.95, 0.12, 0.7, 0.08, 0.3, M('#1d1d24'), 0.02);
    ball(g, -0.14, 1.05, 0.14, 0.035, M('#e04f5f', { rough: 0.3 })); cyl(g, -0.14, 1.03, 0.14, 0.01, 0.04, '#222');
    for (let k = 0; k < 3; k++) cyl(g, 0.04 + k * 0.08, 1.03, 0.16, 0.022, 0.02, ['#5be0c6', '#ffd166', '#79bdff'][k]);
    const scr = canvasTex((c, w, h) => { c.fillStyle = '#050510'; c.fillRect(0, 0, w, h); c.fillStyle = '#5be0c6'; c.font = 'bold 18px monospace'; c.textAlign = 'center'; c.fillText('HI-SCORE', w / 2, 26); c.fillStyle = '#ffd166'; c.fillText('WOOGZ  999999', w / 2, 50); c.fillStyle = '#ff5af0'; for (let k = 0; k < 7; k++) c.fillRect(30 + k * 30, 70 + (k % 2) * 8, 16, 12); c.fillStyle = '#fff'; c.fillText('INSERT COIN', w / 2, 116); });
    const s = plane(g, 0, 1.45, 0.095, 0.56, 0.42, scr, 0, 1.4); s.rotation.x = -0.12;
    const mq = canvasTex((c, w, h) => { const gr = c.createLinearGradient(0, 0, w, 0); gr.addColorStop(0, '#ff5af0'); gr.addColorStop(1, '#5af0ff'); c.fillStyle = gr; c.fillRect(0, 0, w, h); c.fillStyle = '#16102a'; c.font = 'bold 56px Inter, sans-serif'; c.textAlign = 'center'; c.fillText('SPOOL RUN', w / 2, 84); });
    plane(g, 0, 1.73, 0.1, 0.66, 0.13, mq, 0, 1.6);
    tag(g, 'arcade'); }
  // 8. Cat asleep on the yellow taxi roof
  { const g = spot('cat', 16.4, -4.6, 16.4, -2.9, 2.1, 1.25);
    const fur = M('#e39a4c', { rough: 0.9 });
    ball(g, 0, 0.08, 0, 0.16, fur, 1.3, 0.55, 1); ball(g, 0.16, 0.12, 0.05, 0.085, fur);
    for (const z of [0.0, 0.1]) { const e = new THREE.Mesh(new THREE.ConeGeometry(0.03, 0.06, 4), fur); e.position.set(0.17, 0.21, -z); g.add(e); }
    const tail = new THREE.Mesh(new THREE.TorusGeometry(0.15, 0.025, 6, 16, Math.PI * 1.2), fur); tail.rotation.x = Math.PI / 2; tail.position.set(-0.05, 0.05, 0); g.add(tail);
    fx.cat = g; tag(g, 'cat'); }
  // 9. Payphone on the avenue
  { const g = spot('payphone', -4.8, 15, -3.6, 15, 1.9); g.rotation.y = Math.PI / 2;
    const steel = M('#9aa5ad', { metal: 0.7, rough: 0.35 });
    cyl(g, 0, 0, 0, 0.05, 1.1, steel); part(g, 0, 1.0, 0, 0.42, 0.62, 0.22, M('#2a5ea8', { rough: 0.4, metal: 0.3 }), 0.03);
    part(g, 0, 1.08, 0.115, 0.26, 0.4, 0.02, steel, 0.01);
    for (let k = 0; k < 12; k++) part(g, -0.06 + (k % 3) * 0.06, 1.14 + Math.floor(k / 3) * 0.06, 0.13, 0.04, 0.04, 0.012, M('#e8ecef'), 0.008);
    fx.handset = part(g, -0.17, 1.15, 0.13, 0.06, 0.32, 0.06, M('#16191d'), 0.025);
    const sign = canvasTex((c, w, h) => { c.fillStyle = '#2a5ea8'; c.fillRect(0, 0, w, h); c.fillStyle = '#fff'; c.font = 'bold 54px Inter, sans-serif'; c.textAlign = 'center'; c.fillText('☎ PHONE', w / 2, 84); });
    plane(g, 0, 1.72, 0.115, 0.4, 0.1, sign, 0, 0.6);
    tag(g, 'payphone'); }
  // 10. Vending machine
  { const g = spot('vending', 4.7, 15.5, 3.6, 15.5, 1.9); g.rotation.y = Math.PI / 2;
    part(g, 0, 0, 0, 0.9, 1.9, 0.75, M('#d8343f', { rough: 0.35, metal: 0.2 }), 0.04);
    const glass = canvasTex((c, w, h) => { c.fillStyle = '#10151c'; c.fillRect(0, 0, w, h); const cols = ['#ff9b54', '#5be0c6', '#ffd166', '#79bdff', '#bc9cfc', '#5fd48f']; for (let r = 0; r < 5; r++) { c.fillStyle = '#3a4450'; c.fillRect(8, 40 + r * 46, w - 16, 4); for (let k = 0; k < 6; k++) { c.fillStyle = cols[(r + k) % 6]; c.fillRect(16 + k * 38, 14 + r * 46, 24, 26); } } }, 256, 256);
    plane(g, -0.08, 1.15, 0.378, 0.6, 0.95, glass, 0, 0.9);
    part(g, 0.33, 1.0, 0.37, 0.12, 0.3, 0.02, M('#16191d'), 0.01); part(g, -0.08, 0.2, 0.37, 0.6, 0.14, 0.02, M('#16191d'), 0.01);
    const logo = canvasTex((c, w, h) => { c.fillStyle = '#d8343f'; c.fillRect(0, 0, w, h); c.fillStyle = '#fff'; c.font = 'italic bold 60px Georgia, serif'; c.textAlign = 'center'; c.fillText('Fizz!', w / 2, 86); });
    plane(g, 0, 1.75, 0.378, 0.7, 0.18, logo, 0, 0.5);
    tag(g, 'vending'); }
  // 11. Benchy in the harbour basin
  const benchy = (g, s = 1) => {
    const p = M('#ff8a3d', { rough: 0.5 });
    part(g, 0, 0, 0, 0.3 * s, 0.12 * s, 0.5 * s, p, 0.06 * s); part(g, 0, 0.12 * s, 0.17 * s, 0.24 * s, 0.03 * s, 0.14 * s, p, 0.01 * s);
    part(g, 0, 0.12 * s, -0.06 * s, 0.24 * s, 0.17 * s, 0.22 * s, p, 0.02 * s); part(g, 0, 0.29 * s, -0.06 * s, 0.28 * s, 0.03 * s, 0.26 * s, p, 0.01 * s);
    cyl(g, 0, 0.32 * s, -0.12 * s, 0.035 * s, 0.1 * s, p);
    cyl(g, 0, 0.22 * s, 0.06 * s, 0.03 * s, 0.03 * s, M('#1a1a1a'), 'z');
  };
  { const g = spot('benchy', 39.6, 9.3, 39.6, 7.2, 2.8, 0.08); g.rotation.y = 0.6; benchy(g); tag(g, 'benchy'); fx.benchy = g;
    const big = new THREE.Group(); big.position.set(36, 0, 10); big.rotation.y = -0.8; benchy(big, 9); big.traverse(m => { if (m.isMesh) m.castShadow = true; }); big.visible = false; f.scene.add(big); fx.bigBenchy = { g: big, until: 0 }; }
  // 12. Message in a bottle
  { const g = spot('bottle', 31, -2.6, 31, -0.4, 2.8, 0.05); g.rotation.y = 0.9;
    const glass = new THREE.MeshStandardMaterial({ color: '#4fae6a', transparent: true, opacity: 0.55, roughness: 0.05, metalness: 0.2 });
    cyl(g, 0, 0.07, 0, 0.06, 0.24, glass, 'x'); cyl(g, 0.16, 0.07, 0, 0.025, 0.08, glass, 'x'); cyl(g, 0.21, 0.07, 0, 0.022, 0.03, M('#8a5a3a'), 'x');
    cyl(g, 0, 0.07, 0, 0.03, 0.16, M('#f4ead2'), 'x');
    tag(g, 'bottle'); fx.bottle = g; }
  // 13. Frog on a lily pad
  { const g = spot('frog', 38.0, 29.6, 36.2, 29.6, 2.6, 0.05);
    cyl(g, 0, 0, 0, 0.22, 0.01, M('#3f8f3a', { rough: 0.6 }), 'y', 0.22, 20);
    const frog = new THREE.Group(); g.add(frog); const gr = M('#5fbf3a', { rough: 0.45 });
    ball(frog, 0, 0.06, 0, 0.07, gr, 1.2, 0.7, 1); for (const x of [-0.035, 0.035]) { ball(frog, x, 0.1, 0.04, 0.022, gr); ball(frog, x, 0.11, 0.055, 0.011, '#111'); }
    tag(g, 'frog'); fx.frog = { g: frog, hop: 0 }; }
  // 14. The wandering gnome
  { const [x, z, ax, az] = GNOME_SPOTS[0]; const g = spot('gnome', x, z, ax, az, 1.9);
    cyl(g, 0, 0, 0, 0.1, 0.18, M('#2f6fb0'), 'y', 0.12); ball(g, 0, 0.26, 0, 0.08, M('#f2c9a0'));
    ball(g, 0, 0.2, 0.04, 0.08, M('#f4f4f4'), 1, 1.1, 0.6);
    const hat = new THREE.Mesh(new THREE.ConeGeometry(0.09, 0.24, 14), M('#d8343f')); hat.position.y = 0.42; g.add(hat);
    ball(g, 0, 0.27, 0.075, 0.025, M('#e59a8a'));
    tag(g, 'gnome'); fx.gnome = g; }
  if (f.s?.eggData?.gnomeAt) moveGnome(f, f.s.eggData.gnomeAt);
  // 15. Time capsule mound
  { const g = spot('capsule', 18.75, 35.4, 18.75, 36.6, 1.9);
    ball(g, 0, 0, 0, 0.45, M('#6b4a2e', { rough: 1 }), 1, 0.3, 1);
    cyl(g, 0.25, 0.1, 0, 0.015, 0.5, M('#8a5a3a'), 'y'); part(g, 0.25, 0.55, 0, 0.14, 0.18, 0.02, M('#9aa5ad', { metal: 0.7, rough: 0.35 }), 0.01);
    tag(g, 'capsule'); }
  // 16. Toy dinosaur in the sandbox
  { const g = spot('dino', 14.4, 26, 14.4, 27.2, 1.8, 0.1); g.rotation.y = 0.8; const gr = M('#4fae4a', { rough: 0.5 });
    part(g, 0, 0.12, 0, 0.12, 0.13, 0.22, gr, 0.05); part(g, 0, 0.2, 0.13, 0.1, 0.1, 0.13, gr, 0.04); part(g, 0, 0.1, -0.16, 0.06, 0.06, 0.16, gr, 0.025);
    for (const x of [-0.04, 0.04]) { part(g, x, 0, -0.02, 0.04, 0.13, 0.05, gr, 0.015); ball(g, x * 0.9, 0.27, 0.17, 0.012, '#111'); }
    tag(g, 'dino'); }
  // 17. Cactus in sunglasses by the post office
  { const g = spot('cactus', 29.9, 24.9, 29.0, 24.9, 1.8);
    cyl(g, 0, 0, 0, 0.14, 0.2, M('#b5543c', { rough: 0.8 }), 'y', 0.17); const gr = M('#3f9a4a', { rough: 0.7 });
    cyl(g, 0, 0.2, 0, 0.08, 0.42, gr); ball(g, 0, 0.62, 0, 0.08, gr); cyl(g, 0.11, 0.36, 0, 0.035, 0.14, gr); ball(g, 0.11, 0.5, 0, 0.035, gr);
    part(g, 0, 0.53, 0.075, 0.15, 0.04, 0.02, M('#111', { rough: 0.1, metal: 0.6 }), 0.012);
    tag(g, 'cactus'); }
  // 18. Disco ball in the vault
  { const g = spot('disco', -8.8, 28, -7.6, 28, 2.2); cyl(g, 0, 0, 0, 0.03, 2.0, M('#2b333a', { metal: 0.6 }));
    const db = new THREE.Mesh(new THREE.IcosahedronGeometry(0.28, 1), new THREE.MeshStandardMaterial({ color: '#e8eef2', metalness: 1, roughness: 0.08, flatShading: true }));
    db.material.userData.envBoost = 2.5; f.enhance(db.material);
    db.position.y = 2.2; g.add(db); fx.disco = db; tag(g, 'disco'); }
  // 19. Glowing graffiti on the back of the vault
  { const g = spot('graffiti', -10.35, 33, -11.6, 33, 2.4); g.rotation.y = -Math.PI / 2;
    const art = canvasTex((c, w, h) => {
      c.clearRect(0, 0, w, h); c.lineCap = c.lineJoin = 'round';
      c.strokeStyle = '#ff5af0'; c.lineWidth = 26; c.beginPath(); c.moveTo(30, 40); c.lineTo(80, 210); c.lineTo(128, 90); c.lineTo(176, 210); c.lineTo(226, 40); c.stroke();
      c.strokeStyle = '#5af0ff'; c.lineWidth = 8; c.stroke();
      c.fillStyle = '#ffd166'; for (let k = 0; k < 40; k++) c.fillRect(Math.random() * w, Math.random() * h, 3, 3);
      c.fillStyle = '#fff'; c.font = 'bold 22px Inter, sans-serif'; c.fillText('248', 190, 238);
    }, 256, 256);
    const m = new THREE.Mesh(new THREE.PlaneGeometry(1.8, 1.8), f.nightMat('#ffffff', '#ffffff', 0.25, 1.6, { map: art, emap: art }));
    m.material.transparent = true; m.position.y = 1.4; g.add(m); tag(g, 'graffiti'); }
  // 20. Golden nozzle in the parking lot corner
  { const g = spot('nozzle', 15.0, -17.3, 15.0, -16.2, 1.9);
    part(g, 0, 0, 0, 0.3, 0.22, 0.3, M('#7a5a3a', { rough: 0.9 }), 0.02);
    const gold = new THREE.MeshStandardMaterial({ color: '#ffcf4a', metalness: 1, roughness: 0.15, emissive: new THREE.Color('#ff9b1a'), emissiveIntensity: 0.25 }); f.enhance(gold);
    const n = new THREE.Group(); n.position.y = 0.32; g.add(n);
    cyl(n, 0, 0, 0, 0.05, 0.08, gold, 'y', 0.05, 6); const tip = new THREE.Mesh(new THREE.ConeGeometry(0.04, 0.07, 12).rotateX(Math.PI), gold); tip.position.y = -0.035; n.add(tip);
    fx.nozzle = n; tag(g, 'nozzle'); }
  // 21. A giant lost glove in Harbour Row
  { const g = spot('glove', 31, 22.4, 31, 23.5, 1.9); g.rotation.y = 0.5; const c = M('#d9a441', { rough: 0.9 });
    part(g, 0, 0, 0, 0.42, 0.1, 0.38, c, 0.05); for (let k = 0; k < 4; k++) part(g, -0.15 + k * 0.1, 0, 0.32, 0.08, 0.08, 0.28, c, 0.035);
    part(g, 0.26, 0, 0.05, 0.1, 0.08, 0.22, c, 0.035); part(g, 0, 0, -0.26, 0.4, 0.12, 0.18, M('#2f6fb0', { rough: 0.9 }), 0.05);
    tag(g, 'glove'); }
  // 22. A traffic cone at a party
  { const g = spot('cone', -26.9, 1.5, -25.8, 1.5, 1.8);
    part(g, 0, 0, 0, 0.42, 0.04, 0.42, M('#ff6a1a', { rough: 0.5 }), 0.01);
    const cone = new THREE.Mesh(new THREE.ConeGeometry(0.16, 0.6, 20), M('#ff6a1a', { rough: 0.45 })); cone.position.y = 0.34; g.add(cone);
    cyl(g, 0, 0.28, 0, 0.115, 0.07, M('#f4f4f4', { rough: 0.4 }), 'y', 0.1);
    const hat = new THREE.Mesh(new THREE.ConeGeometry(0.07, 0.22, 14), new THREE.MeshStandardMaterial({ map: canvasTex((c, w, h) => { const cols = ['#ff5af0', '#ffd166', '#5af0ff', '#5fd48f']; for (let k = 0; k < 8; k++) { c.fillStyle = cols[k % 4]; c.fillRect(k * 32, 0, 32, h); } }), roughness: 0.6 }));
    hat.position.y = 0.72; hat.rotation.z = 0.25; g.add(hat); ball(g, -0.03, 0.83, 0, 0.025, M('#ffd166'));
    tag(g, 'cone'); fx.cone = g; }
  // 23. Dead letter box
  { const g = spot('letter', 46.2, 41.4, 45.1, 41.4, 1.9); g.rotation.y = Math.PI / 2;
    cyl(g, 0, 0, 0, 0.04, 0.9, M('#2b333a', { metal: 0.5 })); part(g, 0, 0.9, 0, 0.24, 0.24, 0.42, M('#5a6b4a', { rough: 0.7, metal: 0.3 }), 0.1);
    fx.flag = part(g, 0.13, 1.0, 0, 0.02, 0.18, 0.05, M('#e0242f'), 0.008);
    part(g, 0, 1.0, 0.215, 0.18, 0.04, 0.01, M('#111'), 0.004);
    tag(g, 'letter'); }
  // 24. Skateboard by the court
  { const g = spot('skate', 38.4, 51.8, 38.4, 50.8, 1.8); g.rotation.y = 0.4;
    const deck = part(g, 0, 0.07, 0, 0.2, 0.025, 0.78, M('#2b2b33', { rough: 0.7 }), 0.012);
    part(g, 0, 0.096, 0, 0.16, 0.004, 0.5, new THREE.MeshStandardMaterial({ map: canvasTex((c, w, h) => { c.fillStyle = '#ff5af0'; c.fillRect(0, 0, w, h); c.fillStyle = '#ffd166'; c.font = 'bold 70px Inter, sans-serif'; c.textAlign = 'center'; c.fillText('W', w / 2, 92); }), roughness: 0.6 }), 0.002);
    for (const z of [-0.26, 0.26]) for (const x of [-0.08, 0.08]) cyl(g, x, 0.035, z, 0.035, 0.03, M('#f4e04a'), 'x');
    tag(g, 'skate'); fx.skate = g; void deck; }
  // 25. Basketball
  { const g = spot('hoops', 41.3, 53.6, 41.3, 52.6, 1.8);
    const tex = canvasTex((c, w, h) => { c.fillStyle = '#e8732a'; c.fillRect(0, 0, w, h); c.strokeStyle = '#2a1a10'; c.lineWidth = 5; for (const x of [w / 4, w / 2, 3 * w / 4]) { c.beginPath(); c.moveTo(x, 0); c.lineTo(x, h); c.stroke(); } c.beginPath(); c.moveTo(0, h / 2); c.lineTo(w, h / 2); c.stroke(); });
    const b = ball(g, 0, 0.12, 0, 0.12, new THREE.MeshStandardMaterial({ map: tex, roughness: 0.7 }), 1, 1, 1, 20);
    fx.ball = { m: b, t: -1 }; tag(g, 'hoops'); }
}

// Move the gnome to one of his hiding spots.
export function moveGnome(f, k) {
  const e = f.eggSpots?.find(s => s.id === 'gnome'); if (!e) return;
  const [x, z, ax, az] = GNOME_SPOTS[k % GNOME_SPOTS.length];
  e.x = x; e.z = z; e.ax = ax; e.az = az; e.g.position.set(x, 0, -z); e.g.rotation.y = Math.random() * 6;
}

export function updateEggs(f, dt) {
  const fx = f.eggFx; if (!fx) return;
  const t = f.t;
  if (fx.duck) { fx.duck.position.y = 0.52 + Math.sin(t * 2.2) * 0.012; fx.duck.rotation.y = Math.sin(t * 0.4) * 1.5 + (fx.duckSpin > 0 ? (fx.duckSpin -= dt) * 12 : 0); }
  if (fx.benchy) { fx.benchy.position.y = 0.08 + Math.sin(t * 1.6) * 0.02; fx.benchy.rotation.z = Math.sin(t * 1.3) * 0.05; }
  if (fx.bottle) { fx.bottle.position.y = 0.05 + Math.sin(t * 1.9 + 1) * 0.02; fx.bottle.rotation.x = Math.sin(t * 1.4) * 0.15; }
  if (fx.disco) fx.disco.rotation.y += dt * (document.body.classList.contains('disco') ? 4 : 0.5);
  if (fx.nozzle) { fx.nozzle.rotation.y += dt * 1.2; fx.nozzle.position.y = 0.32 + Math.sin(t * 2) * 0.02; }
  if (fx.cat) fx.cat.scale.y = 1 + Math.sin(t * 1.6) * 0.03;
  if (fx.frog?.hop > 0) { fx.frog.hop -= dt; const k = Math.max(0, fx.frog.hop) / 0.6; fx.frog.g.position.y = Math.sin(k * Math.PI) * 0.25; fx.frog.g.rotation.y += dt * 6; } else if (fx.frog) fx.frog.g.position.y = 0;
  if (fx.ball?.t >= 0) { fx.ball.t += dt; const k = fx.ball.t; fx.ball.m.position.y = 0.12 + Math.abs(Math.sin(k * 6)) * 1.2 * Math.max(0, 1 - k / 1.5); if (k > 1.5) fx.ball.t = -1; }
  if (fx.skateT > 0) { fx.skateT -= dt; fx.skate.rotation.z = (1 - fx.skateT / 0.7) * Math.PI * 2; fx.skate.position.y = Math.sin((1 - fx.skateT / 0.7) * Math.PI) * 0.4; if (fx.skateT <= 0) { fx.skate.rotation.z = 0; fx.skate.position.y = 0; } }
  if (fx.buttonT > 0) { fx.buttonT -= dt; fx.button.position.y = 1.16 + 0.035 - (fx.buttonT > 0 ? 0.03 : 0); } else if (fx.button) fx.button.position.y = 1.195;
  if (fx.handset) { const ring = f.phoneRinging; fx.handset.position.x = -0.17 + (ring ? Math.sin(t * 60) * 0.01 : 0); }
  if (fx.flag) fx.flag.rotation.z = fx.flagUp ? -Math.PI / 2 : 0;
  if (fx.cone) fx.cone.rotation.y = Math.sin(t * 3) * 0.1;
  // UFO visit: arrive, beam down, leave
  const u = fx.ufo;
  if (u && u.t >= 0) {
    u.t += dt; const k = u.t;
    u.g.visible = true; u.g.rotation.y += dt * 2;
    u.g.position.y = k < 2 ? 30 - 24 * (k / 2) : k < 6.5 ? 6 + Math.sin(k * 3) * 0.2 : 6 + (k - 6.5) * 14;
    u.beam.visible = k > 2.2 && k < 6.3; u.beam.material.opacity = 0.2 + Math.sin(k * 20) * 0.06;
    if (k > 9) { u.t = -1; u.g.visible = false; }
  }
  const bb = fx.bigBenchy;
  if (bb) { bb.g.visible = Date.now() < bb.until; if (bb.g.visible) { bb.g.position.y = Math.sin(t * 0.9) * 0.15; bb.g.rotation.z = Math.sin(t * 0.7) * 0.03; } }
}

// ---------- game logic ----------
export function createEggs(ctx) {
  const { state: S, sfx, toast, banner, coins, celebrate, commit } = ctx;
  const fp = () => ctx.fp();
  const data = () => (S.eggData ||= {});
  let buf = '', konami = [], spinWin = [], idle = 0, lastPose = null, ringT = 40 + Math.random() * 40, ringFor = 0, ringBeep = 0;
  const KONAMI = ['arrowup', 'arrowup', 'arrowdown', 'arrowdown', 'arrowleft', 'arrowright', 'arrowleft', 'arrowright', 'b', 'a'];
  const has = id => S.eggs.includes(id);
  const say = (text, kind = 'good', ms = 4200) => toast(text, kind, ms);

  function found(id) {
    const e = eggById(id); if (!e || has(id)) return false;
    S.eggs.push(id);
    const pay = EGG_PAY[e.cat] || 100; S.cash += pay; S.xp += 25;
    sfx.chime(); coins(6);
    const n = S.eggs.length, N = EGGS.length;
    setTimeout(() => toast(`🥚 Easter egg ${n}/${N}: ${e.icon} ${e.name} · +$${pay} +25 XP`, 'gold', 5200), 250);
    if (n === 10 || n === 25) { banner(`🥚 ${n} Easter eggs found`, n === 10 ? 'Egg hunter · bonus $1,000' : 'Egg detective · bonus $5,000', 'gold'); S.cash += n === 10 ? 1000 : 5000; celebrate(1.5); }
    if (n === N) { banner('🐉 EGG LEGEND', `All ${N} secrets found · bonus $24,800`, 'gold'); S.cash += 24800; celebrate(3); sfx.fanfare(); }
    commit(); return true;
  }

  // Disco: hue-cycling 3D view for a while
  function disco(sec = 20) {
    document.body.classList.add('disco'); clearTimeout(ctx._disco);
    ctx._disco = setTimeout(() => document.body.classList.remove('disco'), sec * 1000);
    sfx.level();
  }
  function rain(colors, n = 140) { ctx.confetti?.(colors, n); }

  const PHONE = ['“The filament… is coming from inside the house.”', '“Your bed is not level. We know.”', '“Is your printer running? Better go catch it!”', '“Meet me at the Benchy at midnight.”', '“The gnome knows what you did.”', '“Wrong number. Unless you’re Woogz?”'];
  const SNACKS = ['a can of Fizz! Cherry', 'a bag of Pontiac Chips', 'a suspiciously warm soda', 'a granola bar from 2009', 'a bottle of Nozzle Cooler'];

  function use(id) {
    const f = fp(), fx = f?.eggFx || {}, d = data();
    switch (id) {
      case 'duck': sfx.tone(1400, 0.12, 'sine', 0, 0.3, 900); sfx.tone(1700, 0.1, 'sine', 0.12, 0.25, 700); fx.duckSpin = 1; say('🦆 Squeak!'); return found('duck');
      case 'fairy': sfx.tone(1800, 0.05, 'triangle', 0, 0.2); sfx.tone(2400, 0.05, 'triangle', 0.07, 0.2); say(f?.night > 0.5 ? '🧚 A tiny light flickers inside. “We’re closed!” squeaks a tiny voice.' : '🧚 You knock on a door the size of your hand. Somebody very small lives here.'); return found('fairy');
      case 'crop':
        if (!f || f.night < 0.5) { sfx.click(); return say('🌾 The grass is flattened into perfect circles. Something might happen here after dark…', '', 4500); }
        if (fx.ufo && fx.ufo.t < 0) { fx.ufo.t = 0; sfx.whoosh(); setTimeout(() => { sfx.tone(300, 1.6, 'sine', 0, 0.25, 900); }, 2200); }
        say('👽 A light in the sky… it’s coming down!', 'gold', 5000); return found('crop');
      case 'bust': sfx.sting(); say('🗿 “WOOGZ · FOUNDER · Every great shop starts with one printer and a bad first layer.”', '', 5200); return found('bust');
      case 'spaghetti': sfx.tone(200, 0.3, 'sawtooth', 0, 0.2, -80); rain(['#ffd166', '#ffe08a', '#ff7a59']); say('🍝 A bin of failed prints. The sign upstairs is right: 0 days without spaghetti.'); return found('spaghetti');
      case 'redbutton': {
        d.presses = (d.presses || 0) + 1; fx.buttonT = 0.25; sfx.alarm();
        const lines = ['🔴 …nothing happened. Probably.', '🔴 A distant printer beeps nervously.', '🔴 Somewhere in Pontiac, a gnome sneezes.', '🔴 The lights flicker. Just a little.', '🔴 It says DO NOT PRESS.', '🔴 Please stop.', '🔴 You are being watched.', '🔴 Biscuit looks disappointed in you.', '🔴 One more and I’m telling Woogz.'];
        if (d.presses >= 10 && !has('stubborn')) { S.cash += 500; celebrate(1); found('redbutton'); return found('stubborn'); }
        say(lines[(d.presses - 1) % lines.length], '', 3000); commit(); return found('redbutton');
      }
      case 'arcade': [523, 659, 784, 1046, 784, 1046].forEach((fq, i) => sfx.tone(fq, 0.08, 'square', i * 0.08, 0.18)); say('🕹️ SPOOL RUN · HI-SCORE: WOOGZ 999,999 · YOU: 0. Insert coin to continue.'); return found('arcade');
      case 'cat': sfx.tone(700, 0.25, 'sine', 0, 0.2, -250); sfx.tone(500, 0.3, 'sine', 0.25, 0.15, 150); say(has('cat') ? '😼 The cat has already allowed one (1) pet. Do not push your luck.' : '😺 Mrrrow. The cat stretches and allows exactly one (1) pet.'); return found('cat');
      case 'payphone':
        if (!f?.phoneRinging) { sfx.tone(425, 0.8, 'sine', 0, 0.15); return say('☎️ Dial tone. Nobody’s calling… yet. It rings sometimes.', '', 3500); }
        f.phoneRinging = false; ringFor = 0; sfx.chat(); say('☎️ You pick up. ' + PHONE[Math.floor(Math.random() * PHONE.length)] + ' Click.', 'gold', 5500); return found('payphone');
      case 'vending':
        if (S.cash < 2) { sfx.error(); return say('🥤 You need $2.', 'warn'); }
        S.cash -= 2; d.snacks = (d.snacks || 0) + 1; sfx.clank(); commit();
        if (d.snacks % 3 === 0) say('🥤 THUNK. It ate your $2 and gave you nothing. Classic.', 'warn');
        else say('🥤 Clunk! You got ' + SNACKS[d.snacks % SNACKS.length] + '.');
        return found('vending');
      case 'benchy': sfx.tone(196, 0.5, 'triangle', 0, 0.3); sfx.tone(262, 0.6, 'triangle', 0.25, 0.25); say('🚤 The legendary 3DBenchy. Every printer’s first boat. It floats!'); return found('benchy');
      case 'bottle': sfx.perfect(); say('🍾 A note inside: “If found, return to Woogz. Also, level your bed.”', 'gold', 5500); return found('bottle');
      case 'frog': if (fx.frog) fx.frog.hop = 0.6; sfx.tone(180, 0.12, 'square', 0, 0.3, 60); sfx.tone(160, 0.14, 'square', 0.15, 0.3, 40); say('🐸 Ribbit.'); return found('frog');
      case 'gnome': {
        d.gnome = d.gnome || []; const k = d.gnomeAt || 0;
        if (!d.gnome.includes(k)) d.gnome.push(k);
        sfx.tone(900, 0.06, 'triangle', 0, 0.25); sfx.tone(600, 0.1, 'triangle', 0.06, 0.25);
        const first = found('gnome');
        if (d.gnome.length >= 5) found('gnomes');
        d.gnomeAt = [1, 2, 3, 4].map(j => (k + j) % 5).find(j => !d.gnome.includes(j)) ?? (k + 1 + Math.floor(Math.random() * 4)) % 5; if (f) { setTimeout(() => moveGnome(f, d.gnomeAt), 900); }
        say(d.gnome.length >= 5 ? '🧙 Got him again! He’s run out of hiding spots.' : `🧙 Found the gnome! (${d.gnome.length}/5 hiding spots) …blink, and he’s gone again.`, '', 4200);
        commit(); return first;
      }
      case 'capsule': sfx.chime(); say('⏳ You dig up a time capsule: “Pontiac, 1999. Dear future: are hoverboards real yet?”', 'gold', 5500); return found('capsule');
      case 'dino': sfx.roar(); say('🦖 RAWR. A 1:20 scale T. rex. Benny’s been looking for this everywhere.'); return found('dino');
      case 'cactus': sfx.tone(880, 0.1, 'triangle', 0, 0.2); say('🌵 A cactus in sunglasses. Too cool to water.'); return found('cactus');
      case 'disco': disco(20); say('🪩 The Signal Vault drops the beat. Disco mode for 20 seconds!', 'gold'); return found('disco');
      case 'graffiti': sfx.tone(3000, 0.35, 'sawtooth', 0, 0.06, -1200); say('🎨 Fresh paint: a giant glowing W and “248”. Somebody’s a fan.'); return found('graffiti');
      case 'nozzle': sfx.fanfare(); say('✨ A GOLDEN 0.4 mm NOZZLE. Legend says it has never clogged.', 'gold', 5000); return found('nozzle');
      case 'glove': sfx.click(); say('🧤 A work glove, size XXXL. Whoever lost this has enormous hands. Or tentacles.'); return found('glove');
      case 'cone': rain(['#ff5af0', '#ffd166', '#5af0ff', '#5fd48f'], 90); sfx.tone(660, 0.1, 'square', 0, 0.2); sfx.tone(880, 0.1, 'square', 0.1, 0.2); say('🥳 A traffic cone at a party. It’s having a better time than you.'); return found('cone');
      case 'letter': fx.flagUp = true; sfx.chime(); say('✉️ A letter addressed to… you? “Thanks for playing. Keep printing. — W”', 'gold', 5500); return found('letter');
      case 'skate': fx.skateT = 0.7; sfx.whoosh(); setTimeout(() => sfx.clank(), 600); say('🛹 You attempt a kickflip. You do not land the kickflip.'); return found('skate');
      case 'hoops': {
        if (fx.ball) fx.ball.t = 0; d.shots = (d.shots || 0) + 1;
        const swish = Math.random() < 0.35 || d.shots >= 6;
        if (swish) { sfx.perfect(); say('🏀 SWISH! Nothing but net.', 'gold'); d.shots = 0; commit(); return found('hoops'); }
        sfx.miss(); say(['🏀 Brick.', '🏀 Off the rim.', '🏀 Airball…', '🏀 So close!'][Math.floor(Math.random() * 4)], '', 2200); commit(); return false;
      }
    }
    return false;
  }

  // Typed codes (anywhere outside text inputs). Returns true while a code is being typed, so the
  // game can skip its one-letter shortcuts (otherwise "brrr" would restock three times).
  const WORDS = ['snow', 'rain', 'sunny', 'fog', 'woogz', 'brrr', 'spaghetti', '248', 'benchy', 'barrelroll', 'night', 'noon', 'daytime', 'sunrise', 'fireworks'];
  function key(e) {
    if (e.target?.closest?.('input, textarea') || e.repeat) return false;
    const k = e.key.toLowerCase();
    konami.push(k); if (konami.length > KONAMI.length) konami.shift();
    if (konami.join() === KONAMI.join()) { konami = []; disco(25); say('🕺 ↑↑↓↓←→←→BA — the Foundry turns into a disco!', 'gold'); found('konami'); }
    if (k.length !== 1) return false;
    buf = (buf + k).slice(-16);
    const hit = w => buf.endsWith(w);
    if (hit('fireworks')) { buf = ''; const f = fp(); f?.fireworks(30, 1.5); say((f?.night || 0) > 0.4 ? '🎆 Look up!' : '🎆 Look up! (They’re even better at night.)', 'gold'); found('fireworks'); }
    else if (hit('woogz')) { buf = ''; rain(['#ffd166', '#ffad5a', '#fff3c4'], 200); sfx.fanfare(); say('👑 Hi, Woogz! The whole shop salutes you.', 'gold'); found('woogz'); }
    else if (hit('brrr')) { buf = ''; coins(24); sfx.cash(); say('💸 Money printer go brrrrr.', 'gold'); found('brrr'); }
    else if (hit('spaghetti')) { buf = ''; rain(['#ffd166', '#ffe08a', '#f2c94c', '#ff7a59'], 260); say('🍝 It’s raining spaghetti!'); found('pasta'); }
    else if (hit('248')) { buf = ''; fp()?.celebrate('level'); celebrate(2); sfx.level(); say('🎆 248! Pontiac pride!', 'gold'); found('area'); }
    else if (hit('benchy')) { buf = ''; const bb = fp()?.eggFx?.bigBenchy; if (bb) bb.until = Date.now() + 90000; sfx.sting(); say('🛳️ A Benchy the size of a house just sailed onto the waterfront!', 'gold'); found('bigboat'); }
    else if (hit('barrelroll')) { buf = ''; const f = fp(); if (f) f.rollT = 1.2; sfx.whoosh(); say('🌀 Do a barrel roll!'); found('roll'); }
    else if (hit('night')) { buf = ''; fp()?.setHour(23.5); sfx.whoosh(); say('🌙 Night falls on Pontiac.'); found('time'); }
    else if (['snow', 'rain', 'sunny', 'fog'].some(hit)) {
      const w = hit('snow') ? 'snow' : hit('rain') ? 'rain' : hit('fog') ? 'fog' : 'clear'; buf = '';
      const f = fp(); if (!f) return true;
      f.setWeather(w); sfx.whoosh(); say({ snow: '❄️ Let it snow!', rain: '🌧️ Here comes the rain.', fog: '🌫️ The fog rolls in.', clear: '☀️ The clouds part. Sunny skies!' }[w]); found('weather');
    }
    else if (hit('sunrise') || hit('noon') || hit('daytime')) { const h = hit('noon') ? 12 : 6.6; buf = ''; fp()?.setHour(h); sfx.whoosh(); say('☀️ Good morning, Pontiac!'); found('time'); }
    else { for (let n = Math.min(buf.length, 12); n >= 2; n--) { const tail = buf.slice(-n); if (WORDS.some(w => w.startsWith(tail))) return true; } return false; }
    return true;
  }

  // Deeds that are checked every frame
  function tick(dt) {
    const f = fp(); if (!f || S.district.view !== 'first') return;
    const p = S.district.pose;
    if (lastPose) {
      const dist = Math.hypot(p.x - lastPose.x, p.z - lastPose.z), dyaw = Math.abs(p.yaw - lastPose.yaw);
      if (dist < 3) { const d = data(); d.walked = (d.walked || 0) + dist; if (d.walked >= 2000 && !has('marathon')) { say('🏃 2 km on foot. Your step counter is proud.', 'gold'); found('marathon'); } }
      spinWin.push([performance.now(), dyaw < 1 ? dyaw : 0]);
      const now = performance.now(); while (spinWin.length && now - spinWin[0][0] > 3000) spinWin.shift();
      if (!has('dizzy') && spinWin.reduce((a, v) => a + v[1], 0) > Math.PI * 6) { spinWin = []; f.rollT = 1.2; say('😵 Whoa… the world is spinning.'); found('dizzy'); }
      idle = dist > 0.001 || dyaw > 0.001 ? 0 : idle + dt;
      if (idle > 90 && !has('afk') && !ctx.blocked()) { idle = 0; say('💤 You stood still so long, Biscuit fell asleep on your feet.'); found('afk'); }
    }
    lastPose = { x: p.x, z: p.z, yaw: p.yaw };
    const h = f.hours; if (!has('owl') && h >= 3 && h < 4) { say('🦉 3 AM on the streets of Pontiac. Hoo.', 'gold'); found('owl'); }
    // The payphone rings now and then
    ringT -= dt;
    if (ringT <= 0 && !f.phoneRinging) { f.phoneRinging = true; ringFor = 12; ringT = 60 + Math.random() * 60; }
    if (f.phoneRinging) {
      ringFor -= dt; ringBeep -= dt;
      const near = Math.hypot(p.x + 4.8, p.z - 15) < 16;
      if (near && ringBeep <= 0) { ringBeep = 1.6; sfx.tone(880, 0.35, 'square', 0, 0.06); sfx.tone(988, 0.35, 'square', 0.4, 0.06); }
      if (ringFor <= 0) f.phoneRinging = false;
    }
  }

  function fetch(n) { if (n >= 3 && !has('fetch')) { setTimeout(() => say('🐕 Good boy! Biscuit has a new best friend.', 'gold'), 500); found('fetch'); } }
  function snowman() { if (!has('snowman')) { setTimeout(() => say('⛄ Snow sculptor! Pontiac has a new resident.', 'gold'), 700); found('snowman'); } }
  function snowHit() { const d = data(); d.snowHits = (d.snowHits || 0) + 1; if (d.snowHits >= 5 && !has('snowball')) { setTimeout(() => say('☃️ Five direct hits! Pontiac’s snowball champion.', 'gold'), 600); found('snowball'); } }
  function pet() { if ((S.friends.Biscuit || 0) >= 10 && !has('pets')) { setTimeout(() => say('🐶 Ten pets! Biscuit is in heaven.', 'gold'), 800); found('pets'); } }
  function knock(id) {
    const d = data(); d.knocks = d.knocks || [];
    if (!d.knocks.includes(id)) d.knocks.push(id);
    if (d.knocks.length >= HOUSES.length && !has('neighbour')) { setTimeout(() => say('🏡 You’ve knocked on every door in Oakwood. Everyone knows your name now.', 'gold'), 1200); found('neighbour'); }
  }

  // Hidden UI clicks
  const clicks = {};
  const multi = (name, n, win, fn) => () => { const now = performance.now(), c = clicks[name] = (clicks[name] || []).filter(t => now - t < win); c.push(now); if (c.length >= n) { clicks[name] = []; fn(); } };
  document.querySelector('.brandmark')?.addEventListener('click', multi('logo', 7, 4000, () => { document.body.classList.toggle('goldlogo'); sfx.upgrade(); say('🏅 Golden logo ' + (document.body.classList.contains('goldlogo') ? 'on. Shiny.' : 'off.')); found('logo'); }));
  document.querySelector('.vital.cash')?.addEventListener('click', multi('cash', 10, 5000, () => { coins(20); sfx.cash(); say('🪙 Stop poking your money. It’s ticklish.'); found('poke'); }));
  document.getElementById('clock')?.addEventListener('click', multi('clock', 5, 3000, () => { const f = fp(); if (f) f.warpUntil = performance.now() + 9000; sfx.whoosh(); say('⏩ Time-lapse!'); found('lapse'); }));

  return { use, key, tick, pet, knock, found, has, snowHit, snowman, fetch };
}

// Journal modal markup
export function eggJournal(S) {
  const n = S.eggs.length, N = EGGS.length;
  const cats = [['obj', '🔎 Hidden objects'], ['code', '⌨️ Secret codes'], ['deed', '🏅 Odd achievements'], ['ui', '👆 Hidden clicks']];
  return `<div class="kicker">Easter eggs</div><h2>Secrets · ${n} / ${N}</h2>
    <div class="eggbar"><i style="width:${(n / N * 100).toFixed(1)}%"></i></div>
    <p class="note">Pontiac is full of secrets. Inspect odd objects (walk up and press <kbd>E</kbd> or tap), type secret words anywhere, and try weird things. Every find pays cash and XP, with big bonuses at 10, 25 and all ${N}.</p>
    ${cats.map(([c, title]) => { const list = EGGS.filter(e => e.cat === c); return `<div class="sec">${title} <span class="meta">${list.filter(e => S.eggs.includes(e.id)).length} / ${list.length}</span></div>
      <div class="eggs">${list.map(e => { const got = S.eggs.includes(e.id); return `<div class="egg${got ? ' got' : ''}"><span>${got ? e.icon : '❔'}</span><div><b>${got ? e.name : '???'}</b><p>${got ? e.done : e.hint}</p></div></div>`; }).join('')}</div>`; }).join('')}`;
}
