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
  { key: 'serpent', name: 'Serpent coil lamps', client: 'Vault after-hours club', qty: 4, pay: 4400, g: 3800, t: 125, lvl: 1, hue: '#7dffb0', plan: 'boss2' },
];

export function freshDistrict() {
  const s = DISTRICTS[0].spawn;
  return {
    view: 'first', pose: { x: s.x, z: s.z, yaw: s.yaw, pitch: 0 }, visited: ['foundry'], patterns: [], relics: [], bossWon: false,
    boss2Won: false, hardWins: 0, streak: 0, cool: { race: 0, stall: 0 }, best: { race: 0, stall: 0 }, runs: { race: 0, stall: 0 },
  };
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
  d.boss2Won = raw.boss2Won === true;
  const num = v => (Number.isFinite(v) && v > 0 ? v : 0);
  d.hardWins = num(raw.hardWins); d.streak = num(raw.streak);
  for (const k of ['cool', 'best', 'runs']) for (const a of ['race', 'stall']) d[k][a] = num(raw[k]?.[a]);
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
  if (c.plan === 'boss2') return s.district.boss2Won ? '' : 'Defeat the Spool Serpent';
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
export const canSerpent = s => s.district.bossWon;

// ---------- Boss 1: Chief Pontiac.EXE, a relay memory duel ----------
// Each phase adds a twist: shuffled relays (keys follow the new positions), reversed echo, or both.
export const CHANNELS = [
  { name: 'Coil', color: '#ffbb71', key: '1', freq: 392 },
  { name: 'Wave', color: '#79e7db', key: '2', freq: 523 },
  { name: 'Core', color: '#d8a4ff', key: '3', freq: 659 },
];
export const DUEL = {
  normal:    { label: 'Standard',    phases: 4, integrity: 3, base: 3, flash: 520, timer: 2600, twists: ['', '', 'shuffle', 'reverse'] },
  overclock: { label: 'Overclocked', phases: 5, integrity: 2, base: 4, flash: 400, timer: 1700, twists: ['', 'shuffle', 'reverse', 'shuffle reverse', 'shuffle reverse'] },
};
export const TAUNTS = [
  'YOUR LAYERS ARE MISALIGNED.', 'I HAVE PRINTED A THOUSAND OF YOU.', 'SPAGHETTI DETECTED.', 'RECALIBRATING YOUR FAILURE…',
  'PONTIAC BELONGS TO THE MACHINES.', 'NOZZLE TEMPERATURE: RISING.', 'CAN YOU EVEN HEAR THE SIGNAL?', 'OVERCLOCK ENGAGED.',
];
export function makePattern(len, rnd = Math.random) {
  const out = [];
  for (let i = 0; i < len; i++) {
    const opts = [0, 1, 2].filter(n => n !== out[i - 1]);
    out.push(opts[Math.floor(rnd() * opts.length)]);
  }
  return out;
}
const shuffled = rnd => { const a = [0, 1, 2]; for (let i = 2; i > 0; i--) { const j = Math.floor(rnd() * (i + 1)); [a[i], a[j]] = [a[j], a[i]]; } return a.join() === '0,1,2' ? [2, 0, 1] : a; };
function setPhase(duel, rnd) {
  const cfg = DUEL[duel.diff];
  duel.twist = cfg.twists[duel.phase - 1] || '';
  duel.pattern = makePattern(cfg.base + duel.phase - 1, rnd);
  duel.order = duel.twist.includes('shuffle') ? shuffled(rnd) : [0, 1, 2];
  duel.flash = Math.round(cfg.flash * (1 - 0.07 * (duel.phase - 1)));
  duel.index = 0; duel.replays = 1; duel.mode = 'watch';
}
export function startDuel(diff = 'normal', rnd = Math.random) {
  const cfg = DUEL[diff] || DUEL.normal;
  const duel = { diff: DUEL[diff] ? diff : 'normal', phase: 1, phases: cfg.phases, integrity: cfg.integrity, maxIntegrity: cfg.integrity, timer: cfg.timer, mistakes: 0 };
  setPhase(duel, rnd);
  return duel;
}
export const expected = duel => (duel.twist.includes('reverse') ? duel.pattern.slice().reverse() : duel.pattern);
// ch is the channel the player pressed. Returns correct | hit | lost | phase | won | ignored.
export function pulse(duel, ch, rnd = Math.random) {
  if (duel.mode !== 'echo' || !CHANNELS[ch]) return 'ignored';
  if (ch !== expected(duel)[duel.index]) return strike(duel);
  if (++duel.index < duel.pattern.length) return 'correct';
  if (duel.phase === duel.phases) { duel.mode = 'won'; return 'won'; }
  duel.phase++;
  setPhase(duel, rnd);
  return 'phase';
}
// A wrong relay or a timeout: lose integrity and watch the same pattern again.
export function strike(duel) {
  duel.index = 0; duel.integrity--; duel.mistakes++;
  duel.mode = duel.integrity > 0 ? 'watch' : 'lost';
  return duel.integrity > 0 ? 'hit' : 'lost';
}

// ---------- Boss 2: the Spool Serpent, a three-lane rhythm fight ----------
export const SERPENT = {
  normal: { label: 'Standard', lives: 6, notes: 54, speed: 1.0, window: 140, need: 0.68 },
  venom:  { label: 'Venom',    lives: 4, notes: 72, speed: 1.35, window: 110, need: 0.74 },
};
// Notes arrive in three waves, each denser than the last. t is ms after the song starts.
export function makeSong(diff = 'normal', rnd = Math.random) {
  const cfg = SERPENT[diff] || SERPENT.normal, notes = [];
  let t = 1600, last = -1;
  for (let i = 0; i < cfg.notes; i++) {
    const wave = i < cfg.notes / 3 ? 0 : i < cfg.notes * 2 / 3 ? 1 : 2;
    const gap = [620, 470, 360][wave] / cfg.speed * (0.8 + rnd() * 0.45);
    t += gap;
    let lane = Math.floor(rnd() * 3); if (lane === last && rnd() < 0.6) lane = (lane + 1 + Math.floor(rnd() * 2)) % 3;
    last = lane;
    notes.push({ t: Math.round(t), lane, wave, state: '' });
    // Third wave throws in chords: two lanes at once.
    if (wave === 2 && rnd() < 0.22) notes.push({ t: Math.round(t), lane: (lane + 1 + Math.floor(rnd() * 2)) % 3, wave, state: '' });
  }
  return { diff: SERPENT[diff] ? diff : 'normal', notes, lives: cfg.lives, maxLives: cfg.lives, hp: 1, hits: 0, combo: 0, best: 0, mode: 'play', end: t + 1200 };
}
// Damage per hit so that hitting `need` of the notes empties the serpent's health.
export const serpentDamage = song => 1 / Math.ceil(song.notes.length * SERPENT[song.diff].need);
export function serpentPress(song, lane, t) {
  if (song.mode !== 'play') return null;
  const win = SERPENT[song.diff].window;
  let best = null;
  for (const n of song.notes) if (!n.state && n.lane === lane && Math.abs(n.t - t) <= win && (!best || Math.abs(n.t - t) < Math.abs(best.t - t))) best = n;
  if (!best) { song.combo = 0; return 'whiff'; }
  best.state = 'hit'; song.hits++; song.combo++; song.best = Math.max(song.best, song.combo);
  song.hp = Math.max(0, song.hp - serpentDamage(song) * (song.combo >= 10 ? 1.25 : 1));
  if (song.hp <= 0.0001) { song.mode = 'won'; return 'won'; }
  return Math.abs(best.t - t) < win * 0.4 ? 'perfect' : 'hit';
}
// Advance time: notes that slipped past the window bite.
export function serpentTick(song, t) {
  if (song.mode !== 'play') return 0;
  const win = SERPENT[song.diff].window;
  let bites = 0;
  for (const n of song.notes) if (!n.state && t - n.t > win) { n.state = 'miss'; bites++; }
  if (bites) { song.lives = Math.max(0, song.lives - bites); song.combo = 0; }
  if (!song.lives) song.mode = 'lost';
  else if (t > song.end) song.mode = 'lost';
  return bites;
}

// ---------- Boss rewards ----------
// Returns { cash, xp, first, label } or null.
export function awardBoss(s, boss = 'chief', diff = 'normal', lvl = 1) {
  const d = s.district;
  if (boss === 'chief' && !canDuel(s)) return null;
  if (boss === 'serpent' && !canSerpent(s)) return null;
  const hard = diff === 'overclock' || diff === 'venom';
  const wonKey = boss === 'chief' ? 'bossWon' : 'boss2Won';
  let cash, xp, first = false;
  if (!hard && !d[wonKey]) { first = true; d[wonKey] = true; cash = boss === 'chief' ? 1250 : 4000; xp = boss === 'chief' ? 250 : 400; }
  else if (!hard) { cash = (boss === 'chief' ? 300 : 600) + 60 * lvl; xp = 40; }
  else {
    d.streak++; d.hardWins++;
    cash = Math.round(((boss === 'chief' ? 3000 : 5000) + 500 * lvl) * (1 + 0.25 * Math.min(4, d.streak - 1)));
    xp = boss === 'chief' ? 300 : 450;
  }
  s.cash += cash; s.xp += xp;
  return { cash, xp, first, hard, streak: d.streak };
}
export const bossLost = (s, diff) => { if (diff === 'overclock' || diff === 'venom') s.district.streak = 0; };

// ---------- District activities ----------
export const ACTIVITY_COOLDOWN = 150e3;
export const activityWait = (s, id, now = Date.now()) => Math.max(0, (s.district.cool[id] || 0) - now);
// Race: average reaction over three heats → payout multiplier. A false start counts as 600 ms.
export function raceResult(times) {
  const ms = times.map(t => (t == null ? 600 : t));
  const avg = ms.reduce((a, b) => a + b, 0) / ms.length;
  const [mult, title] = avg < 230 ? [1, 'Pole position'] : avg < 300 ? [0.7, 'Podium finish'] : avg < 400 ? [0.45, 'Solid lap'] : [0.2, 'Back of the grid'];
  return { avg: Math.round(avg), mult, title };
}
export function finishActivity(s, id, cash, score, now = Date.now()) {
  const d = s.district;
  d.cool[id] = now + ACTIVITY_COOLDOWN; d.runs[id]++;
  if (id === 'race') d.best.race = d.best.race ? Math.min(d.best.race, score) : score;
  else d.best.stall = Math.max(d.best.stall, score);
  s.cash += cash; s.xp += 25;
}
// Pop-up stall customers: mood sets how high they'll go (tier 1–3).
export const MOODS = [
  { icon: '😐', name: 'Browsing', wants: [0.7, 0.3, 0] },
  { icon: '🙂', name: 'Interested', wants: [0.15, 0.6, 0.25] },
  { icon: '🤩', name: 'Superfan', wants: [0, 0.3, 0.7] },
];
export function makeCustomers(n = 6, rnd = Math.random) {
  return Array.from({ length: n }, () => {
    const m = Math.floor(rnd() * 3), w = MOODS[m].wants, r = rnd();
    return { mood: m, max: r < w[0] ? 1 : r < w[0] + w[1] ? 2 : 3 };
  });
}
export const STALL_TIERS = [1, 1.7, 2.6];

// Compass bearing from the player's pose to a point, as words.
export function bearing(pose, x, z) {
  const dx = x - pose.x, dz = z - pose.z, dist = Math.hypot(dx, dz);
  const ang = Math.atan2(dx, dz) - pose.yaw;            // yaw 0 = facing +z (north)
  const a = Math.atan2(Math.sin(ang), Math.cos(ang));
  const side = Math.abs(a) < 0.4 ? 'straight ahead' : Math.abs(a) > 2.6 ? 'behind you' : a > 0 ? (a < 1.3 ? 'ahead to the right' : 'to your right') : (a > -1.3 ? 'ahead to the left' : 'to your left');
  return { dist, side };
}
