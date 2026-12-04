// Snowball fights: once snow has settled, throw snowballs (F, or the ❄️ button). Neighbours you hit react, and
// sometimes throw one back, which splats on your screen. Biscuit chases them. Game coordinates: +z is north.
import * as THREE from './vendor/three.module.min.js';
import { WX } from './weather.js';

const HIT_LINES = ['Hey! 😆', 'Oh, it’s ON!', 'Not the face!', 'Ha! Missed me… wait.', 'Brrr! 🥶', 'Snowball fight!', 'You’ll pay for that! ❄️', 'Haha, nice shot!'];
const GEO = new THREE.SphereGeometry(0.09, 10, 8);
const MAT = new THREE.MeshStandardMaterial({ color: '#f4f8ff', roughness: 0.9 });
const G = 9.8;

export const canThrow = f => WX.snow.value > 0.3 && !inFoundry(f.pose);
const inFoundry = p => p.x > -12 && p.x < 12 && p.z > -20 && p.z < 0;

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
          done = true; f.say(n, HIT_LINES[Math.floor(Math.random() * HIT_LINES.length)], 2.4); n.wave = 1.1;
          f.game.onSnowHit?.(n);
          if (Math.random() < 0.55) setTimeout(() => throwBack(f, n), 900 + Math.random() * 600);
          break;
        }
      }
      const d = f.dog;
      if (!done && d && Math.hypot(b.x - d.x, b.z - d.z) < 0.5 && b.y < 0.9) { done = true; d.say = '🐾 Woof! Again!'; d.sayT = 2; d.pet = 1.5; }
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
