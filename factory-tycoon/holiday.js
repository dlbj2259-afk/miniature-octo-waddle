// Holiday season (December to early January, or ?holiday=1): string lights zig-zagging over Pike Street,
// a big decorated tree in the park, and wreaths on every Oakwood door. The bulbs twinkle.
import * as THREE from './vendor/three.module.min.js';
import { HOUSES } from './district.js';

export const holidayOn = () => {
  const q = new URLSearchParams(location.search).get('holiday');
  if (q === '0') return false;
  if (q === '1') return true;
  const d = new Date();
  return d.getMonth() === 11 || (d.getMonth() === 0 && d.getDate() <= 6);
};
const BULBS = ['#ff4a5a', '#ffd24a', '#4ad8ff', '#5aff7a', '#ff8af0', '#fff4d6'];

export function buildHoliday(f) {
  if (!holidayOn()) return;
  const bulbs = [], wires = [];
  // A string of bulbs hanging between two points (three.js coordinates) with a little sag.
  const string = (a, b, n, sag = 0.5) => {
    for (let i = 0; i <= n; i++) {
      const t = i / n, x = a[0] + (b[0] - a[0]) * t, z = a[2] + (b[2] - a[2]) * t, y = a[1] + (b[1] - a[1]) * t - Math.sin(t * Math.PI) * sag;
      if (i > 0) { const q = bulbs.at(-1).p; wires.push(q[0], q[1] + 0.05, q[2], x, y, z); }
      bulbs.push({ p: [x, y - 0.05, z], c: BULBS[(bulbs.length + i) % BULBS.length] });
    }
  };
  // Over Pike Street: zig-zags between the south (Foundry) side and the north side.
  for (let x = -26; x < 45; x += 5) string([x, 4.9, 0.1], [x + 2.5, 4.9, -3.2], 9), string([x + 2.5, 4.9, -3.2], [x + 5, 4.9, 0.1], 9);
  // Along the avenue north to the Signal Vault.
  for (let z = 4; z < 21; z += 4) string([-2.6, 4.4, -z], [2.6, 4.4, -z - 2], 9, 0.4);

  // The tree, in the park south of the fountain
  const T = new THREE.Group(); T.position.set(-20.4, 0, 14.6); f.scene.add(T);
  const green = f.mat('#1f6b3a', null, { rough: 0.8 }), green2 = f.mat('#2a8048', null, { rough: 0.8 });
  const trunk = new THREE.Mesh(new THREE.CylinderGeometry(0.18, 0.24, 0.8, 10), f.mat('#5a3b24', null, { rough: 0.9 })); trunk.position.y = 0.4; T.add(trunk);
  const tiers = [[1.5, 1.7, 0.6], [1.2, 1.5, 1.6], [0.9, 1.3, 2.5], [0.6, 1.1, 3.3]];
  tiers.forEach(([r, h, y], i) => { const c = new THREE.Mesh(new THREE.ConeGeometry(r, h, 18), i % 2 ? green2 : green); c.position.y = y + h / 2; T.add(c); });
  const star = new THREE.Mesh(new THREE.OctahedronGeometry(0.28), new THREE.MeshStandardMaterial({ color: '#ffd24a', emissive: new THREE.Color('#ffb81a'), emissiveIntensity: 2.2, metalness: 0.6, roughness: 0.3 }));
  star.position.y = 4.65; star.scale.y = 1.3; T.add(star); f.enhance(star.material);
  const base = new THREE.Mesh(new THREE.CylinderGeometry(0.55, 0.6, 0.35, 16), f.mat('#b0303c', null, { rough: 0.5 })); base.position.y = 0.17; T.add(base);
  // Presents under the tree
  [[0.9, 0.3, '#e04f5f', '#ffd24a'], [-0.8, 0.6, '#2f7bd6', '#f4f4f4'], [0.2, -0.95, '#3fae6a', '#ff4a5a'], [-0.5, -0.7, '#bc9cfc', '#ffd24a']].forEach(([x, z, c, rib], i) => {
    const s = 0.32 + (i % 2) * 0.12, b = new THREE.Mesh(new THREE.BoxGeometry(s, s * 0.8, s), f.mat(c, null, { rough: 0.5 })); b.position.set(x, s * 0.4, z); b.rotation.y = i; T.add(b);
    const r1 = new THREE.Mesh(new THREE.BoxGeometry(s + 0.01, s * 0.8 + 0.01, 0.06), f.mat(rib, null, { rough: 0.4 })); r1.position.copy(b.position); r1.rotation.y = i; T.add(r1);
  });
  T.traverse(m => { if (m.isMesh) { m.castShadow = true; m.receiveShadow = true; } });
  f.solids.push({ x0: -21.9, z0: -16.1, x1: -18.9, z1: -13.1 });
  // Ornaments and lights spiral round the tree
  const orn = [];
  for (let i = 0; i < 70; i++) {
    const t = i / 70, y = 0.75 + t * 3.6, r = 1.48 * (1 - t * 0.82) + 0.04, a = t * Math.PI * 13;
    const wp = [-20.4 + Math.cos(a) * r, y, 14.6 + Math.sin(a) * r];
    if (i % 3 === 0) orn.push({ p: wp, c: ['#d8343f', '#ffd24a', '#c9d3dc'][(i / 3) % 3 | 0] });
    else bulbs.push({ p: wp, c: BULBS[i % BULBS.length] });
  }
  const om = new THREE.InstancedMesh(new THREE.SphereGeometry(0.09, 10, 8), new THREE.MeshStandardMaterial({ metalness: 0.7, roughness: 0.25 }), orn.length);
  orn.forEach((o, i) => { om.setMatrixAt(i, new THREE.Matrix4().makeTranslation(o.p[0], o.p[1], o.p[2])); om.setColorAt(i, new THREE.Color(o.c)); });
  om.material.userData.envBoost = 2; f.enhance(om.material); f.scene.add(om);

  // Wreaths on every Oakwood door
  const wreathGeo = new THREE.TorusGeometry(0.2, 0.07, 8, 18), wreathMat = f.mat('#245c34', null, { rough: 0.85 }), bowMat = f.mat('#d8343f', null, { rough: 0.5 });
  const rotFor = { east: Math.PI / 2, west: -Math.PI / 2, north: Math.PI, south: 0 }, off = { east: [1, 0], west: [-1, 0], north: [0, 1], south: [0, -1] };
  for (const h of HOUSES) {
    if (!h.door) continue;
    const [ox, oz] = off[h.face] || [0, 0];
    const g = new THREE.Group(); g.position.set(h.door[0] + ox * 0.12, 1.75, -(h.door[1] + oz * 0.12)); g.rotation.y = rotFor[h.face] ?? 0; f.scene.add(g);
    g.add(new THREE.Mesh(wreathGeo, wreathMat));
    const bow = new THREE.Mesh(new THREE.BoxGeometry(0.16, 0.08, 0.04), bowMat); bow.position.set(0, -0.2, 0.06); g.add(bow);
    f.cullable(g);
  }

  // All bulbs: one instanced mesh, unlit and bright so the bloom catches them at night.
  const bm = new THREE.InstancedMesh(new THREE.SphereGeometry(0.075, 8, 6), new THREE.MeshBasicMaterial({ toneMapped: false }), bulbs.length);
  const col = new THREE.Color();
  bulbs.forEach((b, i) => { bm.setMatrixAt(i, new THREE.Matrix4().makeTranslation(b.p[0], b.p[1], b.p[2])); bm.setColorAt(i, col.set(b.c)); });
  f.scene.add(bm);
  const wg = new THREE.BufferGeometry(); wg.setAttribute('position', new THREE.Float32BufferAttribute(wires, 3));
  f.scene.add(new THREE.LineSegments(wg, new THREE.LineBasicMaterial({ color: '#1d2228' })));
  f.holiday = { bulbs, bm, star, acc: 0, k: 0 };
}

// Twinkle: every few frames a handful of bulbs flicker; at night the whole lot glows brighter.
export function updateHoliday(f, dt) {
  const H = f.holiday; if (!H) return;
  H.acc += dt; if (H.acc < 0.12) return; H.acc = 0;
  const glow = 1 + 1.6 * (f.night || 0), c = new THREE.Color();
  H.k = (H.k + 1) % 4;
  H.bulbs.forEach((b, i) => { const on = (i + H.k) % 4 !== 0 || Math.random() < 0.5; H.bm.setColorAt(i, c.set(b.c).multiplyScalar(on ? glow : 0.35)); });
  H.bm.instanceColor.needsUpdate = true;
  H.star.rotation.y += 0.12;
  H.star.material.emissiveIntensity = 1.2 + 2.4 * (f.night || 0);
}
