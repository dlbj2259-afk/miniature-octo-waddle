// The Pontiac Dome in 3D: south of Woodward Avenue, through a gate opposite the east crosswalk.
// A domed stadium with a live video board, light towers, the Woogz Store (shelves fill with your stock),
// the box office (blueprints), a T-shirt cannon stage for the Halftime Show, parking, and Game Day crowds.
import * as THREE from './vendor/three.module.min.js';
import { gameDay, matchup, storeCount, storeCap, GAME } from './dome.js';

export const DOME_AREA = { x0: -27.5, x1: 46.5, z0: -72, z1: -38 };
export const DOME_GATE = { x0: 17.6, x1: 22.4, cx: 20 };
export const ARENA = { x: 18, z: -58, r: 12 };
export const STORE = { x0: -16, x1: -4, z0: -54, z1: -45, door: [-11.5, -8.5] };
export const DOME_SPOTS = {
  scan:  { x: 27.4, z: -40.5, ax: 27.4, az: -41.9 },
  store: { x: -7.4, z: -47.0, ax: -9.4, az: -45.9 },
  half:  { x: 4, z: -43.6, ax: 4, az: -41.7 },
};
// Merge a few positioned geometries into one (for instanced crowd parts).
function merge(parts) {
  const pos = [], nor = [];
  for (const [g, x, y, z, rz = 0] of parts) {
    const n = g.index ? g.toNonIndexed() : g, m = new THREE.Matrix4().makeRotationZ(rz).setPosition(x, y, z);
    n.applyMatrix4(m);
    pos.push(...n.attributes.position.array); nor.push(...n.attributes.normal.array);
  }
  const out = new THREE.BufferGeometry();
  out.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); out.setAttribute('normal', new THREE.Float32BufferAttribute(nor, 3));
  return out;
}
export const inStore = (x, z) => x > STORE.x0 && x < STORE.x1 && z > STORE.z0 && z < STORE.z1;

export function buildDome(f, signTexture) {
  const T = f.tex, A = DOME_AREA, W = A.x1 - A.x0;
  // Ground: pavers on the plaza, asphalt for the parking lot, grass verges.
  f.box(A.x0, A.z0, W, A.z1 - A.z0, -0.05, 0.07, '#ffffff', { tex: T.pavers || T.concrete, tile: 1.6, shadow: false });
  f.box(32.5, -70.5, 13.6, 29.5, -0.04, 0.1, '#ffffff', { tex: T.asphalt, tile: 4, shadow: false });
  for (let z = -69; z < -42; z += 3) f.box(33, z, 4.6, 0.12, 0.1, 0.02, '#f4f0e4', { shadow: false }), f.box(41.4, z, 4.6, 0.12, 0.1, 0.02, '#f4f0e4', { shadow: false });
  f.box(A.x0, A.z0, 4, 30, -0.02, 0.08, '#ffffff', { tex: T.grass, tile: 2, shadow: false });
  // North wall (behind the Woodward storefronts) with the gate gap, and the gate arch.
  f.wallBox(A.x0, -38.3, DOME_GATE.x0, -38, 3.2, '#b8bcc2', { tex: T.concrete, tile: 2 });
  f.wallBox(DOME_GATE.x1, -38.3, A.x1, -38, 3.2, '#b8bcc2', { tex: T.concrete, tile: 2 });
  const silver = f.mat('#dfe5ec', null, { rough: 0.25, metal: 0.75 });
  for (const x of [DOME_GATE.x0 - 0.45, DOME_GATE.x1]) f.box(x, -38.5, 0.45, 0.7, 0, 5.6, '#fff', { mat: silver, solid: true });
  f.box(DOME_GATE.x0 - 0.45, -38.4, DOME_GATE.x1 - DOME_GATE.x0 + 0.9, 0.5, 5.0, 0.9, '#1d2a36');
  const gt = signTexture('PONTIAC DOME', { bg: '#1d2a36', fg: '#ffd166', stripe: '#e04f5f' });
  f.sign(DOME_GATE.cx, -37.88, 5.2, 0.8, 5.45, gt, 'north'); f.sign(DOME_GATE.cx, -38.42, 5.2, 0.8, 5.45, gt, 'south');
  // A walkway from the gate to the arena and the store, with a red carpet stripe.
  f.box(DOME_GATE.x0, -46, DOME_GATE.x1 - DOME_GATE.x0, 8, -0.02, 0.08, '#d9d2c2', { tex: T.concrete, tile: 2, shadow: false });
  f.box(-16, -45.2, 33.6, 3.2, -0.02, 0.08, '#d9d2c2', { tex: T.concrete, tile: 2, shadow: false });
  f.box(DOME_GATE.cx - 0.6, -45.6, 1.2, 7.4, 0.06, 0.02, '#c23b4a', { shadow: false });

  // ---------- the stadium ----------
  const R = ARENA.r, cx = ARENA.x, cz = ARENA.z;
  const drumMat = f.mat('#eef1f4', null, { rough: 0.5, metal: 0.1 });
  const drum = new THREE.Mesh(new THREE.CylinderGeometry(R, R + 0.4, 7, 64, 1, true), drumMat);
  drum.material = drumMat; drum.position.set(cx, 3.5, -cz); drum.castShadow = drum.receiveShadow = true; f.scene.add(drum);
  // Vertical buttresses around the drum.
  const butt = f.mat('#c9d0d8', null, { rough: 0.45, metal: 0.3 });
  for (let k = 0; k < 32; k++) {
    const a = (k / 32) * Math.PI * 2, x = cx + Math.cos(a) * (R + 0.35), z = cz + Math.sin(a) * (R + 0.35);
    const b = f.box(x - 0.25, z - 0.25, 0.5, 0.5, 0, 7.4, '#fff', { mat: butt, keep: true }); b.rotation.y = -a;
  }
  // A glowing concourse window band.
  const band = f.nightMat('#253546', '#9fd3ff', 0.25, 1.6, { rough: 0.08 }); band.metalness = 0.5;
  const ring = new THREE.Mesh(new THREE.CylinderGeometry(R + 0.12, R + 0.12, 1.1, 64, 1, true), band); ring.position.set(cx, 5.1, -cz); f.scene.add(ring);
  // The roof: a shallow fabric dome with steel rings and an LED halo that lights up on Game Day.
  const roofMat = f.mat('#f7f9fb', null, { rough: 0.35, metal: 0.05 });
  const roof = new THREE.Mesh(new THREE.SphereGeometry(R + 0.5, 64, 20, 0, Math.PI * 2, 0, Math.PI / 2), roofMat);
  roof.scale.y = 0.34; roof.position.set(cx, 7, -cz); roof.castShadow = roof.receiveShadow = true; f.scene.add(roof);
  const steel = f.mat('#aeb7c2', null, { rough: 0.3, metal: 0.8 });
  for (const [rr, y] of [[R + 0.45, 7.02], [R * 0.82, 7 + (R + 0.5) * 0.34 * Math.sqrt(1 - 0.82 * 0.82 * R * R / ((R + 0.5) * (R + 0.5)))], [R * 0.55, 7 + (R + 0.5) * 0.34 * Math.sqrt(1 - 0.55 * 0.55 * R * R / ((R + 0.5) * (R + 0.5)))]]) {
    const t = new THREE.Mesh(new THREE.TorusGeometry(rr, 0.12, 8, 72), steel); t.rotation.x = Math.PI / 2; t.position.set(cx, y, -cz); f.scene.add(t);
  }
  for (let k = 0; k < 16; k++) {   // meridian ribs
    const pts = []; for (let i = 0; i <= 12; i++) { const v = i / 12, ang = v * Math.PI / 2; pts.push(new THREE.Vector3(Math.cos(ang) * (R + 0.55), Math.sin(ang) * (R + 0.55) * 0.34 + 0.02, 0)); }
    const rib = new THREE.Mesh(new THREE.TubeGeometry(new THREE.CatmullRomCurve3(pts), 16, 0.07, 5), steel);
    rib.position.set(cx, 7, -cz); rib.rotation.y = (k / 16) * Math.PI * 2; f.scene.add(rib);
  }
  const haloMat = new THREE.MeshStandardMaterial({ color: '#ffffff', emissive: new THREE.Color('#ffd166'), emissiveIntensity: 0.4, roughness: 0.3 });
  const halo = new THREE.Mesh(new THREE.TorusGeometry(R * 0.55, 0.16, 8, 72), haloMat);
  f.domeHaloMat = haloMat;
  halo.rotation.x = Math.PI / 2; halo.position.set(cx, 7 + (R + 0.5) * 0.34 * Math.sqrt(1 - 0.3025 * R * R / ((R + 0.5) * (R + 0.5))) + 0.12, -cz); f.scene.add(halo);
  // Entrances on the north face: dark portals with lit headers.
  for (const dx of [-7.2, 0, 7.2]) {
    const a = Math.asin(dx / R), z = cz + Math.cos(a) * R;
    const g = f.box(cx + dx - 1.4, z - 0.2, 2.8, 1.1, 0, 3.2, '#fff', { mat: f.mat('#151b22', null, { rough: 0.9 }), keep: true }); g.rotation.y = a;
    const h = f.box(cx + dx - 1.6, z + 0.2, 3.2, 0.3, 3.2, 0.5, '#fff', { mat: f.mat('#ffd166', '#ffb020', { glow: 1.4 }), keep: true }); h.rotation.y = a;
  }
  // Collision: the drum as a stack of boxes.
  for (const [w, d] of [[R * 2 - 0.2, R * 1.2], [R * 1.6, R * 1.75], [R * 1.1, R * 2 - 0.3]]) f.solids.push({ x0: cx - w / 2, z0: cz - d / 2, x1: cx + w / 2, z1: cz + d / 2 });
  // Video board above the north entrance, on a steel frame.
  f.box(cx - 5.4, cz + R + 0.1, 10.8, 0.5, 7.2, 4.4, '#1d2a36', { keep: true });
  for (const x of [cx - 4.6, cx + 4.4]) f.box(x, cz + R - 0.3, 0.25, 0.25, 3.2, 4.2, '#fff', { mat: steel });
  const cv = document.createElement('canvas'); cv.width = 1024; cv.height = 400;
  const tex = new THREE.CanvasTexture(cv); tex.colorSpace = THREE.SRGBColorSpace; tex.anisotropy = 8;
  const board = new THREE.Mesh(new THREE.PlaneGeometry(10.2, 3.98), new THREE.MeshBasicMaterial({ map: tex, toneMapped: false }));
  board.position.set(cx, 9.4, -(cz + R + 0.62)); board.rotation.y = Math.PI; f.scene.add(board);
  f.domeBoard = { cv, tex, last: '' };

  // ---------- light towers ----------
  f.domeLights = [];
  const lampOff = f.mat('#d6dde5', '#fff6dc', { glow: 0.2 });
  for (const [x, z] of [[-1, -47], [31.5, -47], [-1, -70.5], [31.5, -70.5]]) {
    f.box(x - 0.18, z - 0.18, 0.36, 0.36, 0, 15, '#fff', { mat: steel, solid: true });
    const head = new THREE.Group(); head.position.set(x, 15.2, -z); f.scene.add(head);
    const m = lampOff.clone(); f.enhance(m);
    const panel = new THREE.Mesh(new THREE.BoxGeometry(2.6, 1.5, 0.25), m); head.add(panel);
    head.lookAt(cx, 0, -cz); head.rotation.x += 0.0;
    f.domeLights.push(m);
  }

  // ---------- Woogz Store ----------
  const S = STORE, sw = S.x1 - S.x0, sd = S.z1 - S.z0;
  const wallM = f.mat('#ff9b54', null, { rough: 0.6 }), dark = f.mat('#1d2a36', null, { rough: 0.6 });
  f.box(S.x0, S.z0, sw, sd, 0, 0.08, '#fff', { mat: f.texMat(T.wood, '#ffffff', { rough: 0.5 }), shadow: false });
  f.box(S.x0, S.z0, sw, 0.3, 0, 4.2, '#fff', { mat: wallM, solid: true });
  f.box(S.x0, S.z0, 0.3, sd, 0, 4.2, '#fff', { mat: wallM, solid: true });
  f.box(S.x1 - 0.3, S.z0, 0.3, sd, 0, 4.2, '#fff', { mat: wallM, solid: true });
  f.box(S.x0 - 0.2, S.z0 - 0.2, sw + 0.4, sd + 0.6, 4.2, 0.35, '#fff', { mat: dark });
  // Inside: cream lining with an orange stripe, ceiling light panels and a poster on the back wall.
  const liner = f.mat('#f6efe4', null, { rough: 0.7 });
  f.box(S.x0 + 0.3, S.z0 + 0.3, sw - 0.6, 0.04, 0.08, 4.1, '#fff', { mat: liner });
  f.box(S.x0 + 0.3, S.z0 + 0.3, 0.04, sd - 0.5, 0.08, 4.1, '#fff', { mat: liner });
  f.box(S.x1 - 0.34, S.z0 + 0.3, 0.04, sd - 0.5, 0.08, 4.1, '#fff', { mat: liner });
  f.box(S.x0 + 0.34, S.z0 + 0.34, sw - 0.68, 0.04, 2.7, 0.22, '#fff', { mat: wallM });
  const lightP = f.mat('#ffffff', '#fff3dc', { glow: 2.2 });
  for (const x of [S.x0 + 2.5, S.x0 + 6, S.x0 + 9.5]) f.box(x - 1, S.z0 + 2, 2, 5, 4.12, 0.06, '#fff', { mat: lightP, shadow: false });
  f.sign((S.x0 + S.x1) / 2, S.z0 + 0.4, 5.4, 1.1, 3.2, signTexture('PRINTED IN PONTIAC', { sub: 'WOOGZ STORE · OFFICIAL GAME DAY MERCH', bg: '#1d2a36', fg: '#ffd166', h: 300, w: 1024 }), 'north');
  const sl = new THREE.PointLight('#fff1d6', 9, 12, 1.6); sl.position.set((S.x0 + S.x1) / 2, 3.6, -(S.z0 + S.z1) / 2); f.scene.add(sl); f.points.push(sl);
  // Glass shopfront with a door gap, an awning, and the sign.
  const glass = f.shopGlass || f.mat('#8aa0ab', null, { rough: 0.05, metal: 0.4 });
  for (const [a, b] of [[S.x0, S.door[0]], [S.door[1], S.x1]]) {
    f.box(a, S.z1 - 0.15, b - a, 0.12, 0.08, 3.3, '#fff', { mat: glass, solid: true });
    f.box(a, S.z1 - 0.2, b - a, 0.25, 0, 0.5, '#fff', { mat: dark, solid: true });
  }
  f.box(S.x0, S.z1 - 0.2, sw, 0.3, 3.38, 0.82, '#fff', { mat: dark });
  for (let i = 0; i < 8; i++) f.box(S.x0 + i * (sw / 8), S.z1 + 0.05, sw / 8, 1.3, 3.0, 0.1, i % 2 ? '#fff4e4' : '#ff9b54', { shadow: false });
  f.sign((S.x0 + S.x1) / 2, S.z1 + 0.13, 7, 0.75, 3.8, signTexture('WOOGZ STORE', { bg: '#1d2a36', fg: '#ff9b54', stripe: '#ffd166' }), 'north');
  // Shelving units: west wall, east wall and an island, three levels each.
  const shelfM = f.mat('#e9ecef', null, { rough: 0.45, metal: 0.25 });
  const units = [[S.x0 + 0.35, S.z0 + 1, 0.7, sd - 2.6, 'x'], [S.x1 - 1.05, S.z0 + 1, 0.7, sd - 3.6, 'x'], [S.x0 + 4.2, S.z0 + 2.4, 3.6, 0.8, 'z']];
  const slots = [];
  for (const [x, z, w, d, ax] of units) {
    f.box(x, z, w, d, 0, 2.2, '#fff', { mat: shelfM, solid: true });
    for (let lv = 0; lv < 3; lv++) {
      const y = 0.45 + lv * 0.62;
      f.box(x - 0.05, z - 0.05, w + 0.1, d + 0.1, y - 0.05, 0.05, '#fff', { mat: dark });
      const n = Math.floor((ax === 'x' ? d : w) / 0.55);
      for (let k = 0; k < n; k++) {
        if (ax === 'x') { const xs = x === S.x0 + 0.35 ? x + w + 0.05 : x - 0.4; slots.push([xs + 0.17, y + 0.17, z + 0.3 + k * 0.55]); }
        else for (const zz of [z - 0.32, z + d + 0.02]) slots.push([x + 0.3 + k * 0.55, y + 0.17, zz + 0.15]);
      }
    }
  }
  { let sd2 = 7; const r2 = () => ((sd2 = (sd2 * 16807) % 2147483647) / 2147483647); for (let i = slots.length - 1; i > 0; i--) { const j = Math.floor(r2() * (i + 1)); [slots[i], slots[j]] = [slots[j], slots[i]]; } }
  const itemGeo = new THREE.BoxGeometry(0.3, 0.34, 0.26);
  const items = new THREE.InstancedMesh(itemGeo, new THREE.MeshStandardMaterial({ roughness: 0.45, metalness: 0.05 }), slots.length);
  items.count = 0; items.castShadow = true; f.scene.add(items); f.enhance(items.material);
  f.domeShelf = { items, slots, sig: '' };
  // Checkout counter (the station) with a till and a little screen.
  const st = { kind: 'store' }, P = DOME_SPOTS.store;
  f.box(P.x - 1.2, P.z - 0.4, 2.4, 0.8, 0, 1.05, '#fff', { mat: f.texMat(T.wood, '#ffffff', { rough: 0.5 }), solid: true, station: st });
  f.box(P.x - 1.25, P.z - 0.45, 2.5, 0.9, 1.05, 0.06, '#fff', { mat: dark, station: st });
  f.box(P.x + 0.3, P.z - 0.25, 0.5, 0.4, 1.11, 0.25, '#fff', { mat: f.mat('#2a333d'), station: st });
  f.box(P.x + 0.36, P.z - 0.3, 0.38, 0.06, 1.38, 0.3, '#fff', { mat: f.mat('#5fd48f', '#2fd070', { glow: 1.8 }), station: st });
  f.sign(P.x, P.z + 0.42, 2.2, 0.32, 0.72, signTexture('CHECKOUT', { bg: '#1d2a36', fg: '#ffd166', h: 120 }), 'north');
  // A mascot statue at the door once the mascot upgrade is bought (shown by updateDome).
  const mascot = new THREE.Group(); mascot.position.set(-12.6, 0, -(S.z1 + 1.2)); f.scene.add(mascot); mascot.visible = false;
  const fur = f.mat('#ff9b54', null, { rough: 0.8 }), cream = f.mat('#fff4e4', null, { rough: 0.8 });
  const body = new THREE.Mesh(new THREE.CapsuleGeometry(0.42, 0.7, 6, 14), fur); body.position.y = 0.95; mascot.add(body);
  const belly = new THREE.Mesh(new THREE.SphereGeometry(0.3, 14, 10), cream); belly.scale.set(1, 1.2, 0.5); belly.position.set(0, 0.9, 0.3); mascot.add(belly);
  const head = new THREE.Mesh(new THREE.SphereGeometry(0.38, 18, 14), fur); head.position.y = 1.85; mascot.add(head);
  for (const s of [-1, 1]) { const ear = new THREE.Mesh(new THREE.ConeGeometry(0.13, 0.3, 10), fur); ear.position.set(s * 0.22, 2.22, 0); mascot.add(ear); const eye = new THREE.Mesh(new THREE.SphereGeometry(0.05, 8, 6), dark); eye.position.set(s * 0.13, 1.92, 0.33); mascot.add(eye); }
  const snout = new THREE.Mesh(new THREE.SphereGeometry(0.15, 12, 8), cream); snout.scale.set(1, 0.8, 1.2); snout.position.set(0, 1.78, 0.33); mascot.add(snout);
  const arm = new THREE.Mesh(new THREE.CapsuleGeometry(0.1, 0.5, 4, 8), fur); arm.position.set(0.5, 1.4, 0); arm.rotation.z = -2.3; mascot.add(arm);
  mascot.traverse(m => { if (m.isMesh) m.castShadow = true; });
  f.domeMascot = { g: mascot, arm };
  f.solids.push({ x0: -13.1, z0: S.z1 + 0.7, x1: -12.1, z1: S.z1 + 1.7 });

  // ---------- box office (blueprints) ----------
  const B = DOME_SPOTS.scan;
  f.counter(B.x - 1.4, B.z - 0.5, 'dome', '#ffd166');
  for (const x of [B.x - 1.7, B.x + 1.5]) f.box(x, B.z - 0.6, 0.2, 0.2, 0, 3.0, '#fff', { mat: silver });
  f.box(B.x - 1.9, B.z - 0.9, 3.8, 2.0, 3.0, 0.18, '#e04f5f');
  f.sign(B.x, B.z - 0.92, 3.4, 0.5, 2.7, signTexture('BOX OFFICE', { bg: '#1d2a36', fg: '#ffd166', h: 140 }), 'south');

  // ---------- Halftime stage with the T-shirt cannon ----------
  const H = DOME_SPOTS.half, hs = { kind: 'halftime' };
  f.box(H.x - 3, H.z - 1.0, 6, 2.0, 0, 0.4, '#fff', { mat: dark, solid: true });
  f.box(H.x - 3.05, H.z + 0.95, 6.1, 0.08, 0.05, 0.3, '#fff', { mat: f.mat('#ffd166', '#ffb020', { glow: 1.2 }) });
  const cannon = new THREE.Group(); cannon.position.set(H.x, 0.4, -H.z); f.scene.add(cannon);
  for (const a of [0, 2.1, 4.2]) { const leg = new THREE.Mesh(new THREE.CylinderGeometry(0.04, 0.04, 1.0), steel); leg.position.set(Math.cos(a) * 0.3, 0.45, Math.sin(a) * 0.3); leg.rotation.z = Math.cos(a) * 0.35; leg.rotation.x = -Math.sin(a) * 0.35; cannon.add(leg); }
  const pivot = new THREE.Group(); pivot.position.y = 0.95; cannon.add(pivot);
  const barrel = new THREE.Mesh(new THREE.CylinderGeometry(0.16, 0.2, 1.5, 18), f.mat('#e04f5f', null, { rough: 0.3, metal: 0.5 }));
  barrel.rotation.x = Math.PI / 2; barrel.position.z = 0.2; pivot.add(barrel);
  const tank = new THREE.Mesh(new THREE.CylinderGeometry(0.14, 0.14, 0.7, 16), silver); tank.position.set(0.32, -0.2, 0.25); pivot.add(tank);
  pivot.rotation.x = 0.6;
  cannon.traverse(m => { if (m.isMesh) { m.castShadow = true; m.userData.station = hs; f.pickables.push(m); } });
  for (let k = 0; k < 6; k++) f.box(H.x - 2.6 + (k % 3) * 0.32, H.z - 0.7 + Math.floor(k / 3) * 0.05, 0.3, 0.3, 0.4 + Math.floor(k / 3) * 0.1, 0.1, ['#ff9b54', '#79bdff', '#ffd166', '#5fd48f', '#e04f5f', '#bc9cfc'][k], { station: hs });
  f.sign(H.x, H.z + 1.02, 3.2, 0.42, 0.62, signTexture('HALFTIME SHOW', { bg: '#1d2a36', fg: '#ff9b54', h: 120 }), 'north');
  f.domeCannon = { pivot, kick: 0 };

  // ---------- flags, banners, trees ----------
  const teamCols = ['#e04f5f', '#2f6fd6', '#ffd166', '#5fd48f', '#bc9cfc', '#ff9b54'];
  f.domeFlags = [];
  for (let i = 0; i < 8; i++) {
    const x = -2 + i * 2.6, z = -39.4;
    if (Math.abs(x - DOME_GATE.cx) < 2) continue;
    f.box(x - 0.05, z - 0.05, 0.1, 0.1, 0, 5, '#fff', { mat: silver, solid: true });
    const fl = new THREE.Mesh(new THREE.PlaneGeometry(1.2, 0.75, 6, 1), new THREE.MeshStandardMaterial({ color: teamCols[i % 6], side: THREE.DoubleSide, roughness: 0.8 }));
    fl.position.set(x + 0.62, 4.55, -z); f.scene.add(fl); f.domeFlags.push(fl);
  }
  for (const [x, z] of [[-25.5, -42], [-25.5, -50], [-25.5, -58], [-25.5, -66], [-20, -68.5], [-12, -68.5], [-4, -68.5], [32, -40.5], [46, -40.5]]) f.tree(x, z, 1.1);
  for (const [x, z, c] of [[35.3, -66, '#e04f5f'], [35.3, -60, '#f4f6f8'], [35.3, -51, '#3f7fd6'], [43.7, -63, '#f0a830'], [43.7, -54, '#2b333d'], [43.7, -48, '#3fc4ad']]) f.car(x, z, c, 'z');

  // ---------- Game Day crowd: instanced fans that stream in and mill about ----------
  const N = 90;
  // A fan: jeans, a jersey with arms, and a head. Three instanced meshes keep the whole crowd to three draw calls.
  const legGeo = merge([[new THREE.CylinderGeometry(0.075, 0.065, 0.66, 8), -0.09, 0.33, 0], [new THREE.CylinderGeometry(0.075, 0.065, 0.66, 8), 0.09, 0.33, 0], [new THREE.BoxGeometry(0.34, 0.14, 0.2), 0, 0.64, 0]]);
  const bodyGeo = merge([[new THREE.CapsuleGeometry(0.17, 0.36, 4, 10), 0, 0.96, 0], [new THREE.CapsuleGeometry(0.055, 0.42, 3, 6), -0.24, 0.98, 0, -0.18], [new THREE.CapsuleGeometry(0.055, 0.42, 3, 6), 0.24, 0.98, 0, 0.18]]);
  const headGeo = merge([[new THREE.SphereGeometry(0.13, 12, 10), 0, 1.42, 0], [new THREE.CylinderGeometry(0.05, 0.06, 0.1, 8), 0, 1.27, 0]]);
  const bodies = new THREE.InstancedMesh(bodyGeo, new THREE.MeshStandardMaterial({ roughness: 0.75 }), N);
  const heads = new THREE.InstancedMesh(headGeo, new THREE.MeshStandardMaterial({ roughness: 0.6 }), N);
  const legs = new THREE.InstancedMesh(legGeo, new THREE.MeshStandardMaterial({ roughness: 0.85 }), N);
  const col = new THREE.Color(), skins = ['#f1c7a5', '#d9a27a', '#a8714c', '#7a4e32', '#f6d8c0'];
  let seed = 31; const rnd = () => ((seed = (seed * 16807) % 2147483647) / 2147483647);
  const fans = [];
  for (let i = 0; i < N; i++) {
    bodies.setColorAt(i, col.set(teamCols[i % teamCols.length]).offsetHSL(0, 0, (rnd() - 0.5) * 0.12));
    heads.setColorAt(i, col.set(skins[i % skins.length]));
    legs.setColorAt(i, col.set(['#2f3f5c', '#1f2630', '#4a5568', '#3a4a6a'][i % 4]));
    // Each fan has a "home" spot on the plaza or in the queue lines, and a phase for walking/bouncing.
    const lane = i % 3, dx = [-7.2, 0, 7.2][lane];
    fans.push({ lane, home: [cx + dx + (rnd() - 0.5) * 2.4, -44.4 - rnd() * 1.0], wander: [-2 + rnd() * 30, -41 - rnd() * 3.6], ph: rnd() * 100, sp: 0.7 + rnd() * 0.5, shop: rnd() < 0.22 });
  }
  for (const im of [bodies, heads, legs]) { im.castShadow = true; im.frustumCulled = false; f.enhance(im.material); f.scene.add(im); }
  f.domeCrowd = { bodies, heads, legs, fans, m: new THREE.Matrix4(), q: new THREE.Quaternion(), v: new THREE.Vector3(), sc: new THREE.Vector3(1, 1, 1) };
}

const lerp = (a, b, k) => a + (b - a) * k;
// Pseudo-random game score that only depends on the game number and time.
function score(id, t) {
  let h = 0, a = 0, x = id * 9301 + 49297;
  const r = () => ((x = (x * 233280 + 1) % 2147483647) / 2147483647);
  for (let s = 6; s < GAME.length / 1000; s += 6 + r() * 14) if (s * 1000 <= t) { if (r() < 0.52) h += r() < 0.3 ? 3 : 2; else a += r() < 0.3 ? 3 : 2; }
  return [h, a];
}
function drawBoard(f, now) {
  const B = f.domeBoard, g = gameDay(now), [home, away] = matchup(g.id), s = f.s, d = s.dome;
  const mm = ms => { const t = Math.max(0, Math.ceil(ms / 1000)); return Math.floor(t / 60) + ':' + String(t % 60).padStart(2, '0'); };
  const sc = g.on ? score(g.id, g.t) : score(g.id - 1, GAME.length);
  const key = [g.id, g.on, Math.ceil((g.on ? g.left : g.next) / 1000), sc.join(), d ? storeCount(d) : 0].join('|');
  if (key === B.last) return;
  B.last = key;
  const c = B.cv.getContext('2d'), W = B.cv.width, H = B.cv.height;
  const bg = c.createLinearGradient(0, 0, 0, H); bg.addColorStop(0, '#0d1420'); bg.addColorStop(1, '#152238');
  c.fillStyle = bg; c.fillRect(0, 0, W, H);
  c.fillStyle = 'rgba(255,255,255,.04)'; for (let y = 0; y < H; y += 4) c.fillRect(0, y, W, 1);
  c.textAlign = 'center'; c.textBaseline = 'middle';
  c.font = '800 34px Outfit, Inter, sans-serif'; c.fillStyle = g.on ? '#ff6b7a' : '#ffd166';
  c.fillText(g.on ? '● LIVE · GAME DAY' : 'NEXT GAME IN ' + mm(g.next), W / 2, 40);
  c.font = '700 30px Outfit, Inter, sans-serif'; c.fillStyle = '#e9f1fa';
  c.fillText(home.toUpperCase(), W * 0.25, 112); c.fillText(away.toUpperCase(), W * 0.75, 112);
  c.font = '900 150px Outfit, Inter, sans-serif'; c.fillStyle = '#ffffff';
  c.fillText(String(sc[0]), W * 0.25, 230); c.fillText(String(sc[1]), W * 0.75, 230);
  c.font = '800 56px Outfit, Inter, sans-serif'; c.fillStyle = g.on ? '#7dffb0' : '#93a6bb';
  c.fillText(g.on ? mm(g.left) : 'FINAL', W / 2, 230);
  c.fillStyle = '#ff9b54'; c.fillRect(0, H - 64, W, 64);
  c.font = '800 30px Outfit, Inter, sans-serif'; c.fillStyle = '#1d2a36';
  c.fillText(g.on ? 'HALFTIME SHOW AT THE T-SHIRT CANNON · WOOGZ STORE OPEN' : 'SHOP THE WOOGZ STORE · PRINTED IN PONTIAC', W / 2, H - 32);
  B.tex.needsUpdate = true;
}
function fillShelves(f) {
  const S = f.domeShelf, d = f.s.dome;
  if (!S || !d) return;
  const total = storeCount(d), cap = storeCap(d);
  const sig = total + '|' + cap + '|' + d.stock.map(l => l.key).join();
  if (sig === S.sig) return;
  S.sig = sig;
  const show = total ? Math.max(1, Math.round(S.slots.length * Math.min(1, total / cap))) : 0;
  const m = new THREE.Matrix4(), c = new THREE.Color();
  // Colour slots by stock line, in proportion to each line's share.
  let li = 0, used = 0;
  for (let i = 0; i < show; i++) {
    while (li < d.stock.length - 1 && i >= Math.round(show * (used + d.stock[li].n) / total)) { used += d.stock[li].n; li++; }
    const [x, y, z] = S.slots[i];
    m.makeRotationY((i * 0.37) % 0.3 - 0.15); m.setPosition(x, y, -z);
    S.items.setMatrixAt(i, m); S.items.setColorAt(i, c.set(d.stock[li]?.hue || '#ffad5a'));
  }
  S.items.count = show;
  S.items.instanceMatrix.needsUpdate = true; if (S.items.instanceColor) S.items.instanceColor.needsUpdate = true;
}

// Called every frame.
export function updateDome(f, dt, t) {
  if (!f.domeBoard) return;
  const p = f.pose, near = p.z < -18 || !!f.cine;
  const now = Date.now(), g = gameDay(now), d = f.s.dome;
  f.domeGame = g;
  if (f.domeT === undefined || (f.domeT += dt) > 0.5) { f.domeT = 0; drawBoard(f, now); fillShelves(f); }
  // Lights and the roof halo come up on Game Day (and at night).
  const on = g.on ? 1 : 0, nightK = f.night || 0;
  f.domeLv = lerp(f.domeLv ?? on, on, Math.min(1, dt * 1.5));
  for (const m of f.domeLights) m.emissiveIntensity = 0.2 + 2.6 * Math.max(f.domeLv, nightK * 0.7);
  if (f.domeMascot) {
    f.domeMascot.g.visible = !!(d && d.up.mascot);
    if (f.domeMascot.g.visible) { f.domeMascot.arm.rotation.z = -2.3 + Math.sin(t * (g.on ? 9 : 3)) * 0.35; f.domeMascot.g.position.y = g.on ? Math.abs(Math.sin(t * 4.5)) * 0.18 : 0; }
  }
  for (let i = 0; i < f.domeFlags.length; i++) { const fl = f.domeFlags[i], pos = fl.geometry.attributes.position; for (let k = 0; k < pos.count; k++) { const x = pos.getX(k) + 0.6; pos.setZ(k, Math.sin(t * 4 + x * 3 + i) * 0.08 * x); } pos.needsUpdate = true; }
  if (f.domeCannon) { const C = f.domeCannon; C.kick = Math.max(0, C.kick - dt * 3); C.pivot.rotation.x = 0.6 + Math.sin(t * 0.7) * 0.08 - C.kick * 0.3; C.pivot.rotation.y = Math.sin(t * 0.5) * 0.4; }
  if (!near) { for (const k of ['bodies', 'heads', 'legs']) f.domeCrowd[k].visible = false; return; }
  // Crowd: on Game Day most fans queue at the entrances and bounce; otherwise a handful wander or shop.
  const C = f.domeCrowd, { m, q, v, sc } = C;
  C.bodies.visible = C.heads.visible = C.legs.visible = true;
  const busy = g.on ? 1 : 0.25, nShow = Math.round(C.fans.length * busy);
  C.k = lerp(C.k ?? busy, busy, Math.min(1, dt * 0.5));
  let n = 0;
  for (let i = 0; i < C.fans.length && n < nShow; i++) {
    const F = C.fans[i], ph = t * F.sp + F.ph;
    let x, z, yaw, bob;
    if (g.on && !F.shop) {
      // Shuffle around the queue spot, facing the arena, jumping when the crowd cheers.
      x = F.home[0] + Math.sin(ph * 0.6) * 0.5; z = F.home[1] + Math.cos(ph * 0.45) * 0.4; yaw = Math.PI;
      bob = Math.max(0, Math.sin(ph * 6)) * (Math.sin(t * 0.4 + F.lane) > 0.3 ? 0.28 : 0.05);
    } else if (F.shop) {
      // Walk between the store door and a spot on the plaza.
      const k = (Math.sin(ph * 0.25) + 1) / 2;
      x = lerp(-10, F.wander[0], k); z = lerp(-43.8, F.wander[1], k); yaw = Math.atan2(F.wander[0] + 10, F.wander[1] + 43.8) * (Math.cos(ph * 0.25) > 0 ? 1 : -1);
      bob = Math.abs(Math.sin(ph * 5)) * 0.05;
    } else {
      x = F.wander[0] + Math.sin(ph * 0.3) * 3; z = F.wander[1] + Math.cos(ph * 0.21) * 1.2; yaw = ph * 0.3;
      bob = Math.abs(Math.sin(ph * 5)) * 0.05;
    }
    q.setFromAxisAngle(v.set(0, 1, 0), yaw);
    m.compose(v.set(x, bob, -z), q, sc); C.bodies.setMatrixAt(n, m); C.heads.setMatrixAt(n, m); C.legs.setMatrixAt(n, m);
    n++;
  }
  C.bodies.count = C.heads.count = C.legs.count = n;
  C.bodies.instanceMatrix.needsUpdate = C.heads.instanceMatrix.needsUpdate = C.legs.instanceMatrix.needsUpdate = true;
  if (f.domeHaloMat) {
    const k = g.on ? 1.4 + Math.sin(t * 6) * 0.8 : 0.3 + nightK * 0.8;
    f.domeHaloMat.emissiveIntensity = k;
    f.domeHaloMat.emissive.setHSL(g.on ? (t * 0.08) % 1 : 0.12, 0.9, 0.55);
  }
}
// Fire the cannon (visual kick).
export function cannonKick(f) { if (f.domeCannon) f.domeCannon.kick = 1; }
