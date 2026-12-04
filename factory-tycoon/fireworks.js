// Fireworks over Pontiac: shells rise with a sparkling trail and burst in one of a few patterns
// (peony sphere, ring, gold willow, crackle). Shows run at night on New Year's Eve / New Year's Day,
// after a boss win or a franchise, and whenever someone types the secret word. Game coordinates.
const PALETTES = [
  ['#ff4a5a', '#ffd24a', '#ffffff'], ['#4ad8ff', '#bc9cfc', '#ffffff'], ['#5aff7a', '#ffd24a'],
  ['#ff8af0', '#fff4d6', '#c77dff'], ['#ffb05c', '#ff4a5a'], ['#79bdff', '#5fe39a', '#ffffff'],
];
const KINDS = ['peony', 'peony', 'ring', 'willow', 'crackle'];

export const newYearOn = (now = Date.now()) => { const d = new Date(now); return (d.getMonth() === 11 && d.getDate() === 31) || (d.getMonth() === 0 && d.getDate() === 1); };

export function startFireworks(f, seconds = 20, rate = 1) {
  const W = f.fw; if (!W) return;
  W.until = Math.max(W.until, f.t + seconds); W.rate = Math.max(rate, W.until > f.t ? W.rate || 1 : rate);
}

function launch(f) {
  const W = f.fw, P = f.pose;
  // Somewhere ahead of the player so the show is in view, high over the rooftops.
  const a = P.yaw + (Math.random() - 0.5) * 1.6, d = 22 + Math.random() * 18;
  launchAt(f, P.x + Math.sin(a) * d, P.z + Math.cos(a) * d);
}
// One shell from a given spot (cutscenes aim them at whatever the camera is looking at).
export function launchAt(f, x, z, apex = 16 + Math.random() * 9) {
  const W = f.fw; if (!W) return;
  const vy = Math.sqrt(2 * 9 * apex);
  W.shells.push({ x, z, y: 0.5, vy, kind: KINDS[Math.floor(Math.random() * KINDS.length)], pal: PALETTES[Math.floor(Math.random() * PALETTES.length)], trail: 0 });
}

function burst(f, s) {
  const W = f.fw.p, pal = s.pal, { x, y, z } = s;
  const n = s.kind === 'willow' ? 150 : s.kind === 'ring' ? 90 : 170, speed = s.kind === 'willow' ? 6 : 9 + Math.random() * 3;
  const tilt = Math.random() * Math.PI, ct = Math.cos(tilt), st = Math.sin(tilt);
  for (let i = 0; i < n; i++) {
    let vx, vy, vz;
    if (s.kind === 'ring') { const a = (i / n) * Math.PI * 2; vx = Math.cos(a) * speed; vy = Math.sin(a) * speed * ct; vz = Math.sin(a) * speed * st; }
    else { const u = Math.random() * 2 - 1, a = Math.random() * Math.PI * 2, r = Math.sqrt(1 - u * u), k = speed * (0.85 + Math.random() * 0.15); vx = r * Math.cos(a) * k; vy = u * k; vz = r * Math.sin(a) * k; }
    const col = s.kind === 'willow' ? (i % 3 ? '#ffcf6a' : '#fff4d6') : pal[i % pal.length];
    W.emit(x, y, z, col, vx, vy, vz, s.kind === 'willow' ? 2.6 + Math.random() : 1.3 + Math.random() * 0.6);
  }
  if (s.kind === 'crackle') f.fw.later.push({ t: f.t + 0.75, x, y: y - 2, z });
  f.game.onFirework?.(Math.hypot(x - f.pose.x, z - f.pose.z), s.kind === 'crackle');
}

export function updateFireworks(f, dt) {
  const W = f.fw; if (!W) return;
  // New Year: a show every night.
  if (W.newYear && (f.night || 0) > 0.6 && W.until < f.t && f.t > (W.nyNext || 0)) { startFireworks(f, 45, 1.3); W.nyNext = f.t + 75; }
  if (W.until > f.t && f.t > W.next) { launch(f); W.next = f.t + (0.35 + Math.random() * 0.9) / (W.rate || 1); }
  for (let i = W.shells.length - 1; i >= 0; i--) {
    const s = W.shells[i];
    s.vy -= 9 * dt; s.y += s.vy * dt;
    if ((s.trail -= dt) <= 0) { s.trail = 0.03; W.p.emit(s.x + (Math.random() - 0.5) * 0.1, s.y, s.z, '#ffd9a0', (Math.random() - 0.5) * 0.4, -1, (Math.random() - 0.5) * 0.4, 0.45); }
    if (s.vy <= 0.5) { burst(f, s); W.shells.splice(i, 1); }
  }
  for (let i = W.later.length - 1; i >= 0; i--) {
    const c = W.later[i]; if (f.t < c.t) continue; W.later.splice(i, 1);
    for (let k = 0; k < 120; k++) { const a = Math.random() * Math.PI * 2, u = Math.random() * 2 - 1, r = Math.sqrt(1 - u * u), v = 2 + Math.random() * 3; W.p.emit(c.x + (Math.random() - 0.5) * 8, c.y + (Math.random() - 0.5) * 6, c.z + (Math.random() - 0.5) * 8, '#ffffff', r * Math.cos(a) * v, u * v, r * Math.sin(a) * v, 0.35 + Math.random() * 0.3); }
    f.game.onFirework?.(Math.hypot(c.x - f.pose.x, c.z - f.pose.z), true, true);
  }
  W.p.update(dt);
}
