// The Skyport in 3D: north-west of Oakwood, through a gate at the west end of Maple Avenue.
// Hangar + blueprint counter, R&D lab, launch control, drone pad and a rocket that really launches.
import * as THREE from './vendor/three.module.min.js';

export const SKY_SPOTS = {
  scan:   { x: 6.4, z: 48.0, ax: 6.4, az: 46.6 },
  lab:    { x: -7.7, z: 44.5, ax: -6.5, az: 44.5 },
  launch: { x: -5, z: 50.6, ax: -5, az: 49.3 },
  rocket: { x: -20.5, z: 52.5 },
  pad:    { x: -1.5, z: 45.2 },
};

export function buildSkyport(f, signTexture) {
  const T = f.tex, R = SKY_SPOTS.rocket;
  const concrete = { tex: T.concrete, tile: 2.2, shadow: false };
  f.box(-27.5, 40.5, 39.5, 18, -0.05, 0.07, '#ffffff', concrete);
  // Entrance road from Maple Avenue + the gate arch.
  f.box(4, 40.6, 8.2, 2.6, -0.04, 0.1, '#ffffff', { tex: T.asphalt, tile: 4, shadow: false });
  for (let x = 5; x < 12; x += 2.4) f.box(x, 41.83, 1.2, 0.14, 0.07, 0.02, '#eed198', { shadow: false });
  const gold = f.mat('#f7c948', '#b8860b', { rough: 0.35, metal: 0.6, glow: 0.4 });
  for (const z of [40.55, 42.95]) f.box(11.3, z, 0.35, 0.35, 0, 4.6, '#fff', { mat: gold, solid: true });
  f.box(11.3, 40.55, 0.35, 2.75, 4.2, 0.6, '#1d2a36');
  const sk = signTexture('SKYPORT', { bg: '#1d2a36', fg: '#f7c948', stripe: '#ff6b7a' });
  f.sign(11.12, 41.92, 2.6, 0.5, 4.5, sk, 'east'); f.sign(11.68, 41.92, 2.6, 0.5, 4.5, sk, 'west');
  // Apron markings: a taxi line from the gate to the launch pad, and a drone pad.
  for (let x = -16; x < 4; x += 1.6) f.box(x, 48.85, 0.9, 0.16, 0.03, 0.02, '#f7c948', { shadow: false });
  const P = SKY_SPOTS.pad;
  f.cylinder(P.x, P.z, 1.9, 0.02, 0.03, f.mat('#2a333d', null, { rough: 0.9 }));
  f.cylinder(P.x, P.z, 1.6, 0.03, 0.03, f.mat('#f7c948', '#8a6a10', { glow: 0.6 }));
  f.cylinder(P.x, P.z, 1.35, 0.04, 0.03, f.mat('#2a333d', null, { rough: 0.9 }));
  f.box(P.x - 0.55, P.z - 0.6, 0.22, 1.2, 0.07, 0.02, '#f4f0e4', { shadow: false }); f.box(P.x + 0.33, P.z - 0.6, 0.22, 1.2, 0.07, 0.02, '#f4f0e4', { shadow: false });
  f.box(P.x - 0.33, P.z - 0.1, 0.66, 0.2, 0.07, 0.02, '#f4f0e4', { shadow: false });

  // ---------- Hangar 248 (north-east), open to the south ----------
  const wall = f.mat('#c9ced6', null, { rough: 0.55, metal: 0.35 });
  f.box(0.5, 57.0, 10, 0.3, 0, 4.6, '#fff', { mat: wall, solid: true });
  f.box(0.5, 49.6, 0.3, 7.7, 0, 4.6, '#fff', { mat: wall, solid: true });
  f.box(10.2, 49.6, 0.3, 7.7, 0, 4.6, '#fff', { mat: wall, solid: true });
  const roofGeo = new THREE.CylinderGeometry(5.15, 5.15, 7.9, 28, 1, true, -Math.PI / 2, Math.PI);
  const roof = new THREE.Mesh(roofGeo, f.mat('#8d97a6', null, { rough: 0.45, metal: 0.55 }));
  roof.material.side = THREE.DoubleSide; roof.rotation.x = Math.PI / 2; roof.rotation.y = Math.PI / 2;
  roof.scale.set(1, 1, 0.42); roof.position.set(5.5, 4.6, -53.35); roof.castShadow = true; roof.receiveShadow = true; f.scene.add(roof);
  f.box(0.4, 49.45, 10.2, 0.3, 4.6, 0.9, '#1d2a36');
  f.sign(5.5, 49.42, 6, 0.75, 5.05, signTexture('HANGAR 248', { bg: '#1d2a36', fg: '#f4f0e4', stripe: '#f7c948' }), 'south');
  // A little prop plane parked inside.
  const plane = new THREE.Group(); plane.position.set(5.5, 0, -53.6); f.scene.add(plane);
  const white = f.mat('#f4f6f8', null, { rough: 0.3, metal: 0.2 }), red = f.mat('#e04f5f', null, { rough: 0.35, metal: 0.2 });
  f.cylinder(0, 0, 0.55, 1.35, 4.6, white, { parent: plane, axis: 'z', bake: false }).position.set(0, 1.35, 0);
  f.box(-3.6, -0.55, 7.2, 1.1, 1.45, 0.1, '#fff', { parent: plane, mat: red });
  f.box(-1.3, 1.8, 2.6, 0.6, 1.5, 0.08, '#fff', { parent: plane, mat: red });
  f.box(-0.05, 1.9, 0.1, 0.5, 1.5, 1.0, '#fff', { parent: plane, mat: red });
  f.box(-0.12, -2.45, 0.24, 0.12, 0.85, 1.0, '#2a333d', { parent: plane });
  for (const x of [-1, 1]) f.cylinder(x, -0.4, 0.22, 0, 0.18, f.mat('#20262c'), { parent: plane, axis: 'x', bake: false }).position.set(x, 0.24, 0.4);
  f.solids.push({ x0: 1.8, z0: 51.4, x1: 9.2, z1: 56.0 });
  // Blueprint counter in front of the hangar.
  f.counter(SKY_SPOTS.scan.x - 1.4, SKY_SPOTS.scan.z - 0.5, 'sky', '#f7c948');

  // ---------- R&D lab (south-west of the apron): glass box, console on its east face ----------
  const glass = f.nightMat('#7fb6cf', '#9fe6ff', 0.15, 1.3, { rough: 0.05 }); glass.metalness = 0.5; glass.transparent = true; glass.opacity = 0.85;
  f.box(-16, 42, 8, 5.5, 0, 0.35, '#2a333d', { solid: true });
  f.box(-15.8, 42.2, 7.6, 5.1, 0.35, 3.1, '#fff', { mat: glass, solid: true });
  f.box(-16.1, 41.9, 8.2, 5.7, 3.45, 0.3, '#1d2a36');
  for (const [x, z] of [[-16, 42], [-8.35, 42], [-16, 47.15], [-8.35, 47.15]]) f.box(x, z, 0.35, 0.35, 0, 3.5, '#1d2a36');
  f.sign(-12, 41.86, 5.2, 0.62, 3.6, signTexture('R&D LAB', { bg: '#1d2a36', fg: '#9fe6ff', stripe: '#bc9cfc' }), 'south');
  f.sign(-7.62, 44.6, 3.4, 0.5, 3.0, signTexture('RESEARCH', { bg: '#1d2a36', fg: '#bc9cfc', h: 160 }), 'east');
  // Inside: benches and a glowing reactor-ish thing.
  f.box(-15.2, 43, 3.2, 0.8, 0.35, 0.9, '#5a6472');
  f.box(-12.4, 45.8, 3.0, 0.8, 0.35, 0.9, '#5a6472');
  f.labOrb = f.box(-12.3, 43.6, 0.9, 0.9, 1.3, 0.9, '#bc9cfc', { mat: f.mat('#bc9cfc', '#9a6cff', { glow: 3 }), keep: true });
  // Lab console (station).
  const st = { kind: 'lab' }, L = SKY_SPOTS.lab;
  f.box(L.x - 0.35, L.z - 0.75, 0.7, 1.5, 0, 1.1, '#2a333d', { solid: true, station: st });
  f.box(L.x + 0.32, L.z - 0.6, 0.06, 1.2, 1.0, 0.6, '#fff', { mat: f.mat('#bc9cfc', '#9a6cff', { glow: 2 }), station: st });

  // ---------- Launch control (north, between hangar and pad) ----------
  const ctrl = f.mat('#e6e2d8', null, { rough: 0.7 });
  f.box(-9, 51.2, 8, 5.8, 0, 3.6, '#fff', { mat: ctrl, solid: true });
  f.box(-8.6, 51.16, 7.2, 0.06, 1.4, 1.5, '#fff', { mat: f.nightMat('#28485c', '#7fd0ff', 0.4, 1.8) });
  f.box(-9.2, 51.0, 8.4, 6.2, 3.6, 0.25, '#1d2a36');
  f.sign(-5, 51.08, 5.4, 0.55, 3.2, signTexture('LAUNCH CONTROL', { bg: '#1d2a36', fg: '#ff9b54', stripe: '#ff6b7a', h: 160 }), 'south');
  // Radar dish on the roof.
  const radar = new THREE.Group(); radar.position.set(-6.8, 3.85, -54.5); f.scene.add(radar); f.radar = radar;
  f.cylinder(0, 0, 0.12, 0, 0.9, f.mat('#5a6472'), { parent: radar, bake: false });
  const dish = new THREE.Mesh(new THREE.SphereGeometry(0.9, 18, 10, 0, Math.PI * 2, 0, Math.PI / 3.2), f.mat('#f4f6f8', null, { rough: 0.4, metal: 0.3 }));
  dish.material.side = THREE.DoubleSide; dish.rotation.x = Math.PI / 2.4; dish.position.set(0, 1.2, 0); radar.add(dish);
  // Launch console (station) with a big red button.
  const ls = { kind: 'launch' }, C = SKY_SPOTS.launch;
  f.box(C.x - 1.2, C.z - 0.4, 2.4, 0.8, 0, 1.05, '#2a333d', { solid: true, station: ls });
  f.box(C.x - 1.05, C.z - 0.46, 2.1, 0.06, 1.05, 0.5, '#fff', { mat: f.mat('#ff9b54', '#ff6b2a', { glow: 1.6 }), station: ls });
  f.launchBtn = f.cylinder(C.x + 0.7, C.z, 0.16, 1.05, 0.12, f.mat('#ff3b3b', '#ff2020', { glow: 2.5 }), { bake: false });
  f.launchBtn.userData.station = ls; f.pickables.push(f.launchBtn);
  f.sign(C.x, C.z - 0.42, 2.2, 0.32, 0.75, signTexture('LAUNCH DAY', { bg: '#20262c', fg: '#ff9b54', h: 120 }), 'south');

  // ---------- Launch pad + rocket (west) ----------
  f.cylinder(R.x, R.z, 4.2, 0, 0.3, f.texMat(T.concrete, '#c9ccd2'));
  f.box(R.x - 0.9, R.z - 4.4, 1.8, 3.2, 0.25, 0.08, '#1b2026', { shadow: false });     // flame trench
  for (const a of [0, 1, 2, 3]) { const an = a * Math.PI / 2 + Math.PI / 4; f.box(R.x + Math.cos(an) * 3.6 - 0.15, R.z + Math.sin(an) * 3.6 - 0.15, 0.3, 0.3, 0.3, 1.0, '#fff', { mat: f.mat('#f7c948', '#8a6a10', { glow: 0.8 }) }); }
  // Service tower with an access arm.
  const steel = f.mat('#e04f5f', null, { rough: 0.45, metal: 0.5 });
  const tx = R.x - 3.1, tz = R.z - 0.6;
  for (const [dx, dz] of [[0, 0], [1.1, 0], [0, 1.1], [1.1, 1.1]]) f.box(tx + dx, tz + dz, 0.16, 0.16, 0.3, 14, '#fff', { mat: steel });
  for (let y = 1.3; y < 14; y += 1.6) { f.box(tx, tz, 1.26, 0.12, y, 0.1, '#fff', { mat: steel }); f.box(tx, tz + 1.1, 1.26, 0.12, y, 0.1, '#fff', { mat: steel }); f.box(tx, tz, 0.12, 1.26, y + 0.8, 0.1, '#fff', { mat: steel }); f.box(tx + 1.1, tz, 0.12, 1.26, y + 0.8, 0.1, '#fff', { mat: steel }); }
  f.solids.push({ x0: tx - 0.1, z0: tz - 0.1, x1: tx + 1.4, z1: tz + 1.4 });
  const arm = new THREE.Group(); arm.position.set(tx + 1.2, 10.6, -(tz + 0.6)); f.scene.add(arm);
  f.box(0, -0.2, 1.5, 0.4, 0, 0.3, '#fff', { mat: steel, parent: arm });
  f.rocketArm = arm;
  const rocket = new THREE.Group(); rocket.position.set(R.x, 0.3, -R.z); f.scene.add(rocket);
  const hull = f.mat('#f4f6f8', null, { rough: 0.25, metal: 0.25 }), band = f.mat('#f7c948', '#6a5010', { rough: 0.3, metal: 0.5, glow: 0.3 });
  const body = new THREE.Mesh(new THREE.CylinderGeometry(0.72, 0.78, 9.2, 24), hull); body.position.y = 5.6; rocket.add(body);
  for (const y of [3.1, 7.6]) { const b = new THREE.Mesh(new THREE.CylinderGeometry(0.75, 0.76, 0.35, 24), band); b.position.y = y; rocket.add(b); }
  const nose = new THREE.Mesh(new THREE.ConeGeometry(0.72, 2.4, 24), f.mat('#e04f5f', null, { rough: 0.3, metal: 0.3 })); nose.position.y = 11.4; rocket.add(nose);
  const bell = new THREE.Mesh(new THREE.CylinderGeometry(0.42, 0.62, 0.8, 18, 1, true), f.mat('#3a3f4a', null, { rough: 0.4, metal: 0.8 })); bell.material.side = THREE.DoubleSide; bell.position.y = 0.65; rocket.add(bell);
  const win = new THREE.Mesh(new THREE.CircleGeometry(0.22, 18), f.mat('#7fd0ff', '#3aa0ff', { glow: 1.5 })); win.position.set(0, 9.4, 0.77); rocket.add(win);
  const finGeo = new THREE.BoxGeometry(0.08, 1.8, 1.0);
  for (let k = 0; k < 4; k++) { const fin = new THREE.Mesh(finGeo, f.mat('#e04f5f', null, { rough: 0.35 })); const a = k * Math.PI / 2; fin.position.set(Math.cos(a) * 0.95, 1.6, Math.sin(a) * 0.95); fin.rotation.y = -a; rocket.add(fin); }
  // Logo plate.
  const logo = new THREE.Mesh(new THREE.PlaneGeometry(0.9, 2.6), new THREE.MeshBasicMaterial({ map: signTexture('WOOGZ', { bg: '#f4f6f8', fg: '#e04f5f', w: 256, h: 768 }), toneMapped: false }));
  logo.position.set(0, 5.4, 0.785); rocket.add(logo);
  rocket.traverse(m => { if (m.isMesh) { m.castShadow = true; m.receiveShadow = true; } });
  const flame = new THREE.Mesh(new THREE.ConeGeometry(0.55, 3.4, 16, 1, true), new THREE.MeshBasicMaterial({ color: '#ffb347', transparent: true, opacity: 0.9, blending: THREE.AdditiveBlending, depthWrite: false, toneMapped: false }));
  flame.rotation.x = Math.PI; flame.position.y = -1.4; flame.visible = false; rocket.add(flame);
  const core = new THREE.Mesh(new THREE.ConeGeometry(0.3, 2.0, 12, 1, true), new THREE.MeshBasicMaterial({ color: '#fff6d8', transparent: true, opacity: 0.95, blending: THREE.AdditiveBlending, depthWrite: false, toneMapped: false }));
  core.rotation.x = Math.PI; core.position.y = -0.7; core.visible = false; rocket.add(core);
  const glow = new THREE.PointLight('#ff9b54', 0, 30, 1.6); glow.position.y = -0.8; rocket.add(glow);
  f.solids.push({ x0: R.x - 1.1, z0: R.z - 1.1, x1: R.x + 1.1, z1: R.z + 1.1 });
  // Smoke puffs for the launch.
  const smoke = [];
  for (let i = 0; i < 46; i++) {
    const sp = new THREE.Sprite(new THREE.SpriteMaterial({ map: T.puff || T.dot, color: '#e8e4dc', transparent: true, depthWrite: false, opacity: 0 }));
    sp.visible = false; f.scene.add(sp); smoke.push({ sp, life: 0, max: 1, vx: 0, vy: 0, vz: 0, s0: 1 });
  }
  f.rocket = { g: rocket, flame, core, glow, smoke, mode: 'idle', t: 0, vy: 0, base: rocket.position.y, emit: 0 };

  // Drones circling the drone pad, a windsock and a pad light.
  f.drones = [];
  for (let i = 0; i < 3; i++) {
    const g = new THREE.Group(); f.scene.add(g);
    const dm = f.mat(['#f7c948', '#5fc8e8', '#ff6b7a'][i], null, { rough: 0.4, metal: 0.3 });
    f.box(-0.22, -0.22, 0.44, 0.44, 0, 0.12, '#fff', { parent: g, mat: dm });
    const blades = [];
    for (const [x, z] of [[-0.32, -0.32], [0.32, -0.32], [-0.32, 0.32], [0.32, 0.32]]) {
      f.box(Math.min(0, x), Math.min(0, z) - 0.02, Math.abs(x), 0.04, 0.05, 0.03, '#2a333d', { parent: g });
      const b = new THREE.Mesh(new THREE.BoxGeometry(0.34, 0.01, 0.04), f.mat('#20262c')); b.position.set(x, 0.12, -z); g.add(b); blades.push(b);
    }
    const led = new THREE.Mesh(new THREE.SphereGeometry(0.04, 6, 4), f.mat('#ff3b3b', '#ff2020', { glow: 3 })); led.position.set(0, -0.02, 0.22); g.add(led);
    f.drones.push({ g, blades, ph: i * 2.1, r: 2.4 + i * 1.3, h: 2.6 + i * 0.9, sp: 0.7 - i * 0.12 });
  }
  const sock = new THREE.Group(); sock.position.set(-24.5, 0, -44); f.scene.add(sock);
  f.cylinder(0, 0, 0.05, 0, 4, f.mat('#9aa1a8'), { parent: sock, bake: false });
  const sk2 = new THREE.Mesh(new THREE.ConeGeometry(0.28, 1.4, 12, 1, true), f.mat('#ff9b54', null, { rough: 0.8 })); sk2.material.side = THREE.DoubleSide;
  sk2.rotation.z = Math.PI / 2; sk2.position.set(0.75, 3.85, 0); sock.add(sk2); f.windsock = sock;
  const pl = new THREE.PointLight('#f7c948', 14, 18, 1.6); pl.position.set(R.x + 2, 4.5, -(R.z - 3)); f.scene.add(pl); f.points.push(pl);
  // Woodland beyond the Skyport's north wall.
  let seed = 7; const rnd = () => ((seed = (seed * 16807) % 2147483647) / 2147483647);
  for (let x = -29; x < 13; x += 3.4) for (let row = 0; row < 2; row++) f.tree(x + rnd() * 1.6, 60.4 + row * 3.4 + rnd() * 1.2, 1.2 + rnd() * 0.6);
  f.box(-32, 58.5, 44, 12, -0.04, 0.06, '#ffffff', { tex: T.grass, tile: 2, shadow: false });
}

// Called every frame.
export function updateSkyport(f, dt, t) {
  if (f.radar) f.radar.rotation.y += dt * 0.8;
  if (f.windsock) f.windsock.rotation.y = Math.sin(t * 0.3) * 0.5 + 0.4;
  if (f.labOrb) { f.labOrb.rotation.y += dt * 1.4; f.labOrb.rotation.x = Math.sin(t) * 0.4; f.labOrb.position.y = 1.75 + Math.sin(t * 2) * 0.12; }
  if (f.launchBtn) f.launchBtn.material.emissiveIntensity = 1.5 + Math.sin(t * 5) * 1.0;
  const P = SKY_SPOTS.pad;
  for (const d of f.drones || []) {
    const a = t * d.sp + d.ph;
    d.g.position.set(P.x + Math.cos(a) * d.r, d.h + Math.sin(t * 1.7 + d.ph) * 0.3, -(P.z + Math.sin(a) * d.r));
    d.g.rotation.y = -a; d.g.rotation.z = 0.12;
    for (const b of d.blades) b.rotation.y += dt * 40;
  }
  const r = f.rocket; if (!r) return;
  r.t += dt;
  if (r.mode === 'ignite' || r.mode === 'fly') {
    r.flame.visible = r.core.visible = true;
    const fl = 0.85 + Math.random() * 0.3;
    r.flame.scale.set(fl, (r.mode === 'fly' ? 1.6 : 0.9) * fl, fl); r.core.scale.set(fl, fl, fl);
    r.glow.intensity = 40 + Math.random() * 25;
    r.emit += dt * (r.mode === 'ignite' ? 40 : 26);
    while (r.emit > 1) { r.emit--; puff(r, r.mode === 'ignite' ? 0 : r.g.position.y); }
    if (r.mode === 'ignite' && r.t > 1.6) { r.mode = 'fly'; r.t = 0; }
    if (f.rocketArm) f.rocketArm.rotation.y = Math.min(1.4, f.rocketArm.rotation.y + dt * 1.2);
  }
  if (r.mode === 'fly') {
    r.vy += dt * (3 + r.t * 2.5);
    r.g.position.y += r.vy * dt;
    r.g.rotation.z = Math.sin(r.t * 0.7) * 0.03 + r.t * 0.006;
    if (r.g.position.y > 420) { r.mode = 'gone'; r.t = 0; r.g.visible = false; r.glow.intensity = 0; }
  }
  if (r.mode === 'gone' && r.t > 14) { // a new rocket rolls out
    r.mode = 'rollout'; r.t = 0; r.g.visible = true; r.g.position.y = -12.5; r.g.rotation.z = 0; r.vy = 0; r.flame.visible = r.core.visible = false;
  }
  if (r.mode === 'rollout') {
    r.g.position.y = Math.min(r.base, r.g.position.y + dt * 3);
    if (f.rocketArm) f.rocketArm.rotation.y = Math.max(0, f.rocketArm.rotation.y - dt * 0.4);
    if (r.g.position.y >= r.base) { r.mode = 'idle'; }
  }
  for (const p of r.smoke) {
    if (!p.sp.visible) continue;
    p.life += dt;
    const k = p.life / p.max;
    if (k >= 1) { p.sp.visible = false; continue; }
    p.sp.position.x += p.vx * dt; p.sp.position.y += p.vy * dt; p.sp.position.z += p.vz * dt;
    p.vx *= 0.985; p.vz *= 0.985; p.vy *= 0.99;
    p.sp.scale.setScalar(p.s0 * (1 + k * 4));
    p.sp.material.opacity = Math.min(0.85, (1 - k) * 1.2) * (k < 0.08 ? k / 0.08 : 1);
  }
}
function puff(r, y) {
  const p = r.smoke.find(p => !p.sp.visible) || r.smoke[Math.floor(Math.random() * r.smoke.length)];
  const a = Math.random() * Math.PI * 2, ground = y < 3, v = ground ? 4 + Math.random() * 5 : 1 + Math.random();
  p.sp.visible = true; p.life = 0; p.max = ground ? 3.5 + Math.random() * 2 : 2.2 + Math.random();
  p.sp.position.set(r.g.position.x + Math.cos(a) * 0.5, Math.max(0.6, y - 0.8), r.g.position.z + Math.sin(a) * 0.5);
  p.vx = Math.cos(a) * v; p.vz = Math.sin(a) * v; p.vy = ground ? 0.6 + Math.random() : -2 - Math.random() * 2;
  p.s0 = ground ? 1.4 : 1.0;
  p.sp.material.color.set(Math.random() < 0.3 ? '#ffd8a8' : '#e8e4dc');
}
// Start a launch (returns false if the rocket isn't on the pad).
export function launchRocket(f) {
  const r = f.rocket;
  if (!r || r.mode !== 'idle') return false;
  r.mode = 'ignite'; r.t = 0; r.vy = 0; r.emit = 0;
  return true;
}
// Where the rocket is now (game coords, for cameras).
export const rocketPos = f => { const p = f.rocket.g.position; return [p.x, p.y, -p.z]; };
