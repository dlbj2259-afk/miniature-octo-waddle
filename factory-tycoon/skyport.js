// Skyport expansion: an airfield north-west of Oakwood with an R&D lab, carbon fibre,
// the Woogz Forge printer and Launch Day (a timing minigame that sends a rocket to orbit).
// Pure data and rules: no DOM, no three.js. model.js imports this.

export const SKY_LEVEL = 6;

// Skyport products: scan the hangar counter (plan 'sky'); payload capsules need a successful launch (plan 'boss4').
export const SKY = [
  { key: 'patch',     name: 'Mission patch magnets',  client: 'Skyport gift shop',      qty: 40, pay: 520,  g: 380,  t: 22,  lvl: 6, hue: '#f7c948', plan: 'sky' },
  { key: 'dronefr',   name: 'Drone racing frames',    client: 'Skyport drone league',   qty: 10, pay: 1500, g: 900,  t: 40,  lvl: 6, hue: '#8d97a6', plan: 'sky', fil: 'cf' },
  { key: 'balloon',   name: 'Weather balloon pods',   client: 'Pontiac weather service', qty: 6, pay: 1900, g: 1300, t: 52,  lvl: 7, hue: '#bc9cfc', plan: 'sky', fil: 'tpu' },
  { key: 'fins',      name: 'Rocket fin sets',        client: 'Skyport launch crew',    qty: 12, pay: 3300, g: 2200, t: 80,  lvl: 8, hue: '#ff6b7a', plan: 'sky', fil: 'cf' },
  { key: 'satellite', name: 'Satellite scale models', client: 'Michigan space museum',  qty: 8,  pay: 4300, g: 2600, t: 95,  lvl: 9, hue: '#84ddf6', plan: 'sky', fil: 'silk' },
  { key: 'payload',   name: 'Orbital payload capsules', client: 'Launch partners',      qty: 2,  pay: 9800, g: 5200, t: 150, lvl: 1, hue: '#ffd166', plan: 'boss4', fil: 'cf' },
];

// ---------- R&D lab: research points come from shipping; projects cost points and cash ----------
// Research survives every franchise, so the tree is a long-term goal.
export const RESEARCH = [
  { id: 'overtime', icon: '⏱️', name: 'Overtime firmware',  rp: 8,  cash: 5000,  tier: 1, needs: [],                     desc: 'Every printer runs 10% faster.' },
  { id: 'lattice',  icon: '🕸️', name: 'Lattice infill',     rp: 8,  cash: 4000,  tier: 1, needs: [],                     desc: 'Batches use 10% less filament.' },
  { id: 'bulk',     icon: '📦', name: 'Bulk buyer',         rp: 6,  cash: 3000,  tier: 1, needs: [],                     desc: 'Filament costs 15% less.' },
  { id: 'carbon',   icon: '🧬', name: 'Carbon fibre',       rp: 10, cash: 6000,  tier: 1, needs: [],                     desc: 'Unlocks carbon fibre filament for drone frames, fins and capsules.' },
  { id: 'smartq',   icon: '🧠', name: 'Smart queue',        rp: 14, cash: 8000,  tier: 2, needs: ['overtime'],           desc: 'Assistants re-run the best-paying design you can afford instead of the last one.' },
  { id: 'jamguard', icon: '🛡️', name: 'Jam guard',          rp: 12, cash: 6000,  tier: 2, needs: ['lattice'],            desc: 'Half as many jams, and jams clear twice as fast.' },
  { id: 'drones',   icon: '🛸', name: 'Drone couriers',     rp: 14, cash: 10000, tier: 2, needs: ['bulk'],               desc: 'Oakwood deliveries arrive 35% sooner.' },
  { id: 'rocketry', icon: '🚀', name: 'Rocketry',           rp: 18, cash: 12000, tier: 2, needs: ['carbon'],             desc: 'Opens Launch control at the Skyport: fly Launch Day.' },
  { id: 'forge',    icon: '🔥', name: 'Forge blueprints',   rp: 30, cash: 20000, tier: 3, needs: ['rocketry', 'overtime'], desc: 'Unlocks the Woogz Forge, a 3.2× industrial printer.' },
  { id: 'autotune', icon: '🎛️', name: 'Auto-tuner',         rp: 28, cash: 18000, tier: 3, needs: ['smartq'],             desc: 'Untuned prints tune themselves to “good” halfway through.' },
  { id: 'market',   icon: '📈', name: 'Market research',    rp: 26, cash: 25000, tier: 3, needs: ['drones'],             desc: 'Every payout +10%.' },
  { id: 'uplink',   icon: '📡', name: 'Satellite uplink',   rp: 40, cash: 40000, tier: 3, needs: ['rocketry', 'jamguard'], desc: 'City festivals last twice as long and hot orders pay +25% more.' },
];
export const researchById = id => RESEARCH.find(r => r.id === id);
export const freshLab = () => ({ rp: 0, total: 0, done: [], launches: 0, best: 0, orbits: 0, hardWins: 0, cool: 0 });
export function restoreLab(raw) {
  const l = freshLab();
  if (!raw || typeof raw !== 'object') return l;
  const num = v => (Number.isFinite(v) && v > 0 ? v : 0);
  for (const k of ['rp', 'total', 'launches', 'best', 'orbits', 'hardWins', 'cool']) l[k] = num(raw[k]);
  l.done = Array.isArray(raw.done) ? [...new Set(raw.done.filter(id => researchById(id)))] : [];
  return l;
}
export const sci = (s, id) => !!(s.lab && s.lab.done.includes(id));
export const labOpen = s => !!(s.district && s.district.patterns.includes('sky'));
// Research points per shipment: one point per 90 s of base print time.
export const rpFor = c => (c ? c.t / 90 : 0);
export function researchBlocker(s, id) {
  const r = researchById(id);
  if (!r) return 'Unavailable';
  if (!labOpen(s)) return 'Scan the Skyport blueprints';
  if (sci(s, id)) return 'Done';
  const miss = r.needs.filter(n => !sci(s, n));
  if (miss.length) return 'Needs ' + miss.map(n => researchById(n).name).join(' + ');
  if (s.lab.rp < r.rp) return `Need ${Math.ceil(r.rp - s.lab.rp)} RP`;
  if (s.cash < r.cash) return 'Need $' + Math.round(r.cash - s.cash).toLocaleString('en-US');
  return '';
}
export function research(s, id) {
  if (researchBlocker(s, id)) return null;
  const r = researchById(id);
  s.lab.rp -= r.rp; s.cash -= r.cash;
  s.lab.done.push(id);
  return r;
}

// ---------- Launch Day: three (or four) burns, each a timing gauge, with anomalies between ----------
// The needle sweeps 0..1; press inside the band. Perfect = centre third of the band.
export const LAUNCH = {
  normal: { name: 'Test flight', stages: 3, speed: [0.55, 0.7, 0.85], band: [0.24, 0.19, 0.15], anomalies: 2, window: 2200, need: 7 },
  maxq:   { name: 'Max Q',       stages: 4, speed: [0.75, 0.9, 1.05, 1.2], band: [0.18, 0.15, 0.12, 0.1], anomalies: 4, window: 1500, need: 11 },
};
export const LAUNCH_COOLDOWN = 120e3;
export const SWITCHES = [
  { id: 0, key: 'A', name: 'GIMBAL', fix: 'Gimbal drift' },
  { id: 1, key: 'S', name: 'FUEL', fix: 'Fuel pressure low' },
  { id: 2, key: 'D', name: 'COMMS', fix: 'Telemetry dropout' },
];
export function makeLaunch(diff = 'normal', rnd = Math.random) {
  const D = LAUNCH[diff] || LAUNCH.normal;
  const bands = D.band.map(w => { const c = 0.25 + rnd() * 0.5; return [Math.max(0.03, c - w / 2), Math.min(0.97, c + w / 2)]; });
  // Anomalies happen after stages 1..n-1 (spread out), each asks for one switch.
  const after = [];
  for (let i = 0; i < D.anomalies; i++) after.push(1 + (i % (D.stages - 1)));
  return { diff, stage: 0, bands, phase: 'aim', t0: 0, score: 0, alt: 0, burns: [], anomalies: after.sort((a, b) => a - b).map(at => ({ at, sw: Math.floor(rnd() * 3), ok: null })), cur: null, done: false };
}
// Needle position at t seconds into a burn: a ping-pong sweep that speeds up each stage.
export function needle(L, t) {
  const v = (LAUNCH[L.diff] || LAUNCH.normal).speed[L.stage] || 1;
  const p = (t * v) % 2;
  return p < 1 ? p : 2 - p;
}
export function ignite(L, t) {
  if (L.phase !== 'aim' || L.done) return null;
  const x = needle(L, t), [a, b] = L.bands[L.stage], w = b - a, c = (a + b) / 2;
  const q = x >= a && x <= b ? (Math.abs(x - c) <= w / 6 ? 'perfect' : 'good') : 'miss';
  const pts = q === 'perfect' ? 3 : q === 'good' ? 2 : 0;
  L.score += pts; L.burns.push(q);
  L.alt += [12, 30, 70, 160][L.stage] * (q === 'perfect' ? 1.25 : q === 'good' ? 1 : 0.35);
  L.stage++;
  const D = LAUNCH[L.diff] || LAUNCH.normal;
  const next = L.anomalies.find(a => a.at === L.stage && a.ok === null);
  if (L.stage >= D.stages) { L.phase = 'anomaly'; if (!next) finish(L); else L.cur = next; }
  else if (next) { L.phase = 'anomaly'; L.cur = next; }
  return { q, x, pts };
}
// The player flips a switch while an anomaly is live. Returns true when it was the right one.
export function flip(L, sw) {
  if (L.phase !== 'anomaly' || !L.cur) return null;
  const ok = sw === L.cur.sw;
  L.cur.ok = ok; L.score += ok ? 1 : -1; if (!ok) L.alt *= 0.85;
  advance(L);
  return ok;
}
export function anomalyTimeout(L) {
  if (L.phase !== 'anomaly' || !L.cur) return;
  L.cur.ok = false; L.score -= 1; L.alt *= 0.85;
  advance(L);
}
function advance(L) {
  const D = LAUNCH[L.diff] || LAUNCH.normal;
  const next = L.anomalies.find(a => a.at === L.stage && a.ok === null);
  if (next) { L.cur = next; return; }
  L.cur = null;
  if (L.stage >= D.stages) finish(L); else L.phase = 'aim';
}
function finish(L) {
  const D = LAUNCH[L.diff] || LAUNCH.normal;
  L.done = true; L.phase = 'done'; L.cur = null;
  L.orbit = L.score >= D.need;
  L.alt = Math.round(L.alt);
}
export const launchMax = diff => { const D = LAUNCH[diff] || LAUNCH.normal; return D.stages * 3 + D.anomalies; };
export const launchWait = (s, now = Date.now()) => Math.max(0, (s.lab?.cool || 0) - now);
// Rewards: first orbit unlocks payload capsules. Cash scales with level; RP always.
export function awardLaunch(s, L, lvl = 1, now = Date.now()) {
  const lab = s.lab, d = s.district;
  lab.launches++; lab.best = Math.max(lab.best, L.alt); lab.cool = now + LAUNCH_COOLDOWN;
  const hard = L.diff === 'maxq';
  if (!L.orbit) { const cash = 200 * lvl; s.cash += cash; lab.rp += 2; lab.total += 2; return { cash, rp: 2, xp: 30, first: false, orbit: false }; }
  lab.orbits++;
  if (hard) lab.hardWins++;
  const first = !d.boss4Won;
  d.boss4Won = true;
  const cash = first ? 12000 : Math.round((hard ? 9000 : 2500) + (hard ? 700 : 150) * lvl);
  const rp = first ? 12 : hard ? 10 : 5, xp = first ? 700 : hard ? 650 : 80;
  s.cash += cash; s.xp += xp; lab.rp += rp; lab.total += rp;
  return { cash, rp, xp, first, orbit: true, hard };
}
