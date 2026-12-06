// Snowball fights: once snow has settled, throw snowballs (F, or the ❄️ button). Neighbours you hit react, and
// sometimes throw one back, which splats on your screen. Biscuit chases them. Game coordinates: +z is north.
import * as THREE from './vendor/three.module.min.js';
import { WX } from './weather.js';

const HIT_LINES = ['Hey! 😆', 'Oh, it’s ON!', 'Not the face!', 'Ha! Missed me… wait.', 'Brrr! 🥶', 'Snowball fight!', 'You’ll pay for that! ❄️', 'Haha, nice shot!'];
const GEO = new THREE.SphereGeometry(0.09, 10, 8);
const MAT = new THREE.MeshStandardMaterial({ color: '#f4f8ff', roughness: 0.9 });
const G = 9.8;

export const canThrow = f => WX.snow.value > 0.3 && !inFoundry(f.pose);
const inFoundry = p => p.x > -12 && p.x < 12 && p.z > -28 && p.z < -8;

export function throwSnowball(f) {
  if (!canThrow(f)) return false;
  const p = f.pose, now = f.t;
  if (now - (f.lastThrow || -9) < 0.45) return false;
  f.lastThrow = now;
  const dir = { x: Math.sin(p.yaw) * Math.cos(p.pitch), y: Math.sin(p.pitch), z: Math.cos(p.yaw) * Math.cos(p.pitch) };
  const v = 13;
  spawn(f, { x: p.x + dir.x * 0.5 + Math.cos(p.yaw) * 0.25, y: 1.45, z: p.z + dir.z * 0.5 - Math.sin(p.yaw) * 0.25 }, { x: dir.x * v, y: dir.y * v + 2.6, z: dir.z * v }, 'player');
  f.hand.position.z -= 0.12; setTimeout(() => { f.hand.position.z += 0.12; }, 120);
  return true;
}

function spawn(f, pos, vel, from, npc = null) {
  const m = new THREE.Mesh(GEO, MAT); m.castShadow = true; f.scene.add(m);
  (f.snowballs ||= []).push({ m, x: pos.x, y: pos.y, z: pos.z, vx: vel.x, vy: vel.y, vz: vel.z, from, npc, t: 0 });
  if (!MAT.userData.enh) { MAT.userData.enh = 1; f.enhance(MAT); }
}

// An NPC throws back at the player: aim with a lob that lands on the camera.
function throwBack(f, n) {
  n.throw = 0.6;   // wind up first (fp.js animates the arm), then let fly
  setTimeout(() => lob(f, n), 300);
}
function lob(f, n) {
  const P = f.pose, dx = P.x - n.x, dz = P.z - n.z, d = Math.hypot(dx, dz), T = Math.max(0.35, d / 11);
  spawn(f, { x: n.x + dx / d * 0.4, y: 1.5, z: n.z + dz / d * 0.4 }, { x: dx / T, y: (1.62 - 1.5) / T + 0.5 * G * T, z: dz / T }, 'npc', n);
}

export function updateSnowballs(f, dt) {
  const list = f.snowballs; if (!list?.length) return;
  for (let i = list.length - 1; i >= 0; i--) {
    const b = list[i]; b.t += dt;
    b.vy -= G * dt; b.x += b.vx * dt; b.y += b.vy * dt; b.z += b.vz * dt;
    b.m.position.set(b.x, b.y, -b.z);
    let done = b.y < 0.05 || b.t > 3 || f.collide(b.x, b.z) && b.y < 3.5;
    if (b.from === 'player') {
      for (const n of f.npcs || []) {
        if (Math.abs(b.x - n.x) < 0.45 && Math.abs(b.z - n.z) < 0.45 && b.y > 0.2 && b.y < 2.0) {
          done = true; f.say(n, HIT_LINES[Math.floor(Math.random() * HIT_LINES.length)], 2.4); n.hit = 0.9; n.wave = 0; n.wait = Math.max(n.wait, 1); n.idle = 'look';
          f.game.onSnowHit?.(n);
          if (Math.random() < 0.55) setTimeout(() => throwBack(f, n), 900 + Math.random() * 600);
          break;
        }
      }
      const d = f.dog;
      if (!done && d && Math.hypot(b.x - d.x, b.z - d.z) < 0.5 && b.y < 0.9) { done = true; d.say = '🐾 Woof! Again!'; d.sayT = 2; d.pet = 1.5; }
      else if (done && d && !d.fetch && b.y < 0.3 && Math.hypot(b.x - d.x, b.z - d.z) < 10 && !f.collide(b.x, b.z)) { d.fetch = { phase: 'go', x: b.x, z: b.z, t: 0 }; d.pet = 0; d.say = '🐾 Arf! I’ll get it!'; d.sayT = 1.5; }
      else if (done && d && Math.hypot(b.x - d.x, b.z - d.z) < 6) { d.say = '🐾 Arf arf!'; d.sayT = 1.5; }
    } else if (Math.hypot(b.x - f.pose.x, b.z - f.pose.z) < 0.6 && Math.abs(b.y - 1.6) < 0.6) {
      done = true; f.game.onSplat?.();
    }
    if (done) {
      f.confetti.burst(b.x, Math.max(0.1, b.y), b.z, ['#ffffff', '#e6eefc', '#f4f8ff'], 14, 1.6, 2.2, 0.55);
      f.game.onSnowPoof?.(Math.hypot(b.x - f.pose.x, b.z - f.pose.z));
      f.scene.remove(b.m); list.splice(i, 1);
    }
  }
}

// Snowmen: N (or the ⛄ button) rolls one up in front of you. They melt once the snow goes.
const SM_WHITE = new THREE.MeshStandardMaterial({ color: '#f2f6fc', roughness: 0.95 });
const SM_COAL = new THREE.MeshStandardMaterial({ color: '#1b1f26', roughness: 0.6 });
const SM_CARROT = new THREE.MeshStandardMaterial({ color: '#f08a24', roughness: 0.7 });
const SM_STICK = new THREE.MeshStandardMaterial({ color: '#5a3b24', roughness: 0.9 });
const SCARVES = ['#d8343f', '#2f7bd6', '#3fae6a', '#ffd24a', '#bc9cfc'];
const ADMIRE = ['Aww, a snowman! ⛄', 'Nice carrot nose!', 'He needs a name.', 'Best snowman on the block!', 'Did you make that? 😄', 'I’m calling him Frosty Jr.'];

export function buildSnowman(f) {
  if (!canThrow(f)) return false;
  const p = f.pose, x = p.x + Math.sin(p.yaw) * 1.7, z = p.z + Math.cos(p.yaw) * 1.7;
  if (f.collide(x, z) || inFoundry({ x, z })) return false;
  if (f.t - (f.lastSnowman || -9) < 1.5) return false;
  f.lastSnowman = f.t;
  for (const m of [SM_WHITE, SM_COAL, SM_CARROT, SM_STICK]) if (!m.userData.enh) { m.userData.enh = 1; f.enhance(m); }
  const g = new THREE.Group(); g.position.set(x, 0, -z); g.rotation.y = p.yaw;
  const ball = (r, y) => { const m = new THREE.Mesh(new THREE.SphereGeometry(r, 18, 14), SM_WHITE); m.position.y = y; m.scale.y = 0.92; m.castShadow = m.receiveShadow = true; g.add(m); return m; };
  ball(0.42, 0.38); ball(0.31, 0.98); const head = ball(0.22, 1.43);
  for (const s of [-1, 1]) { const e = new THREE.Mesh(new THREE.SphereGeometry(0.036, 8, 6), SM_COAL); e.position.set(s * 0.075, 1.49, -0.205); g.add(e); }
  for (let i = 0; i < 3; i++) { const b = new THREE.Mesh(new THREE.SphereGeometry(0.035, 8, 6), SM_COAL); b.position.set(0, 0.86 + i * 0.13, -0.3 + Math.abs(i - 1) * 0.02); g.add(b); }
  const nose = new THREE.Mesh(new THREE.ConeGeometry(0.035, 0.2, 8), SM_CARROT); nose.rotation.x = -Math.PI / 2; nose.position.set(0, 1.42, -0.29); g.add(nose);
  for (const s of [-1, 1]) { const a = new THREE.Mesh(new THREE.CylinderGeometry(0.015, 0.02, 0.55, 5), SM_STICK); a.position.set(s * 0.44, 1.1, 0); a.rotation.z = s * -1.05; g.add(a); }
  const scarf = new THREE.Mesh(new THREE.TorusGeometry(0.2, 0.05, 6, 16), new THREE.MeshStandardMaterial({ color: SCARVES[Math.floor(Math.random() * SCARVES.length)], roughness: 0.8 }));
  scarf.rotation.x = Math.PI / 2; scarf.position.y = 1.24; g.add(scarf);
  if (Math.random() < 0.5) {
    const hat = new THREE.Group(); hat.position.y = 1.6; g.add(hat);
    const brim = new THREE.Mesh(new THREE.CylinderGeometry(0.2, 0.2, 0.025, 16), SM_COAL); hat.add(brim);
    const top = new THREE.Mesh(new THREE.CylinderGeometry(0.13, 0.14, 0.22, 16), SM_COAL); top.position.y = 0.12; hat.add(top);
  }
  g.scale.setScalar(0.01); f.scene.add(g);
  (f.snowmen ||= []).push({ g, x, z, grow: 0, melt: 1 });
  if (f.snowmen.length > 6) f.scene.remove(f.snowmen.shift().g);
  f.confetti.burst(x, 0.4, z, ['#ffffff', '#e6eefc'], 22, 1.8, 2.4, 0.6);
  let best = null, bd = 9;
  for (const n of f.npcs || []) { const d = Math.hypot(n.x - x, n.z - z); if (d < bd) { bd = d; best = n; } }
  if (best) setTimeout(() => f.say(best, ADMIRE[Math.floor(Math.random() * ADMIRE.length)], 2.6), 900);
  return true;
}

export function updateSnowmen(f, dt) {
  const L = f.snowmen; if (!L?.length) return;
  for (let i = L.length - 1; i >= 0; i--) {
    const s = L[i];
    if (s.grow < 1) s.grow = Math.min(1, s.grow + dt * 2.2);
    if (WX.snow.value < 0.15) s.melt -= dt / 25;
    const k = (1 - Math.pow(1 - s.grow, 3)) * Math.max(0, s.melt);
    s.g.scale.set(k, k * (0.4 + 0.6 * Math.max(0, s.melt)), k);
    if (s.melt <= 0) { f.scene.remove(s.g); L.splice(i, 1); }
  }
}
