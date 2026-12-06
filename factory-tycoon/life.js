// Town life: the NPC "brain". Every neighbour has a routine on top of their usual beat: they wander off to sit on
// a bench, window-shop on Woodward Avenue, toss a coin in the park fountain, peek into the Foundry, grab a snack
// at Maker Row, pack the Dome plaza on Game Day, and walk home to Oakwood at night. Extra townsfolk fill the
// streets with the same habits. Trips use the whole-map walk planner, so people walk around benches and walls.
// All coordinates are game coordinates (x east, z north) in the current (shifted) layout.
import { HOUSES } from './district.js';
import { gameDay } from './dome.js';

const TAU = Math.PI * 2;
const pick = a => a[Math.floor(Math.random() * a.length)];
const ang = (a, b) => Math.atan2(Math.sin(b - a), Math.cos(b - a));

// ---------- places worth going ----------
// Benches: [x, z, rotation the bench was built with]. A bench faces game direction (-sin r, cos r).
const BENCHES = [
  [-5.6, 9, -Math.PI / 2], [5.6, 15, Math.PI / 2],
  [20.8, 30.6, 0], [14.2, 30.6, 0], [21.2, 27.2, Math.PI], [42.5, 33.2, Math.PI],
];
function seatsOf([bx, bz, r]) {
  const fx = -Math.sin(r), fz = Math.cos(r), sx = Math.cos(r), szz = Math.sin(r);
  return [-0.42, 0.42].map(o => ({ kind: 'sit', x: bx + sx * o + fx * 0.06, z: bz + szz * o + fz * 0.06, yaw: Math.atan2(fx, fz), ax: bx + sx * o + fx * 0.95, az: bz + szz * o + fz * 0.95, taken: -1, bench: `${bx},${bz}` }));
}
export function buildSpots(f, promenadeBenches = []) {
  const S = { sit: [], browse: [], fountain: [], peek: [], snack: [], cheer: [], shop: [], gaze: [] };
  for (const b of [...promenadeBenches, ...BENCHES]) S.sit.push(...seatsOf(b));
  // Woodward Avenue shop windows (south side, shops face north).
  for (const x of [-23, -13, -4, 6, 27, 36, 42]) S.browse.push({ kind: 'browse', x, z: -42.3, yaw: Math.PI, ax: x, az: -42.3 });
  // Around the park fountain, facing the water.
  const F = f.fountain || { x: -19.8, z: -17.2 };
  for (let i = 0; i < 6; i++) { const a = (i / 6) * TAU + 0.3, x = F.x + Math.sin(a) * 2.75, z = F.z + Math.cos(a) * 2.75; S.fountain.push({ kind: 'fountain', x, z, yaw: Math.atan2(F.x - x, F.z - z), ax: x, az: z }); }
  // Peeking into the Foundry through the front gate.
  for (const x of [-2.2, -0.8, 0.8, 2.2]) S.peek.push({ kind: 'peek', x, z: -6.4, yaw: Math.PI, ax: x, az: -6.4 });
  // A snack at the Maker Row stalls, and a look at the shop windows on Pike Street.
  for (const [x, z, y] of [[-12.2, 7.5, -Math.PI / 2], [-12.2, 10.5, -Math.PI / 2], [12.2, 8.5, Math.PI / 2]]) S.snack.push({ kind: 'snack', x, z, yaw: y, ax: x, az: z });
  // Game Day: the plaza in front of the halftime stage.
  for (let i = 0; i < 24; i++) { const x = -3.5 + (i % 8) * 1.6 + (Math.floor(i / 8) % 2) * 0.8, z = -48.2 - Math.floor(i / 8) * 1.1; S.cheer.push({ kind: 'cheer', x, z, yaw: Math.atan2(4 - x, -51.6 - z), ax: x, az: z }); }
  // Shopping inside the Woogz Store.
  for (const [x, z] of [[-13.5, -57], [-9.5, -58.5], [-6.5, -56.5]]) S.shop.push({ kind: 'shop', x, z, yaw: Math.PI, ax: x, az: z });
  // Looking out over the waterfront from the promenade's east end.
  for (const x of [31, 36, 41]) S.gaze.push({ kind: 'gaze', x, z: -6.2, yaw: Math.PI, ax: x, az: -6.2 });
  for (const k in S) for (const sp of S[k]) sp.taken = -1;
  f.spots = S;
  return S;
}

// ---------- extra townsfolk ----------
export const FOLK = [
  { name: 'Avery', look: { shirt: '#5b7cfa', pants: '#2b3a55' }, at: [-14, -6.5] },
  { name: 'Jordan', look: { shirt: '#ff8f6b', pants: '#3b3b44' }, at: [9, -6.8] },
  { name: 'Sam', look: { shirt: '#47a06a', pants: '#24304a' }, at: [-8, -41.5] },
  { name: 'Riley', look: { shirt: '#b07cf0', pants: '#4a5560' }, at: [30, -41.6] },
  { name: 'Casey', look: { shirt: '#f0a830', pants: '#5a4a3a' }, at: [6, -49] },
  { name: 'Morgan', look: { shirt: '#3fc4ad', pants: '#2b3a55' }, at: [-18, -13] },
  { name: 'Taylor', look: { shirt: '#e04f5f', pants: '#24304a' }, at: [33, -6.5] },
  { name: 'Jules', look: { shirt: '#e8e4dc', pants: '#3b3b44' }, at: [18, 36] },
];

// Who goes where, by role. Fans head to the Dome on Game Day; home-goers walk to Oakwood at night.
const LIKES = {
  jogger: ['fountain', 'sit', 'peek'], courier: ['snack', 'peek', 'browse'], artist: ['sit', 'fountain', 'gaze', 'peek'],
  mechanic: ['snack', 'peek', 'sit'], vendor: ['snack', 'sit'], racer: ['browse', 'snack', 'shop'], coach: ['peek', 'sit', 'shop'],
  guard: ['sit'], fisher: ['gaze', 'sit'], kid: ['fountain', 'peek', 'snack', 'shop'], mayor: ['sit', 'fountain', 'browse'],
  postie: ['sit', 'snack'], gardener: ['sit', 'fountain'], local: ['sit', 'browse', 'fountain', 'peek', 'snack', 'shop', 'gaze'],
};
const FANS = new Set(['coach', 'kid', 'racer', 'courier', 'mechanic', 'local', 'vendor']);
const NIGHT_OWLS = new Set(['guard', 'jogger', 'racer', 'fisher']);
const DUR = { sit: [14, 26], browse: [6, 11], fountain: [6, 10], peek: [6, 10], snack: [7, 11], cheer: [30, 40], shop: [7, 12], gaze: [8, 14] };

export const LINES = {
  sit: ['Ahh, a sit-down.', 'My feet thank me.', 'Best seat on the street.', 'People-watching o’clock.', '*scrolls phone*'],
  browse: ['Ooh, look at that!', 'Window shopping is free…', 'I need that. I don’t need that.', 'That would look great at home.'],
  fountain: ['Make a wish! 🪙', 'One coin for luck.', 'I wish for… nah, secret.', 'Splish!'],
  peek: ['Look at those printers go!', 'Is that a robot arm?!', 'Smells like warm PLA in there.', 'They never stop printing!', 'Ooh, a new bay!'],
  snack: ['Mmm, pretzel.', 'Best hot cocoa on Pike Street.', 'Just one more bite…', 'Snack break! 🥨'],
  cheer: ['GO PISTONS! 🏀', 'DEFENCE! DEFENCE!', 'Did you see that shot?!', 'Woooo! 📣', 'T-shirt over here!'],
  shop: ['So many Woogz goodies.', 'Do they have it in orange?', 'Gift shopping!', 'I’ll take two.'],
  gaze: ['Look at the light on the water.', 'Boats coming in.', 'Peaceful out here.'],
  home: ['Night all!', 'Bedtime. 😴', 'See you tomorrow!', 'Home time.'],
  morning: ['Morning, Pontiac!', 'What a day already!', '☀️ Rise and shine!'],
  rain: ['Ugh, rain!', 'Where’s my umbrella?!', 'Run for it!', 'My hair!'],
  getup: ['Right, back to it.', 'Break’s over.', 'Onwards!'],
  bump: ['Whoa! Watch it!', 'Hey! Slow down!', 'Oof!', 'Easy there, speedy!'],
  space: ['Um… personal space? 😅', 'Can I help you?', 'You’re a bit close…', 'Hi? Hello?'],
};

// Give every person a routine. Named neighbours keep their beat (lane) and take trips from it; townsfolk only
// wander. Oakwood houses are shared out as homes.
export function initLife(f) {
  const homes = HOUSES.slice();
  f.npcs.forEach((n, i) => {
    n.mode = 'lane'; n.tripCd = n.extra ? 1 + Math.random() * 4 : 25 + Math.random() * 60 + i * 2;
    n.likes = LIKES[n.role] || LIKES.local; n.fan = FANS.has(n.role); n.owl = NIGHT_OWLS.has(n.role) || (n.extra && i % 3 === 0);
    const h = homes[i % homes.length]; n.home = [h.ax, h.az];
    n.base0 = n.lane ? n.lane[0] : [n.x, n.z];
  });
}

function free(f, kind, n) {
  const all = (f.spots?.[kind] || []).filter(s => s.taken < 0 || s.taken === n.id);
  const near = all.filter(s => Math.hypot(s.x - n.x, s.z - n.z) < (n.extra ? 60 : 42));
  const pool = near.length ? near : n.extra || kind === 'cheer' ? all : [];
  return pool.length ? pick(pool) : null;
}
function release(n) { if (n.spot) { if (n.spot.taken === n.id) n.spot.taken = -1; n.spot = null; } n.seated = false; }

// Start walking to (x, z); `goal` says what happens on arrival.
// The Foundry is private: townsfolk crossing between Pike Street and Woodward Avenue use the park gate instead.
const inFoundry = (x, z) => x > -12 && x < 12 && z > -28.2 && z < -7.9;
const PARK = [[-22.6, -6.9], [-22.6, -29.8]];
export function sendTo(f, n, x, z, goal) {
  const plan = (ax, az, bx, bz) => f.planPath(ax, az, bx, bz) || [[bx, bz]];
  let path = plan(n.x, n.z, x, z);
  const crosses = pts => { let [cx, cz] = [n.x, n.z]; for (const [px, pz] of pts) { const k = Math.ceil(Math.hypot(px - cx, pz - cz)); for (let i = 1; i <= k; i++) if (inFoundry(cx + (px - cx) * i / k, cz + (pz - cz) * i / k)) return true; [cx, cz] = [px, pz]; } return false; };
  if (!inFoundry(n.x, n.z) && !inFoundry(x, z) && crosses(path)) {
    const [g1, g2] = n.z > -8 ? PARK : [PARK[1], PARK[0]];
    path = [...plan(n.x, n.z, g1[0], g1[1]), ...plan(g1[0], g1[1], g2[0], g2[1]), ...plan(g2[0], g2[1], x, z)];
  }
  n.path = path.length ? path : [[x, z]]; n.goal = goal; n.mode = 'go'; n.wait = 0; n.idle = ''; n.blockT = 0;
}
function headBack(f, n) {
  if (n.extra) { n.mode = 'lane'; n.goal = null; n.tripCd = 1 + Math.random() * 3; return; }
  const [x, z] = n.lane[n.i] || n.base0;
  sendTo(f, n, x, z, { kind: 'back' });
}
function startTrip(f, n, kind) {
  const s = free(f, kind, n);
  if (!s) return false;
  release(n); s.taken = n.id; n.spot = s;
  sendTo(f, n, s.ax, s.az, { kind, spot: s });
  return true;
}

// One NPC's brain for this frame. Returns true when it is driving the NPC (walking a trip, doing an activity or
// away at home); false hands control back to the usual beat. Sets n.spd / n.look / n.pitch for the animator.
export function stepLife(f, n, dt, ctx) {
  n.spd = 0; n.look = null; n.pitch = 0;
  const night = ctx.hours >= 22 + (n.id % 5) * 0.3 || ctx.hours < 5.6 + (n.id % 5) * 0.25;
  // Night: home-goers walk to their front door and go inside; they come back out in the morning.
  if (n.mode === 'away') {
    if (night) return true;
    n.mode = 'lane'; n.x = n.home[0]; n.z = n.home[1]; n.p.g.visible = true; n.p.g.userData.away = false;
    f.say(n, pick(LINES.morning), 2.2);
    headBack(f, n);
    return true;
  }
  if (!night && n.goal?.kind === 'home') headBack(f, n);
  if (night && !n.owl && n.goal?.kind !== 'home') { release(n); f.say(n, pick(LINES.home), 2); sendTo(f, n, n.home[0], n.home[1], { kind: 'home' }); }
  // Game Day: fans head for the plaza in front of the halftime stage.
  if (ctx.game && n.fan && !night && n.goal?.kind !== 'cheer' && n.goal?.kind !== 'home' && !n.cheered) { n.cheered = ctx.gameId; startTrip(f, n, 'cheer'); }
  if (!ctx.game) n.cheered = 0;
  // Rain: anyone without an umbrella gets up and hurries back to their beat.
  if (ctx.wet && !n.p.umb && n.mode === 'do' && n.goal?.kind !== 'cheer') { release(n); f.say(n, pick(LINES.rain), 1.8); n.hurry = 6; headBack(f, n); }
  if (n.hurry > 0) n.hurry -= dt;

  if (n.mode === 'lane') {
    n.tripCd -= dt;
    // Townsfolk have no beat of their own: between trips they just stand about.
    if (n.tripCd > 0 || ctx.wet && !n.p.umb) return !!n.extra;
    n.tripCd = n.extra ? 2 + Math.random() * 4 : 45 + Math.random() * 70;
    return startTrip(f, n, pick(n.likes)) || !!n.extra;
  }
  if (n.mode === 'go') {
    const [tx, tz] = n.path[0], dx = tx - n.x, dz = tz - n.z, d = Math.hypot(dx, dz);
    if (d < 0.2) {
      n.path.shift();
      if (!n.path.length) arrive(f, n);
      return true;
    }
    const P = f.pose, dP = Math.hypot(P.x - n.x, P.z - n.z), ahead = dP < 1.1 && (P.x - n.x) * dx + (P.z - n.z) * dz > 0;
    // Someone in the way: wait a moment, then step around them.
    n.blockT = ahead ? (n.blockT || 0) + dt : 0;
    if (n.blockT > 1.2) { n.passT = 2.5; n.blockT = 0; }
    if (n.passT > 0) n.passT -= dt;
    // Squeezing past: edge sideways while walking on.
    const slip = n.passT > 0 && dP < 1.4 ? ((P.x - n.x) * dz - (P.z - n.z) * dx > 0 ? -1 : 1) : 0;
    if (slip) { n.x += -dz / d * slip * 0.7 * dt; n.z += dx / d * slip * 0.7 * dt; }
    const sp = ahead && !(n.passT > 0) ? 0 : n.speed * (n.hurry > 0 ? 1.8 : 1) * (ctx.night ? 0.85 : 1);
    n.x += dx / d * Math.min(d, sp * dt); n.z += dz / d * Math.min(d, sp * dt);
    n.yaw += ang(n.yaw, Math.atan2(dx, dz)) * Math.min(1, dt * 8);
    n.spd = sp;
    if (ahead && n.greetCd <= 0) { n.greetCd = 30; f.say(n, 'Pardon me!', 1.6); }
    return true;
  }
  if (n.mode === 'do') {
    const s = n.spot, g = n.goal;
    if (s) {
      // Settle into the exact spot (onto the seat) and turn to face the right way.
      n.x += (s.x - n.x) * Math.min(1, dt * 4); n.z += (s.z - n.z) * Math.min(1, dt * 4);
      n.yaw += ang(n.yaw, s.yaw) * Math.min(1, dt * 5);
    }
    n.doT -= dt; n.actT += dt;
    if (!n.saidAct && n.actT > 1.2 + (n.id % 3) && Math.hypot(f.pose.x - n.x, f.pose.z - n.z) < 14 && Math.random() < 0.55) { n.saidAct = true; f.say(n, pick(LINES[g.kind] || LINES.sit), 2.4); }
    if (g.kind === 'cheer' && Math.random() < dt * 0.15 && Math.hypot(f.pose.x - n.x, f.pose.z - n.z) < 18) f.say(n, pick(LINES.cheer), 1.8);
    if (g.kind === 'fountain' && !n.tossed && n.actT > 2) { n.tossed = true; const F = f.fountain; if (F) f.sparks?.burst(F.x, 0.8, F.z, ['#ffd166', '#9fd6ff'], 10, 0.8, 1.6, 0.7); }
    if (n.doT <= 0 && !(g.kind === 'cheer' && ctx.game)) {
      if (g.kind === 'sit' && Math.random() < 0.5) f.say(n, pick(LINES.getup), 1.6);
      const s0 = n.spot; release(n);
      // Step off the bench before walking away.
      if (s0) { n.x = s0.ax; n.z = s0.az; }
      headBack(f, n);
    }
    return true;
  }
  return false;
}
function arrive(f, n) {
  const g = n.goal || { kind: 'back' };
  if (g.kind === 'back') { n.mode = 'lane'; n.goal = null; return; }
  if (g.kind === 'home') { n.mode = 'away'; n.goal = null; n.p.g.visible = false; n.p.g.userData.away = true; n.x = n.z = 9999; return; }
  const [a, b] = DUR[g.kind] || [6, 10];
  n.mode = 'do'; n.doT = a + Math.random() * (b - a); n.actT = 0; n.saidAct = false; n.tossed = false;
  n.seated = g.kind === 'sit';
  n.sitIdle = Math.random() < 0.4 ? 'phone' : Math.random() < 0.5 ? 'look' : 'lean';
}

// Activity poses, layered on top of the walk/idle animation (call after animate()).
export function poseLife(f, n, P, t) {
  const A = P.arms, L = P.legs, K = P.knees, E = P.elbows;
  if (n.mode !== 'do' || !n.goal) { if (P.base) P.base = Math.abs(P.base) < 0.01 ? 0 : P.base * 0.7; return; }
  const k = n.goal.kind;
  if (k === 'sit') {
    P.base = (P.base || 0) + ((n.kid ? -0.18 : -0.43) - (P.base || 0)) * 0.25;
    for (const l of L) l.rotation.x = 1.5;
    if (K) for (const q of K) q.rotation.x = -1.45;
    P.torso.rotation.x = -0.05;
    if (n.talk <= 0 && n.chat <= 0) {
      A[0].rotation.x = A[1].rotation.x = 0.55; if (E) E[0].rotation.x = E[1].rotation.x = 0.7;
      if (n.sitIdle === 'phone') { P.phone.visible = true; A[1].rotation.x = 1.2; A[1].rotation.z = -0.3; }
      if (n.sitIdle === 'lean') { A[0].rotation.z = -0.5; A[1].rotation.z = 0.5; A[0].rotation.x = A[1].rotation.x = -0.25; }
    }
    return;
  }
  if (n.talk > 0 || n.chat > 0) return;
  if (k === 'browse' || k === 'shop') { if (Math.sin(t * 0.7 + n.id) > 0.6) { A[1].rotation.x = 1.55; A[1].rotation.z = -0.15; } P.hg.rotation.z += Math.sin(t * 0.5 + n.id) * 0.05; }
  else if (k === 'peek' || k === 'gaze') { A[0].rotation.z = 0.45; A[1].rotation.z = -0.45; A[0].rotation.x = A[1].rotation.x = -0.35; if (E) E[0].rotation.x = E[1].rotation.x = 1.2; }
  else if (k === 'snack') { const q = Math.max(0, Math.sin(t * 1.6 + n.id)); A[1].rotation.x = 0.6 + 1.5 * q; if (E) E[1].rotation.x = 0.5 + 1.4 * q; P.open = Math.max(P.open, q > 0.9 ? 0.5 : 0); }
  else if (k === 'fountain') { if (n.actT > 1.5 && n.actT < 2.3) { const q = (n.actT - 1.5) / 0.8; A[1].rotation.x = q < 0.5 ? 2.2 * q * 2 : 2.2 - (q - 0.5) * 3; } }
  else if (k === 'cheer') {
    const b = t * 6 + n.id * 1.7, up = Math.sin(b * 0.37) > 0.2;
    if (up) { A[0].rotation.x = A[1].rotation.x = 2.8; A[0].rotation.z = -0.3 - Math.sin(b * 3) * 0.15; A[1].rotation.z = 0.3 + Math.sin(b * 3) * 0.15; P.lift = Math.abs(Math.sin(b)) * 0.14; P.open = 0.7; }
    else { const q = Math.abs(Math.sin(b * 2)); A[0].rotation.x = A[1].rotation.x = 1.25; A[0].rotation.z = 0.55 - q * 0.5; A[1].rotation.z = -0.55 + q * 0.5; }
  }
}

// Context shared by every brain this frame.
export function lifeCtx(f) {
  const g = gameDay(Date.now());
  return { hours: f.hours ?? 12, night: (f.night || 0) > 0.5, wet: (f.wx?.rain || 0) > 0.3, game: g.on, gameId: g.id };
}
