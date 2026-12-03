import * as M from './model.js';
import { FactoryFloor } from './world.js';
import { Sfx } from './audio.js';
import { art } from './art.js';
import * as D from './district.js';

const { CONTRACTS, PRINTERS, SUPPLIES, UPGRADES, MISSIONS, money, grams, level, contract, product } = M;
const $ = id => document.getElementById(id);
const esc = s => String(s).replace(/[&<>"]/g, ch => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' })[ch]);
const pad2 = n => String(n).padStart(2, '0');

let store; try { store = window.localStorage; store.getItem('x'); } catch { store = { getItem: () => null, setItem() {}, removeItem() {} }; }
const firstVisit = !store.getItem(M.SAVE_KEY);
const state = M.load(store);
if (!['auto', 'high', 'medium', 'low'].includes(state.quality)) state.quality = 'auto';
const ui = { tab: 'floor', sub: 'printers', bay: 0, express: false, featured: 'keys', panelHTML: '', ticketHTML: '', missionHTML: '', guideHTML: '', step: null };
const sfx = new Sfx();
sfx.enabled = state.sound; sfx.volume = state.volume; sfx.musicWanted = state.sound && state.music !== false;

const NPC_TIPS = [
  'Pontiac has always been a maker town. Good to see the Foundry humming again.',
  'Lock the nozzle tune in the bright green band: 40% off the time left and +20% pay.',
  'Hot orders pay up to double, but they vanish fast. Keep an eye on the Orders tab.',
  'Carry a box to the shipping belt yourself and the customer tips 10% extra.',
  'A shipping clerk ships your boxes even while you’re away. Worth every penny.',
  'Every printer can be upgraded to level 5. That’s twice the speed!',
  'The night shift is my favourite. The whole street glows.',
  'Once the shop earns enough, open a franchise. Those brand stars stack up!',
  'Express orders pay 30% more if you ship within 12 seconds of the print finishing.',
  'They say Chief Pontiac.EXE only listens to the Coil, Wave and Core relays.',
  'Production assistants re-run each bay’s last job, so set up your favourite contracts first.',
  'A supply contract keeps the filament rack stocked. No more empty spools at midnight.',
];
const NPC_RELIC = {
  spool: 'Word is the Foundry kept its very first spool… somewhere behind the filament rack.',
  tape: 'I lost my mixtape behind one of the striped market stalls. Finders keepers!',
  car: 'My kid dropped a tiny pace car by the back of the blue service lift.',
  token: 'There’s a violet conduit in the Signal Vault. Follow it to the very end.',
};

// ---------- helpers ----------
const unlocked = () => CONTRACTS.filter(c => !M.designLock(state, c));
const bayName = i => `Bay ${pad2(i + 1)}`;
const orderOnBay = i => {
  const m = state.machines[i];
  if (m?.job) return state.orders.find(o => o.id === m.job.id);
  return state.orders.find(o => o.bay === i && o.status === 'Ready' && state.carrying !== o.id) || null;
};
const secsLeft = job => Math.max(0, Math.ceil((job.endAt - Date.now()) / 1000));
const speedOf = m => PRINTERS[m.type].speed * M.lvlSpeed(m.lvl);
const isFirst = () => state.district.view === 'first' && !!fp;
const mmss = s => `${Math.floor(s / 60)}:${pad2(Math.max(0, s % 60))}`;

let dirty = true;
let resetting = false;
let saveTimer = 0;
function commit() { dirty = true; saveTimer = 0.3; }
function persist() {
  if (resetting) return;
  state.sound = sfx.enabled; state.volume = sfx.volume; state.lastSeen = Date.now();
  let ok = false; try { ok = M.save(store, state); } catch {}
  $('saveState').textContent = ok ? '💾 Saved on this device' : '⚠️ Could not save';
}

function toast(text, kind = '', ms = 2600) {
  const el = document.createElement('div');
  el.className = 'toast ' + kind; el.textContent = text;
  $('toasts').prepend(el);
  while ($('toasts').children.length > 4) $('toasts').lastChild.remove();
  setTimeout(() => { el.classList.add('out'); setTimeout(() => el.remove(), 300); }, ms);
}
function flash(id) { const el = $(id).closest('.vital'); el.classList.remove('flash'); void el.offsetWidth; el.classList.add('flash'); }

// ---------- juice: coins, confetti, banners ----------
function viewportCenter() { const r = document.querySelector('.viewport').getBoundingClientRect(); return [r.left + r.width / 2, r.top + r.height * 0.45]; }
function originOf(kind, bay) {
  if (isFirst()) {
    const pt = kind === 'bay' ? [FPB[bay][0], 1.6, FPB[bay][1]] : { belt: [8.9, 1.2, -18.4], desk: [4.3, 1.3, -17.7] }[kind];
    const sp = pt && fp.screenPos(...pt);
    if (sp) return sp;
  } else {
    const st = world.stations().find(s => s.kind === kind && (kind !== 'bay' || s.bay === bay));
    if (st) { const [x, y] = world.toScreen(st.x, st.y, 1); const r = $('world').getBoundingClientRect(); return [r.left + x, r.top + y]; }
  }
  return viewportCenter();
}
let coinSounds = 0;
function coins(n, from = viewportCenter()) {
  if (state.reduceMotion) { flash('cash'); sfx.coin(0); return; }
  const t = $('cash').closest('.vital').getBoundingClientRect();
  const tx = t.left + 22, ty = t.top + t.height / 2;
  for (let i = 0; i < n; i++) {
    const el = document.createElement('i'); el.className = 'coin';
    document.body.append(el);
    const sx = from[0] + (Math.random() - 0.5) * 70, sy = from[1] + (Math.random() - 0.5) * 40;
    const mx = (sx + tx) / 2 + (Math.random() - 0.5) * 160, my = Math.min(sy, ty) - 40 - Math.random() * 90;
    const a = el.animate([
      { transform: `translate(${sx}px,${sy}px) scale(.3)`, opacity: 0 },
      { transform: `translate(${sx}px,${sy - 34}px) scale(1.1)`, opacity: 1, offset: 0.18 },
      { transform: `translate(${mx}px,${my}px) scale(1)`, opacity: 1, offset: 0.55 },
      { transform: `translate(${tx}px,${ty}px) scale(.55)`, opacity: 0.9 },
    ], { duration: 820 + Math.random() * 260, delay: i * 55, easing: 'cubic-bezier(.45,0,.6,1)', fill: 'both' });
    a.onfinish = () => { el.remove(); if (coinSounds < 6) { coinSounds++; sfx.coin(i); setTimeout(() => coinSounds--, 120); } flash('cash'); };
  }
}
const fxc = $('fx'), fxx = fxc.getContext('2d');
let bits = [], fxClear = false;
const CONFETTI = ['#ffd166', '#5fe39a', '#ff9b54', '#79bdff', '#ed93c9', '#bc9cfc', '#ffffff'];
function confetti(x, y, n = 90, power = 1) {
  if (state.reduceMotion) return;
  for (let i = 0; i < n; i++) {
    const a = -Math.PI / 2 + (Math.random() - 0.5) * 2.2, v = (5 + Math.random() * 9) * power;
    bits.push({ x, y, vx: Math.cos(a) * v, vy: Math.sin(a) * v, r: Math.random() * 6, vr: (Math.random() - 0.5) * 14, w: 6 + Math.random() * 6, h: 3 + Math.random() * 4, c: CONFETTI[i % CONFETTI.length], life: 2.4 + Math.random() });
  }
}
function drawFx(dt) {
  if (!bits.length) { if (fxClear) { fxx.clearRect(0, 0, fxc.width, fxc.height); fxClear = false; } return; }
  const dpr = Math.min(2, devicePixelRatio || 1), W = innerWidth, H = innerHeight;
  if (fxc.width !== Math.round(W * dpr) || fxc.height !== Math.round(H * dpr)) { fxc.width = Math.round(W * dpr); fxc.height = Math.round(H * dpr); }
  fxx.setTransform(dpr, 0, 0, dpr, 0, 0);
  fxx.clearRect(0, 0, W, H);
  for (const b of bits) {
    b.life -= dt; b.vy += 22 * dt; b.vx *= 1 - 1.6 * dt; b.vy *= 1 - 0.9 * dt;
    b.x += b.vx * dt * 60; b.y += b.vy * dt * 60; b.r += b.vr * dt;
    fxx.save(); fxx.translate(b.x, b.y); fxx.rotate(b.r); fxx.scale(1, Math.cos(b.r * 1.7));
    fxx.globalAlpha = Math.min(1, b.life); fxx.fillStyle = b.c; fxx.fillRect(-b.w / 2, -b.h / 2, b.w, b.h); fxx.restore();
  }
  bits = bits.filter(b => b.life > 0 && b.y < H + 40);
  fxClear = true;
}
function banner(title, sub = '', kind = '') {
  const el = $('banner');
  el.className = 'banner ' + kind;
  el.innerHTML = `<b>${esc(title)}</b>${sub ? `<span>${esc(sub)}</span>` : ''}`;
  void el.offsetWidth; el.classList.add('show');
  clearTimeout(banner.t); banner.t = setTimeout(() => el.classList.remove('show'), 2600);
}
function celebrate(power = 1) { const [x, y] = viewportCenter(); confetti(x - 120, y, 60 * power, 1.1); confetti(x + 120, y, 60 * power, 1.1); }
function levelUp(lvl) {
  setTimeout(() => {
    sfx.level(); flash('level');
    const fresh = CONTRACTS.filter(c => c.lvl === lvl && !D.blueprintLock(state, c));
    banner(`Level ${lvl}`, M.rank(state) + (fresh.length ? ' · Unlocked ' + fresh.map(c => c.name.toLowerCase()).join(', ') : ''), 'gold');
    celebrate();
    if (isFirst()) fp.celebrate('level');
  }, 450);
}

// ---------- actions ----------
function startPrint(key, bay = ui.bay, rush = ui.express) {
  const c = contract(key);
  if (state.orders.length >= M.MAX_ORDERS) { sfx.error(); return toast('Order board is full (12 active).', 'warn'); }
  const o = M.accept(state, key, rush, Date.now(), bay, 1, rollCrit());
  if (!o) { sfx.error(); return toast('That contract is locked.', 'warn'); }
  afterAccept(o, c, rush);
}
// From level 3, about one manual order in eight is critical: tune it for +60%, or lose 40%.
const rollCrit = () => level(state) >= 3 && Math.random() < 0.12;
function afterAccept(o, c, rush) {
  if (o.crit) { sfx.alarm(); toast('⚠️ Critical job! Tune it for +60% pay — untuned it pays 40% less.', 'warn', 4200); }
  if (o.status === 'Printing') {
    sfx.start();
    ui.bay = o.bay;
    toast(`${bayName(o.bay)} started ${c.name.toLowerCase()}${rush ? ' · express' : ''}${o.mult > 1 ? ' · 🔥 ×' + o.mult : ''}.`);
  } else {
    sfx.click();
    toast(!M.canAfford(state, c) ? `Queued — need ${grams(M.gramsFor(state, c))} filament.` : 'Queued — waiting for a free bay.', 'gold');
  }
  commit();
}
function acceptHot(key) {
  const i = state.hot.findIndex(h => h.key === key);
  if (i < 0) { sfx.error(); return toast('That hot order just expired.', 'warn'); }
  if (state.orders.length >= M.MAX_ORDERS) { sfx.error(); return toast('Order board is full (12 active).', 'warn'); }
  const mult = state.hot[i].mult;
  const o = M.acceptHot(state, i, Date.now(), -1, rollCrit());
  if (!o) { sfx.error(); return toast('That hot order just expired.', 'warn'); }
  toast(`🔥 Hot order accepted · pays ×${mult}`, 'gold');
  afterAccept(o, contract(o.key), false);
}
function startQueued(id, bay) {
  if (M.startJob(state, id, Date.now(), bay)) { sfx.start(); ui.bay = bay; commit(); }
  else { sfx.error(); toast('Not enough filament for that job.', 'warn'); }
}
function shipOrder(id, byHand = false) {
  const r = M.ship(state, id, Date.now(), byHand);
  if (!r) return;
  sfx.cash();
  const from = originOf(byHand ? 'belt' : 'desk');
  coins(Math.min(14, 3 + Math.round(r.total / 140)), from);
  world.shipAnim();
  if (isFirst()) { if (byHand) fp.shipAnim(); else fp.celebrate('ship', 4.3, -17.4); }
  const p = state.player;
  const extras = [r.fest && '🎪 festival', r.hot && `🔥 ×${r.order.mult}`, r.tuneBonus && `tune +${money(r.tuneBonus)}`, r.comboBonus && `combo +${money(r.comboBonus)}`,
    r.critBonus && `critical ${r.critBonus > 0 ? '+' : '−'}${money(Math.abs(r.critBonus))}`, r.rushBonus && `express +${money(r.rushBonus)}`, r.handBonus && `hand +${money(r.handBonus)}`, r.starBonus && `⭐ +${money(r.starBonus)}`].filter(Boolean).join(' · ');
  world.burst(p.x, p.y, '#7cf0a6', '+' + money(r.total));
  toast(`${product(r.order).name} shipped · ${money(r.total)}${extras ? ' (' + extras + ')' : ''} · +${r.xp} XP`, 'good');
  if (r.levelUp) levelUp(r.levelUp);
  commit();
}
function pickUp(id) {
  if (state.carrying !== null) { sfx.error(); return toast('Your hands are full — drop the box at the shipping belt.', 'warn'); }
  if (M.pickUp(state, id)) { sfx.pickup(); toast('Box picked up. Carry it to the shipping belt for +10%.', 'gold'); commit(); }
}
function buy(key) {
  const b = M.blocker(state, key);
  if (b) { sfx.error(); return toast(b, 'warn'); }
  M.buy(state, key);
  sfx.buy(); flash('cash');
  const name = (PRINTERS[key] || SUPPLIES[key] || UPGRADES[key]).name;
  if (PRINTERS[key]) {
    ui.bay = state.machines.length - 1; toast(`${name} installed in ${bayName(ui.bay)}.`, 'good');
    const [x, y] = baySpot(ui.bay); world.burst(x, y, '#ffb05c');
    if (isFirst()) setTimeout(() => fp.celebrate('buy', FPB[ui.bay][0], FPB[ui.bay][1]), 50);
  } else if (SUPPLIES[key]) { flash('material'); toast(`${name} stocked · ${grams(state.material)} on hand.`, 'good'); }
  else toast(`${name} ready.${key === 'clerk' ? ' Boxes now ship themselves.' : key === 'supply' ? ' Filament restocks automatically.' : ''}`, 'good');
  commit();
}
function upgradeBay(i) {
  const b = M.upgradeBlocker(state, i);
  if (b) { sfx.error(); return toast(b === 'Max level' ? 'That printer is fully upgraded.' : `${b} for that upgrade.`, 'warn'); }
  M.upgradeMachine(state, i);
  const m = state.machines[i];
  sfx.upgrade(); flash('cash');
  toast(`⬆ ${bayName(i)} is now level ${m.lvl} · ${speedOf(m).toFixed(2)}× speed`, 'good');
  if (isFirst()) fp.celebrate('buy', FPB[i][0], FPB[i][1]); else { const [x, y] = baySpot(i); world.burst(x, y, '#5fe39a', 'LV ' + m.lvl); }
  commit();
}
function claim(id) {
  const prize = M.claim(state, id);
  if (!prize) return;
  const r = $('missionBar').getBoundingClientRect();
  sfx.cash(); coins(Math.min(12, 4 + Math.round(prize / 120)), r.width ? [r.left + 30, r.top + r.height / 2] : undefined);
  toast(`Objective complete · +${money(prize)}`, 'good');
  const [x, y] = viewportCenter(); confetti(x, y, 50, 0.8);
  commit();
}
function franchise(btn) {
  if (!btn.dataset.armed) { btn.dataset.armed = '1'; btn.textContent = 'Tap again to sell'; sfx.click(); return; }
  const gained = M.franchise(state);
  if (!gained) { sfx.error(); return toast('Not enough revenue to franchise yet.', 'warn'); }
  ui.bay = 0; ui.featured = 'keys'; ui.express = false;
  sfx.fanfare(); celebrate(2);
  banner(`Franchise #${state.franchises + 1} open`, `+${gained} brand star${gained > 1 ? 's' : ''} · every payout +${state.stars * 15}%`, 'gold');
  if (isFirst()) { fp.teleport('foundry'); fp.celebrate('level'); }
  commit();
}
function baySpot(i) { const st = world.stations().find(s => s.kind === 'bay' && s.bay === i); return st ? [st.x, st.y] : [5, 5]; }

// Station use from the floor (walk + E or tap)
function useStation(st) {
  if (!st) return;
  if (st.kind === 'bay') {
    ui.bay = st.bay; setTab('floor');
    const m = state.machines[st.bay];
    const ready = state.orders.find(o => o.bay === st.bay && o.status === 'Ready' && state.carrying !== o.id);
    if (ready) return pickUp(ready.id);
    if (m.jam > Date.now()) return openJam(st.bay);
    if (m.job && state.power > Date.now()) return openBreaker();
    if (m.job) { const o = state.orders.find(o => o.id === m.job.id); if (o && !o.tune) return openTune(o.id); return; }
    const queued = state.orders.find(o => o.status === 'Queued' && M.canAfford(state, product(o)));
    if (queued) return startQueued(queued.id, st.bay);
    return startPrint(ui.featured, st.bay, ui.express);
  }
  if (st.kind === 'belt') {
    if (state.carrying !== null) return shipOrder(state.carrying, true);
    sfx.click(); return toast('Carry a finished box here for a 10% hand-delivery bonus.');
  }
  if (st.kind === 'desk') {
    if (state.power > Date.now()) return openBreaker();
    setTab('floor');
    const ready = state.orders.find(o => o.status === 'Ready');
    if (ready) return shipOrder(ready.id);
    sfx.click(); return toast('Dispatch desk — pick a job and start printing.');
  }
  if (st.kind === 'pad') { setTab('build', 'printers'); sfx.click(); return; }
  if (st.kind === 'shelf') { setTab('build', 'supplies'); sfx.click(); return; }
  if (st.kind === 'annex') { setTab('build', 'upgrades'); sfx.click(); return toast('Buy the Foundry annex to open six more bays here.'); }
  if (st.kind === 'scan') {
    const r = D.scanBlueprint(state, st.id);
    if (!r) { sfx.click(); return toast('Blueprints already scanned here.'); }
    sfx.perfect(); toast(`📐 ${r.title} unlocked: ${r.detail}`, 'good', 4200);
    banner('Blueprints scanned', r.detail);
    if (D.canDuel(state)) setTimeout(() => toast('Both relays are online — the Signal Vault is open.', 'gold', 4000), 900);
    setTab('orders'); return commit();
  }
  if (st.kind === 'relic') {
    const r = D.findRelic(state, st.id);
    if (!r) return;
    const rel = D.RELICS.find(x => x.id === st.id);
    sfx.fanfare(); coins(8, originOf('relic')); fp?.celebrate('relic', rel.x, rel.z);
    banner('⭐ ' + r.title, r.detail, 'gold');
    toast(`⭐ Found ${r.title} · ${r.detail}`, 'good', 4000); return commit();
  }
  if (st.kind === 'boss') return openBoss();
  if (st.kind === 'serpent') return openSerpent();
  if (st.kind === 'race') return openRace();
  if (st.kind === 'stall') return openStall();
  if (st.kind === 'npc') {
    fp?.talk(st.id); sfx.chat();
    const left = D.RELICS.filter(r => !state.district.relics.includes(r.id));
    const line = left.length && Math.random() < 0.4 ? NPC_RELIC[left[Math.floor(Math.random() * left.length)].id] : NPC_TIPS[(st.id * 5 + (ui.chats = (ui.chats || 0) + 1)) % NPC_TIPS.length];
    return toast(`💬 ${st.label}: “${line}”`, '', Math.min(7000, 2000 + line.length * 45));
  }
}

function hintText(st) {
  if (!st) return '';
  if (st.kind === 'bay') {
    const m = state.machines[st.bay], o = orderOnBay(st.bay), name = bayName(st.bay);
    if (m.jam > Date.now()) return `Clear jam · ${name}`;
    return o?.status === 'Ready' ? `Collect box · ${name}` : m.job ? (o && !o.tune ? `Tune printer · ${name}` : `${name} printing`) : `Start print · ${name}`;
  }
  if (st.kind === 'npc') return `Chat with ${st.label}`;
  return {
    belt: state.carrying !== null ? 'Ship box · +10%' : 'Shipping belt', desk: 'Dispatch desk', pad: 'Build a printer', shelf: 'Buy filament',
    annex: 'Foundry annex', scan: state.district.patterns.includes(st.id) ? 'Blueprints scanned' : 'Scan blueprints', relic: 'Inspect odd object',
    boss: state.district.bossWon ? 'Rematch Chief Pontiac.EXE' : 'Challenge boss',
    serpent: D.canSerpent(state) ? (state.district.boss2Won ? 'Rematch the Spool Serpent' : 'Wake the Spool Serpent') : 'Sealed terminal',
    race: activityTag('race'), stall: activityTag('stall'),
  }[st.kind] || st.label;
}

// ---------- next-step guide ----------
function nextStep() {
  const s = state, now = Date.now();
  if (s.power > now) return { icon: '⚡', text: 'Power cut! Reset the breaker', act: 'breaker', st: { kind: 'desk' } };
  const jam = s.machines.findIndex(m => m.jam > now);
  if (jam >= 0) return { icon: '🔧', text: `Clear the jam at ${bayName(jam)}`, act: 'fixjam', bay: jam, st: { kind: 'bay', bay: jam } };
  if (s.carrying !== null) return { icon: '🚚', text: 'Carry the box to the shipping belt', st: { kind: 'belt' } };
  const crit = s.orders.find(o => o.status === 'Printing' && o.crit && !o.tune);
  if (crit) return { icon: '⚠️', text: `Tune the critical job at ${bayName(crit.bay)}!`, st: { kind: 'bay', bay: crit.bay } };
  const ready = s.orders.find(o => o.status === 'Ready');
  if (ready && !s.clerk) return { icon: '📦', text: `Collect the box at ${bayName(ready.bay)}`, st: { kind: 'bay', bay: ready.bay } };
  const cheapest = Math.min(...unlocked().map(c => c.g));
  const idle = s.machines.findIndex((m, i) => !m.job && !s.orders.some(o => o.bay === i && o.status === 'Ready') && !(i < s.staff * 4 && m.last));
  if ((idle >= 0 && s.material < cheapest) || stalled()) return { icon: '🧵', text: 'Out of filament — restock (R)', act: 'restock', st: { kind: 'shelf' } };
  if (idle >= 0) return { icon: '▶', text: `Start a print at ${bayName(idle)}`, st: { kind: 'bay', bay: idle } };
  const untuned = s.orders.find(o => o.status === 'Printing' && !o.tune && s.machines[o.bay]?.job && s.machines[o.bay].job.endAt - now > 3500);
  if (untuned) return { icon: '📈', text: `Tune ${bayName(untuned.bay)} for a bonus`, st: { kind: 'bay', bay: untuned.bay } };
  const m = M.nextMission(s);
  if (m && m.read(s) >= m.goal) return { icon: '🎁', text: `Claim “${m.name}” · ${money(m.prize)}`, act: 'mission' };
  if (s.machines.length < 2 && s.cash >= M.costOf(s, 'a1')) return { icon: '🔧', text: 'Build a second printer on the pad', st: { kind: 'pad' } };
  const hot = s.hot.find(h => h.mult >= 1.75 && h.until - now > 15000);
  if (hot && M.idleBay(s) >= 0) return { icon: '🔥', text: `Take the ×${hot.mult} hot order`, tab: ['orders'] };
  if (!s.district.patterns.includes('market')) return { icon: '📐', text: 'Scan the blueprints at Maker Row', st: { kind: 'scan', id: 'market' } };
  if (!s.district.patterns.includes('garage')) return { icon: '📐', text: 'Scan the blueprints at Motor Works', st: { kind: 'scan', id: 'garage' } };
  if (!s.staff && s.cash >= M.costOf(s, 'staff')) return { icon: '👷', text: 'Hire a production assistant', tab: ['build', 'upgrades'] };
  if (!s.district.bossWon) return { icon: '🤖', text: 'Beat Chief Pontiac.EXE in the Signal Vault', st: { kind: 'boss' } };
  if (!s.clerk && s.cash >= M.costOf(s, 'clerk')) return { icon: '🧾', text: 'Hire a shipping clerk', tab: ['build', 'upgrades'] };
  if (s.machines.length < M.capacity(s) && s.cash >= M.costOf(s, 'a1') * 1.2) return { icon: '🔧', text: 'Install another printer', st: { kind: 'pad' } };
  const up = s.machines.findIndex((_, i) => !M.upgradeBlocker(s, i));
  if (up >= 0) return { icon: '⬆', text: `Upgrade ${bayName(up)} to level ${(s.machines[up].lvl || 1) + 1}`, act: 'upgrade', bay: up };
  if (!s.expanded && s.cash >= M.costOf(s, 'expand')) return { icon: '🏗️', text: 'Open the Foundry annex', tab: ['build', 'upgrades'] };
  if (s.district.bossWon && !s.district.boss2Won) return { icon: '🐍', text: 'Wake the Spool Serpent in the vault', st: { kind: 'serpent' } };
  if (M.festivalOn(s, null, now) && M.idleBay(s) >= 0) return { icon: '🎪', text: `Festival: print ${contract(s.festival.key).name.toLowerCase()} ×${M.FESTIVAL_MULT}`, act: 'festprint' };
  if (level(s) >= 3 && !D.activityWait(s, 'race') && s.district.patterns.includes('garage')) return { icon: '🏁', text: 'Run the Motor Works drag race', st: { kind: 'race' } };
  if (level(s) >= 3 && !D.activityWait(s, 'stall') && s.district.patterns.includes('market')) return { icon: '🛍️', text: 'Open the Maker Row pop-up stall', st: { kind: 'stall' } };
  const perkId = Object.keys(M.PERKS).find(id => !M.perkBlocker(s, id));
  if (perkId && s.expanded) return { icon: '🏛️', text: `Buy the ${M.PERKS[perkId].name} legacy perk`, tab: ['career'] };
  if (s.district.boss2Won && !s.district.hardWins && level(s) >= 6) return { icon: '☠️', text: 'Try a boss on its hardest difficulty', st: { kind: 'boss' } };
  if (s.district.relics.length < D.RELICS.length) return { icon: '⭐', text: 'Hunt for hidden Easter eggs', act: 'journal' };
  if ((s.runRevenue || 0) >= M.FRANCHISE_MIN) return { icon: '⭐', text: 'Franchise the shop for brand stars', tab: ['career'] };
  if (s.hot.length) return { icon: '🔥', text: `Hot order: ${contract(s.hot[0].key).name}`, tab: ['orders'] };
  return null;
}
function followStep() {
  const g = ui.step; if (!g) return;
  sfx.click();
  if (g.act === 'mission') { const m = M.nextMission(state); if (m) claim(m.id); return; }
  if (g.act === 'upgrade') { ui.bay = g.bay; setTab('floor'); return upgradeBay(g.bay); }
  if (g.act === 'journal') return openJournal();
  if (g.act === 'breaker' && !isFirst()) return openBreaker();
  if (g.act === 'fixjam' && !isFirst()) return openJam(g.bay);
  if (g.act === 'restock') return restock();
  if (g.act === 'festprint') return fixEvent();
  if (g.tab && !g.st) return setTab(...g.tab);
  if (g.st) {
    if (g.tab) setTab(...g.tab);
    if (isFirst()) { fp.goTo(g.st); return; }
    const st = world.stations().find(s => s.kind === g.st.kind && (g.st.kind !== 'bay' || s.bay === g.st.bay));
    if (st) { world.target = { x: st.ax, y: st.ay, station: st }; return; }
    if (fp) { setView('first'); fp.goTo(g.st); }
  }
}

// ---------- districts: view, map, scanner, journal ----------
function setView(v) {
  if (v === 'first' && !fp) { toast('First-person view needs WebGL, which this browser has turned off.', 'warn'); v = 'overview'; }
  state.district.view = v;
  const first = v === 'first';
  document.body.classList.toggle('first', first);
  $('fp').hidden = !first;
  $('world').style.visibility = first ? 'hidden' : '';
  $('hint').classList.remove('show');
  $('viewBtn').innerHTML = first ? '🏭 Overview' : '🚶 First person';
  $('keysHint').innerHTML = first ? '<kbd>WASD</kbd> Move <kbd>Drag</kbd> Look <kbd>E</kbd> Use' : '<kbd>WASD</kbd> Move <kbd>E</kbd> Use station';
  $('placeName').textContent = first ? D.districtAt(state.district.pose.x, state.district.pose.z).name : 'The Foundry';
  if (first) { fp.resize(); fp.focusKey = null; } else $('fpUse').hidden = true;
  ui.guideHTML = '';
  commit();
}
function onEnter(zone) {
  const d = D.districtById(zone) || D.STREET;
  if (state.district.view === 'first') $('placeName').textContent = d.name;
  if (D.visit(state, zone)) { sfx.good(); toast(`📍 Discovered ${d.name} — ${d.detail}.`, 'gold', 3600); banner(d.name, d.detail); commit(); }
}
function travel(id) {
  if (state.district.view !== 'first') setView('first');
  if (!fp) return;
  fp.teleport(id); onEnter(id); closeModal(); sfx.click(); commit();
}
function scan() {
  sfx.ensure();
  if (state.district.view !== 'first') return toast('Switch to first person to use the field scanner.', 'gold');
  const p = state.district.pose, zone = D.districtAt(p.x, p.z).id;
  const left = D.RELICS.filter(r => !state.district.relics.includes(r.id));
  const targets = [...left.map(r => ({ x: r.x, z: r.z, what: 'odd signal', zone: r.zone }))];
  for (const id of ['market', 'garage']) if (!state.district.patterns.includes(id)) targets.push({ x: id === 'market' ? -17 : 17, z: 14.1, what: 'blueprint counter', zone: id });
  const here = targets.filter(t => t.zone === zone);
  const pool = here.length ? here : targets;
  if (!pool.length) { sfx.click(); return toast('Scanner quiet — every signal in Pontiac is found.', 'good'); }
  const best = pool.map(t => ({ t, b: D.bearing(p, t.x, t.z) })).sort((a, b) => a.b.dist - b.b.dist)[0];
  sfx.tone(880, 0.07, 'sine', 0, 0.3); sfx.tone(880, 0.07, 'sine', 0.12, 0.3);
  toast(`📡 ${best.t.what[0].toUpperCase() + best.t.what.slice(1)}: ${Math.round(best.b.dist)} m ${best.b.side}${here.length ? '' : ' · in ' + D.districtById(best.t.zone).name}.`, 'gold', 3600);
}
function openMap() {
  const d = state.district;
  openModal(`<div class="kicker">Pontiac, Michigan</div><h2>District map</h2>
    <canvas class="mapcv" id="mapcv" width="600" height="300"></canvas>
    <div class="dest">${D.DISTRICTS.map(a => {
      const status = a.id === 'foundry' ? 'Production floor' : a.id === 'vault' ? (d.bossWon ? 'Boss defeated' : d.patterns.length + ' / 2 access signals') : (d.patterns.includes(a.id) ? 'Blueprints scanned' : 'Blueprint counter');
      return `<button data-act="travel" data-id="${a.id}" style="--c:${a.color}"><b>${a.name}${d.visited.includes(a.id) ? '' : ' · new'}</b><small>${status}</small></button>`;
    }).join('')}</div>
    <div class="row2"><button class="cta alt" data-act="race" style="font-size:14px">${activityTag('race')}</button><button class="cta alt" data-act="stall" style="font-size:14px">${activityTag('stall')}</button></div>
    <div class="row2"><button class="cta alt" data-act="bossmenu" style="font-size:14px">🤖 Chief Pontiac.EXE</button><button class="cta alt" data-act="serpentmenu" style="font-size:14px">🐍 Spool Serpent${D.canSerpent(state) ? '' : ' 🔒'}</button></div>
    <button class="cta alt" data-act="journal">⭐ Field journal · ${d.relics.length} / ${D.RELICS.length} secrets</button>`);
  const cv = $('mapcv'), c = cv.getContext('2d'), W = cv.width, H = cv.height;
  c.fillStyle = '#192a37'; c.fillRect(0, 0, W, H);
  c.strokeStyle = '#2b404c'; c.lineWidth = 1;
  for (let i = 0; i < W; i += 20) { c.beginPath(); c.moveTo(i, 0); c.lineTo(i, H); c.stroke(); }
  for (let i = 0; i < H; i += 20) { c.beginPath(); c.moveTo(0, i); c.lineTo(W, i); c.stroke(); }
  const sx = x => W / 2 + x * 10, sz = z => H - 12 - (z + 20) * 4.6;
  c.strokeStyle = '#748895'; c.lineWidth = 12; c.beginPath(); c.moveTo(sx(-27), sz(1.5)); c.lineTo(sx(27), sz(1.5)); c.moveTo(sx(0), sz(1.5)); c.lineTo(sx(0), sz(22)); c.stroke();
  c.setLineDash([5, 6]); c.lineWidth = 1.6; c.strokeStyle = '#eed198'; c.stroke(); c.setLineDash([]);
  for (const a of D.DISTRICTS) {
    const x = sx(a.x), y = sz(a.z + a.d), w = a.w * 10, h = a.d * 4.6;
    c.fillStyle = a.color + '38'; c.fillRect(x, y, w, h); c.strokeStyle = a.color; c.lineWidth = 2; c.strokeRect(x + 1, y + 1, w - 2, h - 2);
    c.fillStyle = '#fff1d8'; c.font = 'bold 17px Inter, system-ui, sans-serif'; c.textAlign = 'center'; c.fillText(a.short, x + w / 2, y + h / 2 + 6, w - 10);
  }
  const p = d.view === 'first' ? d.pose : D.DISTRICTS[0].spawn;
  c.save(); c.translate(sx(p.x), sz(p.z)); c.rotate(p.yaw);
  c.fillStyle = '#ffed98'; c.strokeStyle = '#213744'; c.lineWidth = 2.5; c.beginPath(); c.moveTo(0, -10); c.lineTo(7, 7); c.lineTo(0, 3); c.lineTo(-7, 7); c.closePath(); c.fill(); c.stroke(); c.restore();
  c.fillStyle = '#a6b9c0'; c.font = 'bold 13px ui-monospace, monospace'; c.textAlign = 'left'; c.fillText('N ↑', 12, 22);
}
function openJournal() {
  openModal(`<div class="kicker">District discoveries</div><h2>Field journal</h2>
    <p class="note">Use the field scanner (📡 Scan or <kbd>Q</kbd>) near unusual objects. Each find pays cash and XP. All four unlock the collector figure design. Locals sometimes drop hints too.</p>
    <div class="journal">${D.RELICS.map(r => {
      const found = state.district.relics.includes(r.id), a = D.districtById(r.zone);
      return `<div style="--c:${a.color}"><small>${a.name}</small><b>${found ? '⭐ ' + r.name : '❔ Unidentified object'}</b><p>${found ? `Recovered · $${r.cash} + 20 XP` : r.hint}</p></div>`;
    }).join('')}</div>
    <button class="cta alt" data-act="map">🗺️ District map</button>`);
}
function openOffline(o) {
  const h = Math.floor(o.away / 3600e3), m = Math.max(1, Math.round((o.away % 3600e3) / 60e3));
  openModal(`<div class="kicker">Welcome back</div><h2>While you were away</h2>
    <p class="note">The Foundry kept running for ${h ? h + ' h ' : ''}${m} min${o.away >= 8 * 3600e3 - 60e3 ? ' (the most it can run alone)' : ''}.</p>
    <div class="tiles away"><div><small>Cash</small><b class="${o.earned >= 0 ? 'up' : ''}">${o.earned >= 0 ? '+' : '−'}${money(Math.abs(o.earned))}</b></div><div><small>Shipped</small><b>${o.shipped}</b></div><div><small>XP</small><b>+${o.xp}</b></div></div>
    ${o.waiting ? `<p class="note">📦 ${o.waiting} finished box${o.waiting > 1 ? 'es are' : ' is'} waiting to ship.</p>` : ''}
    ${state.clerk ? '' : '<p class="note">Tip: hire a <b>shipping clerk</b> and your boxes ship themselves while you’re away.</p>'}
    <button class="cta green" data-act="collect">💵 Back to work</button>`);
}

// ---------- Signal Vault bosses ----------
let duel = null, duelTimers = [], song = null, songRAF = 0;
const clearDuelTimers = () => { duelTimers.forEach(clearTimeout); duelTimers = []; cancelAnimationFrame(songRAF); songRAF = 0; };
const calm = () => !!state.reduceMotion;
function shakeSheet(power = 1) {
  if (calm()) return;
  const el = $('sheet');
  el.animate([{ transform: 'translate(0,0)' }, { transform: `translate(${-9 * power}px,${4 * power}px)` }, { transform: `translate(${8 * power}px,${-5 * power}px)` }, { transform: `translate(${-5 * power}px,${2 * power}px)` }, { transform: 'translate(0,0)' }], { duration: 320 });
  $('modal').classList.remove('hurt'); void $('modal').offsetWidth; $('modal').classList.add('hurt');
}
function bossFight(on, which) {
  ui.duelOpen = !!on;
  fp?.setBossMode(on ? which : null);
  sfx.setBoss(on ? 1 : 0);
  document.body.classList.toggle('bossfight', !!on);
}
const streakLine = () => state.district.streak ? `<div class="streak">🔗 Hard-mode win streak ×${state.district.streak} · next win +${Math.min(4, state.district.streak) * 25}%</div>` : '';
function openBoss() {
  const d = state.district, ok = D.canDuel(state);
  const hardPay = money((3000 + 500 * level(state)) * (1 + 0.25 * Math.min(4, d.streak)));
  openModal(`<div class="kicker">Signal Vault</div><h2>Chief Pontiac.EXE</h2>
    <div class="bossintel"><span class="robot"></span><div><b>Rogue factory automaton</b><p class="note" style="margin:4px 0 0">Watch his relay pattern, then echo it on Coil, Wave and Core before the clock runs out. Later phases <b>scramble the relays</b> and make you <b>echo backwards</b>.</p></div></div>
    ${ok ? `<div class="diffs">
        <button class="diff" data-act="duelstart" data-diff="normal"><b>⚡ Standard</b><span>4 phases · 3 integrity · 2.6 s per input</span><em>${d.bossWon ? 'Rematch · ' + money(300 + 60 * level(state)) : 'First clear · $1,250 + core lamps'}</em></button>
        <button class="diff hard" data-act="duelstart" data-diff="overclock" ${d.bossWon ? '' : 'disabled'}><b>☠️ Overclocked</b><span>5 phases · 2 integrity · 1.7 s per input · faster flashes</span><em>${d.bossWon ? hardPay + ' · streak bonus' : '🔒 Beat Standard first'}</em></button>
      </div>${streakLine()}`
      : `<p class="note">Scan both neighborhood blueprint counters to power your relays.</p>
         <div class="seals">${['market', 'garage'].map(k => `<span>${d.patterns.includes(k) ? '✅' : '🔒'} ${D.districtById(k).name}</span>`).join('')}</div>
         <button class="cta alt" data-act="map">🗺️ Find the counters</button>`}`);
}
function twistLabel(t) {
  if (t.includes('shuffle') && t.includes('reverse')) return '⚠ SCRAMBLED + BACKWARDS';
  if (t.includes('shuffle')) return '⚠ RELAYS SCRAMBLED — keys follow the new positions';
  if (t.includes('reverse')) return '⟲ ECHO IT BACKWARDS';
  return '';
}
function renderDuel(msg = '') {
  const cfg = D.DUEL[duel.diff], shields = duel.mode === 'won' ? 0 : duel.phases - duel.phase + 1;
  const meters = `<div class="meters"><div class="sh"><small>Boss shields</small><span>${Array.from({ length: duel.phases }, (_, i) => `<i class="${i < shields ? 'live' : ''}"></i>`).join('')}</span></div>
    <div class="hp" style="text-align:right"><small>Scanner integrity</small><span>${Array.from({ length: duel.maxIntegrity }, (_, i) => `<i class="${i < duel.integrity ? 'live' : ''}"></i>`).join('')}</span></div></div>`;
  let body;
  if (duel.mode === 'lost') body = `<h3 class="duelresult">Signal lost</h3><p class="note" style="text-align:center">${duel.diff === 'overclock' ? 'Your win streak resets. ' : ''}Your factory is safe. Reconnect the scanner and try again.</p><button class="cta" data-act="duelstart" data-diff="${duel.diff}">⚡ Retry ${cfg.label}</button>`;
  else if (duel.mode === 'won') body = `<h3 class="duelresult win">${duel.diff === 'overclock' ? 'Overclock broken!' : 'Vault reclaimed'}</h3><p class="note" style="text-align:center">${esc(duel.rewardText || '')}</p><button class="cta" data-act="vaultorders">🖨️ Open product orders</button>`;
  else {
    const tw = twistLabel(duel.twist);
    body = `<div class="taunt">${esc(duel.taunt || '')}</div>
    ${tw ? `<div class="twist">${tw}</div>` : ''}
    <div class="duelband"><span>Phase ${duel.phase} / ${duel.phases}</span><b id="relayMsg">${msg || (duel.mode === 'watch' ? 'Incoming signal…' : 'Your turn — echo it')}</b><span>${duel.index} / ${duel.pattern.length}</span></div>
    <div class="dtimer ${duel.mode === 'echo' ? 'on' : ''}"><i id="dtimer"></i></div>
    <div class="relays">${duel.order.map((ch, k) => `<button data-act="relay" data-ch="${ch}" style="--r:${D.CHANNELS[ch].color}" ${duel.mode === 'echo' ? '' : 'disabled'}>${['⚡', '〰️', '◆'][ch]}<span>${D.CHANNELS[ch].name}</span><kbd>${k + 1}</kbd></button>`).join('')}</div>
    <button class="textbtn" data-act="replay" ${duel.mode === 'echo' && duel.replays > 0 ? '' : 'disabled'}>🔁 Replay pattern (${duel.replays} left this phase)</button>`;
  }
  $('sheet').innerHTML = `<button class="x" data-act="close" aria-label="Close">✕</button><div class="kicker">Signal Vault · ${cfg.label}</div><h2>Chief Pontiac.EXE</h2>${meters}${body}`;
  $('sheet').classList.toggle('overclock', duel.diff === 'overclock');
}
function lightRelay(ch, ms = 380) {
  const btn = document.querySelector(`.relays [data-ch="${ch}"]`);
  if (btn) { btn.classList.add('lit'); setTimeout(() => btn.classList.remove('lit'), ms); }
  fp?.flash(ch, ms);
  sfx.tone(D.CHANNELS[ch].freq, ms / 1000 * 0.9, 'square', 0, 0.3);
}
function playPattern() {
  clearDuelTimers();
  duel.mode = 'watch'; duel.taunt = D.TAUNTS[Math.floor(Math.random() * D.TAUNTS.length)]; renderDuel();
  const step = duel.flash + 110;
  duel.pattern.forEach((ch, i) => duelTimers.push(setTimeout(() => lightRelay(ch, duel.flash), 700 + i * step)));
  duelTimers.push(setTimeout(() => { duel.mode = 'echo'; duel.index = 0; duel.deadline = performance.now() + duel.timer; renderDuel(); }, 700 + duel.pattern.length * step + 120));
  // Per-input countdown: running out of time counts as a wrong relay.
  duelTimers.push(setInterval(() => {
    if (!duel || duel.mode !== 'echo') return;
    const left = duel.deadline - performance.now(), bar = $('dtimer');
    if (bar) { bar.style.width = Math.max(0, left / duel.timer * 100) + '%'; bar.classList.toggle('low', left < duel.timer * 0.35); }
    if (left <= 0) duelResult(D.strike(duel), true);
  }, 50));
}
function startDuel(diff = 'normal') {
  if (diff === 'overclock' && !state.district.bossWon) return;
  duel = D.startDuel(diff);
  bossFight(true, 'chief');
  sfx.roar(); fp?.bossHit(0.6);
  playPattern();
}
function relay(ch) {
  if (!duel || duel.mode !== 'echo') return;
  lightRelay(ch, 200);
  duelResult(D.pulse(duel, ch));
}
function duelResult(r, timeout = false) {
  if (r === 'correct') { duel.deadline = performance.now() + duel.timer; return renderDuel('Matched!'); }
  if (r === 'hit') {
    sfx.error(); sfx.roar(); shakeSheet(1.2); fp?.bossHit(1);
    renderDuel(timeout ? 'Too slow! Integrity −1' : 'Feedback! Integrity −1');
    clearDuelTimers(); duelTimers.push(setTimeout(playPattern, 1100)); return;
  }
  if (r === 'lost') {
    clearDuelTimers(); sfx.miss(); shakeSheet(2); fp?.bossHit(1.5);
    D.bossLost(state, duel.diff); bossFight(false); commit(); return renderDuel();
  }
  if (r === 'phase') {
    sfx.good(); sfx.roar(); shakeSheet(0.6); fp?.bossHit(0.8);
    if (duel.phase === duel.phases) sfx.setBoss(2);
    renderDuel('Shield down!'); clearDuelTimers(); duelTimers.push(setTimeout(playPattern, 1200)); return;
  }
  if (r === 'won') winBoss('chief', duel.diff, w => { duel.rewardText = w; renderDuel(); });
}
function winBoss(boss, diff, show) {
  clearDuelTimers(); bossFight(false);
  const w = D.awardBoss(state, boss, diff, level(state));
  sfx.fanfare(); flash('cash'); celebrate(w?.hard ? 2.2 : 1.5); coins(w?.hard ? 16 : 10);
  fp?.celebrate('boss', boss === 'chief' ? 0 : -6.6, boss === 'chief' ? 32.4 : 36.2);
  const name = boss === 'chief' ? 'Chief Pontiac.EXE' : 'The Spool Serpent';
  const text = !w ? 'Victory!' : w.first ? `${name} defeated! +${money(w.cash)} · +${w.xp} XP · ${boss === 'chief' ? 'Reactor core lamps' : 'Serpent coil lamps'} unlocked${boss === 'chief' ? ' · the Spool Serpent stirs…' : ''}`
    : w.hard ? `Hard-mode win! +${money(w.cash)} · +${w.xp} XP · streak ×${w.streak}` : `Rematch won · +${money(w.cash)} · +${w.xp} XP`;
  banner(w?.hard ? '☠️ Hard mode cleared' : w?.first ? 'Boss defeated' : 'Rematch won', text, 'gold');
  toast('🏆 ' + text, 'good', 5000);
  show(text); commit();
}

// The Spool Serpent: notes slide down three lanes; hit 1/2/3 (or tap the lane) as they cross the line.
function openSerpent() {
  const d = state.district;
  if (!D.canSerpent(state)) { sfx.error(); return toast('🐍 The serpent sleeps behind Chief Pontiac.EXE. Beat the Chief first.', 'warn', 3600); }
  const hardPay = money((5000 + 500 * level(state)) * (1 + 0.25 * Math.min(4, d.streak)));
  openModal(`<div class="kicker">Signal Vault · lower deck</div><h2>The Spool Serpent</h2>
    <div class="bossintel serp"><span class="snake">🐍</span><div><b>A runaway filament feed, coiled and furious</b><p class="note" style="margin:4px 0 0">Strike each glowing coil as it crosses the line with <kbd>1</kbd> <kbd>2</kbd> <kbd>3</kbd> or by tapping the lane. Missed coils bite. Three waves, each faster. Ten hits in a row deal bonus damage.</p></div></div>
    <div class="diffs">
      <button class="diff" data-act="serpentstart" data-diff="normal"><b>🐍 Standard</b><span>6 lives · ${D.SERPENT.normal.notes} coils</span><em>${d.boss2Won ? 'Rematch · ' + money(600 + 60 * level(state)) : 'First clear · $4,000 + serpent lamps'}</em></button>
      <button class="diff hard" data-act="serpentstart" data-diff="venom" ${d.boss2Won ? '' : 'disabled'}><b>☠️ Venom</b><span>4 lives · faster · coils vanish mid-lane</span><em>${d.boss2Won ? hardPay + ' · streak bonus' : '🔒 Beat Standard first'}</em></button>
    </div>${streakLine()}`);
}
function startSerpent(diff = 'normal') {
  if (diff === 'venom' && !state.district.boss2Won) return;
  clearDuelTimers();
  song = D.makeSong(diff);
  song.t0 = performance.now() + 600; song.flashes = [];
  bossFight(true, 'serpent'); sfx.roar();
  $('sheet').innerHTML = `<button class="x" data-act="close" aria-label="Close">✕</button><div class="kicker">Signal Vault · ${D.SERPENT[song.diff].label}</div><h2>The Spool Serpent</h2>
    <canvas class="serpcv" id="serpcv" width="420" height="440"></canvas>
    <div class="lanes">${[0, 1, 2].map(i => `<button data-act="lane" data-lane="${i}" style="--r:${D.CHANNELS[i].color}">${['⚡', '〰️', '◆'][i]} <kbd>${i + 1}</kbd></button>`).join('')}</div>
    <div class="result" id="serpMsg"></div>`;
  $('sheet').classList.add('overclock');
  const cv = $('serpcv');
  cv.addEventListener('pointerdown', e => { const r = cv.getBoundingClientRect(); serpentLane(Math.min(2, Math.floor((e.clientX - r.left) / r.width * 3))); });
  const loop = () => { if (!song) return; drawSerpent(); if (song.mode === 'play') songRAF = requestAnimationFrame(loop); };
  songRAF = requestAnimationFrame(loop);
}
function serpentLane(lane) {
  if (!song || song.mode !== 'play') return;
  const t = performance.now() - song.t0, r = D.serpentPress(song, lane, t);
  song.flashes.push({ lane, until: performance.now() + 160, kind: r });
  if (r === 'whiff') { sfx.click(); return; }
  sfx.tone(D.CHANNELS[lane].freq * (r === 'perfect' ? 2 : 1), 0.08, 'square', 0, 0.25);
  if (song.combo && song.combo % 10 === 0) { sfx.good(); $('serpMsg').textContent = `🔥 ${song.combo} combo — bonus damage!`; }
  if (r === 'won') endSerpent();
}
function drawSerpent() {
  const cv = $('serpcv'); if (!cv || !song) return;
  const c = cv.getContext('2d'), W = cv.width, H = cv.height, now = performance.now(), t = now - song.t0;
  const cfg = D.SERPENT[song.diff], hitY = H - 70, travel = 1700 / cfg.speed;
  const bites = D.serpentTick(song, t);
  if (bites) { sfx.bite(); shakeSheet(0.9); fp?.bossHit(0.9); song.hurt = now; }
  const wave = song.notes.find(n => !n.state)?.wave ?? 2;
  if (wave !== song.wave) { song.wave = wave; if (wave > 0) { sfx.roar(); fp?.bossHit(0.7); $('serpMsg').textContent = wave === 2 ? '⚠ FINAL WAVE — chords incoming!' : '⚠ Wave 2 — it’s speeding up!'; } if (wave === 2) sfx.setBoss(2); }
  c.fillStyle = '#0b1612'; c.fillRect(0, 0, W, H);
  if (song.hurt && now - song.hurt < 260) { c.fillStyle = `rgba(255,40,60,${0.35 * (1 - (now - song.hurt) / 260)})`; c.fillRect(0, 0, W, H); }
  const lw = W / 3;
  for (let i = 0; i < 3; i++) {
    c.fillStyle = i % 2 ? '#0f1f19' : '#112620'; c.fillRect(i * lw, 0, lw, H);
    const f = song.flashes.find(x => x.lane === i && x.until > now);
    if (f) { c.fillStyle = f.kind === 'whiff' ? 'rgba(255,255,255,.08)' : D.CHANNELS[i].color + '55'; c.fillRect(i * lw, hitY - 40, lw, 80); }
  }
  song.flashes = song.flashes.filter(x => x.until > now);
  // Serpent head sways at the top; its body is the health bar.
  const sway = Math.sin(now / 260) * (30 + wave * 18);
  c.save(); c.translate(W / 2 + sway, 46);
  c.fillStyle = '#3dff9a'; c.shadowColor = '#3dff9a'; c.shadowBlur = 18 + wave * 8;
  c.beginPath(); c.ellipse(0, 0, 46, 26, 0, 0, 7); c.fill(); c.shadowBlur = 0;
  c.fillStyle = '#ff3b5a'; c.fillRect(-22, -8, 12, 8); c.fillRect(10, -8, 12, 8);
  c.fillStyle = '#eafff2'; c.beginPath(); c.moveTo(-14, 14); c.lineTo(-8, 28); c.lineTo(-2, 14); c.moveTo(2, 14); c.lineTo(8, 28); c.lineTo(14, 14); c.fill();
  c.restore();
  c.fillStyle = '#25332d'; c.fillRect(20, 84, W - 40, 10);
  c.fillStyle = song.hp > 0.33 ? '#7dffb0' : '#ff6b7a'; c.fillRect(20, 84, (W - 40) * song.hp, 10);
  // Hit line
  c.strokeStyle = '#eafff2'; c.lineWidth = 3; c.setLineDash([10, 8]); c.beginPath(); c.moveTo(0, hitY); c.lineTo(W, hitY); c.stroke(); c.setLineDash([]);
  for (const n of song.notes) {
    if (n.state === 'hit') continue;
    const y = hitY - (n.t - t) / travel * hitY;
    if (y < 100 || y > H + 20) continue;
    // Venom: coils vanish for part of the lane in the later waves.
    if (song.diff === 'venom' && n.wave > 0 && y > hitY * 0.42 && y < hitY * 0.72) continue;
    const x = n.lane * lw + lw / 2, col = n.state === 'miss' ? '#ff3b5a' : D.CHANNELS[n.lane].color;
    c.fillStyle = col; c.shadowColor = col; c.shadowBlur = 14;
    c.beginPath(); c.roundRect(x - lw * 0.32, y - 12, lw * 0.64, 24, 12); c.fill(); c.shadowBlur = 0;
  }
  c.fillStyle = '#eafff2'; c.font = 'bold 15px ui-monospace, monospace'; c.textAlign = 'left';
  c.fillText('♥'.repeat(song.lives) + '♡'.repeat(song.maxLives - song.lives), 14, H - 18);
  c.textAlign = 'right'; c.fillText(`combo ${song.combo}`, W - 14, H - 18);
  c.textAlign = 'center'; c.fillText(`WAVE ${wave + 1}/3`, W / 2, H - 18);
  if (t < 0) { c.font = 'bold 40px system-ui'; c.fillText('READY', W / 2, H / 2); }
  if (song.mode !== 'play') endSerpent();
}
function endSerpent() {
  if (!song || song.ended) return;
  song.ended = true; cancelAnimationFrame(songRAF);
  const msg = $('serpMsg'), diff = song.diff;
  if (song.mode === 'won') {
    winBoss('serpent', diff, text => { if (msg) msg.innerHTML = `<span class="win">🐍 ${esc(text)}</span><button class="cta" data-act="vaultorders" style="margin-top:12px">🖨️ Open product orders</button>`; });
  } else {
    bossFight(false); D.bossLost(state, diff); sfx.miss(); shakeSheet(2); commit();
    if (msg) msg.innerHTML = `The serpent coiled away with ${Math.round(song.hp * 100)}% health.<button class="cta" data-act="serpentstart" data-diff="${diff}" style="margin-top:12px">🐍 Try again</button>`;
  }
}

// ---------- filament stalls ----------
// True when bays sit idle (or orders wait) only because the filament ran out.
function stalled() {
  const s = state, minG = Math.min(...unlocked().map(c => M.gramsFor(s, c)));
  const idle = s.machines.some(m => !m.job);
  if (!idle) return false;
  if (s.material < minG) return true;
  return s.orders.some(o => o.status === 'Queued') && !s.orders.some(o => o.status === 'Queued' && M.canAfford(s, product(o)));
}
function restock() {
  const key = state.cash >= SUPPLIES.bulk.cost && level(state) >= 3 ? 'bulk' : 'spool';
  if (state.cash < SUPPLIES[key].cost) { sfx.error(); return toast(`Need ${money(SUPPLIES[key].cost)} for filament.`, 'warn'); }
  buy(key);
}

// ---------- shop events ----------
function eventStep() {
  const now = Date.now(), ev = M.rollEvent(state, now);
  if (!ev) return;
  if (ev.type === 'power') { sfx.alarm(); banner('⚡ Power cut!', 'Printers paused — reset the breaker (B)', 'red'); toast('⚡ Power cut! Every printer is paused. Reset the breaker fast (press B).', 'warn', 5000); ui.powerAt = now; }
  if (ev.type === 'jam') { sfx.clank(); toast(`🔧 ${bayName(ev.bay)} jammed! Clear it (press B) or wait for the crew.`, 'warn', 5000); }
  if (ev.type === 'festival') { sfx.chime(); banner('🎪 City festival', `${contract(ev.key).name} pay ×${M.FESTIVAL_MULT} for 4 minutes`, 'gold'); ui.featured = ev.key; }
  commit();
}
function fixEvent() {
  const now = Date.now();
  if (state.power > now) return openBreaker();
  const bay = state.machines.findIndex(m => m.jam > now);
  if (bay >= 0) return openJam(bay);
  if (M.festivalOn(state, null, now)) return startPrint(state.festival.key, M.idleBay(state) >= 0 ? M.idleBay(state) : ui.bay);
  sfx.click(); toast('Nothing to fix right now. 👍');
}
function eventBarHTML(now) {
  if (state.power > now) return `<span>⚡ <b>Power cut</b> · auto-restore in <em data-until="${state.power}"></em></span><button data-act="breaker">Reset breaker <kbd>B</kbd></button>`;
  const bay = state.machines.findIndex(m => m.jam > now);
  if (bay >= 0) return `<span>🔧 <b>${bayName(bay)} jammed</b> · crew fix in <em data-until="${state.machines[bay].jam}"></em></span><button data-act="fixjam" data-bay="${bay}">Clear jam <kbd>B</kbd></button>`;
  if (M.festivalOn(state, null, now)) return `<span>🎪 <b>Festival:</b> ${esc(contract(state.festival.key).name)} ×${M.FESTIVAL_MULT} · <em data-until="${state.festival.until}"></em></span><button data-act="festprint">Print it</button>`;
  return '';
}
// Breaker: flip the three switches in the order shown on the panel.
function openBreaker() {
  if (!(state.power > Date.now())) return;
  const order = [0, 1, 2].sort(() => Math.random() - 0.5);
  let at = 0;
  const draw = (msg = '') => {
    $('sheet').innerHTML = `<button class="x" data-act="close" aria-label="Close">✕</button><div class="kicker">Foundry electrical</div><h2>Reset the breaker</h2>
      <p class="note">Flip the switches in this order: <b class="seq">${order.map((n, i) => `<span class="${i < at ? 'done' : ''}">${n + 1}</span>`).join(' → ')}</b></p>
      <div class="switches">${[0, 1, 2].map(n => `<button data-act="switch" data-n="${n}" class="${order.indexOf(n) < at ? 'on' : ''}"><i></i><kbd>${n + 1}</kbd></button>`).join('')}</div>
      <div class="result">${msg}</div>`;
  };
  openModal(''); draw();
  ui.flip = n => {
    if (n === order[at]) { at++; sfx.clank(); if (at === 3) { M.fixPower(state, Date.now(), ui.powerAt); sfx.perfect(); toast('💡 Power restored. Printers back online.', 'good'); commit(); closeModal(); return; } draw(); }
    else { at = 0; sfx.error(); shakeSheet(0.6); draw('Sparks! Start over.'); }
  };
  ui.keys = e => { if (['1', '2', '3'].includes(e.key)) { ui.flip(+e.key - 1); return true; } return false; };
}
// Jam: punch in the arrow sequence before it scrolls away.
const ARROWS = { ArrowLeft: '←', ArrowUp: '↑', ArrowRight: '→', ArrowDown: '↓' };
function openJam(bay) {
  if (!(state.machines[bay]?.jam > Date.now())) return;
  const keys = Object.keys(ARROWS);
  let seq = [], at = 0, tries = 0;
  const fresh = () => { seq = Array.from({ length: 5 }, () => keys[Math.floor(Math.random() * 4)]); at = 0; };
  fresh();
  const draw = (msg = '') => {
    $('sheet').innerHTML = `<button class="x" data-act="close" aria-label="Close">✕</button><div class="kicker">${bayName(bay)} · Hot end</div><h2>Clear the jam</h2>
      <p class="note">Punch in the sequence with the arrow keys or the pad below. A wrong press reshuffles it.</p>
      <div class="arrows">${seq.map((k, i) => `<span class="${i < at ? 'done' : i === at ? 'next' : ''}">${ARROWS[k]}</span>`).join('')}</div>
      <div class="pad">${keys.map(k => `<button data-act="arrow" data-k="${k}">${ARROWS[k]}</button>`).join('')}</div>
      <div class="result">${msg}</div>`;
  };
  openModal(''); draw();
  ui.arrow = k => {
    if (k === seq[at]) { at++; sfx.tone(500 + at * 90, 0.05, 'square', 0, 0.2); if (at === seq.length) { M.fixJam(state, bay); sfx.perfect(); toast(`🔧 ${bayName(bay)} cleared${tries ? '' : ' first try'}!`, 'good'); commit(); closeModal(); return; } draw(); }
    else { tries++; sfx.clank(); shakeSheet(0.5); fresh(); draw('Clunk! New sequence.'); }
  };
  ui.keys = e => { if (ARROWS[e.key]) { e.preventDefault(); ui.arrow(e.key); return true; } return false; };
}

// ---------- district activities ----------
let race = null, stall = null;
const bestPay = () => Math.max(...unlocked().map(c => c.pay)) * M.payMult(state);
const r10 = n => Math.max(10, Math.round(n / 10) * 10);
function activityTag(id) {
  const w = D.activityWait(state, id);
  const name = id === 'race' ? '🏁 Drag race' : '🛍️ Pop-up stall';
  return w ? `${name} · ${mmss(Math.ceil(w / 1000))}` : `${name} · ready`;
}
function openRace() {
  const w = D.activityWait(state, 'race');
  if (w) { sfx.click(); return toast(`🏁 The track is cooling down · ${mmss(Math.ceil(w / 1000))}`, '', 2400); }
  race = { heat: 0, times: [], phase: 'idle', timers: [] };
  const draw = (msg = 'Three heats. Wait for all five lights to go out.') => {
    if (!race) return;
    const done = race.heat >= 3;
    $('sheet').innerHTML = `<button class="x" data-act="close" aria-label="Close">✕</button><div class="kicker">Motor Works</div><h2>Pike Street drag race</h2>
      <div class="lights ${race.phase}">${[0, 1, 2, 3, 4].map(i => `<i class="${race.phase === 'lights' && i < race.lit ? 'on' : ''}"></i>`).join('')}</div>
      <div class="heats">${[0, 1, 2].map(i => `<span>Heat ${i + 1}<b>${race.times[i] === undefined ? '—' : race.times[i] === null ? 'JUMP' : race.times[i] + ' ms'}</b></span>`).join('')}</div>
      <div class="result">${msg}</div>
      ${done ? race.summary : `<button class="cta big" data-act="racego">${race.phase === 'idle' ? `🏁 Start heat ${race.heat + 1} <kbd>Space</kbd>` : 'GO! <kbd>Space</kbd>'}</button>`}`;
  };
  race.draw = draw;
  openModal(''); draw();
  ui.lock = raceAction;
}
function raceAction() {
  if (!race) return;
  const now = performance.now();
  if (race.phase === 'idle' && race.heat < 3) {
    race.phase = 'lights'; race.lit = 0; race.draw('Wait for it…');
    for (let i = 1; i <= 5; i++) duelTimers.push(setTimeout(() => { if (!race) return; race.lit = i; sfx.tone(440, 0.08, 'square', 0, 0.2); race.draw('Wait for it…'); }, i * 520));
    duelTimers.push(setTimeout(() => { if (!race || race.phase !== 'lights') return; race.phase = 'go'; race.goAt = performance.now(); sfx.tone(880, 0.25, 'square', 0, 0.35); race.draw('GO GO GO!'); }, 5 * 520 + 500 + Math.random() * 1700));
    return;
  }
  if (race.phase === 'lights') { clearDuelTimers(); race.times.push(null); race.heat++; race.phase = 'idle'; sfx.error(); shakeSheet(0.5); return finishHeat('Jump start! That heat counts as 600 ms.'); }
  if (race.phase === 'go') { const ms = Math.round(now - race.goAt); race.times.push(ms); race.heat++; race.phase = 'idle'; sfx.good(); return finishHeat(`${ms} ms${ms < 230 ? ' — lightning!' : ms < 300 ? ' — quick!' : ''}`); }
}
function finishHeat(msg) {
  if (race.heat < 3) return race.draw(msg);
  const r = D.raceResult(race.times), cash = r10(bestPay() * 2 * r.mult);
  D.finishActivity(state, 'race', cash, r.avg);
  race.summary = `<div class="reward"><b>${r.title} · avg ${r.avg} ms</b><span>+${money(cash)} · +25 XP</span></div><button class="cta" data-act="close">🏁 Back to the garage</button>`;
  sfx.cash(); coins(8); if (r.mult >= 0.7) celebrate(0.8);
  toast(`🏁 ${r.title} · avg ${r.avg} ms · +${money(cash)}`, 'good', 3600);
  ui.lock = null; commit(); race.draw(msg);
}
function openStall() {
  const w = D.activityWait(state, 'stall');
  if (w) { sfx.click(); return toast(`🛍️ The stall is restocking · ${mmss(Math.ceil(w / 1000))}`, '', 2400); }
  const pool = unlocked();
  stall = { customers: D.makeCustomers(6), i: 0, earned: 0, base: r10(bestPay() * 0.35), items: Array.from({ length: 6 }, () => pool[Math.floor(Math.random() * pool.length)]), log: [] };
  openModal(''); drawStall();
  ui.keys = e => { if (['1', '2', '3'].includes(e.key)) { stallPrice(+e.key); return true; } return false; };
}
function drawStall(msg = '') {
  if (!stall) return;
  const done = stall.i >= stall.customers.length;
  const cu = stall.customers[stall.i], item = stall.items[stall.i], mood = cu && D.MOODS[cu.mood];
  $('sheet').innerHTML = `<button class="x" data-act="close" aria-label="Close">✕</button><div class="kicker">Maker Row</div><h2>Pop-up stall</h2>
    <p class="note">Price each piece for the customer in front of you. Superfans pay top dollar; browsers walk away from high prices.</p>
    <div class="till"><span>Customer ${Math.min(stall.i + 1, 6)} / 6</span><b>${money(stall.earned)}</b></div>
    ${done ? `<div class="reward"><b>Stall closed · ${stall.log.filter(Boolean).length} / 6 sold</b><span>+${money(stall.earned)} · +25 XP</span></div><button class="cta" data-act="close">🛍️ Pack up</button>`
      : `<div class="customer"><span class="face">${mood.icon}</span><div><b>${mood.name}</b><small>wants ${esc(item.name.toLowerCase())}</small></div><img src="${art(item.key, item.hue)}" alt=""></div>
         <div class="prices">${D.STALL_TIERS.map((m, k) => `<button data-act="stallprice" data-tier="${k + 1}">${['$', '$$', '$$$'][k]}<b>${money(stall.base * m)}</b><kbd>${k + 1}</kbd></button>`).join('')}</div>`}
    <div class="result">${msg}</div>`;
}
function stallPrice(tier) {
  if (!stall || stall.i >= stall.customers.length) return;
  const cu = stall.customers[stall.i], price = r10(stall.base * D.STALL_TIERS[tier - 1]);
  let msg;
  if (tier <= cu.max) { stall.earned += price; stall.log.push(price); sfx.coin(stall.i); msg = `Sold for ${money(price)}! ${tier === cu.max ? '🎯 Spot on.' : ''}`; }
  else { stall.log.push(0); sfx.miss(); msg = `${D.MOODS[cu.mood].icon} “Too rich for me.” They walked.`; }
  stall.i++;
  if (stall.i >= stall.customers.length) {
    D.finishActivity(state, 'stall', stall.earned, stall.earned);
    sfx.cash(); coins(Math.min(10, 2 + stall.log.filter(Boolean).length)); ui.keys = null;
    toast(`🛍️ Stall closed · +${money(stall.earned)}`, 'good', 3200); commit();
  }
  drawStall(msg);
}

// ---------- legacy perks + achievements ----------
function buyPerk(id) {
  const b = M.perkBlocker(state, id);
  if (b) { sfx.error(); return toast(b === 'Maxed' ? 'That perk is maxed out.' : b, 'warn'); }
  M.buyPerk(state, id); sfx.upgrade(); flash('cash'); celebrate(0.6);
  toast(`🏛️ ${M.PERKS[id].name} · level ${M.perk(state, id)} · ${M.PERKS[id].desc(M.perk(state, id))}`, 'good', 3600);
  commit();
}
function checkAch() {
  for (const a of M.checkAchievements(state)) {
    sfx.chime();
    toast(`🏅 Achievement: ${a.icon} ${a.name} — ${a.desc}`, 'gold', 4200);
    commit();
  }
}

// ---------- shop style + accessibility ----------
const ACCENTS = ['#ffad5a', '#ff6b7a', '#5fd48f', '#5be0c6', '#79bdff', '#bc9cfc', '#ffd166', '#ed93c9'];
function shade(hex, f) { const n = parseInt(hex.slice(1), 16); return '#' + [16, 8, 0].map(k => Math.round(((n >> k) & 255) * f).toString(16).padStart(2, '0')).join(''); }
function applyStyle() {
  const st = state.style, root = document.documentElement.style;
  root.setProperty('--accent', st.accent); root.setProperty('--accent-d', shade(st.accent, 0.78));
  document.querySelector('.wordmark small').textContent = st.name;
  document.querySelector('.brandmark').style.background = st.accent;
  document.title = `${st.name} · Factory Tycoon`;
  document.body.classList.toggle('calm', !!state.reduceMotion);
  document.body.classList.toggle('cb', !!state.cbMode);
}

// ---------- tune mini-game ----------
// Rail colours: red → amber → green, or blue/orange with stripes in colour-blind mode.
function railStyle() {
  const B = M.tuneBands(state), g0 = (B.good[0] * 100).toFixed(1), g1 = (B.good[1] * 100).toFixed(1);
  if (state.cbMode) return `background:repeating-linear-gradient(45deg,transparent 0 8px,rgba(0,0,0,.18) 8px 16px),linear-gradient(90deg,#7a4a12 0%,#a8641a ${g0}%,#1f5fa8 ${g0}%,#1f5fa8 ${g1}%,#a8641a ${g1}%,#7a4a12 100%)`;
  return `background:linear-gradient(90deg,#6a2f35,#8c4a2f ${(B.good[0] * 70).toFixed(1)}%,#9a7a2f ${g0}%,#2f7a52 ${g0}%,#2f7a52 ${g1}%,#9a7a2f ${g1}%,#8c4a2f ${(100 - (100 - B.good[1] * 100) * 0.7).toFixed(1)}%,#6a2f35)`;
}
let tuneLoop = null;
function openTune(id) {
  const o = state.orders.find(o => o.id === id);
  if (!o || o.status !== 'Printing' || o.tune) return;
  const c = product(o), B = M.tuneBands(state);
  openModal(`
    <div class="kicker">${esc(bayName(o.bay))} · Nozzle tune</div>
    <h2>Dial in ${esc(c.name.toLowerCase())}</h2>
    <p class="note">Lock the marker in the ${state.cbMode ? 'blue' : 'green'} band. The bright centre is perfect: 40% off the time left and +20% pay. The wider band pays +10% and saves 20%.${o.crit ? ' <b class="warn">⚠️ Critical job: tuned pays +60%, a miss costs 40%.</b>' : ''}</p>
    ${state.combo ? `<div class="combochip">🔥 Perfect combo ×${state.combo} · +${Math.round(Math.min(M.COMBO_MAX, M.COMBO_STEP * (state.combo + 1)) * 100)}% on the next perfect</div>` : ''}
    <div class="tune"><div class="rail" style="${railStyle()}"><i class="perfect" style="left:${(B.perfect[0] * 100).toFixed(1)}%;width:${((B.perfect[1] - B.perfect[0]) * 100).toFixed(1)}%"></i><i class="marker" id="marker"></i></div>
    <div class="legend"><span>Under-extruded</span><span>Sweet spot</span><span>Over-extruded</span></div>
    <div class="result" id="tuneResult"></div></div>
    <button class="cta" id="lockBtn" data-act="lock">⏱ Lock nozzle <kbd>Space</kbd></button>`, true);
  let pos = 0, dir = 1, last = performance.now(), locked = false;
  const speed = 1.15 + Math.random() * 0.35, marker = $('marker');
  const step = now => {
    if (locked) return;
    const dt = (now - last) / 1000; last = now;
    pos += dir * speed * dt;
    if (pos > 1) { pos = 1; dir = -1; } if (pos < 0) { pos = 0; dir = 1; }
    marker.style.left = (pos * 100) + '%';
    tuneLoop = requestAnimationFrame(step);
  };
  tuneLoop = requestAnimationFrame(step);
  ui.lock = () => {
    if (locked) return;
    locked = true; cancelAnimationFrame(tuneLoop);
    const band = M.tune(state, id, pos);
    const r = $('tuneResult');
    if (!band) { closeModal(); return; }
    r.className = 'result ' + band;
    r.textContent = band === 'perfect' ? `PERFECT! +20% pay · 40% less time${state.combo > 1 ? ' · combo ×' + state.combo : ''}` : band === 'good' ? 'Good tune · +10% pay · 20% less time left' : `Missed — the print runs as normal${o.crit ? ' · critical penalty' : ''}`;
    sfx[band]();
    $('lockBtn').disabled = true;
    if (band !== 'miss') {
      const [x, y] = baySpot(o.bay); world.burst(x, y, band === 'perfect' ? '#5fe39a' : '#c9e86a', band === 'perfect' ? 'PERFECT' : 'GOOD');
      if (band === 'perfect') { const rr = r.getBoundingClientRect(); confetti(rr.left + rr.width / 2, rr.top, 40, 0.7); }
      if (isFirst()) fp.celebrate('ready', FPB[o.bay][0], FPB[o.bay][1]);
    }
    commit();
    setTimeout(closeModal, 1100);
  };
}

// ---------- modals ----------
function openModal(html, closable = true) {
  if (ui.duelOpen) abandonFight();
  ui.keys = null; clearDuelTimers();
  $('sheet').classList.remove('overclock');
  $('sheet').innerHTML = (closable ? '<button class="x" data-act="close" aria-label="Close">✕</button>' : '') + html;
  $('modal').classList.add('open');
  world.keys.clear(); fp?.keys.clear();
}
function closeModal() {
  $('modal').classList.remove('open', 'hurt'); cancelAnimationFrame(tuneLoop); ui.lock = null; ui.keys = null; clearDuelTimers();
  if (ui.duelOpen) abandonFight();
  duel = null; song = null; race = null; stall = null;
}
// Walking away from a fight in progress counts as a loss (and breaks a hard-mode streak).
function abandonFight() {
  const live = (duel && ['watch', 'echo'].includes(duel.mode)) || (song && song.mode === 'play');
  if (live) { D.bossLost(state, duel?.diff || song?.diff); commit(); }
  bossFight(false);
}
function openHelp() {
  openModal(`
    <div class="kicker">The Foundry</div><h2>How to play</h2>
    <div class="steps">
      <div><span>🧭</span><b>Follow the next step</b><p>The gold pill under the shop name always shows a good next move. Tap it to walk there, and follow the light beam in first person.</p></div>
      <div><span>🖨️</span><b>Start a batch</b><p>Tap <b>Start print</b> for a contract. The bay loads filament and starts printing.</p></div>
      <div><span>📈</span><b>Tune for a bonus</b><p>While a printer runs, tap <b>Tune this print</b>. Lock the marker in green for a faster finish and extra cash.</p></div>
      <div><span>🚚</span><b>Deliver it yourself</b><p>Pick up the finished box and carry it to the shipping belt for 10% extra, or ship from the desk for an instant payout.</p></div>
      <div><span>🔥</span><b>Hot orders and express</b><p>Hot orders on the Orders tab pay up to <b>2×</b> but expire. <b>Express</b> pays +30% if you ship within 12 seconds of the print finishing.</p></div>
      <div><span>⬆️</span><b>Upgrade and automate</b><p>Level each printer up to 5 for up to 1.8× speed. Assistants keep bays busy, a shipping clerk ships boxes, and a supply contract restocks filament, even while you’re away.</p></div>
      <div><span>⭐</span><b>Franchise</b><p>Once a shop earns ${money(M.FRANCHISE_MIN)}, sell it for permanent brand stars (+15% on every payout each) and start over stronger. Printers, upgrades and assistants get pricier the more you own.</p></div>
      <div><span>🚶</span><b>Explore in first person</b><p>Drag to look and use the joystick or <kbd>WASD</kbd> to walk (<kbd>Shift</kbd> runs, arrows turn). Tap a station or press <kbd>E</kbd> to use it. Chat with locals for tips. Day turns to night every few minutes.</p></div>
      <div><span>🗺️</span><b>Find the district blueprints</b><p>Use the <b>Map</b> (<kbd>M</kbd>) to travel. Scan the counters at Maker Row and Motor Works to unlock new products and power the Signal Vault. <b>Scan</b> (<kbd>Q</kbd>) points you at hidden objects.</p></div>
      <div><span>🤖</span><b>Beat Chief Pontiac.EXE</b><p>Watch the boss flash a relay pattern, then echo it with <kbd>1</kbd> <kbd>2</kbd> <kbd>3</kbd> before the timer runs out. Later phases scramble the relays and make you echo backwards. Win to unlock reactor core lamps and the <b>Overclocked</b> mode.</p></div>
      <div><span>🐍</span><b>The Spool Serpent</b><p>After the Chief, a second boss wakes in the vault: strike the coils with <kbd>1</kbd> <kbd>2</kbd> <kbd>3</kbd> as they cross the line. Hard modes pay big and build a win streak.</p></div>
      <div><span>⚠️</span><b>Critical jobs and combos</b><p>Some orders are critical: tuned they pay +60%, untuned 40% less. Perfect tunes in a row build a combo worth up to +30%.</p></div>
      <div><span>⚡</span><b>Shop events</b><p>From level 3: power cuts (reset the breaker), printer jams (punch in the arrow code) and city festivals (one product pays ×1.5). Press <kbd>B</kbd> to deal with them.</p></div>
      <div><span>🏁</span><b>Street activities</b><p>Race at Motor Works and run the pop-up stall at Maker Row for cash every few minutes.</p></div>
      <div><span>🏛️</span><b>Legacy perks and achievements</b><p>Spend big money on perks that survive every franchise, and collect achievements on the Career tab.</p></div>
      <div><span>⌨️</span><b>Shortcuts</b><p><kbd>G</kbd> guide · <kbd>R</kbd> restock · <kbd>H</kbd> hot order · <kbd>C</kbd> claim · <kbd>U</kbd> upgrade · <kbd>B</kbd> fix event · <kbd>J</kbd> journal · <kbd>M</kbd> map · <kbd>Q</kbd> scan · <kbd>V</kbd> view · <kbd>1</kbd>–<kbd>4</kbd> tabs · <kbd>?</kbd> help</p></div>
    </div>
    <button class="cta" data-act="close">▶ Back to the factory</button>`);
}
function openSettings() {
  const q = state.quality;
  openModal(`
    <div class="kicker">Settings</div><h2>Game settings</h2>
    <label class="toggle">Sound effects <input type="checkbox" id="sndToggle" ${sfx.enabled ? 'checked' : ''}></label>
    <label class="toggle">Music <input type="checkbox" id="musToggle" ${state.music !== false ? 'checked' : ''}></label>
    <label class="field">Volume <input type="range" id="vol" min="0" max="1" step="0.05" value="${sfx.volume}"></label>
    <div class="field">3D graphics<div class="seg" id="qual">${['auto', 'high', 'medium', 'low'].map(k => `<button class="${q === k ? 'on' : ''}" data-q="${k}">${k[0].toUpperCase() + k.slice(1)}</button>`).join('')}</div></div>
    <p class="note">High adds bloom and sharp shadows. Auto starts high and steps down if frames get slow${fp ? ` (now: ${fp.tier})` : ''}.</p>
    <div class="sec">Shop style</div>
    <label class="field">Shop name <input type="text" id="shopName" maxlength="24" value="${esc(state.style.name)}"></label>
    <div class="swatches" id="swatches">${ACCENTS.map(c => `<button style="--c:${c}" data-c="${c}" class="${c === state.style.accent ? 'on' : ''}" aria-label="Accent ${c}"></button>`).join('')}</div>
    <div class="sec">Play and accessibility</div>
    <label class="toggle">Next-step guide <input type="checkbox" id="guideToggle" ${state.guideOn !== false ? 'checked' : ''}></label>
    <label class="toggle">Reduce motion (no shake, confetti or flying coins) <input type="checkbox" id="calmToggle" ${state.reduceMotion ? 'checked' : ''}></label>
    <label class="toggle">Colour-blind friendly colours <input type="checkbox" id="cbToggle" ${state.cbMode ? 'checked' : ''}></label>
    <p class="note">Progress saves automatically in this browser. The shop keeps running for up to 8 hours while the tab is closed.</p>
    <button class="danger" data-act="reset">Reset factory (erase save)</button>`);
  $('shopName').oninput = e => { state.style.name = e.target.value.trim().slice(0, 24) || 'WoogzMadeit'; applyStyle(); commit(); };
  $('swatches').onclick = e => { const b = e.target.closest('[data-c]'); if (!b) return; state.style.accent = b.dataset.c; applyStyle(); $('swatches').querySelectorAll('button').forEach(x => x.classList.toggle('on', x === b)); sfx.click(); commit(); };
  $('guideToggle').onchange = e => { state.guideOn = e.target.checked; ui.guideHTML = null; commit(); };
  $('calmToggle').onchange = e => { state.reduceMotion = e.target.checked; applyStyle(); commit(); };
  $('cbToggle').onchange = e => { state.cbMode = e.target.checked; applyStyle(); commit(); };
  $('sndToggle').onchange = e => { sfx.enabled = e.target.checked; syncSound(); commit(); };
  $('musToggle').onchange = e => { state.music = e.target.checked; syncSound(); commit(); };
  $('vol').oninput = e => { sfx.volume = +e.target.value; sfx.ensure(); sfx.click(); commit(); };
  $('qual').onclick = e => {
    const b = e.target.closest('[data-q]'); if (!b) return;
    state.quality = b.dataset.q; state.autoTier = null; if (fp) { fp.autoTier = null; fp.applyQuality(); }
    $('qual').querySelectorAll('button').forEach(x => x.classList.toggle('on', x === b)); sfx.click(); commit();
  };
}
function syncSound() {
  $('soundBtn').textContent = sfx.enabled ? '🔊' : '🔇';
  const on = sfx.enabled && state.music !== false;
  $('musicBtn').classList.toggle('off', !on);
  $('musicBtn').title = on ? 'Music on' : 'Music off';
  sfx.setMusic(on);
}

// ---------- rendering ----------
function setTab(tab, sub) {
  ui.tab = tab; if (sub) ui.sub = sub;
  dirty = true;
}

function jobCard(c, { state: st, stateClass = '', rush = false, hot = 0, extra = '', stats, cycle = false }) {
  return `<div class="job">
    <div class="art"><img src="${art(c.key, c.hue)}" alt=""><span class="pcs">${c.qty} PCS</span>${rush ? '<span class="rush">⚡ EXPRESS</span>' : ''}${hot > 1 ? `<span class="rush hotb">🔥 ×${hot}</span>` : ''}</div>
    <div class="body">
      ${cycle ? '<div class="cycle"><button data-act="cycle" data-dir="-1" title="Previous contract">‹</button><button data-act="cycle" data-dir="1" title="Next contract">›</button></div>' : ''}
      <div class="state ${stateClass}">${st}</div>
      <h3>${esc(c.name)}</h3><div class="client">${esc(c.client)}</div>
      <div class="stats">${stats}</div>${extra}
    </div></div>`;
}
const stat = (label, value, cls = '') => `<div><small>${label}</small><b class="${cls}">${value}</b></div>`;
function bayLevelRow(i) {
  const m = state.machines[i], lvl = m.lvl || 1, b = M.upgradeBlocker(state, i);
  return `<div class="baylvl"><span class="pips">${Array.from({ length: M.MAX_LVL }, (_, j) => `<i class="${j < lvl ? 'on' : ''}"></i>`).join('')}</span>
    <span class="tx">Lv ${lvl} · ${speedOf(m).toFixed(2)}× speed</span>
    ${lvl >= M.MAX_LVL ? '<span class="max">MAX</span>' : `<button class="mini up" data-act="upgrade" data-bay="${i}" ${b ? 'disabled' : ''} title="${b || 'Upgrade to level ' + (lvl + 1)}">⬆ ${money(M.upgradeCost(m))}</button>`}</div>`;
}

function floorPanel() {
  const now = Date.now();
  if (ui.bay >= state.machines.length) ui.bay = 0;
  const i = ui.bay, m = state.machines[i], type = PRINTERS[m.type];
  const o = orderOnBay(i);
  let html = `<div class="ph"><h2>Dispatch desk</h2><span class="meta">${o ? 'Job #' + String(o.id).padStart(3, '0') : bayName(i)}</span></div>`;

  if (state.carrying !== null) {
    const co = state.orders.find(x => x.id === state.carrying), c = product(co), pay = M.payout(state, co, now, true);
    html += jobCard(c, {
      state: 'In your hands', stateClass: 'ready', rush: co.rush, hot: co.mult,
      stats: stat('Payout', money(pay.total), 'money') + stat('Hand bonus', '+' + money(pay.handBonus)) + stat('Express', co.rush ? `<span data-rushleft="${co.id}"></span>` : '—'),
    });
    html += `<button class="cta" data-act="walkbelt">🚚 Walk to shipping belt</button>
      <button class="cta alt" data-act="ship" data-id="${co.id}">Ship from desk (no hand bonus)</button>`;
  } else if (o && o.status === 'Ready') {
    const c = product(o), pay = M.payout(state, o, now);
    const lines = [
      o.mult > 1 && `<span>Hot order <b>×${o.mult}</b></span>`,
      pay.fest && `<span>🎪 Festival <b>×${M.FESTIVAL_MULT}</b></span>`,
      pay.tuneBonus && `<span>Tune bonus <b>+${money(pay.tuneBonus)}</b></span>`,
      pay.comboBonus && `<span>Combo ×${o.combo} <b>+${money(pay.comboBonus)}</b></span>`,
      pay.critBonus && `<span>Critical job <b class="${pay.critBonus < 0 ? 'neg' : ''}">${pay.critBonus > 0 ? '+' : '−'}${money(Math.abs(pay.critBonus))}</b></span>`,
      o.rush && `<span>Express bonus <b data-rushbonus="${o.id}">+${money(Math.round(pay.base * M.RUSH_BONUS))}</b></span>`,
      pay.starBonus && `<span>Brand stars <b>+${money(pay.starBonus)}</b></span>`,
    ].filter(Boolean).join('');
    html += jobCard(c, {
      state: 'Ready to ship', stateClass: 'ready', rush: o.rush, hot: o.mult,
      stats: stat('Payout', money(pay.total), 'money') + stat('Shipped to', esc(c.client.split(' ')[0])) + stat('Express', o.rush ? `<span data-rushleft="${o.id}"></span>` : '—'),
      extra: lines ? `<div class="breakdown">${lines}</div>` : '',
    });
    html += `<div class="row2"><button class="cta green" data-act="ship" data-id="${o.id}">💵 Ship now</button><button class="cta" data-act="pickup" data-id="${o.id}">📦 Carry +10%</button></div>
      <div class="sub">Carry the box to the shipping belt for a hand-delivery bonus.</div>`;
  } else if (o && o.status === 'Printing') {
    const c = product(o), jammed = m.jam > now, dark = state.power > now;
    html += jobCard(c, {
      state: jammed ? '🔧 Jammed — print paused' : dark ? '⚡ Power out — paused' : o.crit ? '⚠️ Critical job' : 'On the print bed', stateClass: jammed || dark || o.crit ? 'alert' : 'printing', rush: o.rush, hot: o.mult,
      stats: stat('Payout', money(M.payout(state, o, now).total), 'money') + stat('Filament', grams(M.gramsFor(state, c))) + stat('Time left', `<span data-left="${i}"></span>`),
    });
    html += `<div class="prog"><div class="lbl"><span>${bayName(i)} · ${type.name}</span><b data-pct="${i}"></b></div><div class="track"><i data-prog="${i}"></i></div></div>`;
    if (jammed) html += `<button class="cta red" data-act="fixjam" data-bay="${i}">🔧 Clear the jam <kbd>B</kbd></button>`;
    else if (dark) html += `<button class="cta red" data-act="breaker">⚡ Reset the breaker <kbd>B</kbd></button>`;
    if (!o.tune) html += `<button class="cta ${o.crit ? 'warnb' : ''}" data-act="tune" data-id="${o.id}">📈 Tune this print${o.crit ? ' · critical!' : ''}</button><div class="sub">${o.crit ? 'Critical: tuned pays +60%, untuned pays 40% less.' : 'Time the nozzle for a faster print and bonus cash.'}${state.combo ? ` · Combo ×${state.combo}` : ''}</div>`;
    else html += `<button class="cta alt" disabled>${o.tune === 'perfect' ? '✨ Perfect tune locked in (+20%)' : o.tune === 'good' ? '✅ Good tune locked in (+10%)' : '❌ Tune missed'}</button>`;
  } else {
    const c = contract(ui.featured);
    const t = Math.ceil(M.jobDuration(state, c, m) / 1000);
    const short = !M.canAfford(state, c);
    html += jobCard(c, {
      state: short ? 'Low filament' : 'Ready to print', cycle: true, rush: ui.express,
      stats: stat('Payout', money(c.pay * (ui.express ? 1 + M.RUSH_BONUS : 1) * M.payMult(state)), 'money') + stat('Filament', grams(M.gramsFor(state, c))) + stat('Print time', t + 's'),
    });
    if (short) html += `<button class="cta" data-act="buy" data-key="${c.g > 1000 ? 'bulk' : 'spool'}">🧵 Buy ${c.g > 1000 ? 'bulk filament · ' + money(SUPPLIES.bulk.cost) : 'filament spool · ' + money(SUPPLIES.spool.cost)}</button>`;
    else html += `<button class="cta" data-act="print" data-key="${c.key}">▶ Start print${ui.express ? ' · express' : ''}</button>`;
    html += `<div class="sub">🖨️ ${bayName(i)} · ${type.name}</div>`;
  }
  html += bayLevelRow(i);

  html += `<div class="sec">Printer bays <button data-act="tab" data-tab="build" data-sub="printers">Build ›</button></div><div class="list">`;
  state.machines.forEach((mm, j) => {
    const oo = orderOnBay(j), t = PRINTERS[mm.type];
    const pill = oo ? (oo.status === 'Ready' ? '<span class="pill ready">Ready</span>' : '<span class="pill printing">Printing</span>') : '<span class="pill">Idle</span>';
    html += `<button class="item ${j === i ? 'sel' : ''}" data-act="bay" data-bay="${j}"><span class="ic sm">🖨️</span>
      <span class="tx"><b>${t.name} <em class="lv">Lv ${mm.lvl || 1}</em></b><span>${bayName(j)} · ${oo ? esc(product(oo).name) : t.summary}</span></span>${pill}</button>`;
  });
  html += '</div>';

  const queued = state.orders.filter(o => o.status === 'Queued');
  if (queued.length) {
    html += `<div class="sec">Queue <span class="meta">${state.staff ? state.staff + ' assistant' + (state.staff > 1 ? 's' : '') + ' on shift' : 'Start manually'}</span></div><div class="list">`;
    for (const q of queued) {
      const c = product(q), ok = M.canAfford(state, c), bay = M.idleBay(state);
      html += `<div class="item"><span class="ic"><img src="${art(c.key, c.hue)}" alt=""></span><span class="tx"><b>${esc(c.name)}${q.rush ? ' ⚡' : ''}${q.mult > 1 ? ' 🔥' : ''}</b><span>${grams(M.gramsFor(state, c))}${ok ? '' : ' · need filament'}</span></span>
        ${bay >= 0 && ok ? `<button class="mini" data-act="startq" data-id="${q.id}" data-bay="${bay}">Start</button>` : ''}<button class="mini" data-act="cancel" data-id="${q.id}">✕</button></div>`;
    }
    html += '</div>';
  }
  const auto = [state.staff && `👷 ${state.staff} assistant${state.staff > 1 ? 's' : ''}`, state.clerk && '🧾 Clerk shipping', state.supply && '🚚 Supply contract'].filter(Boolean);
  if (auto.length) html += `<div class="autobar">${auto.map(a => `<span>${a}</span>`).join('')}</div>`;
  if (state.log.length) html += `<div class="sec">Shop log</div><div class="logs">${state.log.slice(0, 5).map(l => `<div>${esc(l)}</div>`).join('')}</div>`;
  return html;
}

function ordersPanel() {
  let html = `<div class="ph"><h2>Order board</h2><span class="meta">${state.orders.length} / ${M.MAX_ORDERS} active</span></div>`;
  if (state.hot.length) {
    html += `<div class="sec">🔥 Hot orders <span class="meta">Premium pay · limited time</span></div><div class="list">`;
    for (const h of state.hot) {
      const c = contract(h.key);
      html += `<button class="item hot" data-act="hot" data-key="${h.key}"><span class="ic"><img src="${art(c.key, c.hue)}" alt=""></span>
        <span class="tx"><b>${esc(c.name)} <i class="mult">×${h.mult}</i></b><span>${esc(h.client)} · ${grams(M.gramsFor(state, c))} · <em data-hotleft="${h.key}"></em></span></span>
        <span class="end"><b>${money(c.pay * h.mult * M.payMult(state))}</b><span>${M.idleBay(state) >= 0 ? 'Print ›' : 'Queue ›'}</span></span></button>`;
    }
    html += '</div>';
  }
  html += `<div class="seg" style="margin-top:12px"><button class="${ui.express ? '' : 'on'}" data-act="express" data-v="0">Standard</button><button class="${ui.express ? 'on' : ''}" data-act="express" data-v="1">⚡ Express +30%</button></div>
    <p class="note">${ui.express ? 'Express pays 30% more if you ship within 12 s of the print finishing.' : 'Pick a contract to start printing. Busy bays and low filament send new orders to the queue.'}</p>
    <div class="sec">Available contracts <span class="meta">${state.stars ? '⭐ +' + state.stars * 15 + '% incl.' : 'Base payout'}</span></div><div class="list">`;
  for (const c of unlocked()) {
    html += `<button class="item" data-act="print" data-key="${c.key}" data-anybay="1"><span class="ic"><img src="${art(c.key, c.hue)}" alt=""></span>
      <span class="tx"><b>${esc(c.name)}</b><span>${esc(c.client)} · ${grams(M.gramsFor(state, c))} · ${c.t}s</span></span>
      <span class="end"><b>${money(c.pay * (ui.express ? 1 + M.RUSH_BONUS : 1) * M.payMult(state))}</b><span>${M.idleBay(state) >= 0 ? 'Print ›' : 'Queue ›'}</span></span></button>`;
  }
  html += '</div>';
  const locked = CONTRACTS.filter(c => M.designLock(state, c));
  if (locked.length) {
    html += `<div class="sec">Locked designs <span class="meta">🔒</span></div><div class="list">`;
    for (const c of locked) html += `<div class="item locked"><span class="ic"><img src="${art(c.key, c.hue)}" alt="" style="filter:grayscale(1)"></span><span class="tx"><b>${esc(c.name)}</b><span>${esc(c.client)} · ${grams(M.gramsFor(state, c))}</span></span><span class="end"><b style="color:var(--muted)">${money(c.pay)}</b><span style="color:var(--muted)">🔒 ${esc(M.designLock(state, c))}</span></span></div>`;
    html += '</div>';
  }
  if (state.orders.length) {
    html += `<div class="sec">Active orders</div><div class="list">`;
    for (const o of state.orders) {
      const c = product(o);
      const pill = o.status === 'Ready' ? '<span class="pill ready">Ready</span>' : o.status === 'Printing' ? `<span class="pill printing">${bayName(o.bay)}</span>` : '<span class="pill queued">Queued</span>';
      html += `<div class="item"><span class="ic"><img src="${art(c.key, c.hue)}" alt=""></span><span class="tx"><b>${esc(c.name)}${o.rush ? ' ⚡' : ''}${o.mult > 1 ? ' 🔥' : ''}</b><span>#${String(o.id).padStart(3, '0')} · ${esc(c.client)}</span></span>${pill}
        ${o.status === 'Ready' && state.carrying !== o.id ? `<button class="mini" data-act="ship" data-id="${o.id}">Ship</button>` : ''}${o.status === 'Queued' ? `<button class="mini" data-act="cancel" data-id="${o.id}">✕</button>` : ''}</div>`;
    }
    html += '</div>';
  }
  return html;
}

function buildPanel() {
  const cap = M.capacity(state);
  let html = `<div class="ph"><h2>Build shop</h2><span class="meta">${state.machines.length} / ${cap} bays</span></div>
    <div class="seg">${['printers', 'supplies', 'upgrades'].map(k => `<button class="${ui.sub === k ? 'on' : ''}" data-act="sub" data-sub="${k}">${k[0].toUpperCase() + k.slice(1)}</button>`).join('')}</div><div class="list" style="margin-top:12px">`;
  const row = (key, item, desc) => {
    const b = M.blocker(state, key);
    return `<div class="item ${b === 'Installed' ? 'owned' : ''}"><span class="ic"><img src="${art(key)}" alt=""></span><span class="tx"><b>${item.name}</b><span>${desc}</span></span>
      <button class="buy" data-act="buy" data-key="${key}" ${b ? 'disabled' : ''}>${b === 'Installed' ? '✓ Owned' : b || money(M.costOf(state, key))}</button></div>`;
  };
  if (ui.sub === 'printers') {
    for (const [k, p] of Object.entries(PRINTERS)) html += row(k, p, `${p.summary} · ${p.speed}× speed`);
    html += `</div><div class="sec">Your bays <span class="meta">Upgrade: +20% speed per level</span></div><div class="list">`;
    state.machines.forEach((m, i) => {
      const lvl = m.lvl || 1, b = M.upgradeBlocker(state, i);
      html += `<div class="item"><span class="ic sm">🖨️</span><span class="tx"><b>${bayName(i)} · ${PRINTERS[m.type].name}</b><span><span class="pips sm">${Array.from({ length: M.MAX_LVL }, (_, j) => `<i class="${j < lvl ? 'on' : ''}"></i>`).join('')}</span> Lv ${lvl} · ${speedOf(m).toFixed(2)}×</span></span>
        ${lvl >= M.MAX_LVL ? '<span class="pill ready">MAX</span>' : `<button class="buy" data-act="upgrade" data-bay="${i}" ${b ? 'disabled' : ''}>${b ? b : '⬆ ' + money(M.upgradeCost(m))}</button>`}</div>`;
    });
    html += `</div><p class="note">Each printer runs its own batch. Tap a machine on the floor to use that bay.${state.expanded ? '' : ' Buy the <b>Foundry annex</b> under Upgrades for six more bays.'}</p>`;
  } else if (ui.sub === 'supplies') {
    for (const [k, p] of Object.entries(SUPPLIES)) html += row(k, p, p.summary);
    html += `</div><p class="note">On hand: <b>${grams(state.material)}</b>. Every batch consumes filament when it starts.${state.supply ? ' Your supply contract restocks below 1,500 g.' : ''}</p>`;
  } else {
    for (const [k, p] of Object.entries(UPGRADES)) html += row(k, p, p.summary + (k === 'staff' ? ` (${state.staff}/3 hired)` : ''));
    html += '</div>';
  }
  return html;
}

function careerPanel() {
  const lvl = level(state), done = MISSIONS.filter(m => state.claimed.includes(m.id)).length;
  const avail = M.starsAvailable(state), canF = (state.runRevenue || 0) >= M.FRANCHISE_MIN && avail >= 1;
  const nextStar = M.nextStarAt(state);
  let html = `<div class="ph"><h2>Career</h2><span class="meta">Level ${pad2(lvl)}</span></div>
    <div class="rankcard"><small>FACTORY RANK${state.stars ? ' · ' + '⭐'.repeat(Math.min(5, state.stars)) + (state.stars > 5 ? '×' + state.stars : '') : ''}</small><h3>${M.rank(state)}</h3>
      <div class="lbl"><span>Level ${lvl}</span><b>${M.xpInLevel(state)} / ${M.xpNeed(state)} XP</b></div><div class="track"><i style="width:${M.xpPct(state).toFixed(1)}%"></i></div></div>
    <div class="tiles"><div><small>Revenue</small><b>${money(state.revenue)}</b></div><div><small>Shipped</small><b>${state.completed}</b></div><div><small>Hot orders</small><b>${state.hotShipped || 0}</b></div></div>
    <div class="row2" style="margin-top:10px"><button class="cta alt" style="margin:0;font-size:14px" data-act="map">🗺️ District map</button><button class="cta alt" style="margin:0;font-size:14px" data-act="journal">⭐ Journal ${state.district.relics.length}/${D.RELICS.length}</button></div>
    <div class="sec">Franchise <span class="meta">⭐ ${state.stars || 0} star${state.stars === 1 ? '' : 's'} · +${(state.stars || 0) * 15}% payouts</span></div>
    <div class="franchise ${canF ? 'ready' : ''}"><img src="${art('star')}" alt="">
      <div class="tx"><b>${canF ? `Sell for +${avail} brand star${avail > 1 ? 's' : ''}` : 'Grow this shop to franchise'}</b>
      <p>Start shop #${(state.franchises || 0) + 2} with ${money(500 + 500 * ((state.stars || 0) + Math.max(1, avail)) + 5000 * M.perk(state, 'investor'))}, and every payout +15% per star, forever. Districts, blueprints, Easter eggs, objectives and your catalog carry over.</p>
      <div class="track"><i style="width:${Math.min(100, (state.runRevenue || 0) / (canF ? nextStar : M.FRANCHISE_MIN) * 100).toFixed(1)}%"></i></div>
      <small>${money(state.runRevenue || 0)} this shop · ${canF ? 'next star at ' + money(nextStar) : 'franchise at ' + money(M.FRANCHISE_MIN)}</small></div>
      ${canF ? '<button class="buy" data-act="franchise">Franchise</button>' : ''}</div>
    <div class="sec">Legacy perks <span class="meta">Kept through every franchise</span></div><div class="list">${Object.entries(M.PERKS).map(([id, p]) => {
      const L = M.perk(state, id), b = M.perkBlocker(state, id);
      return `<div class="item"><span class="ic"><img src="${art('perk', p.hue)}" alt=""></span><span class="tx"><b>${p.icon} ${p.name} <em class="lv">${L}/${p.max}</em></b><span>${L ? p.desc(L) + ' · next: ' : ''}${L < p.max ? p.desc(L + 1) : 'Maxed out'}</span></span>
        ${L >= p.max ? '<span class="pill ready">MAX</span>' : `<button class="buy" data-act="perk" data-id="${id}" ${b ? 'disabled' : ''}>${b || money(M.perkCost(state, id))}</button>`}</div>`;
    }).join('')}</div>
    <div class="sec">Achievements <span class="meta">${Object.keys(state.ach).length} / ${M.ACHIEVEMENTS.length}</span></div>
    <div class="achs">${M.ACHIEVEMENTS.map(a => { const at = state.ach[a.id]; return `<div class="ach ${at ? 'got' : ''}" title="${esc(a.desc)}"><span>${at ? a.icon : '🔒'}</span><b>${esc(a.name)}</b><small>${at ? new Date(at).toLocaleDateString() : esc(a.desc)}</small></div>`; }).join('')}</div>
    <div class="sec">Shift objectives <span class="meta">${done} / ${MISSIONS.length}</span></div><div class="list">`;
  for (const m of MISSIONS) {
    const v = Math.min(m.goal, m.read(state)), claimed = state.claimed.includes(m.id), ready = !claimed && v >= m.goal;
    html += `<div class="item mission ${ready ? 'done' : ''} ${claimed ? 'claimed' : ''}"><span class="ic sm">${claimed ? '✅' : ready ? '🎁' : '🚩'}</span>
      <span class="tx"><b>${m.name}</b><span>${m.desc}</span></span>
      ${ready ? `<button class="buy" data-act="claim" data-id="${m.id}">Claim ${money(m.prize)}</button>` : `<span class="end">${v}/${m.goal}<em>${money(m.prize)}</em></span>`}</div>`;
  }
  html += `</div><div class="sec">Product catalog <span class="meta">${Object.keys(state.collection).length} / ${CONTRACTS.length}</span></div><div class="chips">`;
  for (const c of CONTRACTS) html += `<span class="chip ${state.collection[c.key] ? '' : 'off'}"><img src="${art(c.key, c.hue)}" alt="">${state.collection[c.key] || 0}× ${esc(c.name.split(' ').slice(-1)[0])}</span>`;
  return html + '</div>';
}

function ticketHTML() {
  const i = ui.bay < state.machines.length ? ui.bay : 0;
  const o = orderOnBay(i);
  let small, name, detail, btn, c;
  if (state.carrying !== null) {
    const co = state.orders.find(x => x.id === state.carrying); c = product(co);
    small = 'Carrying'; name = c.name; detail = 'Drop at the shipping belt · +10%'; btn = `<button class="cta" style="margin:0;width:auto;padding:10px 16px" data-act="walkbelt">🚚 Deliver</button>`;
  } else if (o?.status === 'Ready') {
    c = product(o); small = `${bayName(i)} · Ready`; name = c.name; detail = `${money(M.payout(state, o).total)} · box waiting`;
    btn = `<button class="cta green" style="margin:0;width:auto;padding:10px 16px" data-act="ship" data-id="${o.id}">💵 Ship</button>`;
  } else if (o?.status === 'Printing') {
    c = product(o); small = `${bayName(i)} · Printing${o.mult > 1 ? ' · 🔥' : ''}`; name = c.name; detail = `${money(M.payout(state, o).total)} · <span data-left="${i}"></span> left`;
    btn = o.tune ? '' : `<button class="cta" style="margin:0;width:auto;padding:10px 16px" data-act="tune" data-id="${o.id}">📈 Tune printer</button>`;
  } else {
    c = contract(ui.featured); small = 'Next batch'; name = c.name; detail = `${money(c.pay * M.payMult(state))} · ${c.qty} pieces`;
    btn = `<button class="cta" style="margin:0;width:auto;padding:10px 16px" data-act="print" data-key="${c.key}">▶ Print batch</button>`;
  }
  return `<button class="peek" data-act="tab" data-tab="floor"><img src="${art(c.key, c.hue)}" alt=""><span><small>${small}</small><b>${esc(name)}</b><span class="d">${detail}</span></span></button>${btn}<span class="bar"><i data-prog="${o?.status === 'Printing' ? i : -1}"></i></span>`;
}

function missionHTML() {
  const m = M.nextMission(state);
  if (!m) return `<span class="flag">🏆</span><span><small>All objectives</small><strong>Factory tycoon!</strong></span>`;
  const v = Math.min(m.goal, m.read(state)), done = v >= m.goal;
  return `<span class="flag">${done ? '🎁' : '🚩'}</span><span><small>Next goal</small><strong>${m.name}</strong></span><span class="side">${done ? 'Claim ' + money(m.prize) : v + '/' + m.goal + ' ›'}</span>`;
}

function renderUI() {
  const panel = { floor: floorPanel, orders: ordersPanel, build: buildPanel, career: careerPanel }[ui.tab]();
  if (panel !== ui.panelHTML) { const sc = $('panel').scrollTop; $('panel').innerHTML = panel; $('panel').scrollTop = sc; ui.panelHTML = panel; }
  const t = ticketHTML(); if (t !== ui.ticketHTML) { $('ticket').innerHTML = t; ui.ticketHTML = t; }
  const mi = missionHTML(); if (mi !== ui.missionHTML) { $('missionBar').innerHTML = mi; ui.missionHTML = mi; }
  const m = M.nextMission(state);
  $('missionBar').classList.toggle('done', !!m && m.read(state) >= m.goal);
  $('missionBar').title = m ? m.desc : 'Every objective complete';
  ui.step = state.guideOn === false ? null : nextStep();
  const ev = eventBarHTML(Date.now());
  if (ev !== ui.eventHTML) { $('eventBar').innerHTML = ev; $('eventBar').hidden = !ev; ui.eventHTML = ev; $('eventBar').className = 'eventbar ' + (state.power > Date.now() || state.machines.some(m => m.jam > Date.now()) ? 'alert' : 'fest'); }
  const isStalled = stalled();
  $('material').closest('.vital').classList.toggle('low', isStalled || state.material < 300);
  if (isStalled && !ui.stallWarned) { ui.stallWarned = true; sfx.error(); toast('🧵 Out of filament — bays are stalled. Press R to restock.', 'warn', 4200); }
  if (!isStalled) ui.stallWarned = false;
  $('combo').hidden = !(state.combo > 1); $('combo').textContent = `🎯 Combo ×${state.combo}`;
  const g = ui.step ? `<i class="arr">➤</i><span class="gi">${ui.step.icon}</span><span class="gt"><small>Next step</small><b>${esc(ui.step.text)}</b></span><em class="gd"></em>` : '';
  if (g !== ui.guideHTML) { $('guide').innerHTML = g; $('guide').hidden = !g; ui.guideHTML = g; $('guide').classList.toggle('walk', !!ui.step?.st); }
  document.querySelectorAll('.tabs button').forEach(b => b.classList.toggle('on', b.dataset.tab === ui.tab));
  const readyCount = state.orders.filter(o => o.status === 'Ready').length;
  const floorTab = document.querySelector('.tabs [data-tab=floor]');
  let badge = floorTab.querySelector('.badge');
  if (readyCount && !badge) { badge = document.createElement('i'); badge.className = 'badge'; floorTab.append(badge); }
  if (badge) readyCount ? (badge.textContent = readyCount) : badge.remove();
  const claimable = MISSIONS.some(m => !state.claimed.includes(m.id) && m.read(state) >= m.goal);
  const careerTab = document.querySelector('.tabs [data-tab=career]');
  let cb = careerTab.querySelector('.badge');
  if (claimable && !cb) { cb = document.createElement('i'); cb.className = 'badge'; cb.textContent = '!'; careerTab.append(cb); }
  if (!claimable && cb) cb.remove();
  const hot2 = state.hot.some(h => h.mult >= 2);
  const ordersTab = document.querySelector('.tabs [data-tab=orders]');
  let ob = ordersTab.querySelector('.badge');
  if (hot2 && !ob) { ob = document.createElement('i'); ob.className = 'badge hot'; ob.textContent = '🔥'; ordersTab.append(ob); }
  if (!hot2 && ob) ob.remove();
  if (state.district.view === 'first') { if (fp) { fp.focusKey = null; } } else world.game.onHint(world.near);
  // HUD
  $('material').textContent = grams(state.material);
  $('level').textContent = pad2(level(state));
  $('xpFill').style.width = M.xpPct(state).toFixed(1) + '%';
  $('stars').hidden = !state.stars; $('stars').textContent = '⭐' + state.stars;
  const busy = state.machines.filter(m => m.job).length, cap = M.capacity(state);
  $('bayStatus').textContent = busy ? `${busy} / ${state.machines.length} printing` : `${state.machines.length} printer${state.machines.length > 1 ? 's' : ''} online`;
  $('bayMeter').innerHTML = Array.from({ length: cap }, (_, i) => `<i class="${i < state.machines.length ? (state.machines[i].job ? 'busy' : 'on') : ''}"></i>`).join('');
}

// Per-frame values that would otherwise force a full panel rebuild.
let shownCash = state.cash, clockText = '';
function liveUpdate(now, dt) {
  document.querySelectorAll('[data-left]').forEach(el => { const m = state.machines[+el.dataset.left]; el.textContent = m?.job ? secsLeft(m.job) + 's' : '—'; });
  document.querySelectorAll('[data-prog]').forEach(el => { const m = state.machines[+el.dataset.prog]; el.style.width = (m?.job ? M.progress(m.job, now) * 100 : 0) + '%'; });
  document.querySelectorAll('[data-pct]').forEach(el => { const m = state.machines[+el.dataset.pct]; el.textContent = m?.job ? Math.floor(M.progress(m.job, now) * 100) + '%' : ''; });
  document.querySelectorAll('[data-rushleft]').forEach(el => {
    const o = state.orders.find(o => o.id === +el.dataset.rushleft);
    const left = o ? Math.ceil((o.deadline - now) / 1000) : 0;
    el.textContent = left > 0 ? left + 's' : 'Expired';
    el.style.color = left > 0 ? '#c2410c' : '#8a8f96';
  });
  document.querySelectorAll('[data-hotleft]').forEach(el => {
    const h = state.hot.find(h => h.key === el.dataset.hotleft);
    const left = h ? Math.ceil((h.until - now) / 1000) : 0;
    el.textContent = left > 0 ? '⏱ ' + mmss(left) : 'expired';
    el.classList.toggle('soon', left <= 20);
  });
  document.querySelectorAll('[data-until]').forEach(el => { const left = Math.max(0, Math.ceil((+el.dataset.until - now) / 1000)); el.textContent = mmss(left); });
  // Cash counts up/down toward the real value.
  if (shownCash !== state.cash) {
    const d = state.cash - shownCash;
    shownCash = Math.abs(d) < 1 ? state.cash : shownCash + d * Math.min(1, dt * 6);
    $('cash').textContent = money(shownCash);
  }
  // Guide arrow + distance in first person; clock.
  const gEl = $('guide');
  if (ui.step && !gEl.hidden) {
    const c = isFirst() && ui.step.st ? fp.compass(ui.step.st) : null;
    gEl.classList.toggle('compass', !!c);
    if (c) {
      gEl.querySelector('.arr').style.transform = `rotate(${(c.angle - Math.PI / 2).toFixed(3)}rad)`;
      const d = gEl.querySelector('.gd'); const txt = c.dist < 2.4 ? 'here' : Math.round(c.dist) + ' m';
      if (d.textContent !== txt) d.textContent = txt;
    }
  }
  if (isFirst()) {
    const { hours, night } = fp.clock(), h = Math.floor(hours), mm = Math.floor((hours - h) * 6) * 10;
    const txt = `${night > 0.5 ? '🌙' : '☀️'} ${((h + 11) % 12) + 1}:${pad2(mm)} ${h < 12 ? 'AM' : 'PM'}`;
    if (txt !== clockText) { $('clock').textContent = txt; clockText = txt; sfx.night = night > 0.5; }
  }
}

// ---------- events ----------
document.addEventListener('click', e => {
  const b = e.target.closest('[data-act]');
  if (!b || b.disabled) return;
  const d = b.dataset, act = d.act;
  sfx.ensure();
  switch (act) {
    case 'tab': setTab(d.tab, d.sub); sfx.click(); break;
    case 'sub': ui.sub = d.sub; sfx.click(); break;
    case 'bay': ui.bay = +d.bay; sfx.click(); break;
    case 'print': startPrint(d.key, d.anybay ? -1 : ui.bay, ui.express); break;
    case 'hot': acceptHot(d.key); break;
    case 'startq': startQueued(+d.id, +d.bay); break;
    case 'cancel': M.cancel(state, +d.id); sfx.click(); commit(); break;
    case 'ship': shipOrder(+d.id); break;
    case 'pickup': pickUp(+d.id); break;
    case 'tune': openTune(+d.id); break;
    case 'lock': ui.lock?.(); break;
    case 'buy': buy(d.key); break;
    case 'upgrade': upgradeBay(+d.bay); break;
    case 'claim': claim(d.id); break;
    case 'franchise': franchise(b); break;
    case 'express': ui.express = d.v === '1'; sfx.click(); break;
    case 'guide': followStep(); break;
    case 'collect': { closeModal(); const off = state.offline; state.offline = null; if (off?.earned > 0) { sfx.cash(); coins(Math.min(16, 4 + off.shipped)); } commit(); break; }
    case 'cycle': {
      const list = unlocked(), i = list.findIndex(c => c.key === ui.featured);
      ui.featured = list[(i + +d.dir + list.length) % list.length].key; sfx.click(); break;
    }
    case 'walkbelt':
      if (isFirst()) { fp.goTo({ kind: 'belt' }); break; }
      { const st = world.stations().find(s => s.kind === 'belt'); world.target = { x: st.ax, y: st.ay, station: st }; break; }
    case 'view': setView(state.district.view === 'first' ? 'overview' : 'first'); sfx.click(); break;
    case 'map': openMap(); sfx.click(); break;
    case 'journal': openJournal(); sfx.click(); break;
    case 'scan': scan(); break;
    case 'travel': travel(d.id); break;
    case 'fpuse': if (fp?.focus) fp.activate(fp.focus); break;
    case 'duelstart': startDuel(d.diff); break;
    case 'serpentstart': startSerpent(d.diff); break;
    case 'lane': serpentLane(+d.lane); break;
    case 'bossmenu': openBoss(); break;
    case 'serpentmenu': openSerpent(); break;
    case 'race': openRace(); break;
    case 'stall': openStall(); break;
    case 'racego': raceAction(); break;
    case 'stallprice': stallPrice(+d.tier); break;
    case 'breaker': openBreaker(); break;
    case 'fixjam': openJam(+d.bay); break;
    case 'switch': ui.flip?.(+d.n); break;
    case 'arrow': ui.arrow?.(d.k); break;
    case 'festprint': fixEvent(); break;
    case 'perk': buyPerk(d.id); break;
    case 'relay': relay(+d.ch); break;
    case 'replay': if (duel?.mode === 'echo' && duel.replays > 0) { const r = duel.replays - 1; playPattern(); duel.replays = r; } break;
    case 'vaultorders': closeModal(); setTab('orders'); break;
    case 'mission': {
      const m = M.nextMission(state);
      if (m && m.read(state) >= m.goal) claim(m.id); else { setTab('career'); sfx.click(); }
      break;
    }
    case 'zoom': world.zoomed = !world.zoomed; sfx.click(); break;
    case 'sound': sfx.enabled = !sfx.enabled; syncSound(); sfx.click(); commit(); break;
    case 'music': {
      if (!sfx.enabled) { sfx.enabled = true; state.music = true; } else state.music = state.music === false;
      syncSound(); sfx.click(); toast(state.music !== false ? '🎵 Music on' : '🎵 Music off'); commit(); break;
    }
    case 'settings': openSettings(); break;
    case 'help': openHelp(); break;
    case 'close': closeModal(); break;
    case 'reset':
      if (b.dataset.armed) { try { store.removeItem(M.SAVE_KEY); } catch {} resetting = true; location.reload(); }
      else { b.dataset.armed = '1'; b.textContent = 'Tap again to erase everything'; }
      break;
  }
  dirty = true;
});
$('modal').addEventListener('pointerdown', e => { if (e.target === $('modal') && !ui.lock) closeModal(); });
addEventListener('keydown', e => {
  if ($('modal').classList.contains('open')) {
    if (e.key === 'Escape') closeModal();
    if (ui.keys && ui.keys(e)) return;
    if ((e.key === ' ' || e.key === 'Enter') && ui.lock) { e.preventDefault(); if (!e.repeat) ui.lock(); }
    if (['1', '2', '3'].includes(e.key) && !e.repeat) {
      if (duel && duel.mode === 'echo') relay(duel.order[+e.key - 1]);
      else if (song) serpentLane(+e.key - 1);
    }
    return;
  }
  if (e.target.closest('input')) return;
  const tabs = { 1: 'floor', 2: 'orders', 3: 'build', 4: 'career' };
  if (tabs[e.key]) { setTab(tabs[e.key]); sfx.click(); }
  const k = e.key.toLowerCase();
  if (k === 'z' && state.district.view !== 'first') world.zoomed = !world.zoomed;
  if (k === 'm' && !e.repeat) { openMap(); sfx.click(); }
  if (k === 'q' && !e.repeat) scan();
  if (k === 'g' && !e.repeat) followStep();
  if (e.repeat) return;
  if (k === 'r') restock();
  if (k === 'h') { const h = state.hot[0]; if (h) acceptHot(h.key); else toast('No hot orders right now.'); }
  if (k === 'c') { const m = MISSIONS.find(m => !state.claimed.includes(m.id) && m.read(state) >= m.goal); if (m) claim(m.id); else toast('Nothing to claim yet.'); }
  if (k === 'u') { const i = state.machines.map((m, i) => i).filter(i => !M.upgradeBlocker(state, i)).sort((a, b) => M.upgradeCost(state.machines[a]) - M.upgradeCost(state.machines[b]))[0]; if (i !== undefined) upgradeBay(i); else toast('No upgrade you can afford yet.'); }
  if (k === 'b') fixEvent();
  if (k === 'j') { openJournal(); sfx.click(); }
  if (e.key === '?' || e.key === '/') openHelp();
  dirty = true;
  if (k === 'v' && !e.repeat) { setView(state.district.view === 'first' ? 'overview' : 'first'); sfx.click(); }
});

// Touch joystick
(() => {
  const stick = $('stick'), knob = stick.querySelector('i');
  let id = null;
  const move = e => {
    if (e.pointerId !== id) return;
    const r = stick.getBoundingClientRect(), cx = r.left + r.width / 2, cy = r.top + r.height / 2;
    let dx = (e.clientX - cx) / (r.width / 2), dy = (e.clientY - cy) / (r.height / 2);
    const l = Math.hypot(dx, dy); if (l > 1) { dx /= l; dy /= l; }
    knob.style.transform = `translate(${dx * 32}px, ${dy * 32}px)`;
    world.setStick(dx, dy);
  };
  stick.addEventListener('pointerdown', e => { id = e.pointerId; stick.setPointerCapture(id); move(e); });
  stick.addEventListener('pointermove', move);
  const end = () => { id = null; knob.style.transform = ''; world.setStick(0, 0); };
  stick.addEventListener('pointerup', end); stick.addEventListener('pointercancel', end);
})();

// ---------- world + loop ----------
const world = new FactoryFloor($('world'), {
  state,
  onUse: st => { sfx.ensure(); useStation(st); dirty = true; },
  onHint: st => {
    const h = $('hint');
    if (!st) { h.classList.remove('show'); return; }
    if (state.district.view === 'first') return;
    const what = hintText(st);
    h.innerHTML = `<kbd>E</kbd>${esc(what)}`;
    h.classList.add('show');
  },
});

let fp = null, FPB = null;
try {
  const mod = await import('./fp.js');
  FPB = mod.FP_BAYS;
  fp = new mod.FirstPerson($('fp'), {
    state,
    blocked: () => $('modal').classList.contains('open'),
    onUse: st => { sfx.ensure(); useStation(st); dirty = true; },
    onEnter,
    guide: () => ui.step,
    quality: () => state.quality,
    onTier: t => { state.autoTier = t; commit(); },
    stalled, activityTag, calm,
    onHint: (st, near) => {
      const b = $('fpUse');
      if (!st || state.district.view !== 'first') { b.hidden = true; return; }
      b.hidden = false;
      b.classList.toggle('near', near);
      b.innerHTML = `${near ? '' : '🎯 Walk to '}${esc(near ? hintText(st) : st.kind === 'bay' ? bayName(st.bay) : st.kind === 'relic' ? 'odd object' : st.label)} <kbd>E</kbd>`;
    },
  });
} catch (err) {
  console.warn('First-person view unavailable:', err);
  state.district.view = 'overview';
}
setView(state.district.view);
window.__ft = { state, get fp() { return fp; }, ui, get duel() { return duel; }, get song() { return song; }, get race() { return race; }, get stall() { return stall; } };

let last = performance.now(), tickAcc = 0, hotAcc = 1, clerkAcc = null, bgTick = 0;
function frame(t) {
  const dt = Math.min(0.05, (t - last) / 1000); last = t;
  const now = Date.now();
  tickAcc += dt; hotAcc += dt;
  if (tickAcc > 0.1) {
    tickAcc = 0;
    const r = M.tick(state, now);
    if (r.ready.length) {
      sfx.ready();
      for (const o of r.ready) {
        const [x, y] = baySpot(o.bay); world.burst(x, y, '#ffb05c', 'READY');
        if (isFirst()) fp.celebrate('ready', FPB[o.bay][0], FPB[o.bay][1]);
        if (!state.clerk) toast(`${bayName(o.bay)} finished ${product(o).name.toLowerCase()}.`, 'gold');
      }
      world.near = null; commit();
    }
    if (r.started) { sfx.start(); commit(); }
    if (r.shipped.length) {
      const total = r.shipped.reduce((a, x) => a + x.total, 0);
      sfx.cash(); coins(Math.min(10, 2 + r.shipped.length * 2), originOf('desk'));
      if (isFirst()) fp.shipAnim(true); else world.shipAnim();
      clerkAcc = clerkAcc || { n: 0, total: 0, at: now };
      clerkAcc.n += r.shipped.length; clerkAcc.total += total; clerkAcc.name = product(r.shipped[0].order).name.toLowerCase();
      const lv = Math.max(0, ...r.shipped.map(x => x.levelUp));
      if (lv) levelUp(lv);
      commit();
    }
    if (clerkAcc && now - clerkAcc.at > 2500) { toast(`🧾 Clerk shipped ${clerkAcc.n > 1 ? clerkAcc.n + ' orders' : clerkAcc.name} · +${money(clerkAcc.total)}`, 'good'); clerkAcc = null; }
    if (r.rescued) { flash('material'); toast('🧵 Out of filament and cash: your supplier fronted you a free 1,000 g spool.', 'gold', 4200); commit(); }
    if (r.bought) { flash('material'); toast(`🚚 Supply contract delivered ${r.bought * 5} kg of filament · −${money(r.bought * SUPPLIES.bulk.cost)}`); commit(); }
  }
  if (hotAcc > 1) {
    hotAcc = 0;
    const before = new Set(state.hot.map(h => h.key + h.until)), n0 = state.hot.length;
    M.refreshHot(state, now);
    const fresh = state.hot.filter(h => !before.has(h.key + h.until));
    if (fresh.length || state.hot.length !== n0) dirty = true;
    for (const h of fresh) if (h.mult >= 2) toast(`🔥 2× hot order: ${contract(h.key).name.toLowerCase()} · ${h.client}`, 'gold', 3600);
    eventStep(); checkAch();
    if (ui.eventHTML || (state.power === 0 && ui.lastPower)) dirty = true;
    ui.lastPower = state.power;
  }
  // Behind an open dialog the scene is blurred anyway: redraw it at a fraction of the rate.
  bgTick = $('modal').classList.contains('open') ? (bgTick + 1) % 5 : 0;
  if (isFirst()) { fp.update(dt); if (bgTick === 0) fp.render(now); else fp.lastFrame = 0; }
  else { world.update(dt); if (bgTick === 0) world.render(now); }
  if (dirty) { renderUI(); dirty = false; }
  liveUpdate(now, dt);
  drawFx(dt);
  if (saveTimer > 0) { saveTimer -= dt; if (saveTimer <= 0) persist(); }
  requestAnimationFrame(frame);
}
// Player position changes constantly; save it occasionally.
setInterval(persist, 5000);
addEventListener('pagehide', persist);
document.addEventListener('visibilitychange', () => { if (document.hidden) persist(); });

$('cash').textContent = money(state.cash);
applyStyle();
syncSound();
renderUI();
requestAnimationFrame(frame);
if (firstVisit) setTimeout(openHelp, 400);
else if (state.offline) setTimeout(() => openOffline(state.offline), 300);
else if (state.orders.some(o => o.status === 'Ready')) toast('Welcome back — finished prints are waiting.', 'gold');
persist();
