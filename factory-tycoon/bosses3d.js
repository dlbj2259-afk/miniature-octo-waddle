// Detailed boss rigs with movement and real attacks.
// Chief Pontiac.EXE: a walking mech with a reactor core, eye laser, shoulder missiles and a ground slam.
// The Spool Serpent: a 34-segment filament snake that coils, rears, lunges and spits.
// The Tidewater Kraken: eight curling tentacles with suckers, a beak that spits ink, and tentacle slams.
// During a fight the player stands in the arena; boss attacks fly at the camera, and the player's hits fly back.
// Internally this file uses three.js coordinates (game z is three -z).
import * as THREE from './vendor/three.module.min.js';

const TAU = Math.PI * 2;
const lerp = (a, b, k) => a + (b - a) * k;
const clamp01 = k => Math.max(0, Math.min(1, k));
const ease = k => (k < 0.5 ? 2 * k * k : 1 - Math.pow(-2 * k + 2, 2) / 2);

// Where the player stands for each fight (game coords) and what the camera looks at.
export const ARENAS = {
  chief:   { x: 0, z: 22.8, look: [0, 5.2, 33] },
  serpent: { x: -7.4, z: 26.8, look: [-6.6, 3.0, 36.2] },
  kraken:  { x: 34.4, z: 12.2, look: [41.6, 2.6, 14.8] },
};

function mesh(geo, mat, parent, [x, y, z] = [0, 0, 0], o = {}) {
  const m = new THREE.Mesh(geo, mat);
  m.position.set(x, y, z);
  if (o.rx) m.rotation.x = o.rx; if (o.ry) m.rotation.y = o.ry; if (o.rz) m.rotation.z = o.rz;
  if (o.s) Array.isArray(o.s) ? m.scale.set(...o.s) : m.scale.setScalar(o.s);
  m.castShadow = true; m.receiveShadow = true;
  parent.add(m);
  return m;
}
const grp = (parent, [x, y, z] = [0, 0, 0]) => { const g = new THREE.Group(); g.position.set(x, y, z); parent.add(g); return g; };
function tag(f, root, kind) { root.traverse(m => { if (m.isMesh) { m.userData.station = { kind }; f.pickables.push(m); } }); }
const BOX = new THREE.BoxGeometry(1, 1, 1), SPH = new THREE.SphereGeometry(1, 16, 12), CYL = new THREE.CylinderGeometry(1, 1, 1, 14), CONE = new THREE.ConeGeometry(1, 1, 12);
const box = (p, mat, pos, s, o = {}) => mesh(BOX, mat, p, pos, { ...o, s });

// ---------------------------------------------------------------- Chief Pontiac.EXE
export function buildChief(f) {
  const root = grp(f.scene, [0, 0, -33]); root.scale.setScalar(0.82);
  const armor = f.mat('#58536b', null, { rough: 0.35, metal: 0.75 }), dark = f.mat('#2e2b3a', null, { rough: 0.5, metal: 0.6 });
  const trim = f.mat('#b9b9c9', null, { rough: 0.25, metal: 0.9 }), hazard = f.mat('#e8b070', null, { rough: 0.5, metal: 0.3 });
  const glow = f.mat('#ff6b7a', '#ff3b5a', { glow: 2.6 }), eye = new THREE.MeshStandardMaterial({ color: '#ff6b7a', emissive: new THREE.Color('#ff3b5a'), emissiveIntensity: 2.5 });
  f.bossEyeMat = eye;
  const R = { root, legs: [], arms: [] };
  const pelvis = R.pelvis = grp(root, [0, 4.5, 0]);
  box(pelvis, dark, [0, 0, 0], [2.6, 0.9, 1.6]);
  box(pelvis, hazard, [0, 0, 0.82], [2.2, 0.3, 0.05]);
  for (const s of [-1, 1]) {
    const hip = grp(pelvis, [s * 1.15, -0.2, 0]);
    mesh(SPH, trim, hip, [0, 0, 0], { s: 0.45 });
    box(hip, armor, [0, -1.0, 0], [0.95, 1.8, 1.1]);
    box(hip, dark, [s * 0.5, -1.0, 0], [0.12, 1.4, 0.7]);
    const knee = grp(hip, [0, -2.0, 0]);
    mesh(SPH, trim, knee, [0, 0, 0.15], { s: 0.42 });
    box(knee, armor, [0, -1.0, 0], [0.8, 1.9, 0.95]);
    mesh(CYL, trim, knee, [0, -0.9, -0.5], { s: [0.12, 1.6, 0.12] });
    box(knee, hazard, [0, -0.4, 0.49], [0.6, 0.25, 0.04]);
    const ankle = grp(knee, [0, -2.0, 0]);
    box(ankle, dark, [0, -0.1, 0.25], [1.15, 0.4, 1.8]);
    for (const dx of [-0.35, 0, 0.35]) box(ankle, trim, [dx, -0.1, 1.2], [0.22, 0.3, 0.4]);
    R.legs.push({ hip, knee, ankle, s });
  }
  const torso = R.torso = grp(pelvis, [0, 0.5, 0]);
  box(torso, armor, [0, 1.6, 0], [3.8, 2.8, 2.1]);
  box(torso, dark, [0, 0.35, 0], [2.6, 0.7, 1.7]);
  for (const s of [-1, 1]) { box(torso, armor, [s * 1.3, 1.9, 1.08], [1.0, 1.6, 0.12], { ry: s * 0.25 }); box(torso, trim, [s * 1.9, 1.6, 0], [0.12, 2.2, 1.6]); }
  // Reactor core: glowing sphere in a ring, with vents.
  R.core = mesh(SPH, glow, torso, [0, 1.75, 1.08], { s: 0.55 });
  R.coreRing = mesh(new THREE.TorusGeometry(0.72, 0.1, 10, 28), trim, torso, [0, 1.75, 1.08]);
  for (let i = 0; i < 4; i++) box(torso, dark, [-0.9 + i * 0.6, 0.65, 1.06], [0.4, 0.12, 0.06]);
  for (let i = 0; i < 3; i++) box(torso, hazard, [-1.4 + i * 1.4, 2.95, 1.06], [0.5, 0.18, 0.05]);
  // Exhaust stacks on the back.
  R.stacks = [];
  for (const s of [-1, 1]) { mesh(CYL, dark, torso, [s * 0.9, 3.4, -0.9], { s: [0.25, 1.6, 0.25] }); R.stacks.push(mesh(CYL, glow, torso, [s * 0.9, 4.22, -0.9], { s: [0.2, 0.08, 0.2] })); }
  // Shoulders with missile pods, and arms with claws.
  R.pods = [];
  for (const s of [-1, 1]) {
    box(torso, armor, [s * 2.35, 2.75, 0], [1.3, 0.9, 1.7], { rz: s * -0.2 });
    const pod = grp(torso, [s * 2.4, 3.5, 0.1]);
    box(pod, dark, [0, 0, 0], [0.9, 0.6, 1.0]);
    for (const dx of [-0.25, 0, 0.25]) mesh(CYL, glow, pod, [dx, 0.05, 0.5], { rx: Math.PI / 2, s: [0.09, 0.1, 0.09] });
    R.pods.push(pod);
    const sh = grp(torso, [s * 2.45, 2.3, 0]);
    mesh(SPH, trim, sh, [0, 0, 0], { s: 0.5 });
    box(sh, armor, [0, -1.0, 0], [0.75, 1.8, 0.8]);
    const el = grp(sh, [0, -2.0, 0]);
    mesh(SPH, trim, el, [0, 0, 0], { s: 0.4 });
    box(el, armor, [0, -0.95, 0.05], [0.95, 1.8, 0.95]);
    box(el, glow, [s * 0.49, -0.9, 0.05], [0.04, 1.0, 0.3]);
    const hand = grp(el, [0, -2.0, 0.05]);
    box(hand, dark, [0, 0, 0], [0.8, 0.5, 0.8]);
    const fingers = [];
    for (const [dx, dz] of [[-0.25, 0.25], [0.25, 0.25], [0, -0.3]]) { const fg = grp(hand, [dx, -0.25, dz]); box(fg, trim, [0, -0.35, 0], [0.18, 0.7, 0.18]); fingers.push(fg); }
    R.arms.push({ sh, el, hand, fingers, s });
  }
  // Head: helmet, visor, eyes, jaw, antennae.
  const neck = R.neck = grp(torso, [0, 3.05, 0.1]);
  mesh(CYL, dark, neck, [0, 0.2, 0], { s: [0.45, 0.5, 0.45] });
  const head = R.head = grp(neck, [0, 0.95, 0]);
  box(head, armor, [0, 0.1, 0], [1.9, 1.3, 1.6]);
  box(head, dark, [0, 0.35, 0.81], [1.6, 0.5, 0.05]);
  f.bossEyes = [box(head, eye, [-0.42, 0.37, 0.85], [0.55, 0.22, 0.05]), box(head, eye, [0.42, 0.37, 0.85], [0.55, 0.22, 0.05])];
  R.jaw = grp(head, [0, -0.45, 0.2]);
  box(R.jaw, trim, [0, -0.15, 0.3], [1.3, 0.35, 0.9]);
  for (let i = 0; i < 4; i++) box(R.jaw, dark, [-0.45 + i * 0.3, -0.12, 0.76], [0.12, 0.2, 0.05]);
  R.antennae = [];
  for (const s of [-1, 1]) { mesh(CYL, trim, head, [s * 0.75, 1.15, -0.2], { s: [0.05, 1.0, 0.05] }); R.antennae.push(mesh(SPH, glow, head, [s * 0.75, 1.7, -0.2], { s: 0.14 })); }
  box(head, hazard, [0, 0.82, 0], [0.5, 0.12, 1.5]);
  tag(f, root, 'boss');
  f.boss = root; f.chiefR = R;
  f.cullable(root, false, { x: 0, z: -33, r: 44 });
}

// ---------------------------------------------------------------- Spool Serpent
export function buildSerpent(f) {
  const root = grp(f.scene, [-6.6, 0, -36.2]);
  const body = new THREE.MeshStandardMaterial({ color: '#2b5f45', emissive: new THREE.Color('#3dff9a'), emissiveIntensity: 0.6, roughness: 0.35, metalness: 0.4 });
  const belly = f.mat('#d9e8c2', null, { rough: 0.6 }), band = f.mat('#ffd166', '#c9a020', { glow: 0.8, metal: 0.6 }), fin = f.mat('#1d3f2f', null, { rough: 0.4, metal: 0.3 });
  f.serpentMat = body;
  const eye = f.serpentEye = new THREE.MeshStandardMaterial({ color: '#ff6b7a', emissive: new THREE.Color('#ff3b5a'), emissiveIntensity: 3 });
  const N = 34, segs = [];
  for (let i = 0; i < N; i++) {
    const r = lerp(0.6, 0.14, i / (N - 1));
    const g = grp(root);
    mesh(SPH, body, g, [0, 0, 0], { s: [r, r * 0.92, r * 1.25] });
    mesh(SPH, belly, g, [0, -r * 0.35, 0], { s: [r * 0.75, r * 0.5, r * 1.1] });
    if (i % 3 === 1) mesh(new THREE.TorusGeometry(1, 0.12, 6, 18), band, g, [0, 0, 0], { s: r * 1.02 });
    if (i % 2 === 0 && i < N - 3) mesh(CONE, fin, g, [0, r * 0.95, 0], { s: [r * 0.35, r * 0.9, r * 0.6] });
    segs.push(g);
  }
  // Head: skull, hinged jaw, fangs, frill, glowing eyes, a spool collar.
  const head = grp(root);
  mesh(SPH, body, head, [0, 0, 0.25], { s: [0.62, 0.48, 0.95] });
  box(head, body, [0, 0.12, 0.7], [0.8, 0.3, 0.8]);
  const jaw = grp(head, [0, -0.15, 0.1]);
  mesh(SPH, belly, jaw, [0, -0.1, 0.5], { s: [0.5, 0.18, 0.75] });
  for (const s of [-1, 1]) {
    mesh(CONE, belly, head, [s * 0.22, -0.18, 1.0], { rx: Math.PI, s: [0.06, 0.32, 0.06] });
    mesh(CONE, belly, jaw, [s * 0.16, 0.06, 0.95], { s: [0.04, 0.18, 0.04] });
    mesh(SPH, eye, head, [s * 0.32, 0.28, 0.82], { s: [0.12, 0.09, 0.08] });
    for (let k = 0; k < 4; k++) mesh(CONE, fin, head, [s * (0.45 + k * 0.05), 0.25 + k * 0.08, -0.1 - k * 0.12], { rz: s * -(0.9 + k * 0.15), s: [0.1, 0.7 - k * 0.1, 0.06] });
  }
  mesh(new THREE.TorusGeometry(0.62, 0.16, 10, 24), band, head, [0, 0, -0.35]);
  tag(f, root, 'serpent');
  f.serpent = root; f.serpentHead = head;
  f.cullable(root, false, { x: -6.6, z: -36.2, r: 44 });
  f.serpR = { root, segs, head, jaw, N, pts: segs.map(() => new THREE.Vector3()) };
}

// ---------------------------------------------------------------- Tidewater Kraken
export function buildKraken(f) {
  const root = grp(f.scene, [41.6, 0, -14.8]); root.rotation.y = -Math.PI / 2;
  const skin = f.krakenMat = new THREE.MeshStandardMaterial({ color: '#a8366a', emissive: new THREE.Color('#ff4f8f'), emissiveIntensity: 0.35, roughness: 0.4, metalness: 0.1 });
  const pale = f.mat('#f3c6d8', null, { rough: 0.5 }), spot = f.mat('#6e1f45', null, { rough: 0.6 }), white = f.mat('#f4f0e4', null, { rough: 0.3 });
  const iris = f.krakenEye = new THREE.MeshStandardMaterial({ color: '#ffd166', emissive: new THREE.Color('#ffb020'), emissiveIntensity: 2 });
  const body = grp(root, [0, 0, 0]);
  const mantle = grp(body, [0, 2.2, -0.4]);
  mesh(SPH, skin, mantle, [0, 0, 0], { s: [1.7, 2.3, 1.6], rx: -0.35 });
  for (let i = 0; i < 18; i++) { const a = i * 2.4, y = -0.8 + (i % 6) * 0.45; mesh(SPH, spot, mantle, [Math.cos(a) * 1.55 * (1 - Math.abs(y) / 3), y + 0.4, Math.sin(a) * 1.45 - 0.2], { s: 0.16 + (i % 3) * 0.05 }); }
  const face = grp(body, [0, 1.1, 0.9]);
  mesh(SPH, skin, face, [0, 0, 0], { s: [1.45, 1.0, 1.0] });
  for (const s of [-1, 1]) {
    mesh(SPH, white, face, [s * 0.62, 0.25, 0.62], { s: 0.38 });
    mesh(SPH, iris, face, [s * 0.66, 0.25, 0.92], { s: [0.2, 0.2, 0.1] });
    mesh(SPH, spot, face, [s * 0.67, 0.25, 0.99], { s: [0.07, 0.17, 0.05] });
    box(face, skin, [s * 0.6, 0.66, 0.6], [0.7, 0.16, 0.3], { rz: s * 0.35 });
  }
  const beak = grp(face, [0, -0.45, 0.85]);
  mesh(CONE, f.mat('#2b333a', null, { rough: 0.3, metal: 0.4 }), beak, [0, 0, 0], { rx: Math.PI / 2, s: [0.25, 0.5, 0.25] });
  const tent = [];
  for (let k = 0; k < 8; k++) {
    const a = (k / 8) * TAU + 0.2, segs = [], suck = [];
    for (let i = 0; i < 14; i++) {
      const r = 0.42 * (1 - i / 16);
      const g = grp(body);
      mesh(SPH, skin, g, [0, 0, 0], { s: r });
      if (i % 2 === 0) suck.push(mesh(SPH, pale, g, [0, -r * 0.7, 0], { s: [r * 0.45, r * 0.3, r * 0.45] }));
      segs.push(g);
    }
    tent.push({ a, segs, phase: k * 1.37, slam: 0 });
  }
  tag(f, root, 'kraken');
  f.kraken = root; f.krakenHead = body;
  f.cullable(root, false, { x: 41.6, z: -14.8, r: 44 });
  f.krakR = { root, body, mantle, face, beak, tent };
}

// ---------------------------------------------------------------- projectiles + shockwaves
function fxInit(f) {
  if (f.bfx) return f.bfx;
  const pool = [];
  for (let i = 0; i < 24; i++) {
    const mat = new THREE.MeshBasicMaterial({ color: '#ff3b5a', transparent: true, opacity: 0.95, toneMapped: false });
    const m = new THREE.Mesh(SPH, mat); m.visible = false; f.scene.add(m);
    const halo = new THREE.Sprite(new THREE.SpriteMaterial({ map: f.tex.dot, color: '#ff3b5a', transparent: true, blending: THREE.AdditiveBlending, depthWrite: false, toneMapped: false }));
    halo.scale.setScalar(1.4); m.add(halo);
    pool.push({ m, halo, on: false });
  }
  const ringMat = new THREE.MeshBasicMaterial({ color: '#ff6b7a', transparent: true, opacity: 0.8, side: THREE.DoubleSide, blending: THREE.AdditiveBlending, depthWrite: false, toneMapped: false });
  const ring = new THREE.Mesh(new THREE.RingGeometry(0.85, 1, 48).rotateX(-Math.PI / 2), ringMat); ring.visible = false; f.scene.add(ring);
  const beamMat = new THREE.MeshBasicMaterial({ color: '#ff2f4f', transparent: true, opacity: 0.9, blending: THREE.AdditiveBlending, depthWrite: false, toneMapped: false });
  const beam = new THREE.Mesh(new THREE.CylinderGeometry(1, 1, 1, 10, 1, true).rotateX(Math.PI / 2).translate(0, 0, 0.5), beamMat); beam.visible = false; f.scene.add(beam);
  return (f.bfx = { pool, ring, ringOn: null, beam, beamT: 0 });
}
const camPos = f => f.camera.position.clone();
// Fire a projectile from `from` (three coords). hit = lands on the player; otherwise it whizzes past.
function shoot(f, from, { color = '#ff3b5a', size = 0.22, speed = 16, arc = 0, hit = false, power = 1, toBoss = null, onLand = null } = {}) {
  const fx = fxInit(f), p = fx.pool.find(q => !q.on) || fx.pool[0];
  const to = toBoss ? toBoss.clone() : camPos(f).add(new THREE.Vector3(0, -0.25, 0));
  if (!toBoss && !hit) { const side = new THREE.Vector3().subVectors(to, from).cross(new THREE.Vector3(0, 1, 0)).normalize(); to.addScaledVector(side, (Math.random() < 0.5 ? -1 : 1) * (1.6 + Math.random())); to.y += Math.random() * 0.8; }
  const dist = from.distanceTo(to);
  Object.assign(p, { on: true, from: from.clone(), to, t: 0, dur: dist / speed, arc, hit, power, toBoss: !!toBoss, onLand, through: !hit && !toBoss });
  p.m.visible = true; p.m.scale.setScalar(size); p.m.material.color.set(color); p.halo.material.color.set(color);
  p.m.position.copy(from);
}
function shockwave(f, center, color = '#ff6b7a', hit = false, power = 1) {
  const fx = fxInit(f);
  fx.ring.visible = true; fx.ring.material.color.set(color); fx.ring.position.set(center.x, 0.08, center.z);
  const reach = Math.hypot(center.x - f.camera.position.x, center.z - f.camera.position.z);
  fx.ringOn = { t: 0, reach, hit, power, done: false };
}
function burst(f, v, colors, n = 30, sp = 3) { f.sparks?.burst(v.x, v.y, -v.z, colors, n, sp, 2.5, 0.7); }
function landOnPlayer(f, power) {
  f.bossHit(power);
  f.cineShake = Math.max(f.cineShake || 0, 0.25 * power);
  f.game.onPlayerHit?.(power);
}
function updateFx(f, dt) {
  const fx = f.bfx; if (!fx) return;
  for (const p of fx.pool) {
    if (!p.on) continue;
    p.t += dt;
    const k = Math.min(1.4, p.t / p.dur);
    p.m.position.lerpVectors(p.from, p.to, k);
    if (p.through && k > 1) p.m.position.addScaledVector(new THREE.Vector3().subVectors(p.to, p.from).normalize(), (k - 1) * 4);
    p.m.position.y += Math.sin(Math.min(1, k) * Math.PI) * p.arc;
    p.halo.material.opacity = 0.7 + Math.random() * 0.3;
    if (k >= 1 && !p.through) {
      p.on = false; p.m.visible = false;
      if (p.hit) landOnPlayer(f, p.power);
      if (p.toBoss) { burst(f, p.to, ['#7fe0ff', '#ffffff', '#ffd166'], 34, 4); p.onLand?.(); }
    }
    if (k >= 1.4) { p.on = false; p.m.visible = false; }
  }
  if (fx.ringOn) {
    const r = fx.ringOn; r.t += dt;
    const rad = r.t * 11;
    fx.ring.scale.set(rad, 1, rad); fx.ring.material.opacity = Math.max(0, 0.9 - rad / (r.reach + 6));
    if (!r.done && rad >= r.reach) { r.done = true; if (r.hit) landOnPlayer(f, r.power); }
    if (rad > r.reach + 6) { fx.ringOn = null; fx.ring.visible = false; }
  }
  if (fx.beamT > 0) { fx.beamT -= dt; fx.beam.material.opacity = Math.max(0, fx.beamT / 0.3) * (0.7 + Math.random() * 0.3); if (fx.beamT <= 0) fx.beam.visible = false; }
}
function beam(f, from, hit, power) {
  const fx = fxInit(f), to = camPos(f).add(new THREE.Vector3(hit ? 0 : 1.8, -0.3, 0));
  fx.beam.visible = true; fx.beam.position.copy(from); fx.beam.lookAt(to);
  fx.beam.scale.set(0.09, 0.09, from.distanceTo(to)); fx.beamT = 0.32;
  if (hit) landOnPlayer(f, power);
  burst(f, to, ['#ff2f4f', '#ffd1d8'], 16, 2);
}

// ---------------------------------------------------------------- attack / hurt API
const ATTACKS = { chief: ['laser', 'slam', 'missiles'], serpent: ['lunge', 'spit', 'tail'], kraken: ['slam', 'ink', 'slam'] };
const DUR = { laser: 1.3, slam: 1.5, missiles: 1.4, lunge: 1.1, spit: 1.2, tail: 1.4, ink: 1.2, roar: 1.6 };
// The boss attacks the player. kind: 'hit' (lands), 'finisher' (lands hard), 'roar' (no damage), or a move name.
export function bossAttack(f, kind = 'hit') {
  const who = f.bossMode; if (!who) return;
  const moves = ATTACKS[who];
  const move = kind === 'roar' ? 'roar' : moves.includes(kind) ? kind : moves[Math.floor(Math.random() * moves.length)];
  f.batk = { who, move, t: 0, dur: DUR[move], hit: kind === 'hit' || kind === 'finisher', power: kind === 'finisher' ? 2 : 1, fired: 0, tentacle: Math.floor(Math.random() * 8) };
  f.bossNext = 3.5 + Math.random() * 2.5;
}
// The player lands a blow: a bright bolt flies from the camera into the boss, which staggers.
export function bossHurt(f, power = 1) {
  const who = f.bossMode; if (!who) return;
  const from = camPos(f).add(new THREE.Vector3(0.25, -0.35, 0));
  const target = who === 'chief' ? f.chiefR.core.getWorldPosition(new THREE.Vector3()) : who === 'serpent' ? f.serpR.head.getWorldPosition(new THREE.Vector3()) : f.krakR.face.getWorldPosition(new THREE.Vector3());
  shoot(f, from, { color: '#7fe0ff', size: 0.16, speed: 30, toBoss: target, onLand: () => { f.bstagger = Math.min(1.4, (f.bstagger || 0) + 0.8 * power); f.bossHit(0.3 * power); } });
}

// ---------------------------------------------------------------- per-frame animation
export function updateBosses(f, dt, s, calm) {
  const t = f.t, mode = f.bossMode;
  updateFx(f, dt);
  f.bstagger = Math.max(0, (f.bstagger || 0) - dt * 2.2);
  if (mode) {
    f.bossNext = (f.bossNext ?? 2) - dt;
    if (!f.batk && f.bossNext <= 0) bossAttack(f, ATTACKS[mode][Math.floor(Math.random() * 3)] + '');
    if (f.batk && f.batk.who === mode) { f.batk.t += dt; if (f.batk.t >= f.batk.dur) f.batk = null; }
  } else f.batk = null;
  const A = f.batk && f.batk.who === mode ? f.batk : null;
  chief(f, dt, t, s, mode === 'chief' ? A : null, calm);
  serpent(f, dt, t, s, mode === 'serpent' ? A : null, calm);
  kraken(f, dt, t, s, mode === 'kraken' ? A : null, calm);
}

function chief(f, dt, t, s, A, calm) {
  const R = f.chiefR; if (!R) return;
  const fight = f.bossMode === 'chief', won = s.district.bossWon && !fight;
  const eye = f.bossEyeMat;
  eye.color.set(won ? '#5fd48f' : '#ff6b7a'); eye.emissive.set(won ? '#2f9a5a' : fight ? '#ff1f3f' : '#ff3b5a');
  eye.emissiveIntensity = fight ? 2.5 + Math.random() * 2 * f.rage : won ? 1.6 : 1.2 + (Math.sin(t * 3) > 0 ? 1.8 : 0);
  // Walk: strafe across the vault while fighting, stand and breathe otherwise.
  const prevX = R.root.position.x;
  const tx = fight ? Math.sin(t * 0.55) * 3.2 : 0;
  R.root.position.x = lerp(prevX, tx, Math.min(1, dt * 2));
  const v = (R.root.position.x - prevX) / Math.max(dt, 1e-3);
  R.walk = (R.walk || 0) + dt * Math.min(6, Math.abs(v) * 2.2 + (fight ? 1.2 : 0));
  const stepAmt = fight ? Math.min(1, Math.abs(v) / 1.5 + 0.25) : 0;
  R.legs.forEach((L, i) => {
    const ph = R.walk + i * Math.PI;
    L.hip.rotation.x = Math.sin(ph) * 0.45 * stepAmt;
    L.knee.rotation.x = Math.max(0, -Math.cos(ph)) * 0.8 * stepAmt;
    L.ankle.rotation.x = -L.hip.rotation.x * 0.6;
    L.hip.rotation.z = Math.sin(ph) * 0.06 * stepAmt;
  });
  R.pelvis.position.y = 4.5 + Math.abs(Math.sin(R.walk)) * 0.18 * stepAmt - (fight ? 0.15 : 0) + Math.sin(t * 1.6) * 0.04;
  R.root.position.z = -33 + (f.bstagger || 0) * 0.6;
  // Face the player during a fight.
  const cam = f.camera.position, want = fight ? Math.atan2(cam.x - R.root.position.x, cam.z - R.root.position.z) : 0;
  R.root.rotation.y = lerp(R.root.rotation.y, want, Math.min(1, dt * 3));
  // Default upper-body pose.
  let torsoX = Math.sin(t * 1.6) * 0.03 - (f.bstagger || 0) * 0.35, torsoY = Math.sin(R.walk) * 0.08 * stepAmt, headX = Math.sin(t * 0.7) * 0.06, headY = Math.sin(t * 0.43) * 0.35 * (fight ? 0.3 : 1), jaw = 0;
  const arm = [{ x: Math.sin(R.walk + Math.PI) * 0.35 * stepAmt, z: 0.12, el: -0.3 }, { x: Math.sin(R.walk) * 0.35 * stepAmt, z: 0.12, el: -0.3 }];
  if (A) {
    const k = A.t / A.dur;
    if (A.move === 'laser') {
      const ch = clamp01(A.t / 0.8);
      headX = -0.15 * ch; jaw = 0.3 * ch; eye.emissiveIntensity = 3 + ch * 9;
      if (A.t >= 0.8 && !A.fired) { A.fired = 1; beam(f, f.bossEyes[0].getWorldPosition(new THREE.Vector3()).lerp(f.bossEyes[1].getWorldPosition(new THREE.Vector3()), 0.5), A.hit, A.power); f.game.onBossSfx?.('laser'); }
    } else if (A.move === 'slam') {
      const up = clamp01(A.t / 0.7), down = clamp01((A.t - 0.7) / 0.18);
      for (const a of arm) { a.x = lerp(lerp(a.x, -2.7, ease(up)), 0.6, down); a.el = lerp(-0.3, -0.9, up) * (1 - down); a.z = 0.3; }
      torsoX = lerp(-0.2 * up, 0.45, down); jaw = 0.4 * up;
      if (down >= 1 && !A.fired) { A.fired = 1; const p = R.root.position.clone(); p.z += 2.2; shockwave(f, p, '#ff6b7a', A.hit, A.power); burst(f, p.clone().setY(0.3), ['#ff6b7a', '#ffd1a8', '#9aa1a8'], 50, 6); f.cineShake = Math.max(f.cineShake || 0, calm ? 0 : 0.35); f.game.onBossSfx?.('slam'); }
    } else if (A.move === 'missiles') {
      torsoX = -0.12; for (const a of arm) { a.z = 0.6; a.x = -0.4; }
      for (let i = 0; i < 3; i++) if (A.t >= 0.3 + i * 0.18 && A.fired <= i) {
        A.fired = i + 1;
        const pod = R.pods[i % 2].getWorldPosition(new THREE.Vector3());
        shoot(f, pod.add(new THREE.Vector3(0, 0.6, 0)), { color: '#ffb347', size: 0.2, speed: 13, arc: 3 + i, hit: A.hit && i === 2, power: A.power });
        f.game.onBossSfx?.('missile');
      }
    } else if (A.move === 'roar') {
      const r = Math.sin(clamp01(k) * Math.PI);
      headX = -0.45 * r; jaw = 0.6 * r; for (const a of arm) { a.z = 0.2 + 1.1 * r; a.x = -0.5 * r; a.el = -0.9 * r; }
      torsoX = -0.2 * r;
    }
  }
  R.torso.rotation.set(torsoX, torsoY, 0);
  R.head.rotation.set(headX, headY, 0);
  R.jaw.rotation.x = jaw;
  R.arms.forEach((a, i) => {
    const P = arm[i];
    a.sh.rotation.x = lerp(a.sh.rotation.x, P.x, Math.min(1, dt * 10));
    a.sh.rotation.z = lerp(a.sh.rotation.z, a.s * P.z, Math.min(1, dt * 8));
    a.el.rotation.x = lerp(a.el.rotation.x, P.el, Math.min(1, dt * 8));
    a.fingers.forEach((fg, j) => { fg.rotation.x = (j === 2 ? -1 : 1) * (0.3 + Math.sin(t * 2 + j) * 0.1); });
  });
  R.core.scale.setScalar(0.55 * (1 + Math.sin(t * (fight ? 9 : 2.5)) * 0.08 + (f.bstagger || 0) * 0.3));
  R.core.material.emissiveIntensity = won ? 1 : 2.2 + (fight ? f.rage * 2 : 0);
  R.coreRing.rotation.z += dt * (fight ? 4 : 1);
  for (const a of R.antennae) a.material.emissiveIntensity = Math.sin(t * 6) > 0 ? 3 : 0.6;
  if (fight && !calm && Math.random() < dt * 6) for (const st of R.stacks) burst(f, st.getWorldPosition(new THREE.Vector3()).add(new THREE.Vector3(0, 0.3, 0)), ['#ff9b54', '#9aa1a8'], 3, 0.6);
}

function serpent(f, dt, t, s, A, calm) {
  const R = f.serpR; if (!R) return;
  const fight = f.bossMode === 'serpent', tamed = s.district.boss2Won && !fight;
  f.serpentMat.emissive.set(fight ? '#a6ff3d' : '#3dff9a');
  f.serpentMat.emissiveIntensity = (tamed ? 0.25 : 0.35) + (fight ? 0.25 + Math.sin(t * 12) * 0.15 + f.rage * 0.5 : 0);
  f.serpentEye.emissiveIntensity = tamed ? 0.6 : 2.5 + (fight ? Math.random() * 3 : 0);
  // Spine: a coil whose neck rears up; the coil turns faster in a fight.
  R.phase = (R.phase || 0) + dt * (fight ? 1.6 : 0.35);
  const headH = fight ? 3.6 + Math.sin(t * 1.7) * 0.5 : tamed ? 1.6 : 2.6;
  const N = R.N, pts = R.pts;
  for (let i = 0; i < N; i++) {
    const s2 = i / (N - 1), ang = R.phase - i * 0.34, rad = 0.5 + s2 * 2.2;
    const rise = Math.pow(Math.max(0, 1 - s2 * 2.6), 1.6);
    pts[i].set(Math.cos(ang) * rad * (1 - rise * 0.8), 0.32 + rise * headH + Math.sin(t * 3 + i * 0.5) * 0.06, Math.sin(ang) * rad * (1 - rise * 0.8));
  }
  // Head in local coords: atop the neck, leaning toward the player (lunges reach for the camera).
  const cam = R.root.worldToLocal(f.camera.position.clone());
  const neck = pts[0].clone(), toCam = cam.clone().sub(neck); toCam.y = 0; toCam.normalize();
  const headPos = neck.clone().add(new THREE.Vector3(0, 0.4, 0)).addScaledVector(toCam, fight ? 0.6 : 0.2);
  let jaw = 0.1 + Math.sin(t * 2) * 0.05, lunge = 0;
  if (A) {
    const k = A.t / A.dur;
    if (A.move === 'lunge') {
      lunge = A.t < 0.45 ? -0.5 * ease(A.t / 0.45) : A.t < 0.62 ? lerp(-0.5, 1, ease((A.t - 0.45) / 0.17)) : lerp(1, 0, ease((A.t - 0.62) / 0.48));
      jaw = 0.2 + Math.max(0, lunge) * 0.9;
      if (A.t >= 0.6 && !A.fired) { A.fired = 1; if (A.hit) landOnPlayer(f, A.power); f.game.onBossSfx?.('bite'); }
    } else if (A.move === 'spit') {
      jaw = 0.8 * Math.sin(clamp01(k) * Math.PI);
      for (let i = 0; i < 3; i++) if (A.t >= 0.35 + i * 0.2 && A.fired <= i) {
        A.fired = i + 1;
        shoot(f, R.head.getWorldPosition(new THREE.Vector3()), { color: '#9dff3d', size: 0.24, speed: 12, arc: 1.2, hit: A.hit && i === 1, power: A.power });
        f.game.onBossSfx?.('spit');
      }
    } else if (A.move === 'tail') {
      R.phase += dt * 4 * Math.sin(clamp01(k) * Math.PI);
      if (A.t >= 0.7 && !A.fired) { A.fired = 1; const p = R.root.position.clone(); shockwave(f, p, '#9dff3d', A.hit, A.power); burst(f, p.setY(0.3), ['#9dff3d', '#3dff9a'], 40, 5); f.game.onBossSfx?.('slam'); }
    } else if (A.move === 'roar') { jaw = 1 * Math.sin(clamp01(k) * Math.PI); }
  }
  const dist = cam.distanceTo(headPos);
  headPos.addScaledVector(cam.clone().sub(headPos).normalize(), Math.max(0, lunge) * dist * 0.62 + Math.min(0, lunge) * 1.2);
  headPos.y -= (f.bstagger || 0) * 0.4;
  pts[0].lerp(headPos, 0.5);
  for (let i = 0; i < N; i++) {
    const g = R.segs[i]; g.position.copy(pts[i]);
    const nx = pts[Math.min(N - 1, i + 1)]; g.lookAt(R.root.localToWorld(nx.clone()));
  }
  R.head.position.copy(headPos);
  const look = cam.clone(); if (!fight) look.set(headPos.x + Math.cos(t * 0.4) * 3, headPos.y - 0.5, headPos.z + Math.sin(t * 0.4) * 3);
  R.head.lookAt(R.root.localToWorld(look));
  R.head.rotateX((f.bstagger || 0) * -0.6);
  R.jaw.rotation.x = jaw;
  R.root.position.y = fight && !calm ? (Math.random() - 0.5) * f.rage * 0.12 : 0;
}

function kraken(f, dt, t, s, A, calm) {
  const R = f.krakR; if (!R) return;
  const fight = f.bossMode === 'kraken', tamed = s.district.boss3Won && !fight;
  f.krakenMat.emissiveIntensity = fight ? 1 + Math.sin(t * 10) * 0.4 + f.rage * 1.6 : tamed ? 0.2 : 0.4;
  f.krakenEye.emissiveIntensity = fight ? 3 + f.rage * 3 : 1.5 + (Math.sin(t * 2) > 0.9 ? 2 : 0);
  if (f.harborLight) { f.harborLight.color.set(fight ? (f.rage > 0.5 ? '#ff4f8f' : '#ff8fb8') : '#5fc8e8'); f.harborLight.intensity = 18 + (fight ? 30 + f.rage * 50 : 0); }
  if (f.waterMat) f.waterMat.emissiveIntensity = 0.8 + Math.sin(t * 1.3) * 0.2 + (fight ? f.rage : 0);
  const rise = fight ? 0.7 : tamed ? -0.9 : -0.3;
  R.body.position.y = lerp(R.body.position.y, rise + Math.sin(t * (fight ? 2.2 : 0.8)) * 0.25, Math.min(1, dt * 2));
  R.mantle.rotation.x = -0.1 + Math.sin(t * 1.3) * 0.08 - (f.bstagger || 0) * 0.3;
  R.mantle.scale.setScalar(1 + Math.sin(t * (fight ? 3 : 1)) * 0.04);
  R.root.position.x = 41.6 + (fight && !calm ? (Math.random() - 0.5) * f.rage * 0.25 : 0);
  const camL = R.body.worldToLocal(f.camera.position.clone());
  let beakOpen = 0;
  if (A && A.move === 'ink') {
    beakOpen = Math.sin(clamp01(A.t / A.dur) * Math.PI);
    for (let i = 0; i < 3; i++) if (A.t >= 0.3 + i * 0.2 && A.fired <= i) {
      A.fired = i + 1;
      shoot(f, R.beak.getWorldPosition(new THREE.Vector3()), { color: '#1b1030', size: 0.3, speed: 11, arc: 1.5, hit: A.hit && i === 1, power: A.power });
      f.game.onBossSfx?.('spit');
    }
  }
  if (A && A.move === 'roar') beakOpen = Math.sin(clamp01(A.t / A.dur) * Math.PI);
  R.beak.scale.setScalar(1 + beakOpen * 0.4); R.face.rotation.x = -beakOpen * 0.2;
  const sp = fight ? 3.4 + f.rage * 2 : 0.9, amp = fight ? 1.2 : 0.6;
  R.tent.forEach((tn, k) => {
    const slam = A && A.move === 'slam' && A.tentacle === k;
    let reachK = 0;
    if (slam) {
      reachK = A.t < 0.6 ? -ease(A.t / 0.6) : A.t < 0.8 ? lerp(-1, 1, ease((A.t - 0.6) / 0.2)) : lerp(1, 0, (A.t - 0.8) / 0.7);
      if (A.t >= 0.78 && !A.fired) {
        A.fired = 1; if (A.hit) landOnPlayer(f, A.power);
        const tip = tn.segs[tn.segs.length - 1].getWorldPosition(new THREE.Vector3());
        burst(f, tip.setY(0.4), ['#9fe6ff', '#ffffff', '#5fc8e8'], 50, 5); f.game.onBossSfx?.('slam');
      }
    }
    const base = new THREE.Vector3(Math.cos(tn.a) * 1.1, 0.4, Math.sin(tn.a) * 1.1 + 0.4);
    tn.segs.forEach((g, i) => {
      const fr = i / (tn.segs.length - 1);
      const wig = Math.sin(t * sp + tn.phase + fr * 3.2) * (0.35 + fr * amp);
      const r = 1.1 + fr * (fight ? 3.0 : 2.0);
      const p = new THREE.Vector3(Math.cos(tn.a) * r + Math.cos(tn.a + 1.57) * wig, 0.2 + fr * (fight ? 3.5 : 1.8) * (1 - fr * 0.5), Math.sin(tn.a) * r + Math.sin(tn.a + 1.57) * wig + 0.4);
      if (slam) {
        const up = base.clone().add(new THREE.Vector3(0, 7 * fr, 0));
        const toward = base.clone().lerp(camL, fr * 0.85); toward.y = Math.max(0.2, (1 - fr) * 2 + Math.sin(fr * Math.PI) * 1.2);
        p.lerp(reachK < 0 ? up : toward, Math.abs(reachK));
      }
      g.position.copy(p);
      if (i) g.lookAt(R.body.localToWorld(tn.segs[i - 1].position.clone()));
    });
  });
}
