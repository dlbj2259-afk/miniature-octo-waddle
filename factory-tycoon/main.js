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
  const o = M.accept(state, key, rush, Date.now(), bay);
  if (!o) { sfx.error(); return toast('That contract is locked.', 'warn'); }
  afterAccept(o, c, rush);
}
function afterAccept(o, c, rush) {
  if (o.status === 'Printing') {
    sfx.start();
    ui.bay = o.bay;
    toast(`${bayName(o.bay)} started ${c.name.toLowerCase()}${rush ? ' · express' : ''}${o.mult > 1 ? ' · 🔥 ×' + o.mult : ''}.`);
  } else {
    sfx.click();
    toast(!M.canAfford(state, c) ? `Queued — need ${grams(c.g)} filament.` : 'Queued — waiting for a free bay.', 'gold');
  }
  commit();
}
function acceptHot(key) {
  const i = state.hot.findIndex(h => h.key === key);
  if (i < 0) { sfx.error(); return toast('That hot order just expired.', 'warn'); }
  if (state.orders.length >= M.MAX_ORDERS) { sfx.error(); return toast('Order board is full (12 active).', 'warn'); }
  const mult = state.hot[i].mult;
  const o = M.acceptHot(state, i, Date.now(), -1);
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
  const extras = [r.hot && `🔥 ×${r.order.mult}`, r.tuneBonus && `tune +${money(r.tuneBonus)}`, r.rushBonus && `express +${money(r.rushBonus)}`, r.handBonus && `hand +${money(r.handBonus)}`, r.starBonus && `⭐ +${money(r.starBonus)}`].filter(Boolean).join(' · ');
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
    return o?.status === 'Ready' ? `Collect box · ${name}` : m.job ? (o && !o.tune ? `Tune printer · ${name}` : `${name} printing`) : `Start print · ${name}`;
  }
  if (st.kind === 'npc') return `Chat with ${st.label}`;
  return {
    belt: state.carrying !== null ? 'Ship box · +10%' : 'Shipping belt', desk: 'Dispatch desk', pad: 'Build a printer', shelf: 'Buy filament',
    annex: 'Foundry annex', scan: state.district.patterns.includes(st.id) ? 'Blueprints scanned' : 'Scan blueprints', relic: 'Inspect odd object',
    boss: state.district.bossWon ? 'Rematch Chief Pontiac.EXE' : 'Challenge boss',
  }[st.kind] || st.label;
}

// ---------- next-step guide ----------
function nextStep() {
  const s = state, now = Date.now();
  if (s.carrying !== null) return { icon: '🚚', text: 'Carry the box to the shipping belt', st: { kind: 'belt' } };
  const ready = s.orders.find(o => o.status === 'Ready');
  if (ready && !s.clerk) return { icon: '📦', text: `Collect the box at ${bayName(ready.bay)}`, st: { kind: 'bay', bay: ready.bay } };
  const cheapest = Math.min(...unlocked().map(c => c.g));
  const idle = s.machines.findIndex((m, i) => !m.job && !s.orders.some(o => o.bay === i && o.status === 'Ready') && !(i < s.staff * 4 && m.last));
  if (idle >= 0 && s.material < cheapest) return { icon: '🧵', text: 'Restock filament at the rack', st: { kind: 'shelf' }, tab: ['build', 'supplies'] };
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

// ---------- Signal Vault boss ----------
let duel = null, duelTimers = [], duelWonBefore = false;
const clearDuelTimers = () => { duelTimers.forEach(clearTimeout); duelTimers = []; };
function openBoss() {
  const d = state.district, ok = D.canDuel(state);
  openModal(`<div class="kicker">Signal Vault</div><h2>Chief Pontiac.EXE</h2>
    <div class="bossintel"><span class="robot"></span><div><b>Rogue factory automaton</b><p class="note" style="margin:4px 0 0">Chief Pontiac.EXE hijacked the print line. Watch his relay pattern, then echo it on Coil, Wave and Core. Three phases, three mistakes allowed.</p></div></div>
    <div class="reward"><b>First clear</b><span>$1,250 · 250 XP · Reactor core lamps</span></div>
    ${ok ? `<button class="cta" data-act="duelstart">⚡ ${d.bossWon ? 'Start rematch' : 'Challenge Chief Pontiac.EXE'}</button>`
      : `<p class="note">Scan both neighborhood blueprint counters to power your relays.</p>
         <div class="seals">${['market', 'garage'].map(k => `<span>${d.patterns.includes(k) ? '✅' : '🔒'} ${D.districtById(k).name}</span>`).join('')}</div>
         <button class="cta alt" data-act="map">🗺️ Find the counters</button>`}`);
}
function renderDuel(msg = '') {
  const shields = duel.mode === 'won' ? 0 : 4 - duel.phase;
  const meters = `<div class="meters"><div class="sh"><small>Boss shields</small><span>${[0, 1, 2].map(i => `<i class="${i < shields ? 'live' : ''}"></i>`).join('')}</span></div>
    <div class="hp" style="text-align:right"><small>Scanner integrity</small><span>${[0, 1, 2].map(i => `<i class="${i < duel.integrity ? 'live' : ''}"></i>`).join('')}</span></div></div>`;
  let body;
  if (duel.mode === 'lost') body = `<h3 class="duelresult">Signal lost</h3><p class="note" style="text-align:center">Your factory is safe. Reconnect the scanner and try again.</p><button class="cta" data-act="duelstart">⚡ Retry encounter</button>`;
  else if (duel.mode === 'won') body = `<h3 class="duelresult win">Vault reclaimed</h3><p class="note" style="text-align:center">${duelWonBefore ? 'Rematch complete. The print line hums along.' : 'Chief Pontiac.EXE is offline. You earned $1,250, 250 XP and the reactor core lamp blueprint.'}</p><button class="cta" data-act="vaultorders">🖨️ Open product orders</button>`;
  else body = `<div class="duelband"><span>Phase ${duel.phase} / 3</span><b id="relayMsg">${msg || (duel.mode === 'watch' ? 'Incoming signal…' : 'Your turn — echo it')}</b><span>${duel.index} / ${duel.pattern.length}</span></div>
    <div class="relays">${D.CHANNELS.map((ch, i) => `<button data-act="relay" data-ch="${i}" style="--r:${ch.color}" ${duel.mode === 'echo' ? '' : 'disabled'}>${['⚡', '〰️', '◆'][i]}<span>${ch.name}</span><kbd>${ch.key}</kbd></button>`).join('')}</div>
    <button class="textbtn" data-act="replay" ${duel.mode === 'echo' ? '' : 'disabled'}>🔁 Replay pattern (costs nothing)</button>`;
  $('sheet').innerHTML = `<button class="x" data-act="close" aria-label="Close">✕</button><div class="kicker">Signal Vault</div><h2>Chief Pontiac.EXE</h2>${meters}${body}`;
}
function lightRelay(ch, ms = 380) {
  const btn = document.querySelector(`.relays [data-ch="${ch}"]`);
  if (btn) { btn.classList.add('lit'); setTimeout(() => btn.classList.remove('lit'), ms); }
  fp?.flash(ch, ms);
  sfx.tone(D.CHANNELS[ch].freq, ms / 1000 * 0.9, 'square', 0, 0.3);
}
function playPattern() {
  clearDuelTimers();
  duel.mode = 'watch'; renderDuel();
  duel.pattern.forEach((ch, i) => duelTimers.push(setTimeout(() => lightRelay(ch, 420), 700 + i * 620)));
  duelTimers.push(setTimeout(() => { duel.mode = 'echo'; duel.index = 0; renderDuel(); }, 700 + duel.pattern.length * 620 + 150));
}
function startDuel() {
  duelWonBefore = state.district.bossWon;
  duel = D.startDuel();
  ui.duelOpen = true;
  playPattern();
}
function relay(ch) {
  if (!duel || duel.mode !== 'echo') return;
  lightRelay(ch, 220);
  const r = D.pulse(duel, ch);
  if (r === 'correct') return renderDuel('Matched!');
  if (r === 'hit') { sfx.error(); renderDuel('Feedback! Integrity −1'); duelTimers.push(setTimeout(playPattern, 900)); return; }
  if (r === 'lost') { sfx.miss(); return renderDuel(); }
  if (r === 'phase') { sfx.good(); duel.mode = 'watch'; renderDuel('Shield down!'); duelTimers.push(setTimeout(playPattern, 1000)); return; }
  if (r === 'won') {
    const first = D.awardBoss(state);
    sfx.fanfare(); flash('cash'); renderDuel(); celebrate(1.5);
    fp?.celebrate('boss', 0, 32.4);
    if (first) { coins(12); banner('Vault reclaimed', 'Chief Pontiac.EXE defeated · Reactor core lamps unlocked', 'gold'); }
    toast(first ? '🏆 Chief Pontiac.EXE defeated · +$1,250 · +250 XP · Reactor core lamps unlocked' : '🏆 Rematch won!', 'good', 4200);
    commit();
  }
}

// ---------- tune mini-game ----------
let tuneLoop = null;
function openTune(id) {
  const o = state.orders.find(o => o.id === id);
  if (!o || o.status !== 'Printing' || o.tune) return;
  const c = product(o);
  openModal(`
    <div class="kicker">${esc(bayName(o.bay))} · Nozzle tune</div>
    <h2>Dial in ${esc(c.name.toLowerCase())}</h2>
    <p class="note">Lock the marker in the green band. Bright green is perfect: 40% off the time left and +20% pay. Green pays +10% and saves 20% of the time left.</p>
    <div class="tune"><div class="rail"><i class="perfect"></i><i class="marker" id="marker"></i></div>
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
    r.textContent = band === 'perfect' ? 'PERFECT! +20% pay · 40% less time left' : band === 'good' ? 'Good tune · +10% pay · 20% less time left' : 'Missed — the print runs as normal';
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
  $('sheet').innerHTML = (closable ? '<button class="x" data-act="close" aria-label="Close">✕</button>' : '') + html;
  $('modal').classList.add('open');
  world.keys.clear(); fp?.keys.clear();
}
function closeModal() { $('modal').classList.remove('open'); cancelAnimationFrame(tuneLoop); ui.lock = null; clearDuelTimers(); ui.duelOpen = false; duel = null; }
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
      <div><span>🤖</span><b>Beat Chief Pontiac.EXE</b><p>Watch the boss flash a relay pattern, then echo it with <kbd>1</kbd> <kbd>2</kbd> <kbd>3</kbd>. Win three phases to unlock reactor core lamps.</p></div>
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
    <p class="note">Progress saves automatically in this browser. The shop keeps running for up to 8 hours while the tab is closed.</p>
    <button class="danger" data-act="reset">Reset factory (erase save)</button>`);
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
      pay.tuneBonus && `<span>Tune bonus <b>+${money(pay.tuneBonus)}</b></span>`,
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
    const c = product(o);
    html += jobCard(c, {
      state: 'On the print bed', stateClass: 'printing', rush: o.rush, hot: o.mult,
      stats: stat('Payout', money(M.payout(state, o, now).total), 'money') + stat('Filament', grams(c.g)) + stat('Time left', `<span data-left="${i}"></span>`),
    });
    html += `<div class="prog"><div class="lbl"><span>${bayName(i)} · ${type.name}</span><b data-pct="${i}"></b></div><div class="track"><i data-prog="${i}"></i></div></div>`;
    if (!o.tune) html += `<button class="cta" data-act="tune" data-id="${o.id}">📈 Tune this print</button><div class="sub">Time the nozzle for a faster print and bonus cash.</div>`;
    else html += `<button class="cta alt" disabled>${o.tune === 'perfect' ? '✨ Perfect tune locked in (+20%)' : o.tune === 'good' ? '✅ Good tune locked in (+10%)' : '❌ Tune missed'}</button>`;
  } else {
    const c = contract(ui.featured);
    const t = Math.ceil(M.jobDuration(state, c, m) / 1000);
    const short = !M.canAfford(state, c);
    html += jobCard(c, {
      state: short ? 'Low filament' : 'Ready to print', cycle: true, rush: ui.express,
      stats: stat('Payout', money(c.pay * (ui.express ? 1 + M.RUSH_BONUS : 1) * M.starMult(state)), 'money') + stat('Filament', grams(c.g)) + stat('Print time', t + 's'),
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
      html += `<div class="item"><span class="ic"><img src="${art(c.key, c.hue)}" alt=""></span><span class="tx"><b>${esc(c.name)}${q.rush ? ' ⚡' : ''}${q.mult > 1 ? ' 🔥' : ''}</b><span>${grams(c.g)}${ok ? '' : ' · need filament'}</span></span>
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
        <span class="tx"><b>${esc(c.name)} <i class="mult">×${h.mult}</i></b><span>${esc(h.client)} · ${grams(c.g)} · <em data-hotleft="${h.key}"></em></span></span>
        <span class="end"><b>${money(c.pay * h.mult * M.starMult(state))}</b><span>${M.idleBay(state) >= 0 ? 'Print ›' : 'Queue ›'}</span></span></button>`;
    }
    html += '</div>';
  }
  html += `<div class="seg" style="margin-top:12px"><button class="${ui.express ? '' : 'on'}" data-act="express" data-v="0">Standard</button><button class="${ui.express ? 'on' : ''}" data-act="express" data-v="1">⚡ Express +30%</button></div>
    <p class="note">${ui.express ? 'Express pays 30% more if you ship within 12 s of the print finishing.' : 'Pick a contract to start printing. Busy bays and low filament send new orders to the queue.'}</p>
    <div class="sec">Available contracts <span class="meta">${state.stars ? '⭐ +' + state.stars * 15 + '% incl.' : 'Base payout'}</span></div><div class="list">`;
  for (const c of unlocked()) {
    html += `<button class="item" data-act="print" data-key="${c.key}" data-anybay="1"><span class="ic"><img src="${art(c.key, c.hue)}" alt=""></span>
      <span class="tx"><b>${esc(c.name)}</b><span>${esc(c.client)} · ${grams(c.g)} · ${c.t}s</span></span>
      <span class="end"><b>${money(c.pay * (ui.express ? 1 + M.RUSH_BONUS : 1) * M.starMult(state))}</b><span>${M.idleBay(state) >= 0 ? 'Print ›' : 'Queue ›'}</span></span></button>`;
  }
  html += '</div>';
  const locked = CONTRACTS.filter(c => M.designLock(state, c));
  if (locked.length) {
    html += `<div class="sec">Locked designs <span class="meta">🔒</span></div><div class="list">`;
    for (const c of locked) html += `<div class="item locked"><span class="ic"><img src="${art(c.key, c.hue)}" alt="" style="filter:grayscale(1)"></span><span class="tx"><b>${esc(c.name)}</b><span>${esc(c.client)} · ${grams(c.g)}</span></span><span class="end"><b style="color:var(--muted)">${money(c.pay)}</b><span style="color:var(--muted)">🔒 ${esc(M.designLock(state, c))}</span></span></div>`;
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
      <p>Start shop #${(state.franchises || 0) + 2} with ${money(500 + 250 * ((state.stars || 0) + Math.max(1, avail)))}, and every payout +15% per star, forever. Districts, blueprints, Easter eggs, objectives and your catalog carry over.</p>
      <div class="track"><i style="width:${Math.min(100, (state.runRevenue || 0) / (canF ? nextStar : M.FRANCHISE_MIN) * 100).toFixed(1)}%"></i></div>
      <small>${money(state.runRevenue || 0)} this shop · ${canF ? 'next star at ' + money(nextStar) : 'franchise at ' + money(M.FRANCHISE_MIN)}</small></div>
      ${canF ? '<button class="buy" data-act="franchise">Franchise</button>' : ''}</div>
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
    c = contract(ui.featured); small = 'Next batch'; name = c.name; detail = `${money(c.pay * M.starMult(state))} · ${c.qty} pieces`;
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
  ui.step = nextStep();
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
    case 'duelstart': startDuel(); break;
    case 'relay': relay(+d.ch); break;
    case 'replay': if (duel?.mode === 'echo') playPattern(); break;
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
    if ((e.key === ' ' || e.key === 'Enter') && ui.lock) { e.preventDefault(); ui.lock(); }
    if (ui.duelOpen && ['1', '2', '3'].includes(e.key)) relay(+e.key - 1);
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
window.__ft = { state, get fp() { return fp; }, ui };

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
syncSound();
renderUI();
requestAnimationFrame(frame);
if (firstVisit) setTimeout(openHelp, 400);
else if (state.offline) setTimeout(() => openOffline(state.offline), 300);
else if (state.orders.some(o => o.status === 'Ready')) toast('Welcome back — finished prints are waiting.', 'gold');
persist();
