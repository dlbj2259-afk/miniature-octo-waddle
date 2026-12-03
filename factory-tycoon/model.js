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
  a1: { name: 'Bambu A1',  cost: 250,  speed: 1,    color: '#ff9855', summary: 'Open-frame workhorse' },
  x1: { name: 'Bambu X1C', cost: 650,  speed: 1.65, color: '#62e1cf', summary: 'Enclosed high-speed printer' },
  x2: { name: 'Bambu X2D', cost: 1100, speed: 2.4,  color: '#bc9cfc', summary: 'Flagship production printer' },
};

export const SUPPLIES = {
  spool: { name: 'Filament spool', cost: 25,  summary: '+1,000 g of filament', grams: 1000 },
  bulk:  { name: 'Bulk filament',  cost: 110, summary: '+5,000 g of filament', grams: 5000 },
};

export const UPGRADES = {
  staff:  { name: 'Production assistant', cost: 350,  summary: 'Starts queued jobs whenever a bay and filament are free. Up to 3.' },
  boost:  { name: 'High-flow kit',        cost: 400,  summary: 'New runs print 1.5× faster on every machine.' },
  expand: { name: 'Foundry annex',        cost: 1500, summary: 'Opens six more printer bays on the floor.' },
};

export const MISSIONS = [
  { id: 'ship',   name: 'First shipment',    desc: 'Deliver a batch to a customer.',                  goal: 1,  read: s => s.completed, prize: 50 },
  { id: 'bays',   name: 'Double the output', desc: 'Install a second printer.',                       goal: 2,  read: s => s.machines.length, prize: 75 },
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
  { id: 'aftermarket', name: 'District manufacturer', desc: 'Ship every new district product at least once.', goal: EXPANSION.length, read: s => EXPANSION.filter(c => s.collection[c.key] > 0).length, prize: 1800 },
];

export const MAX_ORDERS = 12;
export const RUSH_BONUS = 0.30;
export const HAND_BONUS = 0.10;

export const level = s => 1 + Math.floor(s.xp / 100);
export const xpInLevel = s => s.xp % 100;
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
    v: 2, district: freshDistrict(), cash: 500, material: 1000, xp: 0, revenue: 0, completed: 0, tunes: 0, rushes: 0,
    staff: 0, boost: 1, expanded: 0, nextId: 1,
    machines: [{ type: 'a1', job: null }],
    orders: [], log: [], collection: {}, claimed: [],
    player: { x: 3.2, y: 5.2 }, carrying: null,
    sound: true, volume: 0.7,
  };
}

export function load(storage, now = Date.now()) {
  let raw = null;
  try { raw = JSON.parse(storage.getItem(SAVE_KEY)); } catch { raw = null; }
  if (!raw || !Array.isArray(raw.machines) || !Array.isArray(raw.orders)) return fresh();
  const s = Object.assign(fresh(), raw);
  s.district = restoreDistrict(raw.district);
  s.machines = raw.machines.filter(m => PRINTERS[m?.type]).slice(0, 12);
  if (!s.machines.length) s.machines = [{ type: 'a1', job: null }];
  s.orders = raw.orders.filter(o => contract(o?.key)).slice(0, MAX_ORDERS);
  s.claimed = (raw.claimed || []).filter(id => MISSIONS.some(m => m.id === id));
  if (s.carrying !== null && !s.orders.some(o => o.id === s.carrying && o.status === 'Ready')) s.carrying = null;
  // Any job whose order vanished is dropped; finished jobs resolve in the first tick.
  for (const m of s.machines) if (m.job && !s.orders.some(o => o.id === m.job.id)) m.job = null;
  tick(s, now);
  return s;
}

export function save(storage, s) {
  try { storage.setItem(SAVE_KEY, JSON.stringify(s)); return true; } catch { return false; }
}

export function log(s, line) { s.log.unshift(line); s.log.length = Math.min(s.log.length, 20); }

export const idleBay = s => s.machines.findIndex(m => !m.job);
export const canAfford = (s, c) => s.material >= c.g;
export const jobDuration = (s, c, type) => Math.ceil((c.t * 1000) / PRINTERS[type].speed / s.boost);

export function startJob(s, id, now = Date.now(), bay = idleBay(s)) {
  const o = s.orders.find(x => x.id === id);
  const m = s.machines[bay];
  if (!o || !m || m.job || o.status !== 'Queued') return false;
  const c = product(o);
  if (!canAfford(s, c)) return false;
  const dur = jobDuration(s, c, m.type);
  s.material -= c.g;
  o.status = 'Printing';
  o.bay = bay;
  m.job = { id, startAt: now, endAt: now + dur };
  // Express customers expect the box shortly after the printer would normally finish.
  if (o.rush) o.deadline = now + dur + 12000;
  log(s, `${PRINTERS[m.type].name} started ${c.name.toLowerCase()}.`);
  return true;
}

export function accept(s, key, rush = false, now = Date.now(), bay = -1) {
  const c = contract(key);
  if (!c || designLock(s, c) || s.orders.length >= MAX_ORDERS) return null;
  const o = { id: s.nextId++, key, status: 'Queued', rush, deadline: 0, tune: '', bay: -1 };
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
    if (o) { o.status = 'Ready'; ready.push(o); }
    m.job = null;
  }
  let started = 0;
  for (let i = 0; i < s.staff; i++) {
    if (idleBay(s) < 0) break;
    const o = s.orders.find(o => o.status === 'Queued' && canAfford(s, product(o)));
    if (!o || !startJob(s, o.id, now)) break;
    started++;
  }
  return { ready, started };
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
    const newRemaining = remaining * (band === 'perfect' ? 0.5 : 0.68);
    // Keep the progress bar continuous: shift start so the elapsed fraction is preserved.
    const frac = progress(job, now);
    job.endAt = now + newRemaining;
    job.startAt = now - (newRemaining * frac) / Math.max(0.0001, 1 - frac);
  }
  return band;
}

export function payout(s, o, now = Date.now(), byHand = false) {
  const c = product(o);
  const tuneBonus = Math.round(c.pay * (o.tune === 'perfect' ? 0.2 : o.tune === 'good' ? 0.1 : 0));
  const rushBonus = o.rush && o.deadline && now <= o.deadline ? Math.round(c.pay * RUSH_BONUS) : 0;
  const handBonus = byHand ? Math.round(c.pay * HAND_BONUS) : 0;
  return { base: c.pay, tuneBonus, rushBonus, handBonus, total: c.pay + tuneBonus + rushBonus + handBonus };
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
  const xp = Math.max(30, Math.round(c.pay / 4)) + (pay.rushBonus ? 10 : 0);
  const before = level(s);
  s.cash += pay.total;
  s.revenue += pay.total;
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
  if ((key === 'boost' && s.boost > 1) || (key === 'expand' && s.expanded)) return 'Installed';
  if (s.cash < item.cost) return 'Need ' + money(item.cost - s.cash);
  return '';
}

export function buy(s, key) {
  if (blocker(s, key)) return false;
  const item = PRINTERS[key] || SUPPLIES[key] || UPGRADES[key];
  s.cash -= item.cost;
  if (PRINTERS[key]) s.machines.push({ type: key, job: null });
  else if (SUPPLIES[key]) s.material += item.grams;
  else if (key === 'staff') s.staff++;
  else if (key === 'boost') s.boost = 1.5;
  else if (key === 'expand') s.expanded = 1;
  log(s, `Purchased ${item.name} · ${money(item.cost)}`);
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
