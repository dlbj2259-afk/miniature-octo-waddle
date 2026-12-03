// Pike Street districts, blueprints, hidden objects and the Signal Vault duel.
// World units are metres; +z is north. The Foundry sits south of Pike Street.

export const DISTRICTS = [
  { id: 'foundry', name: 'The Foundry', short: 'Foundry', color: '#ffad63', x: -12, z: -20, w: 24, d: 20, spawn: { x: 0.25, z: -16.5, yaw: -0.38 }, detail: 'Your printer bays and shipping belt' },
  { id: 'market', name: 'Maker Row', short: 'Maker Row', color: '#73e1c6', x: -26, z: 3, w: 18, d: 19, spawn: { x: -17, z: 5.2, yaw: 0 }, detail: 'Team merch and stadium lightboxes' },
  { id: 'garage', name: 'Motor Works', short: 'Motor Works', color: '#79bdff', x: 8, z: 3, w: 18, d: 19, spawn: { x: 17, z: 5.2, yaw: 0 }, detail: 'Pit passes and scale model kits' },
  { id: 'vault', name: 'Signal Vault', short: 'Signal Vault', color: '#e197f5', x: -10, z: 22, w: 20, d: 18, spawn: { x: 0, z: 23.0, yaw: 0 }, detail: 'Chief Pontiac.EXE and the core blueprint' },
];
export const STREET = { id: 'street', name: 'Pike Street', short: 'Pike St.', color: '#ffdb91' };
export const districtById = id => DISTRICTS.find(d => d.id === id);
export const districtAt = (x, z) => DISTRICTS.find(a => x >= a.x && x <= a.x + a.w && z >= a.z && z <= a.z + a.d) || STREET;

export const RELICS = [
  { id: 'spool', zone: 'foundry', name: 'First-layer gold', hint: 'The shop kept its very first spool. Look behind the filament rack.', cash: 100, x: -6.4, z: -19.3 },
  { id: 'tape', zone: 'market', name: 'The 248 mixtape', hint: 'Someone left a mixtape behind the striped market stall.', cash: 150, x: -22.6, z: 19.6 },
  { id: 'car', zone: 'garage', name: 'Pocket pace car', hint: 'A tiny racer is hiding by the back of the blue service lift.', cash: 200, x: 22.8, z: 19.8 },
  { id: 'token', zone: 'vault', name: 'Midnight token', hint: 'Follow the violet conduit beside the vault’s rear cabinets.', cash: 250, x: 8.6, z: 38.4 },
];

export const EXPANSION = [
  { key: 'jersey', name: 'Jersey number tags', client: 'Waterford team store', qty: 24, pay: 160, g: 190, t: 15, lvl: 1, hue: '#80e6c5', plan: 'market' },
  { key: 'stadium', name: 'Stadium lightboxes', client: 'Pontiac fan shop', qty: 8, pay: 920, g: 1250, t: 43, lvl: 5, hue: '#79d9a9', plan: 'market' },
  { key: 'pitpass', name: 'NFC pit passes', client: 'Pike Street race crew', qty: 32, pay: 320, g: 340, t: 25, lvl: 2, hue: '#74cfff', plan: 'garage' },
  { key: 'roadster', name: 'Scale race car kits', client: 'Motor Works garage', qty: 12, pay: 1650, g: 2100, t: 62, lvl: 7, hue: '#70adff', plan: 'garage' },
  { key: 'corelamp', name: 'Reactor core lamps', client: 'Signal Vault lighting', qty: 6, pay: 2400, g: 2700, t: 90, lvl: 1, hue: '#dfa4ff', plan: 'boss' },
  { key: 'automaton', name: 'Foundry collector figures', client: '248 collectors club', qty: 48, pay: 3300, g: 3500, t: 110, lvl: 1, hue: '#ffbb72', plan: 'relics' },
];

export function freshDistrict() {
  const s = DISTRICTS[0].spawn;
  return { view: 'first', pose: { x: s.x, z: s.z, yaw: s.yaw, pitch: 0 }, visited: ['foundry'], patterns: [], relics: [], bossWon: false };
}
export function restoreDistrict(raw) {
  const d = freshDistrict();
  if (!raw || typeof raw !== 'object') return d;
  const keep = (arr, ok) => ok.filter(k => Array.isArray(arr) && arr.includes(k));
  d.view = raw.view === 'overview' ? 'overview' : 'first';
  d.visited = [...new Set(['foundry', ...keep(raw.visited, DISTRICTS.map(a => a.id))])];
  d.patterns = keep(raw.patterns, ['market', 'garage']);
  d.relics = keep(raw.relics, RELICS.map(r => r.id));
  d.bossWon = raw.bossWon === true;
  const p = raw.pose;
  if (p && [p.x, p.z, p.yaw].every(Number.isFinite) && p.x >= -27 && p.x <= 27 && p.z >= -20 && p.z <= 40) {
    d.pose = { x: p.x, z: p.z, yaw: p.yaw, pitch: Math.max(-0.56, Math.min(0.56, Number.isFinite(p.pitch) ? p.pitch : 0)) };
  }
  return d;
}

// Why a design can't be printed yet ('' when it can).
export function blueprintLock(s, c) {
  if (!c.plan) return '';
  if (c.plan === 'boss') return s.district.bossWon ? '' : 'Beat Chief Pontiac.EXE';
  if (c.plan === 'relics') return s.district.relics.length === RELICS.length ? '' : 'Find all 4 Easter eggs';
  return s.district.patterns.includes(c.plan) ? '' : 'Scan at ' + districtById(c.plan).name;
}

export function visit(s, id) {
  if (!DISTRICTS.some(d => d.id === id) || s.district.visited.includes(id)) return false;
  s.district.visited.push(id);
  return true;
}

export function scanBlueprint(s, id) {
  const d = s.district;
  if (!['market', 'garage'].includes(id) || d.patterns.includes(id)) return null;
  d.patterns.push(id);
  return { title: districtById(id).name + ' blueprints', detail: EXPANSION.filter(p => p.plan === id).map(p => p.name).join(' + ') };
}

export function findRelic(s, id) {
  const d = s.district, r = RELICS.find(r => r.id === id);
  if (!r || d.relics.includes(id)) return null;
  d.relics.push(id);
  s.cash += r.cash;
  s.xp += 20;
  return { title: r.name, detail: `+$${r.cash} · +20 XP` + (d.relics.length === RELICS.length ? ' · Collector figures unlocked' : '') };
}

export const canDuel = s => s.district.patterns.length === 2;
export function awardBoss(s) {
  if (s.district.bossWon || !canDuel(s)) return false;
  s.district.bossWon = true;
  s.cash += 1250;
  s.xp += 250;
  return true;
}

// Relay duel: watch the boss flash a pattern, then echo it. 3 phases, 3 integrity.
export const CHANNELS = [
  { name: 'Coil', color: '#ffbb71', key: '1', freq: 392 },
  { name: 'Wave', color: '#79e7db', key: '2', freq: 523 },
  { name: 'Core', color: '#d8a4ff', key: '3', freq: 659 },
];
export function makePattern(phase, rnd = Math.random) {
  const out = [];
  for (let i = 0; i < phase + 1; i++) {
    const opts = [0, 1, 2].filter(n => n !== out[i - 1]);
    out.push(opts[Math.floor(rnd() * opts.length)]);
  }
  return out;
}
export const startDuel = (rnd = Math.random) => ({ phase: 1, integrity: 3, index: 0, pattern: makePattern(1, rnd), mode: 'watch' });
export function pulse(duel, ch, rnd = Math.random) {
  if (duel.mode !== 'echo' || !CHANNELS[ch]) return 'ignored';
  if (ch !== duel.pattern[duel.index]) {
    duel.index = 0;
    duel.integrity--;
    duel.mode = duel.integrity ? 'watch' : 'lost';
    return duel.integrity ? 'hit' : 'lost';
  }
  if (++duel.index < duel.pattern.length) return 'correct';
  if (duel.phase === 3) { duel.mode = 'won'; return 'won'; }
  duel.phase++;
  duel.index = 0;
  duel.pattern = makePattern(duel.phase, rnd);
  duel.mode = 'watch';
  return 'phase';
}

// Compass bearing from the player's pose to a point, as words.
export function bearing(pose, x, z) {
  const dx = x - pose.x, dz = z - pose.z, dist = Math.hypot(dx, dz);
  const ang = Math.atan2(dx, dz) - pose.yaw;            // yaw 0 = facing +z (north)
  const a = Math.atan2(Math.sin(ang), Math.cos(ang));
  const side = Math.abs(a) < 0.4 ? 'straight ahead' : Math.abs(a) > 2.6 ? 'behind you' : a > 0 ? (a < 1.3 ? 'ahead to the right' : 'to your right') : (a > -1.3 ? 'ahead to the left' : 'to your left');
  return { dist, side };
}
