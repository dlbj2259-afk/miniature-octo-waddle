// Game rules and state. Pure functions over a plain save object so the whole
// shop can be persisted to localStorage and restored with wall-clock timers.

import { SKY, RESEARCH, sci, freshLab, restoreLab, rpFor, labOpen } from './skyport.js';
import { DOME, MARKUP, freshDome, restoreDome, storeCap, storeCount, storeOpen } from './dome.js';
import { EXPANSION, HARBOR, RELICS, EGGS, HOUSES, houseById, vanTrip, blueprintLock, freshDistrict, restoreDistrict } from './district.js';

export const SAVE_KEY = 'woogz-factory-tycoon-rebuild-v1';

const ORIGINAL = [
  { key: 'keys',      name: 'Custom keychains',       client: 'Pontiac Art Crawl',            qty: 20,  pay: 70,   g: 120,  t: 10,  lvl: 1, hue: '#ff9b54' },
  { key: 'sign',      name: 'Vintage LED sign',       client: 'Downtown coffee shop',         qty: 1,   pay: 120,  g: 220,  t: 18,  lvl: 1, hue: '#ffba5e' },
  { key: 'mold',      name: 'Silicone molds',         client: 'Pontiac soap studio',          qty: 2,   pay: 90,   g: 160,  t: 14,  lvl: 1, hue: '#6ee0c8' },
  { key: 'nfc',       name: 'NFC keychains',          client: 'Transportation Museum',        qty: 30,  pay: 180,  g: 210,  t: 22,  lvl: 2, hue: '#b7a1ff' },
  { key: 'city',      name: 'City keychain contract', client: 'City of Pontiac',              qty: 300, pay: 1050, g: 1800, t: 62,  lvl: 3, hue: '#84ddf6' },
  { key: 'office',    name: 'Corporate signage',      client: 'Oakland County offices',       qty: 10,  pay: 1650, g: 2300, t: 78,  lvl: 5, hue: '#ed93c9', fil: 'petg' },
  { key: 'wholesale', name: 'Regional wholesale',     client: 'Southeast Michigan retailers', qty: 500, pay: 2800, g: 4200, t: 105, lvl: 8, hue: '#a1cdff' },
];

// Holiday season (December to Jan 6, or ?holiday=1 / ?holiday=0): seasonal jobs appear and the town lights up.
export const holidayOn = (now = Date.now()) => {
  if (typeof location !== 'undefined') { const q = new URLSearchParams(location.search).get('holiday'); if (q === '0') return false; if (q === '1') return true; }
  const d = new Date(now);
  return d.getMonth() === 11 || (d.getMonth() === 0 && d.getDate() <= 6);
};
const SEASONAL = [
  { key: 'ornament', name: 'Holiday ornaments',   client: 'Pontiac Winter Market', qty: 24, pay: 150, g: 180, t: 16, lvl: 1, hue: '#d8343f', season: true },
  { key: 'cutter',   name: 'Cookie cutter sets',  client: 'Oakwood bakery',        qty: 12, pay: 230, g: 260, t: 20, lvl: 2, hue: '#7ecf8a', season: true },
  { key: 'menorah',  name: 'Silk menorahs',       client: 'Temple gift shop',      qty: 6,  pay: 620, g: 520, t: 34, lvl: 4, hue: '#ffd166', season: true, fil: 'silk' },
];
export const CONTRACTS = [...ORIGINAL, ...EXPANSION, ...HARBOR, ...SKY, ...DOME, ...SEASONAL];
export const designLock = (s, c) => (c.part ? '' : c.season && !holidayOn() ? 'Holiday season only' : blueprintLock(s, c) || (c.fil === 'cf' && !sci(s, 'carbon') ? 'Research carbon fibre' : '') || (level(s) < c.lvl ? 'Level ' + c.lvl : ''));

// ---------- filament types ----------
// PLA is the everyday stock (kept in s.material); the others live in s.fil.
export const FILAMENTS = {
  pla:  { name: 'PLA',  color: '#ff9b54', desc: 'Everyday plastic for most jobs' },
  petg: { name: 'PETG', color: '#5be0c6', desc: 'Tough and weatherproof: signage, lightboxes, buoys' },
  tpu:  { name: 'TPU',  color: '#bc9cfc', desc: 'Flexible: tags, passes and soft parts' },
  silk: { name: 'Silk', color: '#ffd166', desc: 'Shiny show finish for lamps, figures and trophies' },
  cf:   { name: 'Carbon fibre', color: '#59606b', desc: 'Stiff and light: drone frames, rocket fins and capsules (research it at the Skyport)' },
};
export const FIL_KEYS = Object.keys(FILAMENTS);
export const filOf = c => (c && FILAMENTS[c.fil] ? c.fil : 'pla');
export const stock = (s, f) => (f === 'pla' ? s.material : (s.fil && s.fil[f]) || 0);
export function addStock(s, f, g) {
  if (f === 'pla') s.material = Math.max(0, s.material + g);
  else s.fil = { ...(s.fil || {}), [f]: Math.max(0, stock(s, f) + g) };
}

// ---------- assembly contracts: several parts, one deadline ----------
// Parts are printed like any job but pay nothing alone; the customer pays when every part has shipped.
const part = (key, name, g, t, fil, hue) => ({ key, name, client: 'Assembly part', qty: 1, pay: 0, g, t, lvl: 1, hue, fil, part: true });
export const PARTS = [
  part('tb_base', 'Trophy base', 500, 24, 'pla', '#ffbb72'), part('tb_cup', 'Trophy cup', 700, 32, 'silk', '#ffd166'), part('tb_plate', 'Name plate', 250, 16, 'petg', '#5be0c6'),
  part('dm_base', 'Diorama base', 900, 30, 'pla', '#c98d53'), part('dm_loco', 'Locomotive', 600, 28, 'pla', '#e04f5f'), part('dm_figs', 'Tiny figures', 300, 20, 'tpu', '#bc9cfc'), part('dm_dome', 'Display dome', 800, 34, 'petg', '#84ddf6'),
  part('ex_stand', 'Turntable stand', 1500, 45, 'petg', '#5be0c6'), part('ex_body', 'Show car body', 1400, 50, 'silk', '#ff6b7a'), part('ex_wheels', 'Wheels and tyres', 600, 26, 'tpu', '#2b333a'),
  part('ex_sign', 'Brand sign', 700, 30, 'pla', '#ff9b54'), part('ex_lights', 'Light bar', 500, 24, 'silk', '#ffd166'),
];
export const ASSEMBLIES = {
  trophy:  { name: 'Championship trophy', icon: '🏆', client: 'Pontiac High athletics', rep: 0, lvl: 4, pay: 1600, limit: 100, parts: ['tb_base', 'tb_cup', 'tb_plate'] },
  diorama: { name: 'Museum diorama',      icon: '🚂', client: 'Transportation Museum',  rep: 2, lvl: 5, pay: 3000, limit: 130, parts: ['dm_base', 'dm_loco', 'dm_figs', 'dm_dome'] },
  expo:    { name: 'Auto show display',   icon: '🚗', client: 'Detroit auto show',      rep: 4, lvl: 6, pay: 5500, limit: 170, parts: ['ex_stand', 'ex_body', 'ex_wheels', 'ex_sign', 'ex_lights'] },
};
export const ASM_MIN_LEVEL = 4, MAX_GROUPS = 2;

// ---------- shop twists: each franchise picks one rule change ----------
export const TWISTS = {
  storm:    { name: 'Storm season',  icon: '⛈️', desc: 'Shop events come twice as often, but every payout is +20%.', pay: 1.2, events: 0.5 },
  glut:     { name: 'Supplier glut', icon: '🧵', desc: 'Filament costs half as much; printers cost 25% more.', fil: 0.5, printers: 1.25 },
  rushtown: { name: 'Rush town',     icon: '🔥', desc: 'Hot orders turn up twice as fast and pay an extra ×0.25.', hot: 0.5, hotBonus: 0.25 },
  famous:   { name: 'Famous name',   icon: '⭐', desc: 'Start with a 3★ rating. Assembly deadlines are 25% shorter but pay 20% more.', rep: 3, asmTime: 0.75, asmPay: 1.2 },
  night:    { name: 'Night shift',   icon: '🌙', desc: 'Printers run 15% faster, but power cuts are much more likely.', speed: 1.15, power: 0.6 },
  lean:     { name: 'Lean start',    icon: '🪙', desc: 'Start with a fifth of the cash, but every payout is +15%.', cash: 0.2, pay: 1.15 },
};
export const twist = s => TWISTS[s.twist] || {};

export const PRINTERS = {
  a1: { name: 'Bambu A1',  cost: 900,  speed: 1,   color: '#ff9855', summary: 'Open-frame workhorse' },
  x1: { name: 'Bambu X1C', cost: 2600, speed: 1.6, color: '#62e1cf', summary: 'Enclosed high-speed printer' },
  x2: { name: 'Bambu X2D', cost: 6500, speed: 2.2, color: '#bc9cfc', summary: 'Flagship production printer' },
  forge: { name: 'Woogz Forge', cost: 16000, speed: 3.2, color: '#f7c948', summary: 'Industrial printer from the Skyport lab' },
};

export const SUPPLIES = {
  spool:    { name: 'PLA spool',      cost: 40,  summary: '+1,000 g of PLA', grams: 1000, fil: 'pla' },
  bulk:     { name: 'PLA bulk box',   cost: 180, summary: '+5,000 g of PLA', grams: 5000, fil: 'pla' },
  petg:     { name: 'PETG spool',     cost: 70,  summary: '+1,000 g of PETG', grams: 1000, fil: 'petg' },
  petgBulk: { name: 'PETG bulk box',  cost: 320, summary: '+5,000 g of PETG', grams: 5000, fil: 'petg' },
  tpu:      { name: 'TPU spool',      cost: 90,  summary: '+1,000 g of TPU', grams: 1000, fil: 'tpu' },
  tpuBulk:  { name: 'TPU bulk box',   cost: 400, summary: '+5,000 g of TPU', grams: 5000, fil: 'tpu' },
  silk:     { name: 'Silk spool',     cost: 120, summary: '+1,000 g of silk', grams: 1000, fil: 'silk' },
  silkBulk: { name: 'Silk bulk box',  cost: 540, summary: '+5,000 g of silk', grams: 5000, fil: 'silk' },
  cf:       { name: 'Carbon fibre spool', cost: 160, summary: '+1,000 g of carbon fibre', grams: 1000, fil: 'cf' },
  cfBulk:   { name: 'Carbon fibre bulk',  cost: 720, summary: '+5,000 g of carbon fibre', grams: 5000, fil: 'cf' },
};
export const bulkKey = f => (f === 'pla' ? 'bulk' : f + 'Bulk');
export const spoolKey = f => (f === 'pla' ? 'spool' : f);

export const UPGRADES = {
  staff:  { name: 'Production assistant', cost: 1500,  summary: 'Keeps 4 bays busy: starts queued jobs and re-runs each bay’s last product. Up to 3 (5 with the Loft), each pricier than the last.' },
  boost:  { name: 'High-flow kit',        cost: 40000, summary: 'New runs print 1.35× faster on every machine.' },
  clerk:  { name: 'Shipping clerk',       cost: 4000,  summary: 'Ships finished boxes from the desk 4 s after they’re ready — even while you’re away.' },
  supply: { name: 'Supply contract',      cost: 2500,  summary: 'Auto-orders a bulk box of any filament type you use whenever it drops below 1,500 g.' },
  expand: { name: 'Foundry annex',        cost: 60000, summary: 'Opens six more printer bays on the floor.' },
  loft:   { name: 'Foundry Loft',         cost: 180000, summary: 'Builds a second floor above the Foundry: a staircase, six more printer bays and room for two more assistants.' },
  delivery: { name: 'Oakwood delivery van', cost: 4500, summary: 'Opens the Oakwood delivery route: families post orders for their homes, tips up to ×1.8 and +30% when the van arrives on time.' },
  van:    { name: 'Extra delivery van',   cost: 7000,  summary: 'Another van on the Oakwood route, so more deliveries run at once (up to 3). More vans also bring more town orders.' },
};
export const DELIVERY_LEVEL = 3, MAX_VANS = 3, ON_TIME = 0.3, DOOR_BONUS = 0.25;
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
  if (PRINTERS[key]) return r10(PRINTERS[key].cost * Math.pow(PRINTER_GROWTH, Math.max(0, s.machines.length - 1)) * (twist(s).printers || 1));
  if (key === 'staff') return r10(UPGRADES.staff.cost * Math.pow(STAFF_GROWTH, s.staff || 0));
  if (key === 'van') return r10(UPGRADES.van.cost * Math.pow(2, Math.max(0, (s.vans || 1) - 1)));
  if (SUPPLIES[key]) return Math.round(SUPPLIES[key].cost * (twist(s).fil || 1) * (sci(s, 'bulk') ? 0.85 : 1));
  return (SUPPLIES[key] || UPGRADES[key])?.cost ?? Infinity;
}
// XP rewards time on the machine, not the size of the cheque, so big contracts don't snowball levels.
export const xpOf = c => 10 + Math.round(c.t / 2);
export const starMult = s => 1 + 0.15 * (s.stars || 0);

// ---------- legacy perks: big cash sinks that survive every franchise ----------
export const PERKS = {
  brand:    { name: 'Billboard campaign', icon: '📣', hue: '#ff9b54', max: 5, base: 150000, grow: 2.6, desc: L => `+${5 * L}% on every payout` },
  recycler: { name: 'Filament recycler',  icon: '♻️', hue: '#5fd48f', max: 5, base: 80000,  grow: 2.4, desc: L => `Batches use ${8 * L}% less filament` },
  hands:    { name: 'Steady hands',       icon: '🎯', hue: '#7fc8ff', max: 3, base: 60000,  grow: 3,   desc: L => `Wider tune bands (+${10 * L}%)` },
  express:  { name: 'Express desk',       icon: '🧾', hue: '#ffd166', max: 3, base: 50000,  grow: 3,   desc: L => `Clerk ships ${L} s sooner` },
  school:   { name: 'Trade school',       icon: '🎓', hue: '#bc9cfc', max: 5, base: 120000, grow: 2.5, desc: L => `+${10 * L}% XP` },
  investor: { name: 'Investor network',   icon: '💼', hue: '#ff6b7a', max: 5, base: 100000, grow: 2.2, desc: L => `New franchises start with +${money(5000 * L)}` },
};
export const perk = (s, id) => (s.perks && s.perks[id]) || 0;
export const perkCost = (s, id) => r10(PERKS[id].base * Math.pow(PERKS[id].grow, perk(s, id)));
export function perkBlocker(s, id) {
  if (!PERKS[id]) return 'Unavailable';
  if (perk(s, id) >= PERKS[id].max) return 'Maxed';
  const c = perkCost(s, id);
  return s.cash < c ? 'Need ' + money(c - s.cash) : '';
}
export function buyPerk(s, id) {
  if (perkBlocker(s, id)) return false;
  s.cash -= perkCost(s, id);
  s.perks = { ...(s.perks || {}), [id]: perk(s, id) + 1 };
  log(s, `${PERKS[id].name} upgraded to level ${s.perks[id]}.`);
  return true;
}
export const payMult = s => starMult(s) * (1 + 0.05 * perk(s, 'brand')) * (twist(s).pay || 1) * (sci(s, 'market') ? 1.1 : 1);
export const gramsFor = (s, c) => Math.round(c.g * (1 - 0.08 * perk(s, 'recycler')) * (sci(s, 'lattice') ? 0.9 : 1));
export const clerkDelay = s => CLERK_DELAY - 1000 * perk(s, 'express');
export const xpMult = s => 1 + 0.1 * perk(s, 'school');
export const FESTIVAL_MULT = 1.5;
export const festivalOn = (s, key, now = Date.now()) => !!(s.festival && s.festival.until > now && (!key || s.festival.key === key));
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
  { id: 'districts', name: 'Across Pike Street', desc: 'Visit the Foundry, Maker Row, Motor Works and the Signal Vault.', goal: 4, read: s => ['foundry', 'market', 'garage', 'vault'].filter(id => s.district.visited.includes(id)).length, prize: 250 },
  { id: 'suppliers', name: 'Open for business', desc: 'Scan the blueprint counters at both neighborhood shops.', goal: 2, read: s => s.district.patterns.length, prize: 200 },
  { id: 'vault', name: 'Break the broadcast', desc: 'Defeat Chief Pontiac.EXE inside the Signal Vault.', goal: 1, read: s => Number(s.district.bossWon), prize: 500 },
  { id: 'secrets', name: 'The 248 collection', desc: 'Find the four hidden Easter eggs.', goal: RELICS.length, read: s => s.district.relics.length, prize: 450 },
  { id: 'hot', name: 'Hot streak', desc: 'Ship 5 hot orders.', goal: 5, read: s => s.hotShipped || 0, prize: 400 },
  { id: 'tuned', name: 'Fully tuned', desc: 'Upgrade any printer to level 5.', goal: 5, read: s => Math.max(...s.machines.map(m => m.lvl || 1)), prize: 600 },
  { id: 'autopilot', name: 'Autopilot', desc: 'Hire an assistant, a shipping clerk and a supply contract.', goal: 3, read: s => (s.staff > 0) + !!s.clerk + !!s.supply, prize: 500 },
  { id: 'oakwood', name: 'Neighbourhood favourite', desc: 'Deliver 5 orders to Oakwood homes (buy the delivery van first).', goal: 5, read: s => s.delivered || 0, prize: 1200 },
  { id: 'favours', name: 'Good neighbour', desc: 'Print and hand-deliver 5 favours for your neighbours.', goal: 5, read: s => s.favDone || 0, prize: 2500 },
  { id: 'bestie', name: 'Best friends', desc: 'Reach 10 hearts with any neighbour.', goal: 10, read: s => Math.min(10, Math.max(0, ...Object.entries(s.friends).filter(([k]) => k !== 'Biscuit').map(([, v]) => v))), prize: 5000 },
  { id: 'overclock', name: 'Overclocked', desc: 'Beat Chief Pontiac.EXE on Overclocked difficulty.', goal: 1, read: s => Number(s.district.hardWins > 0 || !!s.ach?.overclock), prize: 2000 },
  { id: 'serpent', name: 'Snake charmer', desc: 'Defeat the Spool Serpent in the Signal Vault.', goal: 1, read: s => Number(s.district.boss2Won), prize: 1500 },
  { id: 'combo', name: 'In the zone', desc: 'Build a ×5 tune combo (perfect tunes in a row).', goal: 5, read: s => s.bestCombo || 0, prize: 800 },
  { id: 'crit', name: 'Under pressure', desc: 'Ship 3 critical jobs that you tuned.', goal: 3, read: s => s.critShipped || 0, prize: 900 },
  { id: 'street', name: 'Street life', desc: 'Run the Motor Works race and the Maker Row pop-up stall.', goal: 2, read: s => (s.district.runs.race > 0) + (s.district.runs.stall > 0), prize: 600 },
  { id: 'aftermarket', name: 'District manufacturer', desc: 'Ship every new district product at least once.', goal: EXPANSION.length, read: s => EXPANSION.filter(c => s.collection[c.key] > 0).length, prize: 1800 },
  { id: 'assembly', name: 'Some assembly required', desc: 'Deliver 3 assembly contracts on time.', goal: 3, read: s => s.asmOnTime || 0, prize: 2500 },
  { id: 'dome', name: 'Game on', desc: 'Scan the Pontiac Dome blueprints at the box office (level 5).', goal: 1, read: s => Number(s.district.patterns.includes('dome')), prize: 2500 },
  { id: 'store', name: 'Open for retail', desc: 'Sell 100 pieces in the Woogz Store.', goal: 100, read: s => s.dome?.sold || 0, prize: 4000 },
  { id: 'mvp', name: 'Halftime hero', desc: 'Earn MVP in the Halftime Show at the Dome.', goal: 1, read: s => Number(!!s.district.boss5Won), prize: 6000 },
  { id: 'skyport', name: 'Cleared for takeoff', desc: 'Scan the Skyport blueprints in the hangar (level 6).', goal: 1, read: s => Number(s.district.patterns.includes('sky')), prize: 3000 },
  { id: 'lab', name: 'Mad scientist', desc: 'Finish 5 research projects in the Skyport lab.', goal: 5, read: s => s.lab?.done.length || 0, prize: 6000 },
  { id: 'liftoff', name: 'Liftoff!', desc: 'Reach orbit on Launch Day at the Skyport.', goal: 1, read: s => Number(!!s.district.boss4Won), prize: 10000 },
  { id: 'loft', name: 'Moving on up', desc: 'Build the Foundry Loft and run 13 printers.', goal: 13, read: s => s.loft ? s.machines.length : Math.min(12, s.machines.length), prize: 9000 },
  { id: 'forge', name: 'Forged in fire', desc: 'Install a Woogz Forge printer.', goal: 1, read: s => Number(s.machines.some(m => m.type === 'forge')), prize: 8000 },
  { id: 'skyline', name: 'The sky’s the limit', desc: 'Ship every Skyport product at least once.', goal: SKY.length, read: s => SKY.filter(c => s.collection[c.key] > 0).length, prize: 15000 },
  { id: 'rated', name: 'Five-star shop', desc: 'Reach a 5★ customer rating.', goal: 5, read: s => Math.floor(s.rep || 0), prize: 6000 },
  { id: 'harbor', name: 'Harbour Row', desc: 'Scan the Harbour Row blueprints (needs one franchise).', goal: 1, read: s => Number(s.district.patterns.includes('harbor')), prize: 5000 },
  { id: 'kraken', name: 'Sea legs', desc: 'Defeat the Tidewater Kraken at Harbour Row.', goal: 1, read: s => Number(s.district.boss3Won), prize: 8000 },
];

export const MAX_ORDERS = 12;
// The order board grows with the floor so every bay (Loft included) can run with a couple of spares.
export const maxOrders = s => Math.max(MAX_ORDERS, capacity(s) + 2);
export const RUSH_BONUS = 0.30;
export const HAND_BONUS = 0.10;

// Level L starts at 25·L·(L−1)·(L+4)/3 XP, so level L needs 25·L·(L+3) XP to clear.
export const xpFor = L => 25 * L * (L - 1) * (L + 4) / 3;
export const level = s => { let L = 1; while (L < 999 && xpFor(L + 1) <= s.xp) L++; return L; };
export const xpNeed = s => 25 * level(s) * (level(s) + 3);
export const xpInLevel = s => s.xp - xpFor(level(s));
export const xpPct = s => Math.min(100, (xpInLevel(s) / xpNeed(s)) * 100);
export const capacity = s => (s.expanded ? (s.loft ? 18 : 12) : 6);
export const LOFT_LEVEL = 7;
export const maxStaff = s => (s.loft ? 5 : 3);
export const rank = s => {
  const l = level(s);
  return l >= 15 ? 'Michigan manufacturer' : l >= 8 ? 'Production hub' : l >= 4 ? 'Studio owner' : l >= 2 ? 'Print specialist' : 'Workshop operator';
};
export const money = n => '$' + Math.round(n).toLocaleString('en-US');
export const grams = n => Math.round(n).toLocaleString('en-US') + ' g';
export const contract = key => CONTRACTS.find(c => c.key === key) || PARTS.find(c => c.key === key);
export const product = o => contract(o.key);

export function fresh() {
  return {
    v: 4, district: freshDistrict(), cash: 800, material: 2500, xp: 0, revenue: 0, completed: 0, tunes: 0, rushes: 0,
    staff: 0, boost: 1, expanded: 0, loft: 0, clerk: 0, supply: 0, nextId: 1,
    stars: 0, franchises: 0, runRevenue: 0, hotShipped: 0, hot: [], hotNext: 0, lastSeen: 0, offline: null,
    machines: [{ type: 'a1', job: null, lvl: 1, last: null }],
    orders: [], log: [], collection: {}, claimed: [],
    player: { x: 3.2, y: 5.2 }, carrying: null,
    sound: true, volume: 0.7, music: true, quality: 'auto', autoTier: null,
    perks: {}, ach: {}, combo: 0, bestCombo: 0, critShipped: 0, jamsFixed: 0, festShipped: 0, fastBreaker: 0,
    festival: null, power: 0, lastTick: 0, eventNext: 0,
    style: { accent: '#ffad5a', name: 'WoogzMadeit' }, guideOn: true, reduceMotion: false, cbMode: false,
    fil: { petg: 0, tpu: 0, silk: 0, cf: 0 }, supplyOff: {}, lab: freshLab(), dome: freshDome(),
    rep: 0, groups: [], asmOffers: [], asmNext: 0, asmOnTime: 0, asmLate: 0,
    twist: null, daily: freshDaily(),
    seen: [], cutscenes: true, footsteps: true, friends: {}, gifts: [], handShips: 0, npcMem: {}, npcFav: {}, favDone: 0, best: [],
    delivery: 0, vans: 0, townOffers: [], townNext: 0, deliveries: [], delivered: 0, doorDrops: 0, onTime: 0,
    eggs: [], eggData: {}, advent: [],
  };
}
export const freshDaily = () => ({ key: '', best: 0, top: 0, streak: 0, lastKey: '', runs: 0, run: null });

export function load(storage, now = Date.now()) {
  let raw = null;
  try { raw = JSON.parse(storage.getItem(SAVE_KEY)); } catch { raw = null; }
  if (!raw || !Array.isArray(raw.machines) || !Array.isArray(raw.orders)) return fresh();
  const s = Object.assign(fresh(), raw);
  s.district = restoreDistrict(raw.district);
  s.eggs = Array.isArray(raw.eggs) ? [...new Set(raw.eggs.filter(id => EGGS.some(e => e.id === id)))] : [];
  s.eggData = raw.eggData && typeof raw.eggData === 'object' && !Array.isArray(raw.eggData) ? raw.eggData : {};
  // Older saves used flatter XP curves: keep the player's level and progress through it.
  if (!(raw.v >= 4)) {
    const xp = Math.max(0, raw.xp || 0);
    let L, frac;
    if (!(raw.v >= 3)) { L = 1 + Math.floor(xp / 100); frac = (xp % 100) / 100; }
    else { L = Math.max(1, Math.floor((1 + Math.sqrt(1 + 0.08 * xp)) / 2 + 1e-9)); frac = (xp - 50 * L * (L - 1)) / (100 * L); }
    s.xp = Math.round(xpFor(L) + Math.min(0.99, Math.max(0, frac)) * 25 * L * (L + 3));
    s.v = 4;
  }
  s.expanded = raw.expanded ? 1 : 0; s.loft = s.expanded && raw.loft ? 1 : 0;
  s.staff = Math.min(maxStaff(s), Math.max(0, raw.staff | 0));
  s.machines = raw.machines.filter(m => PRINTERS[m?.type]).slice(0, s.loft ? 18 : 12)
    .map(m => ({ type: m.type, job: m.job || null, lvl: Math.min(MAX_LVL, Math.max(1, m.lvl | 0 || 1)), last: contract(m.last) ? m.last : null, jam: 0 }));
  if (!s.machines.length) s.machines = [{ type: 'a1', job: null, lvl: 1, last: null }];
  if (s.boost > 1) s.boost = BOOST;
  s.perks = Object.fromEntries(Object.keys(PERKS).filter(k => (raw.perks?.[k] | 0) > 0).map(k => [k, Math.min(PERKS[k].max, raw.perks[k] | 0)]));
  s.ach = raw.ach && typeof raw.ach === 'object' ? Object.fromEntries(Object.entries(raw.ach).filter(([k, v]) => ACHIEVEMENTS.some(a => a.id === k) && Number.isFinite(v))) : {};
  s.style = { accent: /^#[0-9a-f]{6}$/i.test(raw.style?.accent) ? raw.style.accent : '#ffad5a', name: String(raw.style?.name || 'WoogzMadeit').slice(0, 24) || 'WoogzMadeit' };
  s.machines.forEach((m, i) => { m.jam = Number.isFinite(raw.machines[i]?.jam) ? raw.machines[i].jam : 0; });
  if (s.festival && !(s.festival.until > 0 && contract(s.festival.key))) s.festival = null;
  s.fil = Object.fromEntries(FIL_KEYS.filter(f => f !== 'pla').map(f => [f, Math.max(0, Number(raw.fil?.[f]) || 0)]));
  s.supplyOff = Object.fromEntries(FIL_KEYS.filter(f => raw.supplyOff?.[f] === true).map(f => [f, true]));
  s.rep = Math.min(5, Math.max(0, Number(raw.rep) || 0));
  s.lab = restoreLab(raw.lab);
  s.dome = restoreDome(raw.dome);
  s.twist = TWISTS[raw.twist] ? raw.twist : null;
  s.seen = (Array.isArray(raw.seen) ? raw.seen : []).filter(x => typeof x === 'string').slice(0, 60);
  s.cutscenes = raw.cutscenes !== false;
  s.footsteps = raw.footsteps !== false;
  s.handShips = Math.max(0, raw.handShips | 0);
  s.delivery = raw.delivery ? 1 : 0;
  s.vans = s.delivery ? Math.min(MAX_VANS, Math.max(1, raw.vans | 0)) : 0;
  for (const k of ['delivered', 'doorDrops', 'onTime']) s[k] = Math.max(0, raw[k] | 0);
  s.townOffers = (Array.isArray(raw.townOffers) ? raw.townOffers : []).filter(t => contract(t?.key) && houseById(t.house) && Number.isFinite(t.until)).slice(0, MAX_VANS);
  s.deliveries = (Array.isArray(raw.deliveries) ? raw.deliveries : []).filter(d => contract(d?.key) && houseById(d.town) && Number.isFinite(d.arrive) && Number.isFinite(d.back)).slice(0, MAX_VANS);
  s.friends = Object.fromEntries(Object.entries(raw.friends && typeof raw.friends === 'object' ? raw.friends : {}).filter(([k, v]) => typeof k === 'string' && k.length < 20 && Number.isFinite(v)).slice(0, 20).map(([k, v]) => [k, Math.max(0, Math.min(999, v | 0))]));
  s.gifts = (Array.isArray(raw.gifts) ? raw.gifts : []).filter(x => typeof x === 'string').slice(0, 20);
  // Neighbours: which milestones each has congratulated you on, open favour requests, favours done, best friends.
  const obj = v => (v && typeof v === 'object' && !Array.isArray(v) ? v : {});
  s.npcMem = Object.fromEntries(Object.entries(obj(raw.npcMem)).filter(([k, v]) => k.length < 20 && Array.isArray(v)).slice(0, 30).map(([k, v]) => [k, v.filter(x => typeof x === 'string').slice(0, 40)]));
  s.npcFav = Object.fromEntries(Object.entries(obj(raw.npcFav)).filter(([k, v]) => k.length < 20 && v && contract(v.key) && Number.isFinite(v.at)).slice(0, 30).map(([k, v]) => [k, { key: v.key, mult: Math.min(3, Math.max(1, +v.mult || 1.5)), at: v.at, taken: !!v.taken }]));
  s.favDone = Math.max(0, raw.favDone | 0);
  s.best = (Array.isArray(raw.best) ? raw.best : []).filter(x => typeof x === 'string').slice(0, 30);
  s.groups = (Array.isArray(raw.groups) ? raw.groups : []).filter(g => ASSEMBLIES[g?.kind] && Number.isFinite(g.due)).slice(0, MAX_GROUPS);
  s.asmOffers = (Array.isArray(raw.asmOffers) ? raw.asmOffers : []).filter(o => ASSEMBLIES[o?.kind]).slice(0, 2);
  const dr = raw.daily && typeof raw.daily === 'object' ? raw.daily : {};
  s.daily = { ...freshDaily(), ...Object.fromEntries(['key', 'lastKey'].map(k => [k, typeof dr[k] === 'string' ? dr[k] : ''])),
    ...Object.fromEntries(['best', 'top', 'streak', 'runs'].map(k => [k, Number.isFinite(dr[k]) ? dr[k] : 0])),
    run: dr.run && Number.isFinite(dr.run.until) && Array.isArray(dr.run.feat) ? dr.run : null };
  if (!Number.isFinite(raw.runRevenue)) s.runRevenue = s.revenue || 0;
  s.hot = Array.isArray(raw.hot) ? raw.hot.filter(h => contract(h?.key) && Number.isFinite(h.until)) : [];
  s.orders = raw.orders.filter(o => contract(o?.key) && (!o.grp || s.groups.some(g => g.gid === o.grp)) && (!o.town || houseById(o.town)) && (!o.npc || typeof o.npc === 'string')).slice(0, maxOrders(s));
  s.claimed = (raw.claimed || []).filter(id => MISSIONS.some(m => m.id === id));
  if (s.carrying !== null && !s.orders.some(o => o.id === s.carrying && o.status === 'Ready')) s.carrying = null;
  // Any job whose order vanished is dropped; finished jobs resolve in the first tick.
  for (const m of s.machines) if (m.job && !s.orders.some(o => o.id === m.job.id)) m.job = null;
  // Run the factory forward through the time the tab was closed (capped at 8 hours).
  const from = Number.isFinite(raw.lastSeen) && raw.lastSeen > 0 ? Math.max(raw.lastSeen, now - 8 * 3600e3) : now;
  const before = { cash: s.cash, completed: s.completed, material: s.material, xp: s.xp };
  const idle = { fil: 0, none: 0, paused: 0, ship: 0 };
  simulate(s, from, now, idle);
  const away = now - from;
  // Report every real absence, and say why printers sat idle (not just what they earned).
  s.offline = away > 60e3
    ? { away, earned: s.cash - before.cash, shipped: s.completed - before.completed, used: Math.max(0, before.material - s.material), xp: s.xp - before.xp,
        waiting: s.orders.filter(o => o.status === 'Ready').length, idle, bays: s.machines.length, needFil: neededFilament(s) }
    : null;
  refreshHot(s, now);
  return s;
}

// Step through every job completion and clerk hand-off between two times.
// When `idle` is given, it collects bay-milliseconds of idle time by reason.
export function simulate(s, from, to, idle = null) {
  let t = from;
  const acc = (a, b) => {
    if (!idle || !(b > a)) return;
    const r = idleReasons(s, a);
    for (const k in r) idle[k] += r[k] * (b - a);
  };
  for (let i = 0; i < 6000; i++) {
    tick(s, t);
    let next = Infinity;
    for (const m of s.machines) if (m.job) next = Math.min(next, m.job.endAt);
    if (s.clerk) for (const o of s.orders) if (o.status === 'Ready' && o.readyAt) next = Math.min(next, o.readyAt + clerkDelay(s));
    for (const d of s.deliveries || []) { if (!d.paid) next = Math.min(next, d.arrive); next = Math.min(next, d.back); }
    if (s.power > t) next = Math.min(next, s.power);
    for (const m of s.machines) if (m.jam > t) next = Math.min(next, m.jam);
    for (const g of s.groups || []) if (g.due + asmGrace(g) > t) next = Math.min(next, g.due + asmGrace(g));
    if (!(next <= to) || next <= t) { if (next <= t) { t += 1; continue; } acc(t, to); break; }
    acc(t, next);
    t = next;
  }
  tick(s, to);
}
// Why each bay is not printing right now: out of filament, nothing to print, or paused by an event.
export function idleReasons(s, now = Date.now()) {
  const r = { fil: 0, none: 0, paused: 0, ship: 0 };
  s.machines.forEach((m, b) => {
    if (m.job) { if (s.power > now || m.jam > now) r.paused++; return; }
    if (s.orders.some(o => o.bay === b && o.status === 'Ready')) { r.ship++; return; }
    const q = s.orders.find(o => o.status === 'Queued');
    const want = q ? product(q) : b < (s.staff || 0) * 4 && m.last ? contract(m.last) : null;
    if (want && !canAfford(s, want)) r.fil++; else r.none++;
  });
  return r;
}
// The filament type that is holding production up, if any.
export function neededFilament(s) {
  const q = s.orders.find(o => o.status === 'Queued' && !canAfford(s, product(o)));
  if (q) return filOf(product(q));
  const m = s.machines.find((m, b) => !m.job && b < (s.staff || 0) * 4 && m.last && contract(m.last) && !canAfford(s, contract(m.last)));
  return m ? filOf(contract(m.last)) : null;
}

// ---------- hot orders: rotating premium requests ----------
// One offer at a time early on (two from level 6); a fresh request turns up 25–60 s after a slot frees.
export const hotSlots = s => (level(s) >= 6 ? 2 : 1);
export function refreshHot(s, now = Date.now(), rnd = Math.random) {
  const before = s.hot.length;
  s.hot = s.hot.filter(h => h.until > now && !designLock(s, contract(h.key)));
  const gap = twist(s).hot || 1;
  if (s.hot.length < before && !(s.hotNext > now)) s.hotNext = now + (25 + rnd() * 35) * 1000 * gap;
  if (s.hot.length >= hotSlots(s) || s.hotNext > now) return 0;
  const pool = CONTRACTS.filter(c => !designLock(s, c) && !s.hot.some(h => h.key === c.key));
  if (!pool.length) return 0;
  const c = pool[Math.floor(rnd() * pool.length)];
  const mult = [1.3, 1.5, 1.5, 1.75, 2][Math.floor(rnd() * 5)] + (twist(s).hotBonus || 0);
  s.hot.push({ key: c.key, mult, until: now + (60 + rnd() * 60) * 1000, client: HOT_CLIENTS[Math.floor(rnd() * HOT_CLIENTS.length)] });
  s.hotNext = now + (25 + rnd() * 35) * 1000 * gap;
  return 1;
}
const HOT_CLIENTS = ['Rush order from Detroit', 'Pop-up shop in Royal Oak', 'Festival vendor', 'Local news feature', 'Wedding favors', 'School spirit week', 'Car club meetup', 'Gift shop restock'];
export function acceptHot(s, i, now = Date.now(), bay = -1, crit = false) {
  const h = s.hot[i];
  if (!h || h.until <= now) return null;
  const o = accept(s, h.key, false, now, bay, h.mult + (sci(s, 'uplink') ? 0.25 : 0), crit);
  if (o) { s.hot.splice(i, 1); s.hotNext = Math.max(s.hotNext || 0, now + (25 + Math.random() * 35) * 1000); }
  return o;
}

// ---------- Oakwood deliveries ----------
// Families post orders for their homes. One offer per van (+1), each lasts ~2 minutes after posting.
// Accepted town orders print like any other job, then go out in a van or by hand to the front door.
export const townSlots = s => (s.delivery ? Math.min(3, (s.vans || 1) + 1) : 0);
export const vansFree = s => (s.vans || 0) - (s.deliveries || []).length;
const TOWN_ASKS = ['a birthday present', 'a surprise for the kids', 'the garden', 'a family reunion', 'the bake sale', 'grandpa’s workshop', 'the block party', 'a housewarming'];
export function refreshTown(s, now = Date.now(), rnd = Math.random) {
  if (!s.delivery) return 0;
  const before = s.townOffers.length;
  s.townOffers = s.townOffers.filter(t => t.until > now && !designLock(s, contract(t.key)));
  if (s.townOffers.length < before && !(s.townNext > now)) s.townNext = now + (12 + rnd() * 18) * 1000;
  if (s.townOffers.length >= townSlots(s) || s.townNext > now) return 0;
  const busy = new Set([...s.townOffers.map(t => t.house), ...s.orders.filter(o => o.town).map(o => o.town), ...s.deliveries.map(d => d.town)]);
  const homes = HOUSES.filter(h => !busy.has(h.id));
  const unlocked = CONTRACTS.filter(c => !designLock(s, c));
  const small = unlocked.filter(c => c.t <= 70);
  const pool = small.length >= 2 ? small : unlocked;
  if (!homes.length || !pool.length) return 0;
  const h = homes[Math.floor(rnd() * homes.length)], c = pool[Math.floor(rnd() * pool.length)];
  const tip = [1.25, 1.4, 1.5, 1.6, 1.8][Math.floor(rnd() * 5)];
  s.townOffers.push({ key: c.key, house: h.id, tip, window: Math.round((c.t * 1.6 + 75) * 1000), until: now + (100 + rnd() * 60) * 1000, why: TOWN_ASKS[Math.floor(rnd() * TOWN_ASKS.length)] });
  s.townNext = now + (20 + rnd() * 25) * 1000;
  return 1;
}
export function acceptTown(s, i, now = Date.now(), bay = -1) {
  const t = s.townOffers[i];
  if (!t || t.until <= now) return null;
  const o = accept(s, t.key, false, now, bay, t.tip);
  if (!o) return null;
  o.town = t.house; o.due = now + t.window;
  s.townOffers.splice(i, 1);
  s.townNext = Math.max(s.townNext || 0, now + 15000);
  return o;
}
// Send a finished town box out in a free van. The van pays on arrival and returns to the depot.
export function dispatch(s, id, now = Date.now()) {
  const i = s.orders.findIndex(o => o.id === id && o.status === 'Ready' && o.town);
  if (i < 0 || vansFree(s) <= 0) return null;
  const o = s.orders[i], h = houseById(o.town);
  if (s.carrying === id) s.carrying = null;
  const used = new Set(s.deliveries.map(d => d.van));
  let van = 0; while (used.has(van)) van++;
  const trip = Math.round(vanTrip(h) / (1 + 0.15 * perk(s, 'express')) * (sci(s, 'drones') ? 0.65 : 1));
  s.orders.splice(i, 1);
  const d = { ...o, status: 'Out', van, leave: now, arrive: now + trip, back: now + 2 * trip, paid: false };
  s.deliveries.push(d);
  log(s, `Van ${van + 1} left for ${h.addr}.`);
  return d;
}
// Favours: a neighbour asks for one print and pays a premium when you hand it over in person.
export function acceptFavour(s, name, now = Date.now(), bay = -1) {
  const f = s.npcFav[name];
  if (!f || f.taken) return null;
  const o = accept(s, f.key, false, now, bay, f.mult);
  if (!o) return null;
  o.npc = name; f.taken = true;
  return o;
}
export function npcDrop(s, name, now = Date.now()) {
  const i = s.orders.findIndex(o => o.id === s.carrying && o.npc === name && o.status === 'Ready');
  if (i < 0) return null;
  const o = s.orders[i];
  s.carrying = null; s.orders.splice(i, 1);
  delete s.npcFav[name];
  s.favDone = (s.favDone || 0) + 1;
  return settle(s, o, now, true);
}
// Give the box you are carrying to a neighbour as a present (no payout).
export function giveBox(s, now = Date.now()) {
  const i = s.orders.findIndex(o => o.id === s.carrying && o.status === 'Ready' && !o.town && !o.npc && !o.grp);
  if (i < 0) return null;
  const [o] = s.orders.splice(i, 1);
  s.carrying = null;
  return o;
}
// Hand delivery: walk the box you are carrying to the right front door for +25%.
export function doorDrop(s, house, now = Date.now()) {
  const o = s.orders.find(o => o.id === s.carrying && o.town === house);
  return o ? ship(s, o.id, now, true, true) : null;
}

export function save(storage, s) {
  try { storage.setItem(SAVE_KEY, JSON.stringify(s)); return true; } catch { return false; }
}

export function log(s, line) { s.log.unshift(line); s.log.length = Math.min(s.log.length, 20); }

export const idleBay = s => s.machines.findIndex(m => !m.job);
export const canAfford = (s, c) => stock(s, filOf(c)) >= gramsFor(s, c);
export const CLERK_DELAY = 4000;
export const jobDuration = (s, c, m) => Math.ceil((c.t * 1000) / PRINTERS[m.type].speed / lvlSpeed(m.lvl) / s.boost / (twist(s).speed || 1) / (sci(s, 'overtime') ? 1.1 : 1));

export function startJob(s, id, now = Date.now(), bay = idleBay(s)) {
  const o = s.orders.find(x => x.id === id);
  const m = s.machines[bay];
  if (!o || !m || m.job || o.status !== 'Queued') return false;
  const c = product(o);
  if (!canAfford(s, c)) return false;
  const dur = Math.ceil(jobDuration(s, c, m) / (dailyOn(s, now) && s.daily.run.mod === 'speed' ? 1.25 : 1));
  addStock(s, filOf(c), -gramsFor(s, c));
  o.status = 'Printing';
  o.bay = bay;
  m.job = { id, startAt: now, endAt: now + dur };
  m.last = o.key;
  // Express customers expect the box shortly after the printer would normally finish.
  if (o.rush) o.deadline = now + dur + 12000;
  log(s, `${PRINTERS[m.type].name} started ${c.name.toLowerCase()}.`);
  return true;
}

export function accept(s, key, rush = false, now = Date.now(), bay = -1, mult = 1, crit = false) {
  const c = contract(key);
  if (!c || designLock(s, c) || s.orders.length >= maxOrders(s)) return null;
  const o = { id: s.nextId++, key, status: 'Queued', rush, deadline: 0, tune: '', bay: -1, mult, readyAt: 0, crit: !!crit, combo: 0 };
  s.orders.push(o);
  const target = s.machines[bay] && !s.machines[bay].job ? bay : idleBay(s);
  if (!startJob(s, o.id, now, target)) log(s, `Queued ${c.name.toLowerCase()}.`);
  return o;
}

export function cancel(s, id) {
  const i = s.orders.findIndex(o => o.id === id && o.status === 'Queued' && !o.grp);
  if (i < 0) return false;
  const [o] = s.orders.splice(i, 1);
  if (o.npc && s.npcFav[o.npc]) s.npcFav[o.npc].taken = false;
  return true;
}

export function tick(s, now = Date.now()) {
  // Power cuts and jams pause jobs: push their finish time back by the paused span.
  const last = s.lastTick && s.lastTick <= now ? s.lastTick : now;
  for (const m of s.machines) {
    const until = Math.max(s.power || 0, m.jam || 0);
    if (m.job && until > last) { const d = Math.min(now, until) - last; m.job.startAt += d; m.job.endAt += d; }
    if (m.jam && m.jam <= now) m.jam = 0;
  }
  if (s.power && s.power <= now) s.power = 0;
  if (s.festival && s.festival.until <= now) s.festival = null;
  s.lastTick = now;
  const ready = [];
  for (const m of s.machines) {
    if (!m.job || m.job.endAt > now) continue;
    const o = s.orders.find(o => o.id === m.job.id);
    if (o) { o.status = 'Ready'; o.readyAt = m.job.endAt; ready.push(o); }
    m.job = null;
  }
  // Delivery vans: pay when the van reaches the door, free the van when it is back at the depot.
  const delivered = [], dispatched = [];
  for (const d of (s.deliveries || []).slice()) {
    if (!d.paid && d.arrive <= now) { const r = settle(s, d, d.arrive, false); d.paid = true; d.pay = r.total; r.van = d.van; delivered.push(r); }
    if (d.back <= now) s.deliveries.splice(s.deliveries.indexOf(d), 1);
  }
  // Shipping clerk: ships ordinary boxes; town boxes go out in the next free van.
  const shipped = [], stocked = [];
  if (s.clerk) {
    for (const o of s.orders.slice()) {
      if (o.status === 'Ready' && !o.npc && s.carrying !== o.id && now - (o.readyAt || now) >= clerkDelay(s)) {
        if (o.town) { const d = vansFree(s) > 0 && dispatch(s, o.id, now); if (d) dispatched.push(d); continue; }
        if (s.dome?.auto && !o.grp && storeOpen(s)) { const st = stockStore(s, o.id, now); if (st && !st.full) { stocked.push(st); continue; } }
        const r = ship(s, o.id, now, false);
        if (r) { r.auto = true; shipped.push(r); }
      }
    }
  }
  // Supply contract: keeps every filament type you are using above 1,500 g (PLA always).
  let bought = 0;
  if (s.supply) {
    const used = filamentsInUse(s);
    for (const f of FIL_KEYS) {
      if (s.supplyOff?.[f] || (f !== 'pla' && !used.has(f))) continue;
      const k = bulkKey(f), cost = costOf(s, k);
      let n = 0;
      while (stock(s, f) < 1500 && s.cash >= cost && n < 4) { s.cash -= cost; addStock(s, f, SUPPLIES[k].grams); n++; }
      if (n) { bought += n; log(s, `Supply contract delivered ${n * 5} kg of ${FILAMENTS[f].name}.`); }
    }
  }
  // Assembly deadlines: very late assemblies are cancelled.
  const expired = expireGroups(s, now);
  // Safety net: never leave a shop with no filament, no money and nothing in the pipeline.
  const minG = Math.min(...CONTRACTS.filter(c => filOf(c) === 'pla').map(c => gramsFor(s, c)));
  let rescued = false;
  if (s.material < minG && s.cash < costOf(s, 'spool') && !s.machines.some(m => m.job) && !s.orders.some(o => o.status === 'Ready') && s.carrying === null) {
    s.material += SUPPLIES.spool.grams; rescued = true;
    log(s, 'Your filament supplier fronted you a free spool.');
  }
  // Auto-tuner (research): untuned prints lock in a "good" tune halfway through.
  if (sci(s, 'autotune')) for (const m of s.machines) {
    if (!m.job || now < (m.job.startAt + m.job.endAt) / 2) continue;
    const o = s.orders.find(o => o.id === m.job.id);
    if (o && !o.tune) { o.tune = 'good'; o.auto = true; }
  }
  // Assistants: each keeps up to 4 bays busy.
  let started = 0;
  const covered = Math.min(s.machines.length, s.staff * 4);
  for (let b = 0; b < covered; b++) {
    const m = s.machines[b];
    if (m.job) continue;
    const q = s.orders.find(o => o.status === 'Queued' && canAfford(s, product(o)));
    if (q) { if (startJob(s, q.id, now, b)) started++; continue; }
    // A bay with no history (just installed) gets the best-paying design the shop can afford.
    if (s.orders.length < maxOrders(s) && !s.orders.some(o => o.bay === b && o.status === 'Ready')) {
      const c = sci(s, 'smartq') || !m.last ? bestDesign(s) || contract(m.last) : contract(m.last);
      if (c && !c.part && !designLock(s, c) && canAfford(s, c)) {
        const o = accept(s, c.key, false, now, b);
        if (o?.status === 'Printing') started++;
        else if (o) cancel(s, o.id);
      }
    }
  }
  return { ready, started, shipped, stocked, bought, rescued, expired, delivered, dispatched };
}

export const progress = (job, now = Date.now()) =>
  job ? Math.min(1, Math.max(0, (now - job.startAt) / (job.endAt - job.startAt))) : 0;

// value is the marker position in 0..1. Green zone is the centre.
export const TUNE_PERFECT = [0.45, 0.57];
export const TUNE_GOOD = [0.33, 0.69];
// Steady-hands perk widens both bands around the centre.
export function tuneBands(s) {
  const w = 1 + 0.1 * perk(s, 'hands'), c = 0.51;
  return { perfect: [c - 0.06 * w, c + 0.06 * w], good: [c - 0.18 * w, c + 0.18 * w] };
}
export const COMBO_STEP = 0.03, COMBO_MAX = 0.3;
export function tune(s, id, value, now = Date.now()) {
  const o = s.orders.find(o => o.id === id);
  const job = s.machines.find(m => m.job?.id === id)?.job;
  if (!o || !job || o.status !== 'Printing' || o.tune || job.endAt <= now) return null;
  const B = tuneBands(s);
  const band = value >= B.perfect[0] && value <= B.perfect[1] ? 'perfect'
    : value >= B.good[0] && value <= B.good[1] ? 'good' : 'miss';
  o.tune = band;
  // Perfect tunes in a row build a combo; a miss breaks it.
  if (band === 'perfect') s.combo = (s.combo || 0) + 1; else if (band === 'miss') s.combo = 0;
  s.bestCombo = Math.max(s.bestCombo || 0, s.combo || 0);
  o.combo = band === 'miss' ? 0 : s.combo || 0;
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

export const WEATHER_TIP = 0.2, WET_WEATHER = ['rain', 'drizzle', 'snow', 'flurries'];
export function payout(s, o, now = Date.now(), byHand = false) {
  const c = product(o);
  const fest = festivalOn(s, o.key, now);
  const run = dailyOn(s, now) ? s.daily.run : null;
  const daily = run && run.feat.includes(o.key) ? (run.mod === 'triple' ? 3 : 2) : 1;
  const base = Math.round(c.pay * (o.mult || 1) * (fest ? FESTIVAL_MULT : 1) * daily);
  const tuned = o.tune === 'perfect' || o.tune === 'good';
  const tuneBonus = Math.round(base * (o.tune === 'perfect' ? 0.2 : o.tune === 'good' ? 0.1 : 0) * (run && run.mod === 'tune' ? 2 : 1));
  const comboBonus = tuned ? Math.round(base * Math.min(COMBO_MAX, COMBO_STEP * (o.combo || 0))) : 0;
  // Critical jobs pay +60% when tuned and lose 40% when they aren't.
  const critBonus = o.crit ? Math.round(base * (tuned ? 0.6 : -0.4)) : 0;
  const rushBonus = o.rush && o.deadline && now <= o.deadline ? Math.round(base * RUSH_BONUS) : 0;
  const handBonus = byHand ? Math.round(base * (o.town ? DOOR_BONUS : HAND_BONUS)) : 0;
  const onTime = !!(o.town && o.due && now <= o.due);
  const townBonus = onTime ? Math.round(base * ON_TIME) : 0;
  // Walking a box to a front door in rain or snow earns a bigger tip (s.weather is set by the 3D view, never saved).
  const wxBonus = byHand && o.town && WET_WEATHER.includes(s.weather) ? Math.round(base * WEATHER_TIP) : 0;
  const sub = base + tuneBonus + comboBonus + critBonus + rushBonus + handBonus + townBonus + wxBonus;
  const starBonus = Math.round(sub * (payMult(s) - 1));
  return { base, tuneBonus, comboBonus, critBonus, rushBonus, handBonus, townBonus, wxBonus, onTime, starBonus, fest, daily: daily > 1 ? daily : 0, hot: (o.mult || 1) > 1 && !o.town && !o.npc, total: sub + starBonus };
}

export function pickUp(s, id) {
  if (s.carrying !== null) return false;
  if (!s.orders.some(o => o.id === id && o.status === 'Ready')) return false;
  s.carrying = id;
  return true;
}

// Town boxes can't go on the belt: they leave in a van (dispatch) or by hand at the front door (door = true).
export function ship(s, id, now = Date.now(), byHand = false, door = false) {
  const i = s.orders.findIndex(o => o.id === id && o.status === 'Ready');
  if (i < 0) return null;
  const o = s.orders[i];
  if (o.grp) return shipPart(s, i, now);
  if (o.npc || !!o.town !== door) return null;
  const hand = byHand && s.carrying === id;
  if (hand && !o.town) s.handShips = (s.handShips || 0) + 1;
  if (s.carrying === id) s.carrying = null;
  s.orders.splice(i, 1);
  return settle(s, o, now, hand);
}
// Put a finished box on the Woogz Store shelves instead of shipping it: the pieces sell one by one at a markup.
// XP, research and collection credit are earned now; the cash arrives as shoppers buy.
export function stockStore(s, id, now = Date.now()) {
  const i = s.orders.findIndex(o => o.id === id && o.status === 'Ready');
  if (i < 0 || !storeOpen(s)) return null;
  const o = s.orders[i], c = product(o), d = s.dome;
  if (o.town || o.npc || o.grp || !c) return null;
  if (storeCount(d) + c.qty > storeCap(d)) return { full: true };
  const pay = payout(s, o, now, false);
  const price = Math.max(1, (pay.total / c.qty) * MARKUP);
  if (s.carrying === id) s.carrying = null;
  s.orders.splice(i, 1);
  const line = d.stock.find(l => l.key === o.key && Math.abs(l.price - price) < 0.5);
  if (line) line.n += c.qty; else d.stock.push({ key: o.key, name: c.name, hue: c.hue, n: c.qty, price });
  if (!d.last) d.last = now;
  const xp = Math.round(xpOf(c) * xpMult(s)), before = level(s);
  s.xp += xp; s.completed++;
  s.collection[o.key] = (s.collection[o.key] || 0) + 1;
  if (labOpen(s)) { const rp = rpFor(c); s.lab.rp += rp; s.lab.total += rp; }
  log(s, `${c.name} stocked in the Woogz Store · ${c.qty} pieces at ${money(price)}`);
  return { order: o, pieces: c.qty, price, value: Math.round(price * c.qty), xp, levelUp: level(s) > before ? level(s) : 0 };
}
// Pay for a finished box that has left the shop (belt, clerk, van or front door).
function settle(s, o, now, hand) {
  const c = product(o);
  const pay = payout(s, o, now, hand);
  if (o.town) { s.delivered = (s.delivered || 0) + 1; if (pay.onTime) s.onTime = (s.onTime || 0) + 1; if (hand) s.doorDrops = (s.doorDrops || 0) + 1; }
  const xp = Math.round((xpOf(c) + (pay.rushBonus ? 10 : 0)) * xpMult(s));
  const before = level(s);
  s.cash += pay.total;
  s.revenue += pay.total;
  s.runRevenue = (s.runRevenue || 0) + pay.total;
  if (pay.hot) s.hotShipped = (s.hotShipped || 0) + 1;
  s.xp += xp;
  s.completed++;
  s.collection[o.key] = (s.collection[o.key] || 0) + 1;
  if (labOpen(s) && !o.grp) { const rp = rpFor(c); s.lab.rp += rp; s.lab.total += rp; }
  if (pay.rushBonus) s.rushes++;
  if (o.crit && pay.critBonus > 0) s.critShipped = (s.critShipped || 0) + 1;
  if (pay.fest) s.festShipped = (s.festShipped || 0) + 1;
  if (dailyOn(s, now)) s.daily.run.score += pay.total;
  log(s, o.town ? `${c.name} delivered to ${houseById(o.town)?.addr} · ${money(pay.total)}` : `${c.name} shipped · ${money(pay.total)} · +${xp} XP`);
  return { ...pay, xp, order: o, levelUp: level(s) > before ? level(s) : 0 };
}

// Smart queue: the unlocked design that earns the most per second of print time and can be afforded now.
export function bestDesign(s) {
  let best = null, score = 0;
  for (const c of CONTRACTS) {
    if (c.part || designLock(s, c) || !canAfford(s, c)) continue;
    const v = c.pay / c.t;
    if (v > score) { score = v; best = c; }
  }
  return best;
}
export function blocker(s, key) {
  const item = PRINTERS[key] || SUPPLIES[key] || UPGRADES[key];
  if (!item) return 'Unavailable';
  if (key === 'forge' && !sci(s, 'forge')) return 'Research at the Skyport';
  if ((key === 'cf' || key === 'cfBulk') && !sci(s, 'carbon')) return 'Research at the Skyport';
  if (PRINTERS[key] && s.machines.length >= capacity(s)) return !s.expanded ? 'Need annex' : !s.loft ? 'Need the Loft' : 'All bays full';
  if (key === 'staff' && s.staff >= maxStaff(s)) return s.loft ? 'Crew full' : 'Crew full · Loft adds 2';
  if (key === 'loft' && s.loft) return 'Installed';
  if (key === 'loft' && !s.expanded) return 'Needs the annex';
  if (key === 'loft' && level(s) < LOFT_LEVEL) return 'Level ' + LOFT_LEVEL;
  if (key === 'delivery' && s.delivery) return 'Installed';
  if (key === 'delivery' && level(s) < DELIVERY_LEVEL) return 'Level ' + DELIVERY_LEVEL;
  if (key === 'van' && !s.delivery) return 'Needs the delivery van';
  if (key === 'van' && s.vans >= MAX_VANS) return 'Fleet full';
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
  else if (SUPPLIES[key]) addStock(s, item.fil || 'pla', item.grams);
  else if (key === 'staff') s.staff++;
  else if (key === 'boost') s.boost = BOOST;
  else if (key === 'expand') s.expanded = 1;
  else if (key === 'loft') s.loft = 1;
  else if (key === 'clerk') s.clerk = 1;
  else if (key === 'supply') s.supply = 1;
  else if (key === 'delivery') { s.delivery = 1; s.vans = Math.max(1, s.vans || 0); s.townNext = 0; }
  else if (key === 'van') s.vans = Math.min(MAX_VANS, (s.vans || 1) + 1);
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
export function franchise(s, pick = null) {
  const gained = starsAvailable(s);
  if ((s.runRevenue || 0) < FRANCHISE_MIN || gained < 1) return 0;
  const keep = {
    district: s.district, collection: s.collection, claimed: s.claimed, revenue: s.revenue, completed: s.completed,
    tunes: s.tunes, rushes: s.rushes, hotShipped: s.hotShipped, sound: s.sound, volume: s.volume, music: s.music, quality: s.quality, autoTier: s.autoTier,
    perks: s.perks, ach: s.ach, lab: s.lab, dome: s.dome, bestCombo: s.bestCombo, critShipped: s.critShipped, jamsFixed: s.jamsFixed, festShipped: s.festShipped, fastBreaker: s.fastBreaker,
    style: s.style, guideOn: s.guideOn, reduceMotion: s.reduceMotion, cbMode: s.cbMode, daily: { ...s.daily, run: null }, supplyOff: s.supplyOff,
    seen: s.seen, cutscenes: s.cutscenes, footsteps: s.footsteps, advent: s.advent, friends: s.friends, gifts: s.gifts, handShips: s.handShips, npcMem: s.npcMem, npcFav: s.npcFav, favDone: s.favDone, best: s.best,
    delivered: s.delivered, doorDrops: s.doorDrops, onTime: s.onTime, eggs: s.eggs, eggData: s.eggData,
    asmOnTime: s.asmOnTime, asmLate: s.asmLate,
    stars: (s.stars || 0) + gained, franchises: (s.franchises || 0) + 1, nextId: s.nextId,
  };
  const f = fresh();
  for (const k of Object.keys(s)) delete s[k];
  Object.assign(s, f, keep);
  s.twist = TWISTS[pick] ? pick : null;
  const tw = twist(s);
  s.cash = Math.round((500 + 500 * s.stars + 5000 * perk(s, 'investor')) * (tw.cash || 1));
  s.rep = tw.rep || 0;
  s.runRevenue = 0;
  // Momentum: every two brand stars (rounded up) opens the new shop with another printer installed (up to 4 in all).
  const extra = Math.min(3, Math.ceil(s.stars / 2));
  for (let i = 0; i < extra; i++) s.machines.push({ type: 'a1', job: null, lvl: 1, last: null, jam: 0 });
  s.material += 1000 * extra;
  log(s, `Opened franchise #${s.franchises + 1} with ${s.stars} brand stars${tw.name ? ' · ' + tw.name : ''}.`);
  return gained;
}

// Two or three twists to choose from when franchising.
export function twistChoices(rnd = Math.random, n = 3) {
  const keys = Object.keys(TWISTS);
  for (let i = keys.length - 1; i > 0; i--) { const j = Math.floor(rnd() * (i + 1)); [keys[i], keys[j]] = [keys[j], keys[i]]; }
  return keys.slice(0, n);
}

// ---------- assemblies ----------
const asmGrace = g => g.limit * 1000;   // after the deadline, the customer waits one more full window
// Pay grows a little with rating (+6% per star) and level (+4% per level above 4, up to +25%).
export const asmPay = (s, kind) => r10(ASSEMBLIES[kind].pay * (1 + 0.06 * Math.floor(s.rep || 0)) * (1 + Math.min(0.25, 0.04 * Math.max(0, level(s) - ASM_MIN_LEVEL))) * (twist(s).asmPay || 1));
export const asmLimit = (s, kind) => Math.round(ASSEMBLIES[kind].limit * (twist(s).asmTime || 1));
export const asmKinds = s => Object.keys(ASSEMBLIES).filter(k => level(s) >= ASSEMBLIES[k].lvl && Math.floor(s.rep || 0) >= ASSEMBLIES[k].rep);
export function refreshAssembly(s, now = Date.now(), rnd = Math.random) {
  if (level(s) < ASM_MIN_LEVEL) return 0;
  const kinds = asmKinds(s);
  // Offers above the current rating (it dropped) are withdrawn.
  s.asmOffers = s.asmOffers.filter(o => kinds.includes(o.kind));
  let added = 0;
  while (s.asmOffers.length < 2 && !(s.asmNext > now)) {
    // Prefer the best kind the rating allows; sometimes offer an easier one.
    const kind = kinds[Math.max(0, kinds.length - 1 - (rnd() < 0.35 ? 1 : 0))];
    s.asmOffers.push({ kind, id: s.nextId++ });
    added++;
    if (s.asmOffers.length === 1) continue;
    break;
  }
  return added;
}
export function asmBlocker(s, i) {
  const off = s.asmOffers[i];
  if (!off) return 'Gone';
  if (s.groups.length >= MAX_GROUPS) return 'Two assemblies already running';
  if (s.orders.length + ASSEMBLIES[off.kind].parts.length > maxOrders(s)) return 'Order board too full';
  return '';
}
export function acceptAssembly(s, i, now = Date.now(), rnd = Math.random) {
  if (asmBlocker(s, i)) return null;
  const off = s.asmOffers.splice(i, 1)[0], A = ASSEMBLIES[off.kind], limit = asmLimit(s, off.kind);
  const g = { gid: s.nextId++, kind: off.kind, pay: asmPay(s, off.kind), limit, due: now + limit * 1000, parts: A.parts.length, done: 0, tunes: 0 };
  s.groups.push(g);
  for (const key of A.parts) { const o = accept(s, key, false, now); if (o) o.grp = g.gid; }
  s.asmNext = now + (20 + rnd() * 20) * 1000;
  log(s, `Accepted ${A.name.toLowerCase()} · due in ${limit} s.`);
  return g;
}
function shipPart(s, i, now) {
  const o = s.orders[i], c = product(o), g = s.groups.find(g => g.gid === o.grp);
  if (s.carrying === o.id) s.carrying = null;
  s.orders.splice(i, 1);
  const before = level(s);
  const xp = Math.round(xpOf(c) * xpMult(s));
  s.xp += xp;
  if (o.tune === 'perfect') s.tunes++;
  if (!g) return { total: 0, xp, order: o, part: true, levelUp: level(s) > before ? level(s) : 0 };
  g.done++;
  g.tunes += o.tune === 'perfect' ? 1 : o.tune === 'good' ? 0.5 : 0;
  if (g.done < g.parts) { log(s, `${c.name} packed · ${g.done}/${g.parts} for the ${ASSEMBLIES[g.kind].name.toLowerCase()}`); return { total: 0, xp, order: o, part: true, group: g, levelUp: level(s) > before ? level(s) : 0 }; }
  // Every part is in: the customer pays, and the rating moves.
  const onTime = now <= g.due;
  const base = Math.round(g.pay * (onTime ? 1 : 0.5));
  const tuneBonus = Math.round(base * 0.05 * g.tunes);
  const sub = base + tuneBonus;
  const starBonus = Math.round(sub * (payMult(s) - 1));
  const total = sub + starBonus;
  s.rep = Math.min(5, Math.max(0, (s.rep || 0) + (onTime ? 0.5 : -1)));
  if (onTime) s.asmOnTime = (s.asmOnTime || 0) + 1; else s.asmLate = (s.asmLate || 0) + 1;
  s.cash += total; s.revenue += total; s.runRevenue = (s.runRevenue || 0) + total;
  s.completed++;
  if (dailyOn(s, now)) s.daily.run.score += total;
  s.groups = s.groups.filter(x => x !== g);
  log(s, `${ASSEMBLIES[g.kind].name} delivered ${onTime ? 'on time' : 'late'} · ${money(total)}`);
  return { base, tuneBonus, starBonus, total, xp, order: o, group: g, groupDone: true, onTime, rep: s.rep, levelUp: level(s) > before ? level(s) : 0 };
}
// Assemblies more than a full window late are cancelled: their parts are scrapped and the rating drops.
export function expireGroups(s, now = Date.now()) {
  const gone = s.groups.filter(g => now > g.due + asmGrace(g));
  for (const g of gone) {
    for (const m of s.machines) if (m.job && s.orders.some(o => o.id === m.job.id && o.grp === g.gid)) m.job = null;
    if (s.orders.some(o => o.id === s.carrying && o.grp === g.gid)) s.carrying = null;
    s.orders = s.orders.filter(o => o.grp !== g.gid);
    s.rep = Math.max(0, (s.rep || 0) - 1.5);
    s.asmLate = (s.asmLate || 0) + 1;
    log(s, `The ${ASSEMBLIES[g.kind].name.toLowerCase()} customer gave up. Rating dropped.`);
  }
  s.groups = s.groups.filter(g => !gone.includes(g));
  return gone;
}
// Filament types the shop is actively using (queued/printing orders, bay re-runs, assemblies).
export function filamentsInUse(s) {
  const out = new Set(['pla']);
  for (const o of s.orders) if (o.status !== 'Ready') out.add(filOf(product(o)));
  s.machines.forEach((m, b) => { if (b < (s.staff || 0) * 4 && m.last && contract(m.last)) out.add(filOf(contract(m.last))); });
  return out;
}

// ---------- daily rush: a three-minute sprint with the same picks for everyone that day ----------
export const DAILY_LEN = 180000;
export const DAILY_MODS = {
  double: { name: 'Double day', desc: 'Featured products pay ×2.' },
  triple: { name: 'Big order day', desc: 'Featured products pay ×3.' },
  tune:   { name: 'Precision day', desc: 'Featured products pay ×2 and tune bonuses are doubled.' },
  speed:  { name: 'Speed day', desc: 'Featured products pay ×2 and every job runs 25% faster.' },
};
export const dayKey = (now = Date.now()) => { const d = new Date(now); return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`; };
const seeded = str => { let h = 2166136261; for (const ch of str) h = Math.imul(h ^ ch.charCodeAt(0), 16777619); let x = h >>> 0 || 1; return () => ((x = Math.imul(x ^ (x >>> 15), 2246822519) ^ Math.imul(x ^ (x >>> 13), 3266489917)) >>> 0) / 4294967296; };
// The day's picks depend only on the date (and, for fairness, on which of the original seven products you can make).
export function dailyPlan(s, key = dayKey()) {
  const r = seeded('woogz-' + key);
  const order = ORIGINAL.map(c => c.key);
  for (let i = order.length - 1; i > 0; i--) { const j = Math.floor(r() * (i + 1)); [order[i], order[j]] = [order[j], order[i]]; }
  const mods = Object.keys(DAILY_MODS), mod = mods[Math.floor(r() * mods.length)];
  const ok = order.filter(k => !designLock(s, contract(k)));
  const feat = (ok.length >= 2 ? ok : ['keys', 'sign']).slice(0, 2);
  return { key, feat, mod };
}
export const dailyOn = (s, now = Date.now()) => !!(s.daily && s.daily.run && s.daily.run.until > now);
export function startDaily(s, now = Date.now()) {
  if (dailyOn(s, now) || s.daily.run) return null;
  const p = dailyPlan(s, dayKey(now));
  s.daily.run = { key: p.key, feat: p.feat, mod: p.mod, start: now, until: now + DAILY_LEN, score: 0 };
  log(s, `Daily rush started: ${p.feat.map(k => contract(k).name.toLowerCase()).join(' and ')} pay extra for 3 minutes.`);
  return s.daily.run;
}
// Call once the run's time is up. Returns the result (with a streak bonus on the first run of the day).
export function finishDaily(s, now = Date.now()) {
  const d = s.daily, run = d.run;
  if (!run || run.until > now) return null;
  d.run = null; d.runs++;
  const yesterday = dayKey(new Date(run.key + 'T12:00:00').getTime() - 86400e3);
  const first = d.lastKey !== run.key;
  if (first) { d.streak = d.lastKey === yesterday ? d.streak + 1 : 1; d.lastKey = run.key; }
  const bonus = first ? r10(run.score * 0.1 * Math.min(5, d.streak)) : 0;
  const prevBest = d.key === run.key ? d.best : 0;
  if (d.key !== run.key) { d.key = run.key; d.best = 0; }
  d.best = Math.max(d.best, run.score);
  d.top = Math.max(d.top || 0, run.score);
  s.cash += bonus;
  return { score: run.score, best: d.best, newBest: run.score > prevBest, streak: d.streak, bonus, first, feat: run.feat, mod: run.mod };
}

// ---------- shop events: power cuts, printer jams, festivals ----------
export const EVENT_MIN_LEVEL = 3;
// Called about once a second while the game is open. Returns the new event or null.
export function rollEvent(s, now = Date.now(), rnd = Math.random) {
  if (level(s) < EVENT_MIN_LEVEL) return null;
  if (!s.eventNext) { s.eventNext = now + (90 + rnd() * 90) * 1000; return null; }
  if (now < s.eventNext || s.power > now || festivalOn(s, null, now) || s.machines.some(m => m.jam > now)) return null;
  const printing = s.machines.map((m, i) => (m.job ? i : -1)).filter(i => i >= 0);
  // Events only land on a shop that is actually running; otherwise try again shortly.
  if (!printing.length) { s.eventNext = now + 20000; return null; }
  const tw = twist(s);
  s.eventNext = now + (150 + rnd() * 180) * 1000 * (tw.events || 1);
  const r = rnd();
  if (r < (tw.power || 0.3) && printing.length >= 2) {
    s.power = now + 25000;
    log(s, 'Power cut! Printers paused until the breaker is reset.');
    return { type: 'power', until: s.power };
  }
  if (r < 0.65 && printing.length) {
    const bay = printing[Math.floor(rnd() * printing.length)];
    if (sci(s, 'jamguard') && rnd() < 0.5) return null;
    s.machines[bay].jam = now + (s.staff ? 35000 : 60000) / (sci(s, 'jamguard') ? 2 : 1);
    log(s, `Bay ${bay + 1} jammed.`);
    return { type: 'jam', bay, until: s.machines[bay].jam };
  }
  // Festivals feature something the shop can make now (preferring what it already makes).
  const pool = CONTRACTS.filter(c => !designLock(s, c));
  const known = pool.filter(c => s.machines.some(m => m.last === c.key) || s.collection[c.key] > 0);
  const from = known.length && rnd() < 0.7 ? known : pool;
  const c = from[Math.floor(rnd() * from.length)];
  s.festival = { key: c.key, until: now + 240000 * (sci(s, 'uplink') ? 2 : 1) };
  log(s, `City festival: ${c.name.toLowerCase()} pay ×${FESTIVAL_MULT} for 4 minutes.`);
  return { type: 'festival', key: c.key, until: s.festival.until };
}
export function fixPower(s, now = Date.now(), since = 0) {
  if (!(s.power > now)) return false;
  tick(s, now);
  s.power = 0;
  if (since && now - since < 5000) s.fastBreaker = (s.fastBreaker || 0) + 1;
  return true;
}
export function fixJam(s, bay, now = Date.now()) {
  const m = s.machines[bay];
  if (!m || !(m.jam > now)) return false;
  tick(s, now);
  m.jam = 0;
  s.jamsFixed = (s.jamsFixed || 0) + 1;
  return true;
}

// ---------- achievements: a permanent log with unlock dates ----------
export const ACHIEVEMENTS = [
  { id: 'first', icon: '📦', name: 'Open for business', desc: 'Ship your first order', test: s => s.completed >= 1 },
  { id: 'hundred', icon: '💯', name: 'Century', desc: 'Ship 100 orders', test: s => s.completed >= 100 },
  { id: 'thousand', icon: '🏭', name: 'Mass production', desc: 'Ship 1,000 orders', test: s => s.completed >= 1000 },
  { id: 'combo5', icon: '🎯', name: 'In the zone', desc: 'Reach a ×5 tune combo', test: s => (s.bestCombo || 0) >= 5 },
  { id: 'combo10', icon: '🔥', name: 'Unshakeable', desc: 'Reach a ×10 tune combo', test: s => (s.bestCombo || 0) >= 10 },
  { id: 'crit', icon: '⚠️', name: 'Under pressure', desc: 'Ship 10 tuned critical jobs', test: s => (s.critShipped || 0) >= 10 },
  { id: 'rev100k', icon: '💵', name: 'Six figures', desc: 'Earn $100,000 in total', test: s => s.revenue >= 1e5 },
  { id: 'rev1m', icon: '💰', name: 'Millionaire', desc: 'Earn $1,000,000 in total', test: s => s.revenue >= 1e6 },
  { id: 'rev10m', icon: '🏦', name: 'Pontiac mogul', desc: 'Earn $10,000,000 in total', test: s => s.revenue >= 1e7 },
  { id: 'full', icon: '🖨️', name: 'Full house', desc: 'Run 12 printers', test: s => s.machines.length >= 12 },
  { id: 'maxed', icon: '⬆️', name: 'Maxed out', desc: 'Get six printers to level 5', test: s => s.machines.filter(m => m.lvl >= MAX_LVL).length >= 6 },
  { id: 'franchise', icon: '⭐', name: 'Franchisee', desc: 'Open your first franchise', test: s => (s.franchises || 0) >= 1 },
  { id: 'stars10', icon: '🌟', name: 'Star brand', desc: 'Hold 10 brand stars', test: s => (s.stars || 0) >= 10 },
  { id: 'legacy', icon: '🏛️', name: 'Legacy', desc: 'Buy a legacy perk', test: s => Object.keys(s.perks || {}).length > 0 },
  { id: 'chief', icon: '🤖', name: 'Vault reclaimed', desc: 'Defeat Chief Pontiac.EXE', test: s => s.district.bossWon },
  { id: 'overclock', icon: '⚡', name: 'Overclocked', desc: 'Beat a boss on its hardest difficulty', test: s => s.district.hardWins > 0 },
  { id: 'serpent', icon: '🐍', name: 'Snake charmer', desc: 'Defeat the Spool Serpent', test: s => s.district.boss2Won },
  { id: 'streak3', icon: '🔗', name: 'Unbroken', desc: 'Win 3 hard boss fights in a row', test: s => s.district.streak >= 3 },
  { id: 'racer', icon: '🏁', name: 'Lightning reflexes', desc: 'Average under 230 ms at the Motor Works race', test: s => s.district.best.race > 0 && s.district.best.race < 230 },
  { id: 'merchant', icon: '🛍️', name: 'Market regular', desc: 'Run the pop-up stall 5 times', test: s => s.district.runs.stall >= 5 },
  { id: 'fixer', icon: '🔧', name: 'Jam buster', desc: 'Clear 5 printer jams', test: s => (s.jamsFixed || 0) >= 5 },
  { id: 'breaker', icon: '💡', name: 'Lights on', desc: 'Reset the breaker within 5 seconds', test: s => (s.fastBreaker || 0) >= 1 },
  { id: 'festival', icon: '🎪', name: 'Festival favourite', desc: 'Ship 10 festival orders', test: s => (s.festShipped || 0) >= 10 },
  { id: 'relics', icon: '🗝️', name: 'The 248 collection', desc: 'Find all four Easter eggs', test: s => s.district.relics.length >= 4 },
  { id: 'assembler', icon: '🏆', name: 'Assembly line', desc: 'Deliver 10 assemblies on time', test: s => (s.asmOnTime || 0) >= 10 },
  { id: 'fivestar', icon: '🌟', name: 'Five stars', desc: 'Reach a 5★ customer rating', test: s => (s.rep || 0) >= 5 },
  { id: 'materials', icon: '🧵', name: 'Material scientist', desc: 'Ship products in every filament type', test: s => FIL_KEYS.every(f => CONTRACTS.some(c => filOf(c) === f && s.collection[c.key] > 0)) },
  { id: 'kraken', icon: '🐙', name: 'Sea legs', desc: 'Defeat the Tidewater Kraken', test: s => s.district.boss3Won },
  { id: 'daily', icon: '📅', name: 'Regular', desc: 'Play the daily rush 5 days in a row', test: s => (s.daily?.streak || 0) >= 5 },
  { id: 'courier', icon: '🚐', name: 'Neighbourhood courier', desc: 'Deliver 25 orders to Oakwood', test: s => (s.delivered || 0) >= 25 },
  { id: 'doorstep', icon: '🚪', name: 'Doorstep service', desc: 'Hand-deliver 5 boxes to Oakwood front doors', test: s => (s.doorDrops || 0) >= 5 },
  { id: 'fleet', icon: '🚚', name: 'Fleet manager', desc: 'Run three delivery vans', test: s => (s.vans || 0) >= 3 },
  { id: 'twist', icon: '🎲', name: 'Twist of fate', desc: 'Open a franchise with a shop twist', test: s => !!s.twist },
  { id: 'eggs10', icon: '🥚', name: 'Egg hunter', desc: 'Find 10 hidden Easter eggs', test: s => (s.eggs?.length || 0) >= 10 },
  { id: 'eggs25', icon: '🐣', name: 'Egg detective', desc: 'Find 25 hidden Easter eggs', test: s => (s.eggs?.length || 0) >= 25 },
  { id: 'shutter', icon: '📸', name: 'Shutterbug', desc: 'Take 5 photos in photo mode', test: s => (s.eggData?.photos || 0) >= 5 },
  { id: 'snowmen', icon: '⛄', name: 'Snowman village', desc: 'Build 5 snowmen', test: s => (s.eggData?.snowmen || 0) >= 5 },
  { id: 'sniper', icon: '❄️', name: 'Snowball sniper', desc: 'Land 25 snowball hits on the neighbours', test: s => (s.eggData?.snowHits || 0) >= 25 },
  { id: 'hopper', icon: '🐇', name: 'Bunny hop', desc: 'Jump 100 times (Space)', test: s => (s.eggData?.jumps || 0) >= 100 },
  { id: 'director', icon: '🎬', name: 'Auteur', desc: 'Watch 10 cutscenes', test: s => (s.eggData?.scenes || 0) >= 10 },
  { id: 'fetchpro', icon: '🐕', name: 'Biscuit’s best friend', desc: 'Play fetch with Biscuit 10 times', test: s => (s.eggData?.fetches || 0) >= 10 },
  { id: 'advent', icon: '🗓️', name: 'Advent regular', desc: 'Open 12 advent calendar doors', test: s => (s.advent?.length || 0) >= 12 },
  { id: 'orbit', icon: '🛰️', name: 'Orbital', desc: 'Reach orbit on Launch Day', test: s => !!s.district.boss4Won },
  { id: 'maxq', icon: '☄️', name: 'Max Q', desc: 'Reach orbit on Max Q difficulty', test: s => (s.lab?.hardWins || 0) > 0 },
  { id: 'phd', icon: '🎓', name: 'Doctorate', desc: 'Finish every research project', test: s => (s.lab?.done.length || 0) >= RESEARCH.length },
  { id: 'foundry3', icon: '🔥', name: 'Forge row', desc: 'Run three Woogz Forge printers', test: s => s.machines.filter(m => m.type === 'forge').length >= 3 },
  { id: 'rp100', icon: '🔬', name: 'Lab rat', desc: 'Earn 100 research points', test: s => (s.lab?.total || 0) >= 100 },
  { id: 'retail', icon: '🛍️', name: 'Shopkeeper', desc: 'Sell 1,000 pieces in the Woogz Store', test: s => (s.dome?.sold || 0) >= 1000 },
  { id: 'mvp', icon: '🏆', name: 'MVP', desc: 'Earn MVP in the Halftime Show', test: s => !!s.district.boss5Won },
  { id: 'allstar', icon: '🌟', name: 'All-Star', desc: 'Earn MVP on All-Star difficulty', test: s => (s.dome?.allstar || 0) > 0 },
  { id: 'fullhouse', icon: '🏟️', name: 'Full house', desc: 'Max out every Woogz Store upgrade', test: s => !!s.dome && s.dome.up.shelf >= 4 && s.dome.up.sign >= 3 && s.dome.up.window >= 3 && s.dome.up.mascot >= 1 },
  { id: 'eggsall', icon: '🐉', name: 'Egg legend', desc: `Find all ${EGGS.length} hidden Easter eggs`, test: s => (s.eggs?.length || 0) >= EGGS.length },
];
export function checkAchievements(s, now = Date.now()) {
  const fresh = [];
  for (const a of ACHIEVEMENTS) if (!s.ach[a.id] && a.test(s)) { s.ach[a.id] = now; fresh.push(a); }
  return fresh;
}

// ---------- advent calendar: Dec 1–24, one door a day ----------
// Doors are keyed by year so next December starts fresh. Day 24 is the big one.
export const adventDay = (now = Date.now()) => { const d = new Date(now); return holidayOn(now) && d.getMonth() === 11 && d.getDate() <= 24 ? d.getDate() : 0; };
const adventKey = (day, now = Date.now()) => new Date(now).getFullYear() + '-' + day;
export const adventOpened = (s, day, now = Date.now()) => (s.advent || []).includes(adventKey(day, now));
export function adventGift(s, day) {
  const L = level(s), big = day === 24;
  if (big) return { cash: Math.round((400 + L * 160) * 5), g: 2000, xp: 60, label: 'The big one' };
  if (day % 3 === 0) return { cash: 0, g: 600 + L * 60, xp: 10, label: 'Filament spools' };
  if (day % 5 === 0) return { cash: Math.round(250 + L * 90), g: 0, xp: 30, label: 'Bonus XP and cash' };
  return { cash: Math.round(150 + L * 70), g: 0, xp: 8, label: 'Holiday tips' };
}
export function openAdvent(s, now = Date.now()) {
  const day = adventDay(now);
  if (!day || adventOpened(s, day, now)) return null;
  const g = adventGift(s, day);
  s.advent = [...(s.advent || []), adventKey(day, now)].slice(-40);
  s.cash += g.cash; s.revenue += g.cash; addStock(s, 'pla', g.g); s.xp += g.xp;
  log(s, `Advent door ${day}: ${g.label}.`);
  return { day, ...g };
}
