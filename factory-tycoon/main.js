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
const state = M.load(store);
const ui = { tab: 'floor', sub: 'printers', bay: 0, express: false, featured: 'keys', panelHTML: '', ticketHTML: '', missionHTML: '' };
const sfx = new Sfx();
sfx.enabled = state.sound; sfx.volume = state.volume;

// ---------- helpers ----------
const unlocked = () => CONTRACTS.filter(c => !M.designLock(state, c));
const bayName = i => `Bay ${pad2(i + 1)}`;
const orderOnBay = i => {
  const m = state.machines[i];
  if (m?.job) return state.orders.find(o => o.id === m.job.id);
  return state.orders.find(o => o.bay === i && o.status === 'Ready' && state.carrying !== o.id) || null;
};
const secsLeft = job => Math.max(0, Math.ceil((job.endAt - Date.now()) / 1000));

let dirty = true;
let resetting = false;
let saveTimer = 0;
function commit() { dirty = true; saveTimer = 0.3; }
function persist() {
  if (resetting) return;
  state.sound = sfx.enabled; state.volume = sfx.volume;
  let ok = false; try { ok = M.save(store, state); } catch {}
  $('saveState').textContent = ok ? '💾 Saved on this device' : '⚠️ Could not save';
}

function toast(text, kind = '') {
  const el = document.createElement('div');
  el.className = 'toast ' + kind; el.textContent = text;
  $('toasts').prepend(el);
  while ($('toasts').children.length > 4) $('toasts').lastChild.remove();
  setTimeout(() => { el.classList.add('out'); setTimeout(() => el.remove(), 300); }, 2600);
}
function flash(id) { const el = $(id).closest('.vital'); el.classList.remove('flash'); void el.offsetWidth; el.classList.add('flash'); }

// ---------- actions ----------
function startPrint(key, bay = ui.bay, rush = ui.express) {
  const c = contract(key);
  if (state.orders.length >= M.MAX_ORDERS) { sfx.error(); return toast('Order board is full (12 active).', 'warn'); }
  const o = M.accept(state, key, rush, Date.now(), bay);
  if (!o) { sfx.error(); return toast('That contract is locked.', 'warn'); }
  if (o.status === 'Printing') {
    sfx.start();
    ui.bay = o.bay;
    toast(`${bayName(o.bay)} started ${c.name.toLowerCase()}${rush ? ' · express' : ''}.`);
  } else {
    sfx.click();
    toast(!M.canAfford(state, c) ? `Queued — need ${grams(c.g)} filament.` : 'Queued — waiting for a free bay.', 'gold');
  }
  commit();
}
function startQueued(id, bay) {
  if (M.startJob(state, id, Date.now(), bay)) { sfx.start(); ui.bay = bay; commit(); }
  else { sfx.error(); toast('Not enough filament for that job.', 'warn'); }
}
function shipOrder(id, byHand = false) {
  const r = M.ship(state, id, Date.now(), byHand);
  if (!r) return;
  sfx.cash(); flash('cash');
  world.shipAnim();
  const p = state.player;
  const extras = [r.tuneBonus && `tune +${money(r.tuneBonus)}`, r.rushBonus && `express +${money(r.rushBonus)}`, r.handBonus && `hand +${money(r.handBonus)}`].filter(Boolean).join(' · ');
  world.burst(p.x, p.y, '#7cf0a6', '+' + money(r.total));
  toast(`${product(r.order).name} shipped · ${money(r.total)}${extras ? ' (' + extras + ')' : ''} · +${r.xp} XP`, 'good');
  if (r.levelUp) {
    setTimeout(() => { sfx.level(); flash('level'); toast(`Level ${r.levelUp}! ${M.rank(state)} — new contracts may be unlocked.`, 'gold'); }, 500);
  }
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
  if (PRINTERS[key]) { ui.bay = state.machines.length - 1; toast(`${name} installed in ${bayName(ui.bay)}.`, 'good'); const [x, y] = baySpot(ui.bay); world.burst(x, y, '#ffb05c'); }
  else if (SUPPLIES[key]) { flash('material'); toast(`${name} stocked · ${grams(state.material)} on hand.`, 'good'); }
  else toast(`${name} ready.`, 'good');
  commit();
}
function claim(id) {
  const prize = M.claim(state, id);
  if (prize) { sfx.cash(); flash('cash'); toast(`Objective complete · +${money(prize)}`, 'good'); commit(); }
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
    sfx.perfect(); toast(`📐 ${r.title} unlocked: ${r.detail}`, 'good');
    if (D.canDuel(state)) setTimeout(() => toast('Both relays are online — the Signal Vault is open.', 'gold'), 900);
    setTab('orders'); return commit();
  }
  if (st.kind === 'relic') {
    const r = D.findRelic(state, st.id);
    if (!r) return;
    sfx.level(); flash('cash'); toast(`⭐ Found ${r.title} · ${r.detail}`, 'good'); return commit();
  }
  if (st.kind === 'boss') return openBoss();
}

function hintText(st) {
  if (!st) return '';
  if (st.kind === 'bay') {
    const m = state.machines[st.bay], o = orderOnBay(st.bay), name = bayName(st.bay);
    return o?.status === 'Ready' ? `Collect box · ${name}` : m.job ? (o && !o.tune ? `Tune printer · ${name}` : `${name} printing`) : `Start print · ${name}`;
  }
  return {
    belt: state.carrying !== null ? 'Ship box · +10%' : 'Shipping belt', desk: 'Dispatch desk', pad: 'Build a printer', shelf: 'Buy filament',
    annex: 'Foundry annex', scan: state.district.patterns.includes(st.id) ? 'Blueprints scanned' : 'Scan blueprints', relic: 'Inspect odd object',
    boss: state.district.bossWon ? 'Rematch Chief Pontiac.EXE' : 'Challenge boss',
  }[st.kind] || st.label;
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
  commit();
}
function onEnter(zone) {
  const d = D.districtById(zone) || D.STREET;
  if (state.district.view === 'first') $('placeName').textContent = d.name;
  if (D.visit(state, zone)) { sfx.good(); toast(`📍 Discovered ${d.name} — ${d.detail}.`, 'gold'); commit(); }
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
  toast(`📡 ${best.t.what[0].toUpperCase() + best.t.what.slice(1)}: ${Math.round(best.b.dist)} m ${best.b.side}${here.length ? '' : ' · in ' + D.districtById(best.t.zone).name}.`, 'gold');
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
    <p class="note">Use the field scanner (📡 Scan or <kbd>Q</kbd>) near unusual objects. Each find pays cash and XP. All four unlock the collector figure design.</p>
    <div class="journal">${D.RELICS.map(r => {
      const found = state.district.relics.includes(r.id), a = D.districtById(r.zone);
      return `<div style="--c:${a.color}"><small>${a.name}</small><b>${found ? '⭐ ' + r.name : '❔ Unidentified object'}</b><p>${found ? `Recovered · $${r.cash} + 20 XP` : r.hint}</p></div>`;
    }).join('')}</div>
    <button class="cta alt" data-act="map">🗺️ District map</button>`);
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
    sfx.level(); flash('cash'); renderDuel();
    toast(first ? '🏆 Chief Pontiac.EXE defeated · +$1,250 · +250 XP · Reactor core lamps unlocked' : '🏆 Rematch won!', 'good');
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
    <p class="note">Lock the marker in the green band. Bright green is perfect: the print finishes 50% sooner and pays +20%. Green pays +10% and saves 32% of the time left.</p>
    <div class="tune"><div class="rail"><i class="perfect"></i><i class="marker" id="marker"></i></div>
    <div class="legend"><span>Under-extruded</span><span>Sweet spot</span><span>Over-extruded</span></div>
    <div class="result" id="tuneResult"></div></div>
    <button class="cta" id="lockBtn" data-act="lock">⏱ Lock nozzle <kbd>Space</kbd></button>`, true);
  let pos = 0, dir = 1, speed = 1.15 + Math.random() * 0.35, last = performance.now(), locked = false;
  const marker = $('marker');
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
    r.textContent = band === 'perfect' ? 'PERFECT! +20% and 2× speed' : band === 'good' ? 'Good tune · +10% and faster' : 'Missed — the print runs as normal';
    sfx[band]();
    $('lockBtn').disabled = true;
    if (band !== 'miss') { const [x, y] = baySpot(o.bay); world.burst(x, y, band === 'perfect' ? '#5fe39a' : '#c9e86a', band === 'perfect' ? 'PERFECT' : 'GOOD'); }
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
      <div><span>🖨️</span><b>Start a batch</b><p>Tap <b>Start print</b> for a contract. The bay loads filament and starts printing.</p></div>
      <div><span>📈</span><b>Tune for a bonus</b><p>While a printer runs, tap <b>Tune this print</b>. Lock the marker in green for a faster finish and extra cash.</p></div>
      <div><span>🚚</span><b>Deliver it yourself</b><p>Pick up the finished box at the printer and carry it to the shipping belt for 10% extra, or ship from the desk for an instant payout.</p></div>
      <div><span>⚡</span><b>Express orders</b><p>Switch the order board to <b>Express</b> for +30% if you ship within 12 seconds of the print finishing.</p></div>
      <div><span>🔧</span><b>Expand the floor</b><p>Install more printers on the green build pad. Hire assistants to auto-start queued jobs, and buy the annex for six more bays.</p></div>
      <div><span>🚶</span><b>Explore in first person</b><p>Drag to look and use the joystick or <kbd>WASD</kbd> to walk (<kbd>Shift</kbd> runs, arrows turn). Tap a station or press <kbd>E</kbd> to use it. <b>Overview</b> switches to the top-down floor.</p></div>
      <div><span>🗺️</span><b>Find the district blueprints</b><p>Walk along Pike Street or use the <b>Map</b> (<kbd>M</kbd>) to travel. Scan the counters at Maker Row and Motor Works to unlock new products and power the Signal Vault relays. The field journal has a clue for each hidden object, and <b>Scan</b> (<kbd>Q</kbd>) gives you a bearing.</p></div>
      <div><span>🤖</span><b>Beat Chief Pontiac.EXE</b><p>Watch the boss flash a relay pattern, then echo it with <kbd>1</kbd> <kbd>2</kbd> <kbd>3</kbd>. Win three phases to unlock reactor core lamps.</p></div>
    </div>
    <button class="cta" data-act="close">▶ Back to the factory</button>`);
}
function openSettings() {
  openModal(`
    <div class="kicker">Settings</div><h2>Game settings</h2>
    <label class="toggle">Sound effects <input type="checkbox" id="sndToggle" ${sfx.enabled ? 'checked' : ''}></label>
    <label class="field">Volume <input type="range" id="vol" min="0" max="1" step="0.05" value="${sfx.volume}"></label>
    <p class="note">Progress saves automatically in this browser. Prints keep running while the tab is closed.</p>
    <button class="danger" data-act="reset">Reset factory (erase save)</button>`);
  $('sndToggle').onchange = e => { sfx.enabled = e.target.checked; syncSound(); commit(); };
  $('vol').oninput = e => { sfx.volume = +e.target.value; sfx.click(); commit(); };
}
function syncSound() { $('soundBtn').textContent = sfx.enabled ? '🔊' : '🔇'; }

// ---------- rendering ----------
function setTab(tab, sub) {
  ui.tab = tab; if (sub) ui.sub = sub;
  dirty = true;
}

function jobCard(c, { state: st, stateClass = '', rush = false, extra = '', stats, cycle = false }) {
  return `<div class="job">
    <div class="art"><img src="${art(c.key, c.hue)}" alt=""><span class="pcs">${c.qty} PCS</span>${rush ? '<span class="rush">⚡ EXPRESS</span>' : ''}</div>
    <div class="body">
      ${cycle ? '<div class="cycle"><button data-act="cycle" data-dir="-1" title="Previous contract">‹</button><button data-act="cycle" data-dir="1" title="Next contract">›</button></div>' : ''}
      <div class="state ${stateClass}">${st}</div>
      <h3>${esc(c.name)}</h3><div class="client">${esc(c.client)}</div>
      <div class="stats">${stats}</div>${extra}
    </div></div>`;
}
const stat = (label, value, cls = '') => `<div><small>${label}</small><b class="${cls}">${value}</b></div>`;

function floorPanel() {
  const now = Date.now();
  if (ui.bay >= state.machines.length) ui.bay = 0;
  const i = ui.bay, m = state.machines[i], type = PRINTERS[m.type];
  const o = orderOnBay(i);
  let html = `<div class="ph"><h2>Dispatch desk</h2><span class="meta">${o ? 'Job #' + String(o.id).padStart(3, '0') : bayName(i)}</span></div>`;

  if (state.carrying !== null) {
    const co = state.orders.find(x => x.id === state.carrying), c = product(co), pay = M.payout(state, co, now, true);
    html += jobCard(c, {
      state: 'In your hands', stateClass: 'ready', rush: co.rush,
      stats: stat('Payout', money(pay.total), 'money') + stat('Hand bonus', '+' + money(pay.handBonus)) + stat('Express', co.rush ? `<span data-rushleft="${co.id}"></span>` : '—'),
    });
    html += `<button class="cta" data-act="walkbelt">🚚 Walk to shipping belt</button>
      <button class="cta alt" data-act="ship" data-id="${co.id}">Ship from desk (no hand bonus)</button>`;
  } else if (o && o.status === 'Ready') {
    const c = product(o), pay = M.payout(state, o, now);
    const lines = [pay.tuneBonus && `<span>Tune bonus <b>+${money(pay.tuneBonus)}</b></span>`, o.rush && `<span>Express bonus <b data-rushbonus="${o.id}">+${money(Math.round(c.pay * M.RUSH_BONUS))}</b></span>`].filter(Boolean).join('');
    html += jobCard(c, {
      state: 'Ready to ship', stateClass: 'ready', rush: o.rush,
      stats: stat('Payout', money(pay.total), 'money') + stat('Shipped to', esc(c.client.split(' ')[0])) + stat('Express', o.rush ? `<span data-rushleft="${o.id}"></span>` : '—'),
      extra: lines ? `<div class="breakdown">${lines}</div>` : '',
    });
    html += `<div class="row2"><button class="cta green" data-act="ship" data-id="${o.id}">💵 Ship now</button><button class="cta" data-act="pickup" data-id="${o.id}">📦 Carry +10%</button></div>
      <div class="sub">Carry the box to the shipping belt for a hand-delivery bonus.</div>`;
  } else if (o && o.status === 'Printing') {
    const c = product(o);
    html += jobCard(c, {
      state: 'On the print bed', stateClass: 'printing', rush: o.rush,
      stats: stat('Payout', money(c.pay), 'money') + stat('Filament', grams(c.g)) + stat('Time left', `<span data-left="${i}"></span>`),
    });
    html += `<div class="prog"><div class="lbl"><span>${bayName(i)} · ${type.name}</span><b data-pct="${i}"></b></div><div class="track"><i data-prog="${i}"></i></div></div>`;
    if (!o.tune) html += `<button class="cta" data-act="tune" data-id="${o.id}">📈 Tune this print</button><div class="sub">Time the nozzle for a faster print and bonus cash.</div>`;
    else html += `<button class="cta alt" disabled>${o.tune === 'perfect' ? '✨ Perfect tune locked in (+20%)' : o.tune === 'good' ? '✅ Good tune locked in (+10%)' : '❌ Tune missed'}</button>`;
  } else {
    const c = contract(ui.featured);
    const t = Math.ceil(c.t / type.speed / state.boost);
    const short = !M.canAfford(state, c);
    html += jobCard(c, {
      state: short ? 'Low filament' : 'Ready to print', cycle: true, rush: ui.express,
      stats: stat('Payout', money(c.pay * (ui.express ? 1 + M.RUSH_BONUS : 1)), 'money') + stat('Filament', grams(c.g)) + stat('Print time', t + 's'),
    });
    if (short) html += `<button class="cta" data-act="buy" data-key="${c.g > 1000 ? 'bulk' : 'spool'}">🧵 Buy ${c.g > 1000 ? 'bulk filament · $110' : 'filament spool · $25'}</button>`;
    else html += `<button class="cta" data-act="print" data-key="${c.key}">▶ Start print${ui.express ? ' · express' : ''}</button>`;
    html += `<div class="sub">🖨️ ${bayName(i)} · ${type.name}</div>`;
  }

  html += `<div class="sec">Printer bays <button data-act="tab" data-tab="build" data-sub="printers">Build ›</button></div><div class="list">`;
  state.machines.forEach((mm, j) => {
    const oo = orderOnBay(j), t = PRINTERS[mm.type];
    const pill = oo ? (oo.status === 'Ready' ? '<span class="pill ready">Ready</span>' : '<span class="pill printing">Printing</span>') : '<span class="pill">Idle</span>';
    html += `<button class="item ${j === i ? 'sel' : ''}" data-act="bay" data-bay="${j}"><span class="ic sm">🖨️</span>
      <span class="tx"><b>${t.name}</b><span>${bayName(j)} · ${oo ? esc(product(oo).name) : t.summary}</span></span>${pill}</button>`;
  });
  html += '</div>';

  const queued = state.orders.filter(o => o.status === 'Queued');
  if (queued.length) {
    html += `<div class="sec">Queue <span class="meta">${state.staff ? state.staff + ' assistant' + (state.staff > 1 ? 's' : '') + ' on shift' : 'Start manually'}</span></div><div class="list">`;
    for (const q of queued) {
      const c = product(q), ok = M.canAfford(state, c), bay = M.idleBay(state);
      html += `<div class="item"><span class="ic"><img src="${art(c.key, c.hue)}" alt=""></span><span class="tx"><b>${esc(c.name)}${q.rush ? ' ⚡' : ''}</b><span>${grams(c.g)}${ok ? '' : ' · need filament'}</span></span>
        ${bay >= 0 && ok ? `<button class="mini" data-act="startq" data-id="${q.id}" data-bay="${bay}">Start</button>` : ''}<button class="mini" data-act="cancel" data-id="${q.id}">✕</button></div>`;
    }
    html += '</div>';
  }
  if (state.log.length) html += `<div class="sec">Shop log</div><div class="logs">${state.log.slice(0, 5).map(l => `<div>${esc(l)}</div>`).join('')}</div>`;
  return html;
}

function ordersPanel() {
  const lvl = level(state);
  let html = `<div class="ph"><h2>Order board</h2><span class="meta">${state.orders.length} / ${M.MAX_ORDERS} active</span></div>
    <div class="seg"><button class="${ui.express ? '' : 'on'}" data-act="express" data-v="0">Standard</button><button class="${ui.express ? 'on' : ''}" data-act="express" data-v="1">⚡ Express +30%</button></div>
    <p class="note">${ui.express ? 'Express pays 30% more if you ship within 12 s of the print finishing.' : 'Pick a contract to start printing. Busy bays and low filament send new orders to the queue.'}</p>
    <div class="sec">Available contracts <span class="meta">Base payout</span></div><div class="list">`;
  for (const c of CONTRACTS.filter(c => !M.designLock(state, c))) {
    html += `<button class="item" data-act="print" data-key="${c.key}" data-anybay="1"><span class="ic"><img src="${art(c.key, c.hue)}" alt=""></span>
      <span class="tx"><b>${esc(c.name)}</b><span>${esc(c.client)} · ${grams(c.g)} · ${c.t}s</span></span>
      <span class="end"><b>${money(c.pay * (ui.express ? 1 + M.RUSH_BONUS : 1))}</b><span>${M.idleBay(state) >= 0 ? 'Print ›' : 'Queue ›'}</span></span></button>`;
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
      html += `<div class="item"><span class="ic"><img src="${art(c.key, c.hue)}" alt=""></span><span class="tx"><b>${esc(c.name)}${o.rush ? ' ⚡' : ''}</b><span>#${String(o.id).padStart(3, '0')} · ${esc(c.client)}</span></span>${pill}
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
    return `<div class="item"><span class="ic"><img src="${art(key)}" alt=""></span><span class="tx"><b>${item.name}</b><span>${desc}</span></span>
      <button class="buy" data-act="buy" data-key="${key}" ${b ? 'disabled' : ''}>${b || money(item.cost)}</button></div>`;
  };
  if (ui.sub === 'printers') {
    for (const [k, p] of Object.entries(PRINTERS)) html += row(k, p, `${p.summary} · ${p.speed}× speed`);
    html += `</div><p class="note">Each printer runs its own batch. Tap a machine on the floor to use that bay.${state.expanded ? '' : ' Buy the <b>Foundry annex</b> under Upgrades for six more bays.'}</p>`;
  } else if (ui.sub === 'supplies') {
    for (const [k, p] of Object.entries(SUPPLIES)) html += row(k, p, p.summary);
    html += `</div><p class="note">On hand: <b>${grams(state.material)}</b>. Every batch consumes filament when it starts.</p>`;
  } else {
    for (const [k, p] of Object.entries(UPGRADES)) html += row(k, p, p.summary + (k === 'staff' ? ` (${state.staff}/3 hired)` : ''));
    html += '</div>';
  }
  return html;
}

function careerPanel() {
  const lvl = level(state), done = MISSIONS.filter(m => state.claimed.includes(m.id)).length;
  let html = `<div class="ph"><h2>Career</h2><span class="meta">Level ${pad2(lvl)}</span></div>
    <div class="rankcard"><small>FACTORY RANK</small><h3>${M.rank(state)}</h3>
      <div class="lbl"><span>Level ${lvl}</span><b>${M.xpInLevel(state)} / 100 XP</b></div><div class="track"><i style="width:${M.xpInLevel(state)}%"></i></div></div>
    <div class="tiles"><div><small>Revenue</small><b>${money(state.revenue)}</b></div><div><small>Shipped</small><b>${state.completed}</b></div><div><small>On-time express</small><b>${state.rushes}</b></div></div>
    <div class="row2" style="margin-top:10px"><button class="cta alt" style="margin:0;font-size:14px" data-act="map">🗺️ District map</button><button class="cta alt" style="margin:0;font-size:14px" data-act="journal">⭐ Journal ${state.district.relics.length}/${D.RELICS.length}</button></div>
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
    c = product(o); small = `${bayName(i)} · Printing`; name = c.name; detail = `${money(c.pay)} · <span data-left="${i}"></span> left`;
    btn = o.tune ? '' : `<button class="cta" style="margin:0;width:auto;padding:10px 16px" data-act="tune" data-id="${o.id}">📈 Tune printer</button>`;
  } else {
    c = contract(ui.featured); small = 'Next batch'; name = c.name; detail = `${money(c.pay)} · ${c.qty} pieces`;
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
  if (state.district.view === 'first') { if (fp) { fp.focusKey = null; } } else world.game.onHint(world.near);
  // HUD
  $('cash').textContent = money(state.cash);
  $('material').textContent = grams(state.material);
  $('level').textContent = pad2(level(state));
  $('xpFill').style.width = M.xpInLevel(state) + '%';
  const busy = state.machines.filter(m => m.job).length, cap = M.capacity(state);
  $('bayStatus').textContent = busy ? `${busy} / ${state.machines.length} printing` : `${state.machines.length} printer${state.machines.length > 1 ? 's' : ''} online`;
  $('bayMeter').innerHTML = Array.from({ length: cap }, (_, i) => `<i class="${i < state.machines.length ? (state.machines[i].job ? 'busy' : 'on') : ''}"></i>`).join('');
}

// Per-frame values that would otherwise force a full panel rebuild.
function liveUpdate(now) {
  document.querySelectorAll('[data-left]').forEach(el => { const m = state.machines[+el.dataset.left]; el.textContent = m?.job ? secsLeft(m.job) + 's' : '—'; });
  document.querySelectorAll('[data-prog]').forEach(el => { const m = state.machines[+el.dataset.prog]; el.style.width = (m?.job ? M.progress(m.job, now) * 100 : 0) + '%'; });
  document.querySelectorAll('[data-pct]').forEach(el => { const m = state.machines[+el.dataset.pct]; el.textContent = m?.job ? Math.floor(M.progress(m.job, now) * 100) + '%' : ''; });
  document.querySelectorAll('[data-rushleft]').forEach(el => {
    const o = state.orders.find(o => o.id === +el.dataset.rushleft);
    const left = o ? Math.ceil((o.deadline - now) / 1000) : 0;
    el.textContent = left > 0 ? left + 's' : 'Expired';
    el.style.color = left > 0 ? '#c2410c' : '#8a8f96';
  });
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
    case 'startq': startQueued(+d.id, +d.bay); break;
    case 'cancel': M.cancel(state, +d.id); sfx.click(); commit(); break;
    case 'ship': shipOrder(+d.id); break;
    case 'pickup': pickUp(+d.id); break;
    case 'tune': openTune(+d.id); break;
    case 'lock': ui.lock?.(); break;
    case 'buy': buy(d.key); break;
    case 'claim': claim(d.id); break;
    case 'express': ui.express = d.v === '1'; sfx.click(); break;
    case 'cycle': {
      const list = unlocked(), i = list.findIndex(c => c.key === ui.featured);
      ui.featured = list[(i + +d.dir + list.length) % list.length].key; sfx.click(); break;
    }
    case 'walkbelt':
      if (state.district.view === 'first' && fp) { fp.goTo({ kind: 'belt' }); break; }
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

let fp = null;
try {
  const { FirstPerson } = await import('./fp.js');
  fp = new FirstPerson($('fp'), {
    state,
    blocked: () => $('modal').classList.contains('open'),
    onUse: st => { sfx.ensure(); useStation(st); dirty = true; },
    onEnter,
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

let last = performance.now(), tickAcc = 0;
function frame(t) {
  const dt = Math.min(0.05, (t - last) / 1000); last = t;
  const now = Date.now();
  tickAcc += dt;
  if (tickAcc > 0.1) {
    tickAcc = 0;
    const r = M.tick(state, now);
    if (r.ready.length) {
      sfx.ready();
      for (const o of r.ready) { const [x, y] = baySpot(o.bay); world.burst(x, y, '#ffb05c', 'READY'); toast(`${bayName(o.bay)} finished ${product(o).name.toLowerCase()}.`, 'gold'); }
      world.near = null; commit();
    }
    if (r.started) { sfx.start(); commit(); }
  }
  if (state.district.view === 'first' && fp) { fp.update(dt); fp.render(now); }
  else { world.update(dt); world.render(now); }
  if (dirty) { renderUI(); dirty = false; }
  liveUpdate(now);
  if (saveTimer > 0) { saveTimer -= dt; if (saveTimer <= 0) persist(); }
  requestAnimationFrame(frame);
}
// Player position changes constantly; save it occasionally.
setInterval(persist, 5000);
addEventListener('pagehide', persist);
document.addEventListener('visibilitychange', () => { if (document.hidden) persist(); });

syncSound();
renderUI();
requestAnimationFrame(frame);
if (state.orders.some(o => o.status === 'Ready')) toast('Welcome back — finished prints are waiting.', 'gold');
if (!store.getItem(M.SAVE_KEY)) setTimeout(openHelp, 400);
