// Game rules and state. Pure functions over a plain save object so the whole
// shop can be persisted to localStorage and restored with wall-clock timers.

import { EXPANSION, RELICS, blueprintLock, freshDistrict, restoreDistrict } from './district.js';

export const SAVE_KEY = 'woogz-factory-tycoon-rebuild-v1';

const ORIGINAL = [
  { key: 'keys',      name: 'Custom keychains',       client: 'Pontiac Art Crawl',            qty: 20,  pay: 70,   g: 120,  t: 10,  lvl: 1, hue: '#ff9b54' },
  { key: 'sign',      name: 'Vintage LED sign',       client: 'Downtown coffee shop',         qty: 1,   pay: 120,  g: 220,  t: 18,  lvl: 1, hue: '#ffba5e' },
  { key: 'mold',      name: 'Silicone molds',         client: 'Pontiac soap studio',          qty: 2,   pay: 90,   g: 160,  t: 14,  lvl: 1, hue: '#6ee0c8' },
  { key: 'nfc',       name: 'NFC keychains',          client: 'Transportation Museum',        qty: 30,  pay: 180,  g: 210,  t: 22,  lvl: 2, hue: '#b7a1ff' },
  { key: 'city',      name: 'City keychain contract', client: 'City of Pontiac',              qty: 300, pay: 1050, g: 1800, t: 62,  lvl: 3, hue: '#84ddf6' },
  { key: 'office',    name: 'Corporate signage',      client: 'Oakland County offices',       qty: 10,  pay: 1500, g: 2300, t: 78,  lvl: 5, hue: '#ed93c9' },
  { key: 'wholesale', name: 'Regional wholesale',     client: 'Southeast Michigan retailers', qty: 500, pay: 2800, g: 4200, t: 105, lvl: 8, hue: '#a1cdff' },
];

export const CONTRACTS = [...ORIGINAL, ...EXPANSION];
export const designLock = (s, c) => blueprintLock(s, c) || (level(s) < c.lvl ? 'Level ' + c.lvl : '');

export const PRINTERS = {
  a1: { name: 'Bambu A1',  cost: 900,  speed: 1,   color: '#ff9855', summary: 'Open-frame workhorse' },
  x1: { name: 'Bambu X1C', cost: 2600, speed: 1.6, color: '#62e1cf', summary: 'Enclosed high-speed printer' },
  x2: { name: 'Bambu X2D', cost: 6500, speed: 2.2, color: '#bc9cfc', summary: 'Flagship production printer' },
};

export const SUPPLIES = {
  spool: { name: 'Filament spool', cost: 40,  summary: '+1,000 g of filament', grams: 1000 },
  bulk:  { name: 'Bulk filament',  cost: 180, summary: '+5,000 g of filament', grams: 5000 },
};

export const UPGRADES = {
  staff:  { name: 'Production assistant', cost: 1500,  summary: 'Keeps 4 bays busy: starts queued jobs and re-runs each bay’s last product. Up to 3, each pricier than the last.' },
  boost:  { name: 'High-flow kit',        cost: 40000, summary: 'New runs print 1.35× faster on every machine.' },
  clerk:  { name: 'Shipping clerk',       cost: 4000,  summary: 'Ships finished boxes from the desk 4 s after they’re ready — even while you’re away.' },
  supply: { name: 'Supply contract',      cost: 2500,  summary: 'Auto-orders bulk filament ($180) whenever stock drops below 1,500 g.' },
  expand: { name: 'Foundry annex',        cost: 60000, summary: 'Opens six more printer bays on the floor.' },
};
export const MAX_LVL = 5;
export const LVL_STEP = 0.2;
export const lvlSpeed = lvl => 1 + LVL_STEP * ((lvl || 1) - 1);
export const BOOST = 1.35;
const r10 = n => Math.round(n / 10) * 10;
// Each printer you own makes the next one pricier; each upgrade level doubles in price.
export const PRINTER_GROWTH = 1.55;
export const STAFF_GROWTH = 2.5;
export const upgradeCost = m => r10(PRINTERS[m.type].cost * 0.75 * Math.pow(2.6, (m.lvl || 1) - 1));
export function costOf(s, key) {
  if (PRINTERS[key]) return r10(PRINTERS[key].cost * Math.pow(PRINTER_GROWTH, Math.max(0, s.machines.length - 1)));
  if (key === 'staff') return r10(UPGRADES.staff.cost * Math.pow(STAFF_GROWTH, s.staff || 0));
  return (SUPPLIES[key] || UPGRADES[key])?.cost ?? Infinity;
}
// XP rewards time on the machine, not the size of the cheque, so big contracts don't snowball levels.
export const xpOf = c => 10 + Math.round(c.t / 2);
export const starMult = s => 1 + 0.15 * (s.stars || 0);
export const FRANCHISE_MIN = 1000000;
export const STAR_REV = 100000;    // stars = floor(sqrt(revenue this shop / STAR_REV)): $1M → 3, $2.5M → 5, $10M → 10
export const starsAvailable = s => Math.floor(Math.sqrt((s.runRevenue || 0) / STAR_REV));
export const nextStarAt = s => STAR_REV * Math.pow(Math.max(starsAvailable(s), Math.ceil(Math.sqrt(FRANCHISE_MIN / STAR_REV)) - 1) + 1, 2);

export const MISSIONS = [
  { id: 'ship',   name: 'First shipment',    desc: 'Deliver a batch to a customer.',                  goal: 1,  read: s => s.completed, prize: 50 },
  { id: 'bays',   name: 'Double the output', desc: 'Install a second printer.',                       goal: 2,  read: s => s.machines.length, prize: 200 },
  { id: 'tune',   name: 'Dial it in',        desc: 'Hit the green zone on a nozzle tune.',            goal: 1,  read: s => s.tunes, prize: 65 },
  { id: 'rush',   name: 'Special delivery',  desc: 'Ship an express order before its bonus expires.', goal: 1,  read: s => s.rushes, prize: 100 },
  { id: 'city',   name: 'Made in Pontiac',   desc: 'Deliver the 300-piece city contract.',            goal: 1,  read: s => s.collection.city || 0, prize: 300 },
  { id: 'crew',   name: 'Second shift',      desc: 'Hire a production assistant.',                    goal: 1,  read: s => s.staff, prize: 125 },
  { id: 'range',  name: 'Full catalog',      desc: 'Ship all seven original product designs.',        goal: 7,  read: s => ORIGINAL.filter(c => s.collection[c.key] > 0).length, prize: 750 },
  { id: 'empire', name: 'Factory tycoon',    desc: 'Deliver 50 customer orders.',                     goal: 50, read: s => s.completed, prize: 1000 },
  { id: 'districts', name: 'Across Pike Street', desc: 'Visit the Foundry, Maker Row, Motor Works and the Signal Vault.', goal: 4, read: s => s.district.visited.length, prize: 250 },
  { id: 'suppliers', name: 'Open for business', desc: 'Scan the blueprint counters at both neighborhood shops.', goal: 2, read: s => s.district.patterns.length, prize: 200 },
  { id: 'vault', name: 'Break the broadcast', desc: 'Defeat Chief Pontiac.EXE inside the Signal Vault.', goal: 1, read: s => Number(s.district.bossWon), prize: 500 },
  { id: 'secrets', name: 'The 248 collection', desc: 'Find the four hidden Easter eggs.', goal: RELICS.length, read: s => s.district.relics.length, prize: 450 },
  { id: 'hot', name: 'Hot streak', desc: 'Ship 5 hot orders.', goal: 5, read: s => s.hotShipped || 0, prize: 400 },
  { id: 'tuned', name: 'Fully tuned', desc: 'Upgrade any printer to level 5.', goal: 5, read: s => Math.max(...s.machines.map(m => m.lvl || 1)), prize: 600 },
  { id: 'autopilot', name: 'Autopilot', desc: 'Hire an assistant, a shipping clerk and a supply contract.', goal: 3, read: s => (s.staff > 0) + !!s.clerk + !!s.supply, prize: 500 },
  { id: 'aftermarket', name: 'District manufacturer', desc: 'Ship every new district product at least once.', goal: EXPANSION.length, read: s => EXPANSION.filter(c => s.collection[c.key] > 0).length, prize: 1800 },
];

export const MAX_ORDERS = 12;
export const RUSH_BONUS = 0.30;
export const HAND_BONUS = 0.10;

// Level L starts at 25·L·(L−1)·(L+4)/3 XP, so level L needs 25·L·(L+3) XP to clear.
export const xpFor = L => 25 * L * (L - 1) * (L + 4) / 3;
export const level = s => { let L = 1; while (L < 999 && xpFor(L + 1) <= s.xp) L++; return L; };
export const xpNeed = s => 25 * level(s) * (level(s) + 3);
export const xpInLevel = s => s.xp - xpFor(level(s));
export const xpPct = s => Math.min(100, (xpInLevel(s) / xpNeed(s)) * 100);
export const capacity = s => (s.expanded ? 12 : 6);
export const rank = s => {
  const l = level(s);
  return l >= 15 ? 'Michigan manufacturer' : l >= 8 ? 'Production hub' : l >= 4 ? 'Studio owner' : l >= 2 ? 'Print specialist' : 'Workshop operator';
};
export const money = n => '$' + Math.round(n).toLocaleString('en-US');
export const grams = n => Math.round(n).toLocaleString('en-US') + ' g';
export const contract = key => CONTRACTS.find(c => c.key === key);
export const product = o => contract(o.key);

export function fresh() {
  return {
    v: 4, district: freshDistrict(), cash: 500, material: 1000, xp: 0, revenue: 0, completed: 0, tunes: 0, rushes: 0,
    staff: 0, boost: 1, expanded: 0, clerk: 0, supply: 0, nextId: 1,
    stars: 0, franchises: 0, runRevenue: 0, hotShipped: 0, hot: [], hotNext: 0, lastSeen: 0, offline: null,
    machines: [{ type: 'a1', job: null, lvl: 1, last: null }],
    orders: [], log: [], collection: {}, claimed: [],
    player: { x: 3.2, y: 5.2 }, carrying: null,
    sound: true, volume: 0.7, music: true, quality: 'auto', autoTier: null,
  };
}

export function load(storage, now = Date.now()) {
  let raw = null;
  try { raw = JSON.parse(storage.getItem(SAVE_KEY)); } catch { raw = null; }
  if (!raw || !Array.isArray(raw.machines) || !Array.isArray(raw.orders)) return fresh();
  const s = Object.assign(fresh(), raw);
  s.district = restoreDistrict(raw.district);
  // Older saves used flatter XP curves: keep the player's level and progress through it.
  if (!(raw.v >= 4)) {
    const xp = Math.max(0, raw.xp || 0);
    let L, frac;
    if (!(raw.v >= 3)) { L = 1 + Math.floor(xp / 100); frac = (xp % 100) / 100; }
    else { L = Math.max(1, Math.floor((1 + Math.sqrt(1 + 0.08 * xp)) / 2 + 1e-9)); frac = (xp - 50 * L * (L - 1)) / (100 * L); }
    s.xp = Math.round(xpFor(L) + Math.min(0.99, Math.max(0, frac)) * 25 * L * (L + 3));
    s.v = 4;
  }
  s.machines = raw.machines.filter(m => PRINTERS[m?.type]).slice(0, 12)
    .map(m => ({ type: m.type, job: m.job || null, lvl: Math.min(MAX_LVL, Math.max(1, m.lvl | 0 || 1)), last: contract(m.last) ? m.last : null }));
  if (!s.machines.length) s.machines = [{ type: 'a1', job: null, lvl: 1, last: null }];
  if (s.boost > 1) s.boost = BOOST;
  if (!Number.isFinite(raw.runRevenue)) s.runRevenue = s.revenue || 0;
  s.hot = Array.isArray(raw.hot) ? raw.hot.filter(h => contract(h?.key) && Number.isFinite(h.until)) : [];
  s.orders = raw.orders.filter(o => contract(o?.key)).slice(0, MAX_ORDERS);
  s.claimed = (raw.claimed || []).filter(id => MISSIONS.some(m => m.id === id));
  if (s.carrying !== null && !s.orders.some(o => o.id === s.carrying && o.status === 'Ready')) s.carrying = null;
  // Any job whose order vanished is dropped; finished jobs resolve in the first tick.
  for (const m of s.machines) if (m.job && !s.orders.some(o => o.id === m.job.id)) m.job = null;
  // Run the factory forward through the time the tab was closed (capped at 8 hours).
  const from = Number.isFinite(raw.lastSeen) && raw.lastSeen > 0 ? Math.max(raw.lastSeen, now - 8 * 3600e3) : now;
  const before = { cash: s.cash, completed: s.completed, material: s.material, xp: s.xp };
  simulate(s, from, now);
  const away = now - from;
  s.offline = away > 60e3 && (s.completed > before.completed || s.orders.some(o => o.status === 'Ready'))
    ? { away, earned: s.cash - before.cash, shipped: s.completed - before.completed, used: Math.max(0, before.material - s.material), xp: s.xp - before.xp, waiting: s.orders.filter(o => o.status === 'Ready').length }
    : null;
  refreshHot(s, now);
  return s;
}

// Step through every job completion and clerk hand-off between two times.
export function simulate(s, from, to) {
  let t = from;
  for (let i = 0; i < 6000; i++) {
    tick(s, t);
    let next = Infinity;
    for (const m of s.machines) if (m.job) next = Math.min(next, m.job.endAt);
    if (s.clerk) for (const o of s.orders) if (o.status === 'Ready' && o.readyAt) next = Math.min(next, o.readyAt + CLERK_DELAY);
    if (!(next <= to) || next <= t) { if (next <= t) { t += 1; continue; } break; }
    t = next;
  }
  tick(s, to);
}

// ---------- hot orders: rotating premium requests ----------
// One offer at a time early on (two from level 6); a fresh request turns up 25–60 s after a slot frees.
export const hotSlots = s => (level(s) >= 6 ? 2 : 1);
export function refreshHot(s, now = Date.now(), rnd = Math.random) {
  const before = s.hot.length;
  s.hot = s.hot.filter(h => h.until > now && !designLock(s, contract(h.key)));
  if (s.hot.length < before && !(s.hotNext > now)) s.hotNext = now + (25 + rnd() * 35) * 1000;
  if (s.hot.length >= hotSlots(s) || s.hotNext > now) return 0;
  const pool = CONTRACTS.filter(c => !designLock(s, c) && !s.hot.some(h => h.key === c.key));
  if (!pool.length) return 0;
  const c = pool[Math.floor(rnd() * pool.length)];
  const mult = [1.3, 1.5, 1.5, 1.75, 2][Math.floor(rnd() * 5)];
  s.hot.push({ key: c.key, mult, until: now + (60 + rnd() * 60) * 1000, client: HOT_CLIENTS[Math.floor(rnd() * HOT_CLIENTS.length)] });
  s.hotNext = now + (25 + rnd() * 35) * 1000;
  return 1;
}
const HOT_CLIENTS = ['Rush order from Detroit', 'Pop-up shop in Royal Oak', 'Festival vendor', 'Local news feature', 'Wedding favors', 'School spirit week', 'Car club meetup', 'Gift shop restock'];
export function acceptHot(s, i, now = Date.now(), bay = -1) {
  const h = s.hot[i];
  if (!h || h.until <= now) return null;
  const o = accept(s, h.key, false, now, bay, h.mult);
  if (o) { s.hot.splice(i, 1); s.hotNext = Math.max(s.hotNext || 0, now + (25 + Math.random() * 35) * 1000); }
  return o;
}

export function save(storage, s) {
  try { storage.setItem(SAVE_KEY, JSON.stringify(s)); return true; } catch { return false; }
}

export function log(s, line) { s.log.unshift(line); s.log.length = Math.min(s.log.length, 20); }

export const idleBay = s => s.machines.findIndex(m => !m.job);
export const canAfford = (s, c) => s.material >= c.g;
export const CLERK_DELAY = 4000;
export const jobDuration = (s, c, m) => Math.ceil((c.t * 1000) / PRINTERS[m.type].speed / lvlSpeed(m.lvl) / s.boost);

export function startJob(s, id, now = Date.now(), bay = idleBay(s)) {
  const o = s.orders.find(x => x.id === id);
  const m = s.machines[bay];
  if (!o || !m || m.job || o.status !== 'Queued') return false;
  const c = product(o);
  if (!canAfford(s, c)) return false;
  const dur = jobDuration(s, c, m);
  s.material -= c.g;
  o.status = 'Printing';
  o.bay = bay;
  m.job = { id, startAt: now, endAt: now + dur };
  m.last = o.key;
  // Express customers expect the box shortly after the printer would normally finish.
  if (o.rush) o.deadline = now + dur + 12000;
  log(s, `${PRINTERS[m.type].name} started ${c.name.toLowerCase()}.`);
  return true;
}

export function accept(s, key, rush = false, now = Date.now(), bay = -1, mult = 1) {
  const c = contract(key);
  if (!c || designLock(s, c) || s.orders.length >= MAX_ORDERS) return null;
  const o = { id: s.nextId++, key, status: 'Queued', rush, deadline: 0, tune: '', bay: -1, mult, readyAt: 0 };
  s.orders.push(o);
  const target = s.machines[bay] && !s.machines[bay].job ? bay : idleBay(s);
  if (!startJob(s, o.id, now, target)) log(s, `Queued ${c.name.toLowerCase()}.`);
  return o;
}

export function cancel(s, id) {
  const i = s.orders.findIndex(o => o.id === id && o.status === 'Queued');
  if (i < 0) return false;
  s.orders.splice(i, 1);
  return true;
}

export function tick(s, now = Date.now()) {
  const ready = [];
  for (const m of s.machines) {
    if (!m.job || m.job.endAt > now) continue;
    const o = s.orders.find(o => o.id === m.job.id);
    if (o) { o.status = 'Ready'; o.readyAt = m.job.endAt; ready.push(o); }
    m.job = null;
  }
  // Shipping clerk
  const shipped = [];
  if (s.clerk) {
    for (const o of s.orders.slice()) {
      if (o.status === 'Ready' && s.carrying !== o.id && now - (o.readyAt || now) >= CLERK_DELAY) {
        const r = ship(s, o.id, now, false);
        if (r) { r.auto = true; shipped.push(r); }
      }
    }
  }
  // Supply contract
  let bought = 0;
  while (s.supply && s.material < 1500 && s.cash >= SUPPLIES.bulk.cost && bought < 4) {
    s.cash -= SUPPLIES.bulk.cost; s.material += SUPPLIES.bulk.grams; bought++;
  }
  if (bought) log(s, `Supply contract delivered ${bought * 5} kg of filament.`);
  // Safety net: never leave a shop with no filament, no money and nothing in the pipeline.
  const minG = Math.min(...CONTRACTS.map(c => c.g));
  let rescued = false;
  if (s.material < minG && s.cash < SUPPLIES.spool.cost && !s.machines.some(m => m.job) && !s.orders.some(o => o.status === 'Ready') && s.carrying === null) {
    s.material += SUPPLIES.spool.grams; rescued = true;
    log(s, 'Your filament supplier fronted you a free spool.');
  }
  // Assistants: each keeps up to 4 bays busy.
  let started = 0;
  const covered = Math.min(s.machines.length, s.staff * 4);
  for (let b = 0; b < covered; b++) {
    const m = s.machines[b];
    if (m.job) continue;
    const q = s.orders.find(o => o.status === 'Queued' && canAfford(s, product(o)));
    if (q) { if (startJob(s, q.id, now, b)) started++; continue; }
    if (m.last && s.orders.length < MAX_ORDERS && !s.orders.some(o => o.bay === b && o.status === 'Ready')) {
      const c = contract(m.last);
      if (c && !designLock(s, c) && canAfford(s, c)) {
        const o = accept(s, c.key, false, now, b);
        if (o?.status === 'Printing') started++;
        else if (o) cancel(s, o.id);
      }
    }
  }
  return { ready, started, shipped, bought, rescued };
}

export const progress = (job, now = Date.now()) =>
  job ? Math.min(1, Math.max(0, (now - job.startAt) / (job.endAt - job.startAt))) : 0;

// value is the marker position in 0..1. Green zone is the centre.
export const TUNE_PERFECT = [0.45, 0.57];
export const TUNE_GOOD = [0.33, 0.69];
export function tune(s, id, value, now = Date.now()) {
  const o = s.orders.find(o => o.id === id);
  const job = s.machines.find(m => m.job?.id === id)?.job;
  if (!o || !job || o.status !== 'Printing' || o.tune || job.endAt <= now) return null;
  const band = value >= TUNE_PERFECT[0] && value <= TUNE_PERFECT[1] ? 'perfect'
    : value >= TUNE_GOOD[0] && value <= TUNE_GOOD[1] ? 'good' : 'miss';
  o.tune = band;
  if (band !== 'miss') {
    s.tunes++;
    const remaining = job.endAt - now;
    const newRemaining = remaining * (band === 'perfect' ? 0.6 : 0.8);
    // Keep the progress bar continuous: shift start so the elapsed fraction is preserved.
    const frac = progress(job, now);
    job.endAt = now + newRemaining;
    job.startAt = now - (newRemaining * frac) / Math.max(0.0001, 1 - frac);
  }
  return band;
}

export function payout(s, o, now = Date.now(), byHand = false) {
  const c = product(o);
  const base = Math.round(c.pay * (o.mult || 1));
  const tuneBonus = Math.round(base * (o.tune === 'perfect' ? 0.2 : o.tune === 'good' ? 0.1 : 0));
  const rushBonus = o.rush && o.deadline && now <= o.deadline ? Math.round(base * RUSH_BONUS) : 0;
  const handBonus = byHand ? Math.round(base * HAND_BONUS) : 0;
  const sub = base + tuneBonus + rushBonus + handBonus;
  const starBonus = Math.round(sub * (starMult(s) - 1));
  return { base, tuneBonus, rushBonus, handBonus, starBonus, hot: (o.mult || 1) > 1, total: sub + starBonus };
}

export function pickUp(s, id) {
  if (s.carrying !== null) return false;
  if (!s.orders.some(o => o.id === id && o.status === 'Ready')) return false;
  s.carrying = id;
  return true;
}

export function ship(s, id, now = Date.now(), byHand = false) {
  const i = s.orders.findIndex(o => o.id === id && o.status === 'Ready');
  if (i < 0) return null;
  const o = s.orders[i];
  const c = product(o);
  const pay = payout(s, o, now, byHand && s.carrying === id);
  if (s.carrying === id) s.carrying = null;
  const xp = xpOf(c) + (pay.rushBonus ? 10 : 0);
  const before = level(s);
  s.cash += pay.total;
  s.revenue += pay.total;
  s.runRevenue = (s.runRevenue || 0) + pay.total;
  if (pay.hot) s.hotShipped = (s.hotShipped || 0) + 1;
  s.xp += xp;
  s.completed++;
  s.collection[o.key] = (s.collection[o.key] || 0) + 1;
  if (pay.rushBonus) s.rushes++;
  s.orders.splice(i, 1);
  log(s, `${c.name} shipped · ${money(pay.total)} · +${xp} XP`);
  return { ...pay, xp, order: o, levelUp: level(s) > before ? level(s) : 0 };
}

export function blocker(s, key) {
  const item = PRINTERS[key] || SUPPLIES[key] || UPGRADES[key];
  if (!item) return 'Unavailable';
  if (PRINTERS[key] && s.machines.length >= capacity(s)) return s.expanded ? 'All bays full' : 'Need annex';
  if (key === 'staff' && s.staff >= 3) return 'Crew full';
  if ((key === 'boost' && s.boost > 1) || (key === 'expand' && s.expanded) || (key === 'clerk' && s.clerk) || (key === 'supply' && s.supply)) return 'Installed';
  const cost = costOf(s, key);
  if (s.cash < cost) return 'Need ' + money(cost - s.cash);
  return '';
}

export function buy(s, key) {
  if (blocker(s, key)) return false;
  const item = PRINTERS[key] || SUPPLIES[key] || UPGRADES[key], cost = costOf(s, key);
  s.cash -= cost;
  if (PRINTERS[key]) s.machines.push({ type: key, job: null, lvl: 1, last: null });
  else if (SUPPLIES[key]) s.material += item.grams;
  else if (key === 'staff') s.staff++;
  else if (key === 'boost') s.boost = BOOST;
  else if (key === 'expand') s.expanded = 1;
  else if (key === 'clerk') s.clerk = 1;
  else if (key === 'supply') s.supply = 1;
  log(s, `Purchased ${item.name} · ${money(cost)}`);
  return true;
}

export function claim(s, id) {
  const m = MISSIONS.find(m => m.id === id);
  if (!m || s.claimed.includes(id) || m.read(s) < m.goal) return 0;
  s.claimed.push(id);
  s.cash += m.prize;
  log(s, `${m.name} reward · ${money(m.prize)}`);
  return m.prize;
}

export const nextMission = s => MISSIONS.find(m => !s.claimed.includes(m.id)) || null;

export function upgradeBlocker(s, i) {
  const m = s.machines[i];
  if (!m) return 'Unavailable';
  if ((m.lvl || 1) >= MAX_LVL) return 'Max level';
  const cost = upgradeCost(m);
  return s.cash < cost ? 'Need ' + money(cost - s.cash) : '';
}
export function upgradeMachine(s, i) {
  if (upgradeBlocker(s, i)) return false;
  const m = s.machines[i];
  s.cash -= upgradeCost(m);
  m.lvl = (m.lvl || 1) + 1;
  log(s, `${PRINTERS[m.type].name} in bay ${i + 1} upgraded to level ${m.lvl}.`);
  return true;
}

// Franchise: trade this shop's progress for permanent brand stars (+15% payouts each).
export function franchise(s) {
  const gained = starsAvailable(s);
  if ((s.runRevenue || 0) < FRANCHISE_MIN || gained < 1) return 0;
  const keep = {
    district: s.district, collection: s.collection, claimed: s.claimed, revenue: s.revenue, completed: s.completed,
    tunes: s.tunes, rushes: s.rushes, hotShipped: s.hotShipped, sound: s.sound, volume: s.volume, music: s.music, quality: s.quality, autoTier: s.autoTier,
    stars: (s.stars || 0) + gained, franchises: (s.franchises || 0) + 1, nextId: s.nextId,
  };
  const f = fresh();
  for (const k of Object.keys(s)) delete s[k];
  Object.assign(s, f, keep);
  s.cash = 500 + 500 * s.stars;
  s.runRevenue = 0;
  log(s, `Opened franchise #${s.franchises + 1} with ${s.stars} brand stars.`);
  return gained;
}
