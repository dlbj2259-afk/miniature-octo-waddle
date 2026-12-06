import * as M from './model.js';
import { FactoryFloor } from './world.js';
import { Sfx } from './audio.js';
import { art } from './art.js';
import * as D from './district.js';
import * as SP from './skyport.js';
import * as DM from './dome.js';
import { drawMini, drawWorld, viewFns, mapReady, WORLD_BOX } from './map.js';
import { createEggs, eggJournal } from './eggs.js';
import { weatherIcon, weatherName, WEATHER_KINDS } from './weather.js';
import { canThrow } from './snowball.js';
import { watchIcons } from './icons.js';

const { CONTRACTS, PRINTERS, SUPPLIES, UPGRADES, MISSIONS, money, grams, level, contract, product } = M;
const $ = id => document.getElementById(id);
watchIcons();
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

// Each neighbour has a personality: things they say in passing, a story they tell when you chat,
// and a thank-you gift once you have chatted five times.
const NPC_AMBIENT = {
  jogger: ['Lap seven! Biscuit’s still not tired.', 'Pike Street is the best running loop in town.', 'Phew… is it warm in here or is that the printers?'],
  courier: ['Three parcels for Maker Row, two for the Garage…', 'Your boxes are the neatest on my route.', 'Who orders 40 keychains at once? Love it.'],
  artist: ['That silk filament shimmer… gorgeous.', 'I’m sketching the Foundry sign today.', 'Could you print my sculpture one day?'],
  mechanic: ['Hear that? A healthy nozzle hums.', 'Grease, gears and good coffee.', 'An A1 and an X1C walk into a bar…'],
  vendor: ['Fresh team scarves! Well… printed ones.', 'Market’s busy today!', 'Stadium lightboxes sell out every game night.'],
  racer: ['Zero to sixty in a pit pass? Hah.', 'Race you to the garage!', 'Those scale kits are getting really good.'],
  coach: ['Hustle! Hustle!', 'Championship trophy season is coming.', 'Teamwork makes the dream work!'],
  guard: ['Nothing to see here. Probably.', 'The vault hums at night. I don’t like it.', 'Badges, please. Just kidding.'],
  fisher: ['The tide’s strange today.', 'Something big bumped my boat last night.', 'Buoy lights keep the boats safe. Good work.'],
  kid: ['Whoa, is that a robot arm?!', 'I want a printer for my birthday!', 'Mum says I can’t ride the conveyor. 😔'],
  mayor: ['Oakwood: the friendliest streets in Pontiac.', 'Have you tried the café? Best flat white in town.', 'The gazebo was built in 1921, you know.'],
  postie: ['Rain or shine, the post gets through!', 'Number 7 gets a lot of parcels…', 'Your vans keep the street lively!'],
  local: ['Lovely day for it.', 'Have you seen the new Loft?', 'I love this street.', 'Busy, busy!'],
  gardener: ['The tulips are early this year.', 'Mind the flower beds, dear!', 'Grow, little seedlings, grow.'],
};
const NPC_STORY = {
  Dana: ['I run Pike Street every morning. Biscuit sets the pace.', 'Before the Foundry reopened, this street was so quiet.', 'Biscuit found a tennis ball by the Garage once. Best day of his life.', 'If you ever need a break, run a lap with us!'],
  Marcus: ['I deliver for half of Pontiac. The Foundry is my favourite pickup.', 'A box that ships fast makes a customer for life.', 'Express orders? I’ll get them there. You just print!', 'Ever heard the vault hum at 3 am? I have.'],
  Priya: ['I’m studying sculpture. 3D printing is the future of art!', 'Silk filament catches the light like nothing else.', 'I’m painting a mural of the Foundry on the market wall.', 'Some day I want a gallery right here on Pike Street.'],
  Theo: ['Thirty years fixing engines. Printers are just tiny engines!', 'A jam is a printer asking for attention.', 'Upgrade those bays — a level-5 printer purrs.', 'Want a tip? Never skip a nozzle tune.'],
  Rosa: ['My stall’s been on Maker Row for twenty years.', 'Your lightboxes sell out every game night.', 'The secret to a good market: smile and keep stock.', 'Come by the pop-up stall when you have spare stock!'],
  Jamal: ['Motor Works is my garage. Speed is my business.', 'The drag race track has a record with your name on it… soon.', 'Scale kits sell better than the real cars, honestly.', 'Never trust a car with no cup holders.'],
  'Coach Lee': ['Twenty-two seasons coaching the Pontiac Panthers!', 'The kids love their printed jersey tags.', 'Assemblies are like teams — every part has to show up on time.', 'Win or lose, we print the trophy anyway.'],
  Vic: ['I guard the Signal Vault. Mostly from tourists.', 'The Chief was a factory robot once. Then something… changed.', 'Below the vault there’s a lower deck. Something coils down there.', 'Don’t tell anyone, but I root for you.'],
  Nell: ['Fifty years on these docks, love.', 'The Tidewater Kraken? Oh, it’s real. Ate my best net.', 'It hates the horn. Blow it and it comes up angry.', 'Ship-in-a-bottle kits! My grandkids adore them.'],
  'Mayor June': ['Welcome to Oakwood! I’ve been mayor for three terms.', 'Families here love ordering from the Foundry. It’s local, it’s quick.', 'An on-time delivery is worth more than a big tip. People remember.', 'One day I want a statue of a 3D printer in this park. Don’t laugh!'],
  'Postie Ray': ['Thirty years on this round. I know every dog by name.', 'Your vans and I are basically colleagues now.', 'Tip: carry a box to the door yourself and folks tip extra.', 'Number 8’s Grandma Ines always has biscuits for me.'],
  'Mrs. Kowalski': ['My husband and I planted every tree on Maple Avenue.', 'The community garden grows the best tomatoes in Michigan.', 'Could you print me some little plant labels one day?', 'The ducks in the pond have names. That one’s Gerald.'],
  Benny: ['I’m Benny! Ollie’s my cousin!', 'I saw your van! It goes vroom!', 'I’m practising free throws at the court.', 'When I grow up I’m gonna drive a delivery van!'],
  Ollie: ['I’m Ollie! I’m seven and three-quarters.', 'When I grow up I’m gonna run a factory like you!', 'Did you know octopuses have three hearts?!', 'My mum works on the boats. She’s the best.'],
};
const NPC_GIFTS = {
  Dana: { what: '$500 from her running club’s tip jar', line: 'The running club voted: this is for keeping Pike Street lively!', give: () => { state.cash += 500; } },
  Marcus: { what: '1 kg of PETG he got from a returned parcel', line: 'Nobody claimed this parcel. It’s PETG. Yours!', give: () => M.addStock(state, 'petg', 1000) },
  Priya: { what: '1 kg of silk filament', line: 'I bought too much silk. Make something beautiful!', give: () => M.addStock(state, 'silk', 1000) },
  Theo: { what: '+250 XP of printer know-how', line: 'Here, my old notebook of printer tricks. Read every page.', give: () => { state.xp += 250; } },
  Rosa: { what: '2 kg of PLA from her stall', line: 'Leftover stock from the market. Put it to work!', give: () => M.addStock(state, 'pla', 2000) },
  Jamal: { what: '$800 in race winnings', line: 'I won a bet thanks to your pit passes. Fair’s fair.', give: () => { state.cash += 800; } },
  'Coach Lee': { what: 'a half-star boost to your customer rating', line: 'I told every coach in the county about you.', give: () => { state.rep = Math.min(5, (state.rep || 0) + 0.5); } },
  Vic: { what: '+300 XP and a vault rumour', line: 'Here’s the truth: the Chief’s relays repeat. Watch the pattern.', give: () => { state.xp += 300; } },
  Nell: { what: '1 kg of TPU from her net-repair kit', line: 'Flexible stuff. Good for tags and passes, they tell me.', give: () => M.addStock(state, 'tpu', 1000) },
  'Mayor June': { what: '$1,500 from the Oakwood small-business fund', line: 'The council voted: the Foundry is Oakwood’s favourite business!', give: () => { state.cash += 1500; } },
  'Postie Ray': { what: '+400 XP of route know-how', line: 'My old route map. Every shortcut in Oakwood.', give: () => { state.xp += 400; } },
  'Mrs. Kowalski': { what: '1 kg of silk filament she won at bingo', line: 'I won this at bingo. Shiny! You have it, dear.', give: () => M.addStock(state, 'silk', 1000) },
  Benny: { what: 'a drawing of your van (+$75)', line: 'That’s your van and that’s me waving!', give: () => { state.cash += 75; } },
  Ollie: { what: 'a crayon drawing of your factory (+$50, priceless)', line: 'I drew you! That’s you, and that’s a robot.', give: () => { state.cash += 50; } },
};
const lc1 = t => (/^[A-Z]{2}/.test(t) ? t : t[0].toLowerCase() + t.slice(1));   // keep acronyms (NFC, LED)
function chatter(n) {
  const s = state, now = Date.now(), pool = [];
  if (n.role === 'kid' && Math.random() < 0.5) return NPC_AMBIENT.kid[Math.floor(Math.random() * 3)];
  if (s.power > now) pool.push('⚡ Lights out again?', 'Whole block lost power!');
  if (s.daily.run) pool.push('Go go go! Daily rush!', 'Look at them hustle!');
  if (M.festivalOn(s, null, now)) pool.push(`🎪 Festival! Everyone wants ${lc1(contract(s.festival.key).name)}!`);
  if (s.hot.length) pool.push(`Someone needs ${lc1(contract(s.hot[0].key).name)}, fast!`);
  if (s.carrying !== null) pool.push('Is that box for the belt?', 'Careful with that box!');
  if (s.machines.some(m => m.jam > now)) pool.push('Something’s rattling in the Foundry…');
  if ((fp?.night || 0) > 0.5) pool.push('The street glows at night.', '🌙 Quiet night.');
  if (n.role === 'guard') pool.push(s.district.bossWon ? 'Since you beat the Chief, the vault’s been quiet. Too quiet.' : 'The Chief’s eyes went red again…');
  if (n.role === 'fisher' && s.district.boss3Won) pool.push('The Kraken’s sulking under the dock since you thrashed it!');
  if ((s.friends[n.name] || 0) >= 3) pool.push(`Hey, ${s.style.name}! 👋`);
  pool.push(...(NPC_AMBIENT[n.role] || []), ...(NPC_AMBIENT[n.role] || []));
  return pool[Math.floor(Math.random() * pool.length)];
}
// ---------- Neighbours: hearts, memory, favours and the talk window ----------
const HEART_TIERS = [[10, 'Best friend'], [8, 'Close friend'], [5, 'Good friend'], [3, 'Friend'], [1, 'Acquaintance'], [0, 'Stranger']];
const heartsOf = name => Math.min(10, state.friends[name] || 0);
const tierOf = h => HEART_TIERS.find(([k]) => h >= k)[1];
const heartRow = h => `<span class="hearts">${'<i class="on">❤</i>'.repeat(h)}${'<i>❤</i>'.repeat(10 - h)}</span>`;
const ROLE_NAME = { jogger: 'Runner', courier: 'Courier', artist: 'Art student', mechanic: 'Mechanic', vendor: 'Market vendor', racer: 'Motor Works', coach: 'Panthers coach', guard: 'Vault guard', fisher: 'Harbour Row', kid: 'Neighbour kid', mayor: 'Mayor of Oakwood', postie: 'Postie', gardener: 'Gardener', local: 'Townsfolk' };
// Things the neighbours notice you have done. Each one congratulates you once.
const MILESTONES = [
  { id: 'annex', test: s => s.expanded, line: 'You opened the annex! Six more bays — the Foundry hums twice as loud.' },
  { id: 'loft', test: s => s.loft, line: 'A whole second floor! You can see the Loft lights from the street at night.' },
  { id: 'van', test: s => s.delivery, line: 'I keep seeing your van all over Oakwood!' },
  { id: 'clerk', test: s => s.clerk, line: 'A shipping clerk? Look at you, running a proper business.' },
  { id: 'chief', test: s => s.district.bossWon, line: 'You beat Chief Pontiac.EXE! The whole street is talking about it.' },
  { id: 'serpent', test: s => s.district.boss2Won, line: 'The Spool Serpent, beaten! I’ll sleep easier now.' },
  { id: 'kraken', test: s => s.district.boss3Won, line: 'You sent the Kraken back to the deep! Nell bought everyone chips.' },
  { id: 'orbit', test: s => s.district.boss4Won, line: 'Your rocket reached orbit! I watched it from my roof!' },
  { id: 'mvp', test: s => s.district.boss5Won, line: 'MVP at the halftime show! The Dome went wild.' },
  { id: 'franchise', test: s => (s.franchises || 0) >= 1, line: 'A franchise! You’re a real tycoon now. Don’t forget us little folk.' },
  { id: 'lvl10', test: s => level(s) >= 10, line: 'Level 10! The Foundry has come a long way since the dusty days.' },
  { id: 'lvl20', test: s => level(s) >= 20, line: 'Level 20?! People drive in from Detroit to see the Foundry now.' },
  { id: 'rep5', test: s => (s.rep || 0) >= 4.8, line: 'Five-star rating! My cousin says your boxes are the best in Michigan.' },
];
const memOf = name => {
  // First meeting: they already "know" what you did before, so only new news gets a mention.
  if (!state.npcMem[name]) state.npcMem[name] = MILESTONES.filter(m => m.test(state)).map(m => m.id);
  return state.npcMem[name];
};
const newsFor = name => { const mem = memOf(name); return MILESTONES.find(m => !mem.includes(m.id) && m.test(state)); };
const hearNews = (name, m) => { memOf(name).push(m.id); };
const FAV_WHY = {
  jogger: 'for the running club’s fun run', courier: 'for a customer who keeps missing me', artist: 'for my gallery wall',
  mechanic: 'for the garage shelf', vendor: 'to sell at my stall this weekend', racer: 'for the pit crew', coach: 'for the Panthers',
  guard: 'for the guard booth', fisher: 'for my grandkids', kid: 'for my birthday party!!', mayor: 'for the town hall lobby',
  postie: 'for the sorting office', gardener: 'for the community garden',
};
const FAV_THANKS = ['You’re a lifesaver!', 'It’s perfect! Thank you!', 'Wow, still warm from the printer!', 'Exactly what I wanted!', 'I owe you one. Big time.'];
const BEST_REWARD = 3000;
const named = () => (fp?.npcs || []).filter(n => !n.extra);
const npcBy = name => (fp?.npcs || []).find(n => n.name === name);
// Raise friendship and hand out the 5-heart gift and the 10-heart best-friend reward.
function befriend(name, k = 1) {
  const before = heartsOf(name);
  state.friends[name] = Math.min(999, (state.friends[name] || 0) + k);
  const h = heartsOf(name), ev = [];
  if (h >= 5 && NPC_GIFTS[name] && !state.gifts.includes(name)) { const g = NPC_GIFTS[name]; state.gifts.push(name); g.give(); ev.push(['🎁', `Gift from ${name}`, g.what, g.line]); }
  if (h >= 10 && !state.best.includes(name)) { state.best.push(name); state.cash += BEST_REWARD; state.xp += 500; ev.push(['💖', `${name} is your best friend!`, `${money(BEST_REWARD)} + 500 XP · their favours pay more`, 'You know what? You’re my best friend in Pontiac.']); }
  for (const [i, e] of ev.entries()) setTimeout(() => { sfx.fanfare(); banner(`${e[0]} ${e[1]}`, e[2], 'gold'); toast(`${e[0]} ${e[1]} ${e[2]}`, 'gold', 5000); fp?.celebrate('relic'); }, 500 + i * 1800);
  if (h > before && [1, 3, 5, 8].includes(h)) setTimeout(() => toast(`❤️ ${name} now counts you as ${tierOf(h).toLowerCase() === 'acquaintance' ? 'an acquaintance' : 'a ' + tierOf(h).toLowerCase()}.`, 'good', 3200), 300);
  return ev;
}
// Every so often a neighbour you know asks for something special. Favours pay extra and earn hearts.
function rollFavours(now) {
  if (!fp || level(state) < 2) return false;
  for (const [k, f] of Object.entries(state.npcFav)) if (!f.taken && now - f.at > 420e3) delete state.npcFav[k];
  const open = Object.keys(state.npcFav).length;
  if (open >= 2 || now < (ui.favNext || 0)) return false;
  ui.favNext = now + (50 + Math.random() * 70) * 1000;
  const who = named().filter(n => heartsOf(n.name) >= 1 && !state.npcFav[n.name]);
  const pool = unlocked().filter(c => !c.part && c.t <= 160);
  if (!who.length || !pool.length) return false;
  const n = who[Math.floor(Math.random() * who.length)], c = pool[Math.floor(Math.random() * pool.length)], h = heartsOf(n.name);
  state.npcFav[n.name] = { key: c.key, mult: +(1.5 + Math.min(0.3, h * 0.03) + (state.best.includes(n.name) ? 0.2 : 0)).toFixed(2), at: now, taken: false };
  if (isFirst() && Math.hypot(n.x - fp.pose.x, n.z - fp.pose.z) < 14) fp.talk(n.id, `Psst! Could you print me something?`);
  toast(`🙏 ${n.name} has a favour to ask. Look for the ❗ and press E to talk.`, 'gold', 3600);
  return true;
}
const favLine = (n, f) => `Could you print me ${lc1(contract(f.key).name)} ${FAV_WHY[n.role] || 'for a little project'}? I’ll pay ×${f.mult} — and bring it to me in person.`;
// The neighbour has news when a favour waits or a milestone is unheard; the ❗ above their head.
const npcNews = n => !n.extra && (heartsOf(n.name) < 1 || (state.npcFav[n.name] && !state.npcFav[n.name].taken) || !!newsFor(n.name)
  || state.orders.some(o => o.npc === n.name && o.id === state.carrying));
// Passing greetings: friends call your name from across the street, and anyone with news shares it.
function greet(n, d) {
  if (n.extra) return null;
  const h = heartsOf(n.name), m = newsFor(n.name), nm = state.style.name;
  if (m && d < 6) { hearNews(n.name, m); dirty = true; return m.line.split('!')[0] + '!'; }
  if (h >= 8 && d < 8) return [`${nm}! Over here! 👋`, `Hey bestie!`, `There’s my favourite printer!`, `${nm}! Got a minute later?`][Math.floor(Math.random() * 4)];
  if (h >= 3 && d < 6) return [`Hi ${nm}!`, `Oh hey, ${nm}! 👋`, `Morning, ${nm}!`, `Looking busy, ${nm}!`][Math.floor(Math.random() * 4)];
  return null;
}
const LOCAL_LINES = [
  'Lovely day for a walk.', 'I come here every lunch break.', 'Have you tried the café? Best flat white in town.', 'My nephew wants a 3D printer now. Thanks a lot.',
  'The Foundry used to be empty for years. Now look at it!', 'I heard the Dome sells your lightboxes.', 'Did you see that rocket from the Skyport?',
  'Pontiac is really coming back to life.', 'I’m just people-watching. Don’t mind me.', 'Shh, I’m on my break.',
];
function talkTo(id) {
  const n = fp?.npcs[id];
  if (!n) return;
  sfx.chat();
  const now = Date.now();
  ui.talk = { id, name: n.name };
  if (n.extra) { ui.talkLine = LOCAL_LINES[Math.floor(Math.random() * LOCAL_LINES.length)]; fp.talk(id, ui.talkLine); return drawTalk(); }
  // Carrying their favour box: hand it over straight away.
  const fav = state.orders.find(o => o.npc === n.name && o.id === state.carrying);
  if (fav) return handFavour(n);
  const first = heartsOf(n.name) < 1, m = newsFor(n.name), f = state.npcFav[n.name];
  if (first) { befriend(n.name, 1); ui.chatAt = { ...ui.chatAt, [n.name]: now }; ui.talkLine = (NPC_STORY[n.name] || [`Hi! I’m ${n.name}.`])[0]; }
  else if (m) { hearNews(n.name, m); befriend(n.name, 1); ui.talkLine = m.line; }
  else if (f && !f.taken) ui.talkLine = favLine(n, f);
  else ui.talkLine = heartsOf(n.name) >= 8 ? `${state.style.name}! Always good to see you.` : heartsOf(n.name) >= 3 ? `Oh hi, ${state.style.name}! What’s up?` : 'Oh, hello again.';
  fp.talk(id, ui.talkLine.length > 70 ? ui.talkLine.slice(0, 66).replace(/\s\S*$/, '') + '…' : ui.talkLine);
  commit(); drawTalk();
}
function drawTalk() {
  const t = ui.talk, n = t && fp?.npcs[t.id];
  if (!n) return;
  const B = (act, label, dis) => `<button class="cta alt talkbtn" data-act="${act}" ${dis ? 'disabled' : ''}>${label}</button>`;
  if (n.extra) {
    openModal(`<div class="kicker">${ROLE_NAME.local}</div><h2>${esc(n.name)}</h2><p class="talkline">“${esc(ui.talkLine)}”</p>
      <div class="talkopts">${B('npcchat', '💬 Chat')}${B('close', '👋 Bye')}</div>`);
    return;
  }
  const h = heartsOf(n.name), f = state.npcFav[n.name], fo = state.orders.find(o => o.npc === n.name);
  const carry = state.carrying !== null && state.orders.find(o => o.id === state.carrying);
  const giftable = carry && !carry.town && !carry.npc && !carry.grp;
  const cool = ui.chatAt?.[n.name] && Date.now() - ui.chatAt[n.name] < 90e3;
  let favBox = '';
  if (f && !f.taken) favBox = `<div class="favour"><b>🙏 Favour</b> ${esc(contract(f.key).name)} · pays ×${f.mult} · +2 ❤<div class="row2">${B('npcfav', '✅ I’ll print it')}${B('npcnofav', 'Not now')}</div></div>`;
  else if (fo) favBox = `<div class="favour"><b>🙏 ${esc(contract(fo.key).name)}</b> · ${fo.status === 'Ready' ? `ready at ${bayName(fo.bay)} — pick it up and bring it here` : fo.status === 'Printing' ? `printing at ${bayName(fo.bay)}` : 'queued for a free bay'}</div>`;
  const next = h < 5 && NPC_GIFTS[n.name] && !state.gifts.includes(n.name) ? `Gift at 5 ❤` : h < 10 ? `Best friends at 10 ❤` : '💖 Best friends';
  openModal(`<div class="kicker">${esc(ROLE_NAME[n.role] || 'Neighbour')} · ${tierOf(h)}</div><h2>${esc(n.name)}</h2>
    <div class="heartline">${heartRow(h)}<span>${next}</span></div>
    <p class="talkline">“${esc(ui.talkLine)}”</p>${favBox}
    <div class="talkopts">${B('npcchat', cool ? '💬 Chat (they’re busy — back soon for ❤)' : '💬 Chat · +1 ❤')}${B('npctip', '💡 Any tips?')}${B('npcstory', '📖 Tell me about yourself')}
    ${giftable ? B('npcgift', `🎁 Give them your ${esc(product(carry).name.toLowerCase())} · +2 ❤`) : ''}${B('close', '👋 Bye')}</div>`);
}
function talkAct(act) {
  const t = ui.talk, n = t && fp?.npcs[t.id];
  if (!n) return closeModal();
  const now = Date.now();
  if (n.extra) { ui.talkLine = LOCAL_LINES[Math.floor(Math.random() * LOCAL_LINES.length)]; }
  else if (act === 'npcchat') {
    const cool = ui.chatAt?.[n.name] && now - ui.chatAt[n.name] < 90e3;
    const story = NPC_STORY[n.name] || [], h = heartsOf(n.name);
    if (cool) ui.talkLine = chatter(n) || 'Mm-hm!';
    else { ui.chatAt = { ...ui.chatAt, [n.name]: now }; befriend(n.name, 1); ui.talkLine = story.length && h <= story.length ? story[(h - 1) % story.length] : chatter(n) || story[h % story.length]; }
  } else if (act === 'npctip') {
    const left = D.RELICS.filter(r => !state.district.relics.includes(r.id));
    ui.talkLine = left.length && Math.random() < 0.35 ? NPC_RELIC[left[Math.floor(Math.random() * left.length)].id] : NPC_TIPS[Math.floor(Math.random() * NPC_TIPS.length)];
  } else if (act === 'npcstory') {
    const story = NPC_STORY[n.name] || ['Not much to tell!'];
    ui.storyI = ((ui.storyI ?? -1) + 1) % story.length; ui.talkLine = story[ui.storyI];
  } else if (act === 'npcfav') {
    if (state.orders.length >= M.maxOrders(state)) { sfx.error(); return toast(`Order board is full (${M.maxOrders(state)} active).`, 'warn'); }
    const o = M.acceptFavour(state, n.name, now, -1);
    if (!o) { sfx.error(); return toast('Not enough filament for that one yet.', 'warn'); }
    ui.talkLine = 'Yay! Thank you! Bring it straight to me when it’s done.';
    afterAccept(o, contract(o.key), false);
  } else if (act === 'npcnofav') { ui.talkLine = 'No worries. The offer stands for a bit!'; }
  else if (act === 'npcgift') {
    const o = M.giveBox(state, now);
    if (!o) return;
    befriend(n.name, 2); sfx.fanfare(); fp?.celebrate('relic');
    ui.talkLine = `For me?! ${product(o).name}! You shouldn’t have!`;
  }
  fp?.talk(n.id, ui.talkLine.length > 70 ? ui.talkLine.slice(0, 66).replace(/\s\S*$/, '') + '…' : ui.talkLine);
  sfx.click(); commit(); drawTalk();
}
function handFavour(n) {
  const r = M.npcDrop(state, n.name, Date.now());
  if (!r) return;
  befriend(n.name, 2);
  sfx.cash(); sfx.fanfare(); coins(12); fp?.celebrate('relic');
  ui.talkLine = `${FAV_THANKS[Math.floor(Math.random() * FAV_THANKS.length)]} ${product(r.order).name} — just like I pictured it.`;
  fp?.talk(n.id, ui.talkLine.split('!')[0] + '!');
  banner(`🙏 Favour done for ${n.name}`, `${money(r.total)} · +${r.xp} XP · +2 ❤`, 'gold');
  if (r.levelUp) levelUp(r.levelUp);
  commit(); drawTalk();
}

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

// A leading emoji becomes the toast's icon; otherwise one is picked from the kind.
const EMOJI_LEAD = /^(\p{Extended_Pictographic}(?:\uFE0F|\u200D\p{Extended_Pictographic}|\p{Emoji_Modifier})*)\s*/u;
function toast(text, kind = '', ms = 2600) {
  const el = document.createElement('div');
  el.className = 'toast ' + kind; el.style.setProperty('--life', ms + 'ms');
  if (kind === 'gold' && Date.now() - (toast.last || 0) > 1500) { toast.last = Date.now(); sfx.ui('notify', 0.35); }
  const m = String(text).match(EMOJI_LEAD);
  const icon = document.createElement('span'); icon.className = 'ti';
  icon.textContent = m ? m[1] : ({ good: '✅', warn: '⚠️', gold: '⭐' }[kind] || '💬');
  const body = document.createElement('span'); body.textContent = m ? String(text).slice(m[0].length) : text;
  el.append(icon, body);
  $('toasts').prepend(el);
  while ($('toasts').children.length > 4) $('toasts').lastChild.remove();
  setTimeout(() => { el.classList.add('out'); setTimeout(() => el.remove(), 300); }, ms);
}
function flash(id) { const el = $(id).closest('.vital'); el.classList.remove('flash'); void el.offsetWidth; el.classList.add('flash'); }

// ---------- juice: coins, confetti, banners ----------
function viewportCenter() { const r = document.querySelector('.viewport').getBoundingClientRect(); return [r.left + r.width / 2, r.top + r.height * 0.45]; }
function originOf(kind, bay) {
  if (isFirst()) {
    const pt = kind === 'bay' ? [FPB[bay][0], 1.6 + (FPB[bay][2] || 0), FPB[bay][1]] : { belt: [8.9, 1.2, -26.4], desk: [4.3, 1.3, -25.7] }[kind];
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
// After a print starts from a bay tap, the next batch moves on to another quick job, so the shop doesn't print
// keychains forever. Choosing a product yourself (the ‹ › arrows) pins it; a festival keeps its product featured.
function rotateFeatured() {
  if (ui.pinned || M.festivalOn(state, null)) return;
  const list = unlocked().filter(c => !c.fil && c.t <= 30);
  if (list.length < 2) return;
  const i = list.findIndex(c => c.key === ui.featured);
  ui.featured = list[(i + 1) % list.length].key;
}
// ---------- photo mode ----------
// Hides the HUD and the hand; pick a filter, time of day and weather, then take a picture to save.
const PHOTO_FILTERS = [['Natural', ''], ['Warm', 'sepia(.22) saturate(1.25) contrast(1.05)'], ['Film', 'contrast(1.14) saturate(.82) sepia(.16) brightness(1.03)'],
  ['Noir', 'grayscale(1) contrast(1.35) brightness(1.05)'], ['Vivid', 'saturate(1.6) contrast(1.08)'], ['Frost', 'hue-rotate(-14deg) saturate(.8) brightness(1.08) contrast(1.06)']];
const BASE_FILTER = 'saturate(1.1) contrast(1.05)';
function setPhoto(on) {
  if (on && !isFirst()) { toast('📷 Photo mode works in first person (press V).'); return; }
  ui.photo = on ? { f: 0 } : null;
  document.body.classList.toggle('photo', on);
  $('photobar').hidden = !on;
  if (fp) { fp.photo = on; fp.lockWeather = on; }
  if (!on && fp) fp.canvas.style.filter = '';
  if (on) { syncPhoto(); toast('📷 Photo mode · drag to frame your shot, Space to snap, Esc to leave.', '', 3600); }
  sfx.click();
}
function syncPhoto() {
  if (!ui.photo || !fp) return;
  const [name, filt] = PHOTO_FILTERS[ui.photo.f];
  fp.canvas.style.filter = filt ? BASE_FILTER + ' ' + filt : '';
  $('photoFilter').textContent = name;
  const h = fp.hours ?? fp.clock().hours, hh = Math.floor(h);
  $('photoTime').textContent = `${((hh + 11) % 12) + 1}:${pad2(Math.floor((h - hh) * 6) * 10)} ${hh < 12 ? 'AM' : 'PM'}`;
  $('photoWx').textContent = weatherName(fp.wx?.kind || 'clear');
}
const bumpFun = k => { state.eggData = state.eggData || {}; state.eggData[k] = (state.eggData[k] || 0) + 1; commit(); };
function snapPhoto() {
  bumpFun('photos');
  if (!ui.photo || !fp) return;
  sfx.tone(1800, 0.05, 'square', 0, 0.2); sfx.tone(900, 0.08, 'square', 0.05, 0.15);
  const flash = document.createElement('i'); flash.className = 'photoflash'; $('fp').append(flash); setTimeout(() => flash.remove(), 500);
  fp.snapPending = url => {
    const img = new Image();
    img.onload = () => {
      const cv = document.createElement('canvas'); cv.width = img.width; cv.height = img.height;
      const c = cv.getContext('2d'), filt = PHOTO_FILTERS[ui.photo?.f || 0][1];
      c.filter = BASE_FILTER + (filt ? ' ' + filt : ''); c.drawImage(img, 0, 0); c.filter = 'none';
      const s = Math.max(14, Math.round(cv.height * 0.028));
      c.font = `800 ${s}px Inter, system-ui, sans-serif`; c.textAlign = 'right'; c.shadowColor = 'rgba(0,0,0,.6)'; c.shadowBlur = s * 0.4;
      c.fillStyle = 'rgba(255,255,255,.92)'; c.fillText('WoogzMadeit · Pontiac, MI', cv.width - s, cv.height - s);
      const out = cv.toDataURL('image/jpeg', 0.92);
      openModal(`<div class="kicker">Photo mode</div><h2>Nice shot!</h2><img class="photo-img" src="${out}" alt="Your photo of Pontiac">
        <a class="cta" download="pontiac-${Date.now()}.jpg" href="${out}">💾 Save photo</a>
        <p class="note">If saving doesn't start, right-click (or long-press) the picture and choose Save image.</p>`);
    };
    img.src = url;
  };
}
function startPrint(key, bay = ui.bay, rush = ui.express) {
  const c = contract(key);
  if (state.orders.length >= M.maxOrders(state)) { sfx.error(); return toast(`Order board is full (${M.maxOrders(state)} active).`, 'warn'); }
  const o = M.accept(state, key, rush, Date.now(), bay, 1, rollCrit());
  if (!o) { sfx.error(); return toast('That contract is locked.', 'warn'); }
  afterAccept(o, c, rush);
}
// From level 3, about one manual order in eight is critical: tune it for +60%, or lose 40%.
const rollCrit = () => level(state) >= 3 && !state.orders.some(o => o.crit && o.status === 'Printing' && !o.tune) && Math.random() < 0.12;
function afterAccept(o, c, rush) {
  if (o.crit) { sfx.alarm(); toast('⚠️ Critical job! Tune it for +60% pay — untuned it pays 40% less.', 'warn', 4200); }
  if (o.status === 'Printing') {
    sfx.start();
    ui.bay = o.bay;
    toast(`${bayName(o.bay)} started ${c.name.toLowerCase()}${rush ? ' · express' : ''}${o.mult > 1 ? ' · 🔥 ×' + o.mult : ''}.`);
  } else {
    sfx.click();
    toast(!M.canAfford(state, c) ? `Queued — need ${grams(M.gramsFor(state, c))} of ${M.FILAMENTS[M.filOf(c)].name}.` : 'Queued — waiting for a free bay.', 'gold');
  }
  commit();
}
function acceptHot(key) {
  const i = state.hot.findIndex(h => h.key === key);
  if (i < 0) { sfx.error(); return toast('That hot order just expired.', 'warn'); }
  if (state.orders.length >= M.maxOrders(state)) { sfx.error(); return toast(`Order board is full (${M.maxOrders(state)} active).`, 'warn'); }
  const mult = state.hot[i].mult;
  const o = M.acceptHot(state, i, Date.now(), -1, rollCrit());
  if (!o) { sfx.error(); return toast('That hot order just expired.', 'warn'); }
  toast(`🔥 Hot order accepted · pays ×${mult}`, 'gold');
  afterAccept(o, contract(o.key), false);
}
function startQueued(id, bay) {
  if (M.startJob(state, id, Date.now(), bay)) { sfx.start(); ui.bay = bay; commit(); }
  else { const o = state.orders.find(o => o.id === id); sfx.error(); toast(`Not enough ${o ? M.FILAMENTS[M.filOf(product(o))].name : 'filament'} for that job.`, 'warn'); }
}
function shipOrder(id, byHand = false) {
  const r = M.ship(state, id, Date.now(), byHand);
  if (!r) return;
  if (byHand && state.handShips === 3) setTimeout(() => toast('💡 You know the drill! From now on the guide (G) can ship boxes without the walk. Carrying one to the belt still pays +10%.', 'gold', 6500), 900);
  if (r.part || r.groupDone) return assemblyShipped(r);
  sfx.cash();
  const from = originOf(byHand ? 'belt' : 'desk');
  coins(Math.min(14, 3 + Math.round(r.total / 140)), from);
  world.shipAnim();
  if (isFirst()) { if (byHand) fp.shipAnim(); else fp.celebrate('ship', 4.3, -25.4); }
  const p = state.player;
  const extras = [r.fest && '🎪 festival', r.hot && `🔥 ×${r.order.mult}`, r.tuneBonus && `tune +${money(r.tuneBonus)}`, r.comboBonus && `combo +${money(r.comboBonus)}`,
    r.critBonus && `critical ${r.critBonus > 0 ? '+' : '−'}${money(Math.abs(r.critBonus))}`, r.rushBonus && `express +${money(r.rushBonus)}`, r.handBonus && `hand +${money(r.handBonus)}`, r.starBonus && `⭐ +${money(r.starBonus)}`].filter(Boolean).join(' · ');
  world.burst(p.x, p.y, '#7cf0a6', '+' + money(r.total));
  toast(`${M.product(r.order).name} shipped · ${money(r.total)}${extras ? ' (' + extras + ')' : ''} · +${r.xp} XP`, 'good');
  if (r.levelUp) levelUp(r.levelUp);
  commit();
}
function assemblyShipped(r, auto = false) {
  const A = M.ASSEMBLIES[r.group?.kind];
  if (r.part) {
    sfx.pickup();
    if (!auto) toast(`📦 ${M.product(r.order).name} packed${A ? ` · ${r.group.done}/${r.group.parts} parts for the ${A.name.toLowerCase()}` : ''} · +${r.xp} XP`, 'gold');
  } else {
    sfx.fanfare(); coins(14); celebrate(r.onTime ? 1 : 0.4);
    banner(`${A.icon} ${A.name} delivered`, `${r.onTime ? 'On time' : 'Late — half pay'} · ${money(r.total)} · rating ${stars(r.rep)}`, r.onTime ? 'gold' : 'red');
    toast(`${A.icon} ${A.name} delivered ${r.onTime ? 'on time' : 'late'} · ${money(r.total)}${r.tuneBonus ? ` (tunes +${money(r.tuneBonus)})` : ''} · rating ${stars(r.rep)}`, r.onTime ? 'good' : 'warn', 4200);
    if (isFirst()) fp.celebrate('level');
  }
  if (r.levelUp) levelUp(r.levelUp);
  commit();
}
const stars = rep => '★'.repeat(Math.floor(rep)) + (rep % 1 >= 0.5 ? '½' : '') + '☆'.repeat(Math.max(0, 5 - Math.ceil(rep)));
function acceptAssembly(i) {
  const b = M.asmBlocker(state, i);
  if (b) { sfx.error(); return toast(b + '.', 'warn'); }
  const g = M.acceptAssembly(state, i, Date.now());
  const A = M.ASSEMBLIES[g.kind];
  sfx.start();
  const short = A.parts.map(contract).filter(c => !M.canAfford(state, c)).map(c => M.FILAMENTS[M.filOf(c)].name);
  toast(`${A.icon} ${A.name} accepted · ${g.parts} parts due in ${mmss(g.limit)}${short.length ? ` · you need ${[...new Set(short)].join(' and ')}` : ''}.`, short.length ? 'warn' : 'gold', 4200);
  commit();
}
function pickUp(id) {
  if (state.carrying !== null) { sfx.error(); return toast('Your hands are full — drop the box at the shipping belt.', 'warn'); }
  if (M.pickUp(state, id)) {
    sfx.pickup();
    const o = state.orders.find(o => o.id === id), h = o?.town && D.houseById(o.town);
    toast(o?.npc ? `${o.npc}’s favour picked up. Bring it to them and press E (G shows the way).` : h ? `Box for ${h.addr} picked up. Walk it to their front door in Oakwood for +25% (G shows the way).` : 'Box picked up. Carry it to the shipping belt for +10%.', 'gold', h ? 4200 : 2600);
    commit();
  }
}
function buy(key) {
  const b = M.blocker(state, key);
  if (b) { sfx.error(); return toast(b, 'warn'); }
  M.buy(state, key);
  sfx.buy(); flash('cash');
  if (key === 'delivery') { toast('🚐 Your first van is parked at the depot by the Foundry. Oakwood orders will turn up in the Orders tab!', 'good', 5000); M.refreshTown(state, Date.now()); queueScene(() => playScene('delivery', SCENES.delivery())); }
  if (key === 'van') toast(`🚐 Van ${state.vans} joins the fleet.`, 'good');
  if (key === 'loft') { toast('🏗️ The Foundry Loft is open! Take the stairs in the middle of the Foundry: six new bays wait upstairs, and you can hire two more assistants.', 'good', 7000); queueScene(() => playScene('loft', SCENES.loft())); }
  refreshTownModal();
  const name = (PRINTERS[key] || SUPPLIES[key] || UPGRADES[key]).name;
  if (PRINTERS[key]) {
    ui.bay = state.machines.length - 1; toast(`${name} installed in ${bayName(ui.bay)}.`, 'good');
    const [x, y] = baySpot(ui.bay); world.burst(x, y, '#ffb05c');
    if (isFirst()) setTimeout(() => fp.celebrate('buy', FPB[ui.bay][0], FPB[ui.bay][1], FPB[ui.bay][2]), 50);
  } else if (SUPPLIES[key]) { const f = SUPPLIES[key].fil || 'pla'; flash('material'); toast(`${name} stocked · ${grams(M.stock(state, f))} of ${M.FILAMENTS[f].name} on hand.`, 'good'); }
  else if (key !== 'loft') toast(`${name} ready.${key === 'clerk' ? ' Boxes now ship themselves.' : key === 'supply' ? ' Filament restocks automatically.' : ''}`, 'good');
  commit();
}
function upgradeBay(i) {
  const b = M.upgradeBlocker(state, i);
  if (b) { sfx.error(); return toast(b === 'Max level' ? 'That printer is fully upgraded.' : `${b} for that upgrade.`, 'warn'); }
  M.upgradeMachine(state, i);
  const m = state.machines[i];
  sfx.upgrade(); flash('cash');
  toast(`⬆ ${bayName(i)} is now level ${m.lvl} · ${speedOf(m).toFixed(2)}× speed`, 'good');
  if (isFirst()) fp.celebrate('buy', FPB[i][0], FPB[i][1], FPB[i][2]); else { const [x, y] = baySpot(i); world.burst(x, y, '#5fe39a', 'LV ' + m.lvl); }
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
// Franchising: pick one of three twists for the next shop, then sell.
function franchise() {
  if ((state.runRevenue || 0) < M.FRANCHISE_MIN) { sfx.error(); return toast('Not enough revenue to franchise yet.', 'warn'); }
  ui.twists = M.twistChoices();
  sfx.click();
  openModal(`<div class="kicker">Franchise · +${M.starsAvailable(state)} brand stars</div><h2>Choose your next shop's twist</h2>
    <p class="note">Your new shop starts fresh, with one rule change. Perks, stars, districts and achievements carry over.</p>
    <div class="twists">${ui.twists.map(k => { const w = M.TWISTS[k]; return `<button data-act="twistpick" data-id="${k}"><span>${w.icon}</span><b>${w.name}</b><small>${w.desc}</small></button>`; }).join('')}
      <button data-act="twistpick" data-id=""><span>🏭</span><b>No twist</b><small>A standard shop, same rules as before.</small></button></div>`);
}
function franchiseWith(pick) {
  closeModal();
  const gained = M.franchise(state, pick || null);
  if (!gained) { sfx.error(); return toast('Not enough revenue to franchise yet.', 'warn'); }
  ui.bay = 0; ui.featured = 'keys'; ui.express = false;
  sfx.fanfare(); celebrate(2);
  const tw = M.twist(state);
  banner(`Franchise #${state.franchises + 1} open`, `+${gained} brand star${gained > 1 ? 's' : ''} · every payout +${state.stars * 15}%${tw.name ? ' · ' + tw.icon + ' ' + tw.name : ''}`, 'gold');
  if (state.machines.length > 1) setTimeout(() => toast(`🖨️ Your brand stars opened this shop with ${state.machines.length} printers already installed.`, 'good', 5000), 1800);
  if (state.franchises === 1) setTimeout(() => toast('⚓ Harbour Row is now open to you, east along Pike Street: new blueprints and the Tidewater Kraken.', 'gold', 6000), 2500);
  if (isFirst()) { fp.teleport('foundry'); fp.celebrate('level'); fp.fireworks(30, 1.4); }
  queueScene(() => playScene('franchise' + state.franchises, SCENES.franchise()));
  if (state.franchises === 1) queueScene(() => playScene('harbor', SCENES.harbor()));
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
    const want = contract(ui.featured);
    if (want && !M.designLock(state, want) && !M.canAfford(state, want)) {
      const f = M.filOf(want);
      if (state.cash < M.costOf(state, M.spoolKey(f))) { sfx.error(); return toast(`Out of ${M.FILAMENTS[f].name} and short of cash for a spool.`, 'warn'); }
      restock(f);
      if (!M.canAfford(state, want)) return;
    }
    const r = startPrint(ui.featured, st.bay, ui.express);
    rotateFeatured();
    return r;
  }
  if (st.kind === 'belt') {
    const co = state.carrying !== null && state.orders.find(o => o.id === state.carrying);
    if (co?.town) { sfx.error(); return toast(`This box is for ${D.houseById(co.town).addr} in Oakwood. Walk it there (+25%) or send a van.`, 'warn', 3600); }
    if (co?.npc) { sfx.error(); return toast(`That’s ${co.npc}’s favour. Bring it to them in person (G shows the way).`, 'warn', 3600); }
    if (state.carrying !== null) return shipOrder(state.carrying, true);
    sfx.click(); return toast('Carry a finished box here for a 10% hand-delivery bonus.');
  }
  if (st.kind === 'desk') {
    if (state.power > Date.now()) return openBreaker();
    setTab('floor');
    const ready = state.orders.find(o => o.status === 'Ready' && !o.town && !o.npc);
    if (ready) return shipOrder(ready.id);
    const tr = state.orders.find(o => o.status === 'Ready' && o.town && state.carrying !== o.id);
    if (tr && M.vansFree(state) > 0) return sendVan(tr.id);
    sfx.click(); return toast('Dispatch desk — pick a job and start printing.');
  }
  if (st.kind === 'pad') { openTab('build', 'printers'); sfx.click(); return; }
  if (st.kind === 'shelf') { openTab('build', 'supplies'); sfx.click(); return; }
  if (st.kind === 'annex') { openTab('build', 'upgrades'); sfx.click(); return toast('Buy the Foundry annex to open six more bays here.'); }
  if (st.kind === 'loft') {
    const why = M.blocker(state, 'loft');
    if (!why) return buy('loft');
    openTab('build', 'upgrades'); sfx.click(); return toast(`Foundry Loft · ${money(M.costOf(state, 'loft'))}: ${why}.`, 'warn');
  }
  if (st.kind === 'scan') {
    const r = D.scanBlueprint(state, st.id, level(state));
    if (!r) { sfx.click(); return toast('Blueprints already scanned here.'); }
    if (r.locked) { sfx.error(); return toast(`${st.id === 'sky' ? '🚀' : st.id === 'dome' ? '🏟️' : '⚓'} ${r.title}. ${r.detail}`, 'warn', 4800); }
    if (st.id === 'sky') setTimeout(() => toast('🔬 The R&D lab is open: ship anything to earn research points.', 'gold', 4200), 900);
    if (st.id === 'dome') setTimeout(() => toast('🛍️ The Woogz Store is yours! Stock finished boxes on its shelves: shoppers pay +50%, one piece at a time.', 'gold', 6000), 900);
    sfx.perfect(); toast(`📐 ${r.title} unlocked: ${r.detail}`, 'good', 4200);
    banner('Blueprints scanned', r.detail);
    if (['market', 'garage'].includes(st.id) && D.canDuel(state)) setTimeout(() => toast('Both relays are online — the Signal Vault is open.', 'gold', 4000), 900);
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
  if (st.kind === 'boss') return bossIntro('chief', openBoss);
  if (st.kind === 'serpent') return bossIntro('serpent', openSerpent);
  if (st.kind === 'kraken') return bossIntro('kraken', openKraken);
  if (st.kind === 'race') return openRace();
  if (st.kind === 'lab') return openLab();
  if (st.kind === 'launch') return openLaunch();
  if (st.kind === 'store') return openStore();
  if (st.kind === 'halftime') return openHalftime();
  if (st.kind === 'stall') return openStall();
  if (st.kind === 'npc') return talkTo(st.id);
  if (st.kind === 'house') return knock(st.id);
  if (st.kind === 'depot') { sfx.click(); return openTown('Woogz Delivery depot'); }
  if (st.kind === 'shop') {
    if (st.id === 'post') { sfx.click(); return openTown(); }
    if (st.id === 'cafe') {
      if (state.cash < 5) { sfx.error(); return toast('A coffee is $5. Come back with some cash!', 'warn'); }
      state.cash -= 5; fp && (fp.coffeeUntil = Date.now() + 120e3); sfx.buy(); commit();
      return toast('☕ Maple Leaf Café: one flat white. You walk 30% faster for 2 minutes!', 'good', 3600);
    }
    if (st.id === 'bakery') {
      const now = Date.now();
      if (ui.treatAt && now - ui.treatAt < 300e3) { sfx.click(); return toast(`🥐 The bakery is baking the next batch. Back in ${mmss(Math.ceil((300e3 - (now - ui.treatAt)) / 1000))}.`); }
      if (state.cash < 60) { sfx.error(); return toast('A box of pastries for the street costs $60.', 'warn'); }
      state.cash -= 60; ui.treatAt = now; state.rep = Math.min(5, (state.rep || 0) + 0.1); sfx.fanfare();
      if (fp) for (const n of fp.npcs) if (!n.extra && n.mode !== 'away' && Math.hypot(n.x - fp.pose.x, n.z - fp.pose.z) < 16) { befriend(n.name, 1); fp.talk(n.id, ['Ooh, pastries! 🥐', 'You’re the best!', 'Cinnamon roll? Yes please!'][n.id % 3]); }
      commit(); return toast(`🥐 Pastries for everyone nearby! Neighbours like you more, and your rating is now ${stars(state.rep)}.`, 'good', 4200);
    }
  }
  if (st.kind === 'egg') { sfx.ensure(); eggs?.use(st.id); dirty = true; return; }
  if (st.kind === 'dog') {
    fp?.petDog(); sfx.chat(); state.friends.Biscuit = Math.min(999, (state.friends.Biscuit || 0) + 1);
    const n = state.friends.Biscuit; commit(); eggs?.pet();
    return toast(n === 1 ? '🐕 Biscuit sniffs your hand… then wags like crazy. You made a friend!' : ['🐕 Good boy, Biscuit!', '🐕 Biscuit rolls over for belly rubs.', '🐕 Biscuit wags so hard his whole body wiggles.', `🐕 Pets given: ${n}. Biscuit approves.`][n % 4], 'good', 3200);
  }
}

function hintText(st) {
  if (!st) return '';
  if (st.kind === 'bay') {
    const m = state.machines[st.bay], o = orderOnBay(st.bay), name = bayName(st.bay);
    if (m.jam > Date.now()) return `Clear jam · ${name}`;
    return o?.status === 'Ready' ? `Collect box · ${name}` : m.job ? (o && !o.tune ? `Tune printer · ${name}` : `${name} printing`) : `Start print · ${name}`;
  }
  if (st.kind === 'npc') { const n = fp?.npcs[st.id]; return n && state.orders.some(o => o.npc === n.name && o.id === state.carrying) ? `Hand over the favour · ${st.label}` : `Talk to ${st.label}`; }
  if (st.kind === 'house') { const co = state.carrying !== null && state.orders.find(o => o.id === state.carrying); return co?.town === st.id ? `Deliver box · ${st.label} · +25%` : `Knock · ${st.label}`; }
  if (st.kind === 'shop') return { post: state.delivery ? 'Town delivery board' : 'Post office · deliveries', cafe: 'Buy a coffee ☕ $5', bakery: 'Pastries for the street 🥐 $60' }[st.id];
  if (st.kind === 'depot') return 'Delivery depot';
  if (st.kind === 'dog') return 'Pet Biscuit';
  if (st.kind === 'egg') return state.eggs.includes(st.id) ? 'Look again' : 'Take a closer look';
  return {
    belt: state.carrying !== null ? 'Ship box · +10%' : 'Shipping belt', desk: 'Dispatch desk', pad: 'Build a printer', shelf: 'Buy filament',
    annex: 'Foundry annex', scan: state.district.patterns.includes(st.id) ? 'Blueprints scanned' : 'Scan blueprints', relic: 'Inspect odd object',
    boss: state.district.bossWon ? 'Rematch Chief Pontiac.EXE' : 'Challenge boss',
    serpent: D.canSerpent(state) ? (state.district.boss2Won ? 'Rematch the Spool Serpent' : 'Wake the Spool Serpent') : 'Sealed terminal',
    race: activityTag('race'), stall: activityTag('stall'),
    kraken: D.canKraken(state) ? (state.district.boss3Won ? 'Rematch the Kraken' : 'Sound the Kraken horn') : 'Harbour horn (franchise once)',
    lab: SP.labOpen(state) ? `R&D lab · ${Math.floor(state.lab.rp)} RP` : 'R&D lab (scan the hangar first)',
    store: DM.storeOpen(state) ? `Woogz Store · ${DM.storeCount(state.dome)} on the shelves` : 'Woogz Store (scan the box office)',
    halftime: !DM.storeOpen(state) ? 'T-shirt cannon (scan the box office)' : DM.halfReady(state) ? 'Halftime Show 🎽' : DM.gameDay().on ? 'Shirts fired this game' : 'Next game · ' + mmss(Math.ceil(DM.gameDay().next / 1000)),
    launch: !SP.sci(state, 'rocketry') ? 'Launch control (research Rocketry)' : SP.launchWait(state) ? 'Refuelling · ' + mmss(Math.ceil(SP.launchWait(state) / 1000)) : 'Launch Day 🚀',
  }[st.kind] || st.label;
}

// Knocking on an Oakwood door: deliver the box you carry, or hear from whoever lives there.
const DOOR_LINES = ['Oh hello! Nothing for us today, thanks.', 'Is that the Foundry? Love your work!', 'Come back when you have a parcel! 😄', 'We’ll order something soon, promise.', 'The dog says hi. Woof!', 'Lovely evening for a walk, isn’t it?'];
function knock(id) {
  const h = D.houseById(id), now = Date.now();
  const co = state.carrying !== null && state.orders.find(o => o.id === state.carrying);
  if (co?.town === id) { const r = M.doorDrop(state, id, now); if (r) { banner('🚪 Doorstep delivery', `${h.who} · ${h.addr}`, 'gold'); return delivered(r); } }
  if (co?.town) { sfx.error(); return toast(`Wrong door! That box is for ${D.houseById(co.town).addr}.`, 'warn'); }
  if (co) { sfx.error(); return toast('That box goes on the shipping belt at the Foundry.', 'warn'); }
  sfx.chat(); eggs?.knock(id);
  const mine = state.orders.find(o => o.town === id), out = state.deliveries.find(d => d.town === id);
  const line = out ? 'The van’s on its way? Brilliant!' : mine ? `Any news on our ${lc1(product(mine).name)}?` : state.townOffers.some(t => t.house === id) ? 'We posted a request at the post office. Hope you can take it!' : DOOR_LINES[(id.length + Math.floor(now / 7000)) % DOOR_LINES.length];
  toast(`🚪 ${h.who} (${h.addr}): “${line}”`, '', 3600);
}

// ---------- next-step guide ----------
function nextStep() {
  const s = state, now = Date.now();
  if (s.power > now) return { icon: '⚡', text: 'Power cut! Reset the breaker', act: 'breaker', st: { kind: 'desk' }, urgent: true };
  const jam = s.machines.findIndex(m => m.jam > now);
  if (jam >= 0) return { icon: '🔧', text: `Clear the jam at ${bayName(jam)}`, act: 'fixjam', bay: jam, st: { kind: 'bay', bay: jam }, urgent: true };
  const carried = s.carrying !== null && s.orders.find(o => o.id === s.carrying);
  if (carried?.town) return { icon: '🚪', text: `Deliver the box to ${D.houseById(carried.town).addr} (+25%)`, st: { kind: 'house', id: carried.town } };
  if (s.carrying !== null) return { icon: '🚚', text: 'Carry the box to the shipping belt', st: { kind: 'belt' } };
  const crit = s.orders.find(o => o.status === 'Printing' && o.crit && !o.tune);
  if (crit) return { icon: '⚠️', text: `Tune the critical job at ${bayName(crit.bay)}!`, st: { kind: 'bay', bay: crit.bay }, urgent: true };
  // After the first MVP the cannon only gets a guide nudge every third game (the HUD chip still shows each one).
  if (DM.storeOpen(s) && DM.halfReady(s, now) && (!s.district.boss5Won || DM.gameDay(now).id - s.dome.lastHalf >= 3)) return { icon: '🎽', text: 'Game Day! Fire the T-shirt cannon at the Dome', st: { kind: 'halftime' } };
  // Growing the shop beats another lap of the print-and-ship loop once the money is clearly there.
  if (s.completed >= 2 && s.machines.length < M.capacity(s) && s.cash >= M.costOf(s, 'a1') * (s.machines.length < 2 ? 1 : 1.5))
    return { icon: '🔧', text: s.machines.length < 2 ? 'Build a second printer on the pad' : 'Install another printer', st: { kind: 'pad' } };
  if (!s.expanded && s.machines.length >= 6 && !M.blocker(s, 'expand') && s.cash >= M.costOf(s, 'expand') * 1.2) return { icon: '🏗️', text: 'Open the Foundry annex', tab: ['build', 'upgrades'] };
  if (s.expanded && !s.loft && s.machines.length >= 12 && !M.blocker(s, 'loft') && s.cash >= M.costOf(s, 'loft') * 1.1) return { icon: '🏗️', text: 'Build the Foundry Loft upstairs', st: { kind: 'loft' } };
  if (!s.staff && s.machines.length >= 2 && s.cash >= M.costOf(s, 'staff') * 1.2) return { icon: '👷', text: 'Hire a production assistant', tab: ['build', 'upgrades'] };
  // Loft bays past what the crew covers would otherwise need a hand-started print every cycle.
  if (s.loft && s.staff < M.maxStaff(s) && s.machines.length > s.staff * 4 && s.cash >= M.costOf(s, 'staff') * 1.2) return { icon: '👷', text: 'Hire an assistant for the Loft', tab: ['build', 'upgrades'] };
  if (stalled()) return { icon: '🧵', text: `Out of ${M.FILAMENTS[restockType()].name} — restock (R)`, act: 'restock', st: { kind: 'shelf' }, urgent: true };
  // One-time unlocks jump ahead of the print-and-ship loop: with several bays there is always a box to start or ship,
  // and without this the guide would never mention Oakwood, the Dome or the Skyport.
  if (!s.delivery && level(s) >= M.DELIVERY_LEVEL && s.machines.length >= 2 && s.cash >= M.costOf(s, 'delivery') * 1.1) return { icon: '🚐', text: 'Start delivering to Oakwood: buy a delivery van', tab: ['build', 'upgrades'] };
  if (s.delivery && !s.district.visited.includes('town') && isFirst()) return { icon: '🏡', text: 'Visit the Oakwood post office', st: { kind: 'shop', id: 'post' } };
  if (DM.domeOpen(s, level(s)) && !s.district.patterns.includes('dome')) return { icon: '🏟️', text: 'The Pontiac Dome is open! Scan the box office blueprints', st: { kind: 'scan', id: 'dome' } };
  if (D.skyOpen(s, level(s)) && !s.district.patterns.includes('sky')) return { icon: '🚀', text: 'The Skyport is open! Scan the hangar blueprints', st: { kind: 'scan', id: 'sky' } };
  if (!s.clerk && s.machines.length >= 4 && s.cash >= M.costOf(s, 'clerk') * 1.2) return { icon: '🧾', text: 'Hire a shipping clerk', tab: ['build', 'upgrades'] };
  const townReady = s.orders.find(o => o.status === 'Ready' && o.town);
  if (townReady && !s.clerk) return M.vansFree(s) > 0 ? { icon: '🚐', text: `Send a van to ${D.houseById(townReady.town).addr}`, act: 'van', id: townReady.id }
    : { icon: '🚪', text: `Carry the box at ${bayName(townReady.bay)} to ${D.houseById(townReady.town).addr}`, st: { kind: 'bay', bay: townReady.bay } };
  const favC = s.carrying !== null && s.orders.find(o => o.id === s.carrying && o.npc), favN = favC && npcBy(favC.npc);
  if (favN && isFirst()) return { icon: '🙏', text: `Bring the ${lc1(product(favC).name)} to ${favN.name}`, st: { kind: 'npc', id: favN.id } };
  const favR = s.carrying === null && s.orders.find(o => o.status === 'Ready' && o.npc);
  if (favR && isFirst()) return { icon: '🙏', text: `Pick up ${favR.npc}’s favour at ${bayName(favR.bay)}`, st: { kind: 'bay', bay: favR.bay } };
  // An empty Woogz Store earns nothing on Game Day, and with a clerk boxes leave in seconds: offer the shelf first.
  const gd = DM.gameDay(now);
  if (DM.storeOpen(s) && !s.dome.auto && DM.storeCount(s.dome) < (gd.on || gd.next < 60000 ? 10 : 3) && s.orders.some(o => o.status === 'Ready' && !o.town && !o.npc && !o.grp && s.carrying !== o.id)) return { icon: '🛍️', text: 'Stock a finished box in the Woogz Store (+50%)', act: 'stockone' };
  const ready = s.orders.find(o => o.status === 'Ready' && !o.town && !o.npc);
  const readyAll = s.orders.filter(o => o.status === 'Ready' && !o.town && !o.npc);
  if (readyAll.length >= 2 && !s.clerk && (s.handShips || 0) >= 3) return { icon: '📦', text: `Ship all ${readyAll.length} finished boxes`, act: 'shipall' };
  if (ready && !s.clerk) return (s.handShips || 0) >= 3 ? { icon: '📦', text: `Ship the box at ${bayName(ready.bay)} (or carry it: +10%)`, act: 'shipready', id: ready.id }
    : { icon: '📦', text: `Collect the box at ${bayName(ready.bay)}`, st: { kind: 'bay', bay: ready.bay } };
  const late = s.groups.find(g => g.due > now && g.due - now < 40000);
  if (late) { const o = s.orders.find(o => o.grp === late.gid && o.status === 'Queued'); if (o) return { icon: '⏱️', text: `${M.ASSEMBLIES[late.kind].name} due in ${Math.ceil((late.due - now) / 1000)} s — free a bay for its parts`, tab: ['orders'] }; }
  const idle = s.machines.findIndex((m, i) => !m.job && !s.orders.some(o => o.bay === i && o.status === 'Ready') && !(i < s.staff * 4));
  if ((idle >= 0 && unlocked().every(c => !M.canAfford(s, c))) || stalled()) return { icon: '🧵', text: `Out of ${M.FILAMENTS[restockType()].name} — restock (R)`, act: 'restock', st: { kind: 'shelf' } };
  if (idle >= 0) return { icon: '▶', text: `Start a print at ${bayName(idle)}`, st: { kind: 'bay', bay: idle } };
  // One-time trips (meet a neighbour, scan blueprints) come before optional tuning, or they never surface.
  if (s.completed >= 6 && isFirst() && !Object.keys(s.friends).some(k => k !== 'Biscuit')) {
    const P = fp.pose;
    if (ui.hiNpc == null) ui.hiNpc = named().sort((a, b) => Math.hypot(a.x - P.x, a.z - P.z) - Math.hypot(b.x - P.x, b.z - P.z))[0]?.id;
    const n = fp.npcs[ui.hiNpc];
    if (n) return { icon: '👋', text: `Say hi to ${n.name}, a neighbour`, st: { kind: 'npc', id: n.id } };
  }
  if (s.completed >= 8 && !s.district.patterns.includes('market')) return { icon: '📐', text: 'Scan the blueprints at Maker Row', st: { kind: 'scan', id: 'market' } };
  if (s.completed >= 8 && !s.district.patterns.includes('garage')) return { icon: '📐', text: 'Scan the blueprints at Motor Works', st: { kind: 'scan', id: 'garage' } };
  const m = M.nextMission(s);
  if (m && m.read(s) >= m.goal) return { icon: '🎁', text: `Claim “${m.name}” · ${money(m.prize)}`, act: 'mission' };
  // Tuning is optional and there is almost always a print to tune once a few bays run, so after the first
  // few tunes it drops below the one-time unlocks (Oakwood, the Dome, bosses…) instead of hiding them for good.
  const untuned = s.orders.find(o => o.status === 'Printing' && !o.tune && s.machines[o.bay]?.job && s.machines[o.bay].job.endAt - now > 3500);
  const tuneStep = untuned && { icon: '📈', text: `Tune ${bayName(untuned.bay)} for a bonus`, st: { kind: 'bay', bay: untuned.bay } };
  if (tuneStep && (s.tunes || 0) < 3) return tuneStep;
  if (s.machines.length < 2 && s.cash >= M.costOf(s, 'a1')) return { icon: '🔧', text: 'Build a second printer on the pad', st: { kind: 'pad' } };
  const hot = s.hot.find(h => h.mult >= 1.75 && h.until - now > 15000);
  // Tab-only steps the player looked at and passed on snooze for a few minutes, so the guide moves on.
  const snoozed = k => now - (ui.snooze?.[k] || 0) < 180000;
  if (hot && M.idleBay(s) >= 0 && !snoozed('hot' + hot.key)) return { icon: '🔥', text: `Take the ×${hot.mult} hot order`, tab: ['orders'], snooze: 'hot' + hot.key };
  if (!s.groups.length && s.asmOffers.length && !M.asmBlocker(s, 0) && !snoozed('asm')) return { icon: M.ASSEMBLIES[s.asmOffers[0].kind].icon, text: `Take the ${M.ASSEMBLIES[s.asmOffers[0].kind].name.toLowerCase()} assembly`, tab: ['orders'], snooze: 'asm' };
  if (level(s) >= 2 && !M.dailyOn(s, now) && s.daily.lastKey !== M.dayKey(now)) return { icon: '📅', text: 'Play today’s daily rush', act: 'daily' };
  if (!s.staff && s.cash >= M.costOf(s, 'staff')) return { icon: '👷', text: 'Hire a production assistant', tab: ['build', 'upgrades'] };
  const offer = s.delivery && s.townOffers.find(t => t.until - now > 15000);
  if (offer && M.idleBay(s) >= 0 && s.orders.filter(o => o.town).length < M.vansFree(s) + 1) return { icon: '📮', text: `Take the town order for ${D.houseById(offer.house).addr}`, act: 'townorder' };
  if (!s.district.bossWon && D.canDuel(s) && s.completed >= 4) return { icon: '🤖', text: 'Beat Chief Pontiac.EXE in the Signal Vault', st: { kind: 'boss' } };
  if (!s.clerk && s.cash >= M.costOf(s, 'clerk')) return { icon: '🧾', text: 'Hire a shipping clerk', tab: ['build', 'upgrades'] };
  if (s.machines.length < M.capacity(s) && s.cash >= M.costOf(s, 'a1') * 1.2) return { icon: '🔧', text: 'Install another printer', st: { kind: 'pad' } };
  const up = s.machines.findIndex((_, i) => !M.upgradeBlocker(s, i));
  if (up >= 0 && s.machines.length >= 2) return { icon: '⬆', text: `Upgrade ${bayName(up)} to level ${(s.machines[up].lvl || 1) + 1}`, act: 'upgrade', bay: up };
  if (s.delivery && s.vans < M.MAX_VANS && (s.delivered || 0) >= 4 * s.vans && s.cash >= M.costOf(s, 'van') * 1.3) return { icon: '🚐', text: 'Add another delivery van', tab: ['build', 'upgrades'] };
  if (!s.expanded && s.cash >= M.costOf(s, 'expand')) return { icon: '🏗️', text: 'Open the Foundry annex', tab: ['build', 'upgrades'] };
  if (s.expanded && !s.loft && s.machines.length >= 12 && !M.blocker(s, 'loft')) return { icon: '🏗️', text: 'Build the Foundry Loft upstairs', st: { kind: 'loft' } };
  if (s.loft && s.staff < M.maxStaff(s) && s.machines.length > s.staff * 4 && s.cash >= M.costOf(s, 'staff') * 1.5) return { icon: '👷', text: 'Hire an assistant for the Loft', tab: ['build', 'upgrades'] };
  if (SP.labOpen(s)) {
    const r = SP.RESEARCH.find(r => !SP.researchBlocker(s, r.id));
    if (r && (s.lab.done.length < 2 || s.cash > r.cash * 2.5)) return { icon: r.icon, text: `Research ${r.name} at the Skyport lab`, st: { kind: 'lab' } };
    if (SP.sci(s, 'rocketry') && !s.district.boss4Won && !SP.launchWait(s)) return { icon: '🚀', text: 'Fly Launch Day at the Skyport', st: { kind: 'launch' } };
  }
  if (s.district.bossWon && !s.district.boss2Won) return { icon: '🐍', text: 'Wake the Spool Serpent in the vault', st: { kind: 'serpent' } };
  if (D.harborOpen(s) && !s.district.patterns.includes('harbor')) return { icon: '⚓', text: 'Scan the blueprints at Harbour Row', st: { kind: 'scan', id: 'harbor' } };
  if (D.canKraken(s) && !s.district.boss3Won) return { icon: '🐙', text: 'Face the Tidewater Kraken at Harbour Row', st: { kind: 'kraken' } };
  if (M.festivalOn(s, null, now) && M.idleBay(s) >= 0) return { icon: '🎪', text: `Festival: print ${contract(s.festival.key).name.toLowerCase()} ×${M.FESTIVAL_MULT}`, act: 'festprint' };
  if (level(s) >= 3 && !D.activityWait(s, 'race') && s.district.patterns.includes('garage')) return { icon: '🏁', text: 'Run the Motor Works drag race', st: { kind: 'race' } };
  if (level(s) >= 3 && !D.activityWait(s, 'stall') && s.district.patterns.includes('market')) return { icon: '🛍️', text: 'Open the Maker Row pop-up stall', st: { kind: 'stall' } };
  const perkId = Object.keys(M.PERKS).find(id => !M.perkBlocker(s, id));
  if (perkId && s.expanded) return { icon: '🏛️', text: `Buy the ${M.PERKS[perkId].name} legacy perk`, tab: ['career'] };
  if (s.district.boss2Won && !s.district.hardWins && level(s) >= 6) return { icon: '☠️', text: 'Try a boss on its hardest difficulty', st: { kind: 'boss' } };
  if (tuneStep) return tuneStep;
  if (level(s) >= 3 && s.district.relics.length < D.RELICS.length) return { icon: '⭐', text: 'Hunt for hidden Easter eggs', act: 'journal' };
  if ((s.runRevenue || 0) >= M.FRANCHISE_MIN) return { icon: '⭐', text: 'Franchise the shop for brand stars', tab: ['career'] };
  if (s.hot.length) return { icon: '🔥', text: `Hot order: ${contract(s.hot[0].key).name}`, tab: ['orders'] };
  return null;
}
function followStep() {
  const g = ui.step; if (!g) return;
  sfx.click();
  if (g.snooze) (ui.snooze ||= {})[g.snooze] = Date.now();
  if (g.act === 'mission') { const m = M.nextMission(state); if (m) claim(m.id); return; }
  if (g.act === 'upgrade') { ui.bay = g.bay; setTab('floor'); return upgradeBay(g.bay); }
  if (g.act === 'journal') return openJournal();
  if (g.act === 'breaker' && !isFirst()) return openBreaker();
  if (g.act === 'fixjam' && !isFirst()) return openJam(g.bay);
  if (g.act === 'restock') return restock();
  if (g.act === 'shipready') return shipOrder(g.id);
  if (g.act === 'shipall') return shipAll();
  if (g.act === 'stockone') { const o = state.orders.find(o => o.status === 'Ready' && !o.town && !o.npc && !o.grp && state.carrying !== o.id); if (o) stockOrder(o.id); return; }
  if (g.act === 'van') return sendVan(g.id);
  if (g.act === 'townorder') { const i = state.townOffers.findIndex(t => t.until > Date.now()); if (i >= 0) acceptTownOrder(i); return; }
  if (g.act === 'festprint') return fixEvent();
  if (g.act === 'daily') return openDaily();
  if (g.tab && !g.st) return openTab(...g.tab);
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
  if (!first && ui.photo) setPhoto(false);
  document.body.classList.toggle('first', first);
  $('fp').hidden = !first;
  $('world').style.visibility = first ? 'hidden' : '';
  $('hint').classList.remove('show');
  $('viewBtn').innerHTML = first ? '🏭<span class="lbl"> Overview</span>' : '🚶<span class="lbl"> First person</span>';
  $('keysHint').innerHTML = first ? '<kbd>WASD</kbd> Move <kbd>Drag</kbd> Look <kbd>E</kbd> Use' : '<kbd>WASD</kbd> Move <kbd>E</kbd> Use station';
  $('placeName').textContent = first ? D.districtAt(state.district.pose.x, state.district.pose.z).name : 'The Foundry';
  if (first) { fp.resize(); fp.focusKey = null; } else $('fpUse').hidden = true;
  ui.guideHTML = '';
  commit();
}
function setPlace(name) {
  const h = $('placeName'); if (h.textContent === name) return;
  h.textContent = name; h.classList.remove('enter'); void h.offsetWidth; h.classList.add('enter');
}
function onEnter(zone) {
  const d = D.districtById(zone) || D.STREET;
  if (state.district.view === 'first') setPlace(d.name);
  if (D.visit(state, zone)) {
    sfx.good(); toast(`📍 Discovered ${d.name} — ${d.detail}.`, 'gold', 3600); commit();
    if (state.cutscenes !== false && isFirst() && SCENES.district(zone)) queueScene(() => playScene('district:' + zone, SCENES.district(zone)));
    else banner(d.name, d.detail);
  }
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
  if (D.harborOpen(state) && !state.district.patterns.includes('harbor')) targets.push({ x: 32.4, z: 13.6, what: 'blueprint counter', zone: 'harbor' });
  if (D.skyOpen(state, level(state)) && !state.district.patterns.includes('sky')) targets.push({ x: 6.4, z: 48, what: 'blueprint counter', zone: 'sky' });
  const here = targets.filter(t => t.zone === zone);
  const pool = here.length ? here : targets;
  if (!pool.length) { sfx.click(); return toast('Scanner quiet — every signal in Pontiac is found.', 'good'); }
  const best = pool.map(t => ({ t, b: D.bearing(p, t.x, t.z) })).sort((a, b) => a.b.dist - b.b.dist)[0];
  sfx.tone(880, 0.07, 'sine', 0, 0.3); sfx.tone(880, 0.07, 'sine', 0.12, 0.3);
  toast(`📡 ${best.t.what[0].toUpperCase() + best.t.what.slice(1)}: ${Math.round(best.b.dist)} m ${best.b.side}${here.length ? '' : ' · in ' + D.districtById(best.t.zone).name}.`, 'gold', 3600);
}
// ---------- District map (Map 2.0) ----------
// A full-screen, zoomable satellite map of the real 3D world with live people, traffic, pins and your route.
// Drag to pan, scroll or pinch to zoom, tap anything for details, then walk there, fast travel or drop a waypoint.
const MAP_LAYERS = [['people', '👥', 'People'], ['traffic', '🚗', 'Traffic'], ['poi', '📍', 'Places'], ['pins', '📦', 'Deliveries'], ['labels', '🏷️', 'Labels']];
const placeStatus = a => {
  const d = state.district;
  return a.id === 'foundry' ? `${state.machines.length} printer${state.machines.length === 1 ? '' : 's'} · ${state.orders.filter(o => o.status === 'Ready').length} boxes ready` : a.id === 'vault' ? (d.bossWon ? 'Boss defeated' : ['market', 'garage'].filter(k => d.patterns.includes(k)).length + ' / 2 access signals')
    : a.id === 'town' ? (state.delivery ? `${state.delivered || 0} delivered · ${state.townOffers.length} request${state.townOffers.length === 1 ? '' : 's'}` : `Delivery route · level ${M.DELIVERY_LEVEL}`)
    : a.id === 'dome' ? (!DM.domeOpen(state, level(state)) ? `🔒 Level ${DM.DOME_LEVEL}` : DM.storeOpen(state) ? `${DM.storeCount(state.dome)} on the shelves · ${DM.gameDay().on ? 'GAME DAY' : 'next game ' + mmss(Math.ceil(DM.gameDay().next / 1000))}` : 'Scan the box office blueprints')
    : a.id === 'blvd' ? 'Shops, traffic and the Dome gate'
    : a.id === 'harbor' && !D.harborOpen(state) ? '🔒 Franchise owners only' : a.id === 'sky' && !D.skyOpen(state, level(state)) ? `🔒 Level ${SP.SKY_LEVEL}` : a.id === 'sky' && SP.labOpen(state) ? `${state.lab.done.length} / ${SP.RESEARCH.length} researched · ${Math.floor(state.lab.rp)} RP` : (d.patterns.includes(a.id) ? 'Blueprints scanned' : 'Blueprint counter');
};
const guideTarget = () => {
  const st = ui.step?.st, full = st && fp?.stationFor(st);
  return full ? { x: full.x, z: full.z, label: full.label, text: ui.step.text } : null;
};
const routeLen = pts => { let L = 0, x = state.district.pose.x, z = state.district.pose.z; for (const [a, b] of pts) { L += Math.hypot(a - x, b - z); x = a; z = b; } return L; };
function mapRouteTo(sel) {
  if (!fp || !isFirst()) return null;
  try {
    if (sel.st) { const full = fp.stationFor(sel.st); return full ? fp.unblock(fp.levelRoute(full)) : null; }
    return fp.unblock(fp.route(sel.x, sel.z));
  } catch { return null; }
}
function openMap() {
  const d = state.district;
  const MV = ui.mv = { layers: ui.mapLayers ||= {}, hits: [], hover: null, sel: null, route: null, goal: null, ptrs: new Map(), moved: 0 };
  const acts = [['race', activityTag('race')], ['stall', activityTag('stall')], ['bossmenu', '🤖 Chief Pontiac.EXE'], ['serpentmenu', `🐍 Spool Serpent${D.canSerpent(state) ? '' : ' 🔒'}`],
    ['krakenmenu', `🐙 Tidewater Kraken${D.canKraken(state) ? '' : ' 🔒'}`], ['townmenu', '🚐 Town deliveries'], ['labmenu', `🔬 R&D lab${SP.labOpen(state) ? '' : ' 🔒'}`], ['launchmenu', `🚀 Launch Day${SP.sci(state, 'rocketry') ? '' : ' 🔒'}`],
    ['storemenu', `🛍️ Woogz Store${DM.storeOpen(state) ? '' : ' 🔒'}`], ['halfmenu', `🎽 Halftime Show${DM.storeOpen(state) ? '' : ' 🔒'}`], ['journal', `⭐ Field journal · ${d.relics.length} / ${D.RELICS.length}`], ['secrets', `🥚 Easter eggs · ${state.eggs.length} / ${D.EGGS.length}`]];
  openModal(`<div class="mv" id="mv">
    <canvas id="mapcv" class="mv-cv" aria-label="District map. Drag to pan, scroll to zoom, tap a place for details."></canvas>
    <div class="mv-top">
      <div class="mv-title"><small>Pontiac, Michigan</small><b>District map</b><span class="mv-sat" id="mvSat">${mapReady() ? '🛰️ Live satellite' : '🛰️ Developing satellite photo…'}</span></div>
      <div class="mv-layers">${MAP_LAYERS.map(([k, i, n]) => `<button class="mv-chip ${MV.layers[k] === false ? '' : 'on'}" data-act="maplayer" data-id="${k}" title="Show or hide ${n.toLowerCase()}">${i}<span>${n}</span></button>`).join('')}</div>
    </div>
    <aside class="mv-side">
      <div class="mv-h">Places</div>
      <div class="mv-places">${D.DISTRICTS.map(a => `<button data-act="mapplace" data-id="${a.id}" style="--c:${a.color}"><b>${a.name}${d.visited.includes(a.id) ? '' : ' <em>new</em>'}</b><small>${esc(placeStatus(a))}</small></button>`).join('')}</div>
      <details class="mv-acts"><summary>Activities &amp; collections</summary><div>${acts.map(([a, t]) => `<button class="cta alt" data-act="${a}">${t}</button>`).join('')}</div></details>
    </aside>
    <div class="mv-card" id="mvCard" hidden></div>
    <div class="mv-zoom"><button data-act="mapzoom" data-id="in" title="Zoom in (+)">＋</button><button data-act="mapzoom" data-id="out" title="Zoom out (−)">－</button><button data-act="mapzoom" data-id="me" title="Centre on you (C)">◎</button><button data-act="mapzoom" data-id="fit" title="Whole city (F)">⤢</button></div>
    <div class="mv-legend"><span><i class="me"></i>You</span><span><i style="background:#f4f0e4"></i>New face</span><span><i style="background:#7cf0a6"></i>Friend</span><span><i style="background:#ffd166"></i>Good friend</span><span><i style="background:#ff5d7a"></i>Best friend</span><span><i class="rt"></i>Route</span>${ui.waypoint ? '<span><i style="background:#c08bff"></i>Waypoint</span>' : ''}</div>
    <div class="mv-tip" id="mvTip" hidden></div>
  </div>`);
  $('sheet').classList.add('mapmode');
  const cv = $('mapcv'), ctx = cv.getContext('2d');
  const size = () => { const r = cv.getBoundingClientRect(); return [Math.max(1, r.width), Math.max(1, r.height)]; };
  const box = WORLD_BOX, fitSc = () => { const [W, H] = size(); return Math.min(W / (box.x1 - box.x0), H / (box.z1 - box.z0)) * 0.98; };
  const clampV = V => { const [W, H] = size(); V.sc = Math.min(42, Math.max(fitSc() * 0.9, V.sc)); const hw = W / 2 / V.sc, hh = H / 2 / V.sc;
    V.cx = Math.min(box.x1 + hw * 0.4, Math.max(box.x0 - hw * 0.4, V.cx)); V.cz = Math.min(box.z1 + hh * 0.4, Math.max(box.z0 - hh * 0.4, V.cz)); };
  const p0 = isFirst() ? d.pose : D.DISTRICTS[0].spawn;
  MV.V = { cx: p0.x, cz: p0.z, sc: 9, rot: 0 };
  const fly = (cx, cz, sc) => { MV.goal = { cx, cz, sc: sc ?? MV.V.sc }; };
  const zoomAt = (k, px, py) => { const [W, H] = size(), V = MV.V, F = viewFns(W, H, V), wx = F.wx(px, py), wz = F.wz(px, py); V.sc *= k; clampV(V); V.cx = wx - (px - W / 2) / V.sc; V.cz = wz + (py - H / 2) / V.sc; clampV(V); MV.goal = null; };
  MV.zoom = id => { const [W, H] = size(), V = MV.V;
    if (id === 'in') fly(V.cx, V.cz, Math.min(42, V.sc * 1.5)); else if (id === 'out') fly(V.cx, V.cz, Math.max(fitSc() * 0.9, V.sc / 1.5));
    else if (id === 'me') { const p = isFirst() ? state.district.pose : D.DISTRICTS[0].spawn; fly(p.x, p.z, Math.max(V.sc, 12)); }
    else fly((box.x0 + box.x1) / 2, (box.z0 + box.z1) / 2, fitSc()); void W; void H; };
  const select = sel => {
    MV.sel = sel; MV.route = null;
    const card = $('mvCard');
    if (!sel) { card.hidden = true; return; }
    const r = sel.type !== 'district' || isFirst() ? mapRouteTo(sel.type === 'district' ? { x: sel.spawn.x, z: sel.spawn.z } : sel) : null;
    MV.route = r;
    const L = r ? routeLen(r) : 0, eta = L ? ` · ${Math.round(L)} m · ${Math.max(1, Math.round(L / 4.2))} s walk` : '';
    let kick = '', title = '', body = '', btns = '';
    const walk = isFirst() ? `<button class="cta" data-act="mapgo">🚶 Walk there</button>` : '';
    const wp = `<button class="cta alt" data-act="mapwp">📍 ${ui.waypoint && Math.hypot(ui.waypoint.x - sel.x, ui.waypoint.z - sel.z) < 0.5 ? 'Clear waypoint' : 'Set waypoint'}</button>`;
    if (sel.type === 'district') {
      const a = D.DISTRICTS.find(q => q.id === sel.id);
      kick = 'District'; title = a.name; body = `<p>${esc(a.detail || '')}</p><p class="mv-st">${esc(placeStatus(a))}</p>`;
      btns = `<button class="cta green" data-act="travel" data-id="${a.id}">⚡ Fast travel</button>${walk}${wp}`;
    } else if (sel.type === 'npc') {
      const n = sel.npc, h = Math.min(10, state.friends[n.name] || 0);
      kick = n.extra ? 'Townsfolk' : (ROLE_NAME[n.role] || 'Neighbour') + ' · ' + tierOf(h); title = n.name;
      body = n.extra ? '<p>Out and about in Pontiac.</p>' : `<div class="heartline">${heartRow(h)}</div>${state.npcFav[n.name] && !state.npcFav[n.name].taken ? '<p class="mv-st">🙏 Has a favour to ask</p>' : npcNews(n) ? '<p class="mv-st">❗ Has news for you</p>' : ''}${n.goal ? `<p>Heading to: ${esc({ sit: 'a bench', browse: 'the shop windows', fountain: 'the fountain', peek: 'the Foundry gate', snack: 'Maker Row for a snack', cheer: 'the Dome', shop: 'the Woogz Store', gaze: 'the waterfront', home: 'home', back: 'their usual spot' }[n.goal.kind] || 'somewhere')}</p>` : ''}`;
      btns = `${isFirst() ? `<button class="cta" data-act="mapgo">🚶 Go talk to ${esc(n.name.split(' ')[0])}</button>` : ''}`;
    } else if (sel.type === 'house') {
      const hh = sel.h, o = state.orders.find(q => q.town === hh.id), off = state.townOffers.find(q => q.house === hh.id);
      kick = 'Oakwood'; title = hh.addr; body = `<p>${esc(hh.who)}</p>${o ? `<p class="mv-st">📦 ${esc(contract(o.key).name)} · ${o.status}</p>` : off ? `<p class="mv-st">📮 Wants ${esc(lc1(contract(off.key).name))}</p>` : ''}`;
      btns = walk + wp;
    } else if (sel.type === 'station') {
      kick = 'Place'; title = sel.name; body = sel.sub ? `<p class="mv-st">${esc(sel.sub)}</p>` : '';
      btns = walk + wp;
    } else if (sel.type === 'me') { kick = 'You'; title = state.style.name; body = `<p>${esc(D.districtAt(state.district.pose.x, state.district.pose.z).name)}</p>`; }
    else { kick = 'Street'; title = D.districtAt(sel.x, sel.z).name; body = `<p class="mv-st">${sel.walkable ? 'Open ground' : 'Can’t walk here'}</p>`; btns = (sel.walkable ? walk : '') + wp; }
    card.innerHTML = `<button class="mv-cx" data-act="mapdesel" aria-label="Close">✕</button><small>${esc(kick)}</small><b>${esc(title)}</b>${body}${r ? `<p class="mv-eta">${eta.slice(3)}</p>` : ''}<div class="mv-btns">${btns}</div>`;
    card.hidden = false;
  };
  MV.select = select;
  const hitAt = (px, py) => { let best = null, bd = 1e9; for (const h of MV.hits) { const dd = Math.hypot(h.x - px, h.y - py); if (dd <= h.r + 3 && (h.item.type !== 'district' ? dd - 30 : dd) < bd) { bd = h.item.type !== 'district' ? dd - 30 : dd; best = h.item; } } return best; };
  const local = e => { const r = cv.getBoundingClientRect(); return [e.clientX - r.left, e.clientY - r.top]; };
  cv.onpointerdown = e => { cv.setPointerCapture(e.pointerId); MV.ptrs.set(e.pointerId, local(e)); MV.moved = 0; MV.goal = null; if (MV.ptrs.size === 2) MV.pinch = null; };
  cv.onpointermove = e => {
    const [x, y] = local(e), prev = MV.ptrs.get(e.pointerId);
    if (!prev) { const h = hitAt(x, y); MV.hover = h && h.type !== 'district' ? h : null; cv.style.cursor = h ? 'pointer' : 'grab';
      const tip = $('mvTip'); if (MV.hover && MV.hover.name) { tip.hidden = false; tip.textContent = MV.hover.name; tip.style.left = x + 14 + 'px'; tip.style.top = y + 10 + 'px'; } else tip.hidden = true; return; }
    MV.ptrs.set(e.pointerId, [x, y]);
    if (MV.ptrs.size === 1) { const V = MV.V; V.cx -= (x - prev[0]) / V.sc; V.cz += (y - prev[1]) / V.sc; clampV(V); MV.moved += Math.hypot(x - prev[0], y - prev[1]); cv.style.cursor = 'grabbing'; }
    else if (MV.ptrs.size === 2) { const [a, b] = [...MV.ptrs.values()], dist = Math.hypot(a[0] - b[0], a[1] - b[1]); if (MV.pinch) zoomAt(dist / MV.pinch, (a[0] + b[0]) / 2, (a[1] + b[1]) / 2); MV.pinch = dist; MV.moved += 10; }
  };
  cv.onpointerup = cv.onpointercancel = e => {
    const had = MV.ptrs.delete(e.pointerId); if (MV.ptrs.size < 2) MV.pinch = null;
    if (!had || MV.moved > 6 || e.type === 'pointercancel') return;
    const [x, y] = local(e), h = hitAt(x, y);
    sfx.click();
    if (h) { if (h.type === 'district') { const a = D.DISTRICTS.find(q => q.id === h.id); select({ ...h, spawn: a.spawn, x: a.spawn.x, z: a.spawn.z }); } else select({ ...h, x: h.st ? fp?.stationFor(h.st)?.x ?? h.x : h.npc ? h.npc.x : h.h ? h.h.door[0] : 0, z: h.st ? fp?.stationFor(h.st)?.z ?? h.z : h.npc ? h.npc.z : h.h ? h.h.door[1] : 0 }); return; }
    const [W, H] = size(), F = viewFns(W, H, MV.V), wx = F.wx(x, y), wz = F.wz(x, y);
    // A tap close to a station snaps to it; anywhere else is a spot on the ground.
    let best = null, bd = 2.2;
    for (const st of fp?.stations() || []) { if (st.kind === 'egg' || st.kind === 'relic') continue; const dd = Math.hypot(st.x - wx, st.z - wz); if (dd < bd) { bd = dd; best = st; } }
    if (best) select({ type: best.kind === 'npc' ? 'npc' : 'station', st: best, npc: best.kind === 'npc' ? fp.npcs[best.id] : null, name: best.label, x: best.x, z: best.z });
    else select({ type: 'ground', x: wx, z: wz, walkable: !!fp && !fp.collide(wx, wz) });
  };
  cv.onpointerleave = () => { MV.hover = null; $('mvTip').hidden = true; };
  cv.onwheel = e => { e.preventDefault(); const [x, y] = local(e); zoomAt(Math.exp(-e.deltaY * (e.ctrlKey ? 0.01 : 0.0016)), x, y); };
  cv.ondblclick = e => { const [x, y] = local(e); zoomAt(1.8, x, y); };
  ui.keys = e => {
    const k = e.key.toLowerCase(), V = MV.V, st = 60 / V.sc;
    if (k === 'm' && !e.repeat) { closeModal(); return true; }
    if (k === '+' || k === '=') { MV.zoom('in'); return true; } if (k === '-' || k === '_') { MV.zoom('out'); return true; }
    if (k === 'c') { MV.zoom('me'); return true; } if (k === 'f') { MV.zoom('fit'); return true; }
    const pan = { arrowleft: [-st, 0], a: [-st, 0], arrowright: [st, 0], d: [st, 0], arrowup: [0, st], w: [0, st], arrowdown: [0, -st], s: [0, -st] }[k];
    if (pan) { e.preventDefault(); fly(V.cx + pan[0], V.cz + pan[1]); return true; }
    return false;
  };
  let last = 0;
  const loop = t => {
    if (!cv.isConnected) { ui.mv = null; return; }
    const dpr = Math.min(2, window.devicePixelRatio || 1), [W, H] = size();
    if (cv.width !== Math.round(W * dpr) || cv.height !== Math.round(H * dpr)) { cv.width = Math.round(W * dpr); cv.height = Math.round(H * dpr); if (!last) { MV.V.sc = Math.max(fitSc(), Math.min(14, 9 * Math.max(1, W / 900))); clampV(MV.V); } }
    if (MV.goal) { const G = MV.goal, V = MV.V, k = Math.min(1, (t - (last || t)) / 1000 * 7); V.cx += (G.cx - V.cx) * k; V.cz += (G.cz - V.cz) * k; V.sc += (G.sc - V.sc) * k; clampV(V); if (Math.abs(G.cx - V.cx) + Math.abs(G.cz - V.cz) < 0.02 && Math.abs(G.sc - V.sc) < 0.01) MV.goal = null; }
    last = t;
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    MV.hits = [];
    // A neighbour you picked keeps their card's route fresh as they walk about.
    if (MV.sel?.type === 'npc' && (t - (MV.rt || 0)) > 1200) { MV.rt = t; MV.sel.x = MV.sel.npc.x; MV.sel.z = MV.sel.npc.z; MV.route = mapRouteTo({ x: MV.sel.npc.x, z: MV.sel.npc.z }); }
    drawWorld(ctx, W, H, MV.V, state, fp, t, { layers: MV.layers, hits: MV.hits, hover: MV.hover ? { st: MV.hover.st, npc: MV.hover.npc } : null, sel: MV.sel ? { st: MV.sel.st, npc: MV.sel.npc, district: MV.sel.type === 'district' ? MV.sel.id : null } : null,
      route: MV.route, waypoint: ui.waypoint, guide: guideTarget(), news: npcNews });
    const sat = $('mvSat'); if (sat && mapReady() && !sat.dataset.ok) { sat.dataset.ok = 1; sat.textContent = '🛰️ Live satellite'; }
    requestAnimationFrame(loop);
  };
  requestAnimationFrame(loop);
}
function mapAct(act, id) {
  const MV = ui.mv; if (!MV) return;
  if (act === 'maplayer') { MV.layers[id] = MV.layers[id] === false; document.querySelector(`.mv-chip[data-id="${id}"]`)?.classList.toggle('on', MV.layers[id] !== false); sfx.click(); }
  else if (act === 'mapzoom') { MV.zoom(id); sfx.click(); }
  else if (act === 'mapdesel') MV.select(null);
  else if (act === 'mapplace') { const a = D.DISTRICTS.find(q => q.id === id); MV.goal = { cx: a.x + a.w / 2, cz: a.z + a.d / 2, sc: Math.max(MV.V.sc, 10) }; MV.select({ type: 'district', id, spawn: a.spawn, x: a.spawn.x, z: a.spawn.z }); sfx.click(); }
  else if (act === 'mapwp') {
    const S = MV.sel; if (!S) return;
    if (ui.waypoint && Math.hypot(ui.waypoint.x - S.x, ui.waypoint.z - S.z) < 0.5) { ui.waypoint = null; toast('📍 Waypoint cleared.'); }
    else { ui.waypoint = { x: S.x, z: S.z, label: S.name || (S.type === 'district' ? D.DISTRICTS.find(q => q.id === S.id).name : S.h?.addr || 'Waypoint') }; toast(`📍 Waypoint set: ${ui.waypoint.label}. Follow the purple arrow on your minimap.`, 'gold', 3200); }
    sfx.click(); MV.select(S);
  } else if (act === 'mapgo') {
    const S = MV.sel; if (!S || !fp) return;
    if (!isFirst()) setView('first');
    if (S.st) fp.goTo(S.st);
    else if (S.npc) fp.goTo({ kind: 'npc', id: S.npc.id });
    else if (S.h) fp.goTo({ kind: 'house', id: S.h.id });
    else { const r = MV.route || fp.unblock(fp.route(S.x, S.z)); fp.path = r.map(([x, z]) => ({ x, z })); fp.pathStation = null; fp.stuck = 0; fp.prog = null; }
    closeModal(); sfx.click();
    toast(`🚶 Walking to ${S.name || (S.type === 'district' ? D.DISTRICTS.find(q => q.id === S.id).name : 'there')}. Move to take over.`);
  }
}
function openJournal() {
  openModal(`<div class="kicker">District discoveries</div><h2>Field journal</h2>
    <p class="note">Use the field scanner (📡 Scan or <kbd>Q</kbd>) near unusual objects. Each find pays cash and XP. All four unlock the collector figure design. Locals sometimes drop hints too.</p>
    <div class="journal">${D.RELICS.map(r => {
      const found = state.district.relics.includes(r.id), a = D.districtById(r.zone);
      return `<div style="--c:${a.color}"><small>${a.name}</small><b>${found ? '⭐ ' + r.name : '❔ Unidentified object'}</b><p>${found ? `Recovered · $${r.cash} + 20 XP` : r.hint}</p></div>`;
    }).join('')}</div>
    <div class="row2"><button class="cta alt" data-act="map">🗺️ District map</button><button class="cta alt" data-act="secrets">🥚 Easter eggs ${state.eggs.length}/${D.EGGS.length}</button></div>`);
}
function openSecrets() {
  openModal(eggJournal(state) + '<button class="cta alt" data-act="journal">⭐ Field journal</button>');
}
// Explain where the away time went: bays that printed, ran dry, had nothing to do, or were paused.
function idleReport(o) {
  const I = o.idle; if (!I || !o.bays) return '';
  const total = o.away * o.bays, mins = ms => Math.round(ms / 60e3);
  const busy = Math.max(0, total - I.fil - I.none - I.paused - (I.ship || 0));
  const pct = v => Math.round((v / total) * 100);
  const rows = [['busy', '🖨️ Printing', busy], ['fil', '🧵 Out of filament', I.fil], ['none', '💤 Nothing to print', I.none], ['ship', '📦 Box waiting to ship', I.ship || 0], ['paused', '⚡ Paused by an event', I.paused]].filter(r => r[2] > 30e3 || r[0] === 'busy');
  const bar = rows.map(([k, , v]) => `<i class="${k}" style="width:${pct(v)}%"></i>`).join('');
  const f = o.needFil ? M.FILAMENTS[o.needFil].name : 'filament';
  const tip = (I.ship || 0) > total * 0.3 && !state.clerk ? 'Finished boxes sat on the bays, and a bay can’t start its next print until its box ships. A <b>shipping clerk</b> (Build → Upgrades) ships them for you.'
    : I.fil > total * 0.15 ? `Your printers ran out of ${f}. ${state.supply ? `Turn ${f} on in the supply contract (Build → Supplies) so it restocks itself.` : 'A <b>supply contract</b> (Build → Upgrades) restocks filament automatically.'}`
    : I.none > total * 0.3 ? (state.staff ? `Some bays had no job. Each assistant keeps 4 bays busy: ${state.machines.length > state.staff * 4 ? 'hire another for the rest.' : 'queue an order on idle bays before you leave.'}` : 'Printers only work alone if an <b>assistant</b> keeps them busy (Build → Upgrades).') : '';
  return `<div class="idlerep"><div class="idlebar">${bar}</div><ul>${rows.map(([k, label, v]) => `<li class="${k}">${label}<b>${mins(v)} bay-min · ${pct(v)}%</b></li>`).join('')}</ul>${tip ? `<p class="note">💡 ${tip}</p>` : ''}</div>`;
}
function openOffline(o) {
  const h = Math.floor(o.away / 3600e3), m = Math.max(1, Math.round((o.away % 3600e3) / 60e3)), rep = idleReport(o);
  openModal(`<div class="kicker">Welcome back</div><h2>While you were away</h2>
    <p class="note">The Foundry kept running for ${h ? h + ' h ' : ''}${m} min${o.away >= 8 * 3600e3 - 60e3 ? ' (the most it can run alone)' : ''}.</p>
    <div class="tiles away"><div><small>Cash</small><b class="${o.earned >= 0 ? 'up' : ''}">${o.earned >= 0 ? '+' : '−'}${money(Math.abs(o.earned))}</b></div><div><small>Shipped</small><b>${o.shipped}</b></div><div><small>XP</small><b>+${o.xp}</b></div></div>
    ${rep}
    ${o.store ? `<p class="note">🛍️ The Woogz Store sold <b>${o.store.pieces} piece${o.store.pieces > 1 ? 's' : ''}</b> for ${money(o.store.cash)}${state.dome.stock.length ? '' : ', and the shelves are now empty'}.</p>` : ''}
    ${o.waiting ? `<p class="note">📦 ${o.waiting} finished box${o.waiting > 1 ? 'es are' : ' is'} waiting to ship.</p>` : ''}
    ${state.clerk || rep.includes('shipping clerk') ? '' : '<p class="note">Tip: hire a <b>shipping clerk</b> and your boxes ship themselves while you’re away.</p>'}
    <button class="cta green" data-act="collect">💵 Back to work</button>`);
}


// ---------- phones held sideways ----------
const SIDEWAYS = matchMedia('(orientation: landscape) and (max-height: 560px)');
const sideways = () => SIDEWAYS.matches;
function setSheet(on) { document.body.classList.toggle('sheet-open', !!on && sideways()); }
SIDEWAYS.addEventListener?.('change', () => { setSheet(false); scrollTo(0, 0); dirty = true; });
// Tapping the 3D view closes the sheet so you can get back to playing.
document.querySelector('.viewport').addEventListener('pointerdown', () => { if (document.body.classList.contains('sheet-open')) setSheet(false); }, true);
// Full screen (where the browser allows it): hides the browser bars and, on Android, locks to landscape.
const fsEl = () => document.fullscreenElement || document.webkitFullscreenElement;
function toggleFullscreen() {
  const de = document.documentElement;
  if (fsEl()) { (document.exitFullscreen || document.webkitExitFullscreen)?.call(document); return; }
  const req = de.requestFullscreen || de.webkitRequestFullscreen;
  if (!req) { toast('Full screen isn’t available in this browser. Tip: add the game to your home screen.', '', 3600); return; }
  Promise.resolve(req.call(de, { navigationUI: 'hide' })).then(() => screen.orientation?.lock?.('landscape').catch(() => {})).catch(() => {});
}
if (matchMedia('(pointer: coarse)').matches && (document.fullscreenEnabled || document.webkitFullscreenEnabled)) $('fsBtn').hidden = false;

// ---------- cutscenes ----------
// Short camera moves with letterbox bars and captions. Each plays once (state.seen), can be skipped
// (Esc / Space / the Skip button) and turned off in Settings. They only run in first-person view.
let cine = null, CIN = null;   // CIN: the cinema module (directors, gags, "Meanwhile…" scenes), loaded with the 3D view
const sceneQueue = [];
const STYLE_CLASSES = () => [...document.body.classList].filter(c => c.startsWith('cine-'));
function playScene(id, shots, then, { force = false, once = true, style = null, gag = null } = {}) {
  const ok = fp && shots?.length && isFirst() && (force || state.cutscenes !== false) && !(once && id && state.seen.includes(id)) && !cine && !$('modal').classList.contains('open');
  if (!ok) { then?.(); return false; }
  if (once && id) state.seen.push(id);
  // Every scene gets a random director (unless Settings say "Classic"), their camera habits and maybe a gag.
  const st = CIN ? CIN.pickStyle(state.cineStyle === 'classic' ? 'classic' : style) : { id: 'classic', name: 'Classic', trans: ['fade'], gags: [] };
  let list = CIN && st.id !== 'classic' ? CIN.spice(shots, st) : shots.slice();
  if (CIN && state.cineGags !== false) list = CIN.planGags(list, st, { force: gag, chance: id?.startsWith('meet:') || id === 'intro' ? 0.35 : 0.75 });
  cine = { id, then, st, replay: () => playScene(id, shots, then, { force, once, style, gag }) };
  document.body.classList.remove(...STYLE_CLASSES());
  document.body.classList.add('cinema', 'cine-' + st.id);
  const el = $('cine'); el.hidden = false; el.className = 'cine st-' + st.id;
  $('cineCap').className = 'cap'; $('cineHud').innerHTML = cineHud(st); $('cineGags').innerHTML = '';
  $('fpUse').hidden = true; $('hint').classList.remove('show');
  sfx.ensure(); (sfx[st.sfx] || sfx.whoosh).call(sfx);
  if (st.pixel && !calm()) fp.setPixelate(st.pixel);
  fp.playScene(list, () => {
    const t = cine?.then; cine = null;
    CIN?.clearGags(fp); fp.setPixelate(0);
    document.body.classList.remove('cinema', ...STYLE_CLASSES()); $('cine').hidden = true; $('cineGags').innerHTML = ''; fp.focusKey = null; dirty = true;
    bumpFun('scenes'); commit(); t?.();
  });
  commit(); return true;
}
// Corner furniture for each director: a REC light, a timecode, a score bug…
function cineHud(st) {
  const d = new Date(), mon = d.toLocaleString('en', { month: 'short' }).toUpperCase();
  return {
    vhs: `<div class="hud-tl">▶ PLAY</div><div class="hud-br">${mon} ${String(d.getDate()).padStart(2, '0')} 1996<br>${d.toLocaleTimeString('en', { hour: 'numeric', minute: '2-digit' })}</div><i class="tracking"></i>`,
    found: `<div class="hud-tl"><b class="rec">●</b> REC</div><div class="hud-tr">▮▮▯ 4%</div><div class="hud-br" data-tc>00:00:00</div>`,
    replay: `<div class="hud-tl replay">⟲ REPLAY</div><div class="hud-bug">WOOGZ <b>${state.completed || 0}</b> · FILAMENT <b>0</b></div>`,
    retro: `<div class="hud-tl">1UP ${String(Math.floor(state.cash)).padStart(6, '0')}</div><div class="hud-tr">HI ${String(Math.floor(state.lifetime || state.cash * 3)).padStart(7, '0')}</div>`,
    documentary: `<div class="hud-tr">PLANET PONTIAC</div>`,
    blockbuster: `<i class="flare"></i>`,
    anime: `<i class="lines"></i>`,
    noir: `<i class="rain"></i>`,
    silent: `<i class="scratches"></i>`,
    telenovela: `<i class="hearts"></i>`,
  }[st.id] || '';
}
function onShot(sh, i) {
  const c = $('cineCap'), st = cine?.st;
  if (sh.sfx) sfx[sh.sfx]?.();
  if (i > 0 && st && !calm()) cineTransition(st.trans[Math.floor(Math.random() * st.trans.length)]);
  if (sh.gag && CIN) {
    const name = sh.gag, id = cine;
    setTimeout(() => {
      if (!cine || cine !== id) return;
      if (CIN.is3D(name)) { const G = CIN.startGag(fp, name, sh); if (G?.sfx) sfx[G.sfx]?.(); }
      else gag2D(name);
      const lines = CIN.GAG_LINES[name];
      if (lines) { const g = document.createElement('div'); g.className = 'gagline'; g.textContent = lines[Math.floor(Math.random() * lines.length)]; $('cineGags').append(g); setTimeout(() => g.remove(), 3600); }
    }, (sh.gagAt || 0.1) * sh.dur * 1000 / (sh.speed || 1));
  }
  if (sh.slam) { const g = document.createElement('div'); g.className = 'slam'; g.textContent = sh.slam; $('cineGags').append(g); setTimeout(() => g.remove(), Math.min(sh.dur, 1.9) * 1000); }
  const cap = CIN && st ? CIN.restyle(sh.cap, st, i) : sh.cap;
  if (!cap) { c.className = 'cap'; return; }
  const [k, t, sub] = cap;
  c.innerHTML = `${k ? `<small>${esc(k)}</small>` : ''}<b>${esc(t)}</b>${sub ? `<span>${esc(sub)}</span>` : ''}`;
  c.className = 'cap'; void c.offsetWidth; c.className = 'cap show';
}
function cineTransition(kind) {
  const tr = $('cineTr'); tr.className = 'tr'; void tr.offsetWidth; tr.className = 'tr tr-' + kind;
  if (kind === 'whip' || kind === 'speed') sfx.whoosh();
  if (kind === 'impact') sfx.impact();
  if (kind === 'static' || kind === 'glitch') sfx.burst?.(0.25, 2000, 8000, 0.08);
  if (kind === 'zoom') sfx.dun?.();
}
const NOTIFS = ['Mom: are you coming home for dinner??', 'Biscuit liked your photo', 'Low filament warning (just kidding)', 'Grandma Ines: is the vase ready yet dear', 'Your pizza is 2 minutes away 🍕', 'Chief Pontiac.EXE sent you a friend request', 'Reminder: calibrate your bed', 'Dana: did you see the giant duck??'];
const NOTES = ['DIRECTOR’S NOTE:<br>MORE EXPLOSIONS', 'NOTE TO SELF:<br>hire the duck again', 'TAKE 37.<br>PLEASE.', 'Budget remaining:<br>$4.12'];
function gag2D(name) {
  const box = $('cineGags'), g = document.createElement('div'); g.className = 'g2 g2-' + name;
  const life = { lightning: 1600, clapper: 1600, crack: 4200 }[name] || 3800;
  if (name === 'notif') { g.innerHTML = `<b>📱 Messages · now</b>${esc(NOTIFS[Math.floor(Math.random() * NOTIFS.length)])}`; sfx.tone(1320, 0.08, 'sine', 0, 0.2); sfx.tone(1760, 0.12, 'sine', 0.09, 0.2); }
  else if (name === 'note') g.innerHTML = NOTES[Math.floor(Math.random() * NOTES.length)];
  else if (name === 'clapper') { g.innerHTML = `<b>SCENE ${1 + Math.floor(Math.random() * 12)}</b><span>TAKE ${2 + Math.floor(Math.random() * 60)}</span>`; sfx.clank(); }
  else if (name === 'crack') { g.innerHTML = '<svg viewBox="0 0 200 200"><path d="M100 100 L20 30 M100 100 L180 18 M100 100 L190 130 M100 100 L60 190 M100 100 L8 120 M60 62 L40 80 M140 60 L160 82 M140 115 L150 150 M80 146 L50 150" /></svg>'; sfx.impact(); }
  else if (name === 'lightning') { sfx.thunder(); }
  else if (name === 'spider') g.textContent = '🕷️';
  else if (name === 'pigeonlens') { g.textContent = '🐦'; sfx.coo(); }
  else if (name === 'cat') g.innerHTML = '<i>🐾</i><i>🐾</i><i>🐾</i><i>🐾</i>';
  box.append(g); setTimeout(() => g.remove(), life);
}
function gagFx(kind) {
  if (kind === 'boom') { sfx.boom(); const tr = $('cineTr'); tr.className = 'tr'; void tr.offsetWidth; tr.className = 'tr tr-flash'; }
}
// "Meanwhile…": now and then, cut away to something happening elsewhere in town.
let meanwhileT = 150 + Math.random() * 90;
function meanwhileTick(dt) {
  if (!CIN || cine || !isFirst() || state.cutscenes === false || state.meanwhile === false || ui.photo || $('modal').classList.contains('open') || level(state) < 2) return;
  if (state.carrying != null || duel || song) return;
  meanwhileT -= dt;
  if (meanwhileT > 0) return;
  meanwhileT = 200 + Math.random() * 160;
  playMeanwhile();
}
function playMeanwhile(force = false) {
  if (!CIN || !fp) return false;
  const m = CIN.meanwhile(fp, state);
  const card = { from: 'eye', to: 'eye', look: 'eye', dur: 1.4, slam: ['Meanwhile…', 'Meanwhile, elsewhere…', 'At that very moment…', 'Little did they know…', 'Meanwhile…'][Math.floor(Math.random() * 5)], sfx: 'scratch' };
  return playScene('meanwhile', [card, ...m.shots], null, { force, once: false, style: m.style, gag: m.gag });
}
const skipScene = () => { if (cine) fp.skipScene(); };
// A window that pops up over a scene (help, events) cuts it short: it plays again afterwards.
function interruptScene() {
  const c = cine; if (!c) return;
  if (c.id) state.seen = state.seen.filter(x => x !== c.id);
  sceneQueue.unshift(c.replay); c.then = null;
  fp.skipScene();
}
const queueScene = fn => { if (sceneQueue.length < 6) sceneQueue.push(fn); };
const rageOn = (which, level = 1) => ({ start: () => fp.setBossMode(which), tick: () => { fp.rage = Math.max(fp.rage, level); }, end: () => { if (!ui.duelOpen) fp.setBossMode(null); } });
const SCENES = {
  intro: () => [
    { from: [0, 30, 34], to: [0, 19, 12], look: [0, 0, -14], lookTo: [0, 1, -18], dur: 4, sfx: 'sting', cap: ['Pontiac, Michigan', `${state.style.name} Print Works`, 'One street. Five districts. A whole lot of filament.'] },
    { from: [-24, 2.4, 1.6], to: [-6, 2.4, 1.6], look: [-14, 1.6, 10], lookTo: [10, 1.6, 10], dur: 3.8, cap: ['Pike Street', 'Meet the neighbours', 'Chat with them. They have tips, stories… and gifts for friends.'] },
    { from: [0, 2, 13], to: [0, 3.2, 20], look: [0, 5, 32], lookTo: [0, 7.4, 32], dur: 3.4, shake: 0.03, sfx: 'roar', cap: ['Signal Vault', 'Chief Pontiac.EXE', 'Something in there is watching the relays…'], ...rageOn('chief', 0.8) },
    { from: [4, 4.5, -17], to: 'eye', look: [0, 1.4, -26], lookTo: 'eye', dur: 2.4, ease: 'inout', noReturn: true, cap: ['The Foundry', 'Let’s get printing', 'Walk up to a printer bay and press E (or tap it) to start your first job.'] },
  ],
  district: id => {
    const d = D.districtById(id);
    const shot = { market: [[-10, 6, 4.5], [-12.5, 4, 7.5], [-18, 1.2, 14]], garage: [[10, 6, 4.5], [12.5, 4, 7.5], [18, 1.2, 14]],
      vault: [[-4, 2.4, 22.8], [2, 3.6, 24.6], [0, 6.5, 31]], harbor: [[31, 6, 5], [34, 4, 8.5], [41.6, 1.5, 14.8]] }[id];
    if (id === 'sky') return SCENES.sky();
    if (id === 'dome') return [
      { from: [20, 2.2, -43.5], to: [20, 3.4, -47.6], look: [20, 5, -48], lookTo: [18, 7, -66], dur: 3.4, sfx: 'chime', cap: ['New district', d.name, 'Through the gate opposite the Woodward Avenue crosswalk.'] },
      { from: [44, 14, -44], to: [-8, 13, -46], look: [18, 4, -66], lookTo: [16, 4, -66], dur: 4.4, ease: 'inout', cap: ['The Dome', 'Game Day every 6 minutes', 'Crowds pack the plaza. Fire the T-shirt cannon during a game for cash and store hype.'] },
      { from: [-4, 2.2, -48], to: [-8.6, 2.3, -51.6], look: [-10, 1.8, -58], dur: 3.2, cap: ['Woogz Store', 'Your own shop', 'Put finished boxes on the shelves: shoppers pay +50%, one piece at a time, even while you are away.'] },
    ];
    if (id === 'blvd') return [
      { from: [-22.6, 2.2, -26.5], to: [-22.6, 3.4, -29.5], look: [-22.6, 3.6, -30.5], lookTo: [-10, 2, -36], dur: 3.2, sfx: 'chime', cap: ['New district', d.name, d.detail] },
      { from: [-24, 9, -31], to: [30, 8, -32], look: [0, 1, -38], lookTo: [24, 1, -38], dur: 4.4, cap: ['Woodward Avenue', 'Four lanes, both ways', 'Cars stop for you at the crosswalks. Shops line the south side.'] },
    ];
    if (id === 'town') return [
      { from: [27.5, 2.2, 20.5], to: [27.5, 3.2, 24.8], look: [27.5, 3.9, 23.3], lookTo: [27.5, 3, 40], dur: 3.4, sfx: 'chime', cap: ['New district', d.name, d.detail] },
      { from: [12, 12, 22], to: [44, 11, 30], look: [28, 0, 44], lookTo: [24, 0, 40], dur: 4.2, cap: ['Oakwood', 'Eleven homes, three shops', 'The post office takes delivery requests. Knock on any door to say hi.'] },
    ];
    return shot ? [{ from: shot[0], to: shot[1], look: shot[2], dur: 3.8, sfx: 'chime', cap: ['New district', d.name, d.detail] }] : null;
  },
  loft: () => [
    { from: [0, 1.7, -7.2], to: [0, 2.4, -9.6], look: [0, 3.2, -16], lookTo: [0, 6.4, -20], dur: 3.4, sfx: 'chime', cap: ['Foundry Loft', 'A whole second floor', 'Take the stairs in the middle of the Foundry.'] },
    { from: [-9.5, 7.4, -10.2], to: [8.5, 7.6, -10.6], look: [-2, 5.9, -22], lookTo: [4, 5.9, -22], dur: 4.2, ease: 'inout', cap: ['Upstairs', 'Six new printer bays', 'Two more assistants can work up here, too.'] },
  ],
  delivery: () => [
    { from: [16, 4.5, -14], to: [21, 3.2, -16.5], look: [23.3, 1.2, -20], lookTo: [21, 1.2, -20], dur: 3.2, sfx: 'chime', cap: ['Woogz Delivery', 'Your first van', 'Parked at the depot beside the Foundry, ready for Oakwood.'] },
    { from: [24, 10, 6], to: [27.5, 13, 18], look: [27.5, 0, 26], lookTo: [27.5, 0, 42], dur: 3.4, ease: 'inout', cap: ['Elm Street', 'The route to Oakwood', 'Send the van, or carry the box to the door yourself for +25%.'] },
  ],
  meet: {
    chief: () => [
      { from: [0, 1.8, 22.5], to: [0, 2.6, 25.5], look: [0, 4, 32], lookTo: [0, 7.4, 32], dur: 3.2, shake: 0.02, sfx: 'roar', slam: 'BOSS FIGHT', cap: ['Signal Vault', 'CHIEF PONTIAC.EXE', 'Rogue factory automaton'], ...rageOn('chief', 1) },
      { from: [-2.5, 7.8, 25.5], to: [1.5, 7.7, 27.6], look: [0, 7.6, 32], dur: 2.6, shake: 0.06, cap: ['', '“YOUR RELAYS… ARE MINE.”'], ...rageOn('chief', 1.4) },
    ],
    serpent: () => [
      { from: [-2.5, 2, 27], to: [-4.8, 3, 31], look: [-6.6, 2.5, 36.2], lookTo: [-6.6, 5, 36.2], dur: 3.4, shake: 0.03, sfx: 'roar', slam: 'BOSS FIGHT', cap: ['Signal Vault · lower deck', 'THE SPOOL SERPENT', 'A runaway filament feed, coiled and furious'], ...rageOn('serpent', 1.2) },
    ],
    kraken: () => [
      { from: [35, 2.2, 7], to: [38, 3, 10.5], look: [41.6, 1, 14.8], lookTo: [41.6, 4.5, 14.8], dur: 3.6, shake: 0.04, sfx: 'roar', slam: 'BOSS FIGHT', cap: ['Harbour Row · the deep berth', 'THE TIDEWATER KRAKEN', 'Something big lives under the dock'], ...rageOn('kraken', 1.2) },
    ],
  },
  win: {
    chief: () => [{ from: [-7, 3, 25], to: [7, 4, 25], look: [0, 6.5, 32], dur: 4.6, sfx: 'fanfare', slam: 'VICTORY!', start: () => fp.celebrate('boss', 0, 32.4), cap: ['Victory', 'Chief Pontiac.EXE is offline', 'Reactor core lamps unlocked · something stirs on the lower deck…'] }],
    serpent: () => [{ from: [-12, 3, 31], to: [-1, 3.5, 31], look: [-6.6, 3.5, 36.2], dur: 4.6, sfx: 'fanfare', slam: 'VICTORY!', start: () => fp.celebrate('boss', -6.6, 36.2), cap: ['Victory', 'The Spool Serpent is tamed', 'Serpent coil lamps unlocked'] }],
    kraken: () => [{ from: [33, 3, 8.5], to: [40, 3.5, 7], look: [41.6, 1.5, 14.8], dur: 4.6, sfx: 'fanfare', slam: 'VICTORY!', start: () => fp.celebrate('boss', 40.5, 17), cap: ['Victory', 'The Kraken sinks back into the deep', 'Kraken trophies unlocked'] }],
  },
  sky: () => [
    { from: [13.5, 2.0, 41.5], to: [10.5, 3.2, 41.6], look: [6, 4, 41.8], lookTo: [-4, 3, 47], dur: 3.2, sfx: 'chime', cap: ['New district', 'The Skyport', 'Through the gate at the west end of Maple Avenue.'] },
    { orbit: { c: [-20.5, 5, 52.5], r: 9, h: 3, a0: -0.6, a1: 1.2, dh: 4, look: [-20.5, 7, 52.5] }, dur: 4.2, ease: 'inout', fov: [55, 42], cap: ['Launch pad 1', 'The Woogz rocket', 'Research Rocketry in the lab, then fly Launch Day from launch control.'] },
    { from: [-2, 2.2, 43], to: [-4.5, 2.4, 43.5], look: [-12, 1.8, 44.5], dur: 3.0, cap: ['R&D lab', 'Research points', 'Every box you ship earns RP. Spend them on upgrades that last forever.'] },
  ],
  launch: r => {
    const live = sh => { sh.tick = function () { const p = fp.rocketPos(); this._look = this._lookTo = [p[0], p[1] + 5, p[2]]; }; return sh; };
    const fail = !r.orbit;
    return [
      { from: [-14.5, 1.0, 46.5], to: [-15.5, 1.3, 47.5], look: [-20.5, 4, 52.5], lookTo: [-20.5, 11, 52.5], dur: 2.6, shake: 0.03, fov: [58, 48], sfx: 'braam', start: () => fp.launchRocket(),
        cap: ['T-minus 0', 'IGNITION', `${SP.LAUNCH[r.diff].name} · ${r.burns.map(b => b === 'perfect' ? '★' : b === 'good' ? '●' : '○').join(' ')}`] },
      live({ from: [-6, 1.4, 49.4], to: [-8, 2.6, 49.9], look: [-20.5, 6, 52.5], dur: 3.6, shake: 0.09, fov: [60, 46], sfx: 'boom', cap: ['', 'LIFTOFF!', 'Go, go, go!'] }),
      live({ from: [-30, 26, 38], to: [-27, 70, 44], look: [-20.5, 30, 52.5], dur: 3.4, shake: 0.04, fov: [60, 48], slam: fail ? 'SO CLOSE' : 'ORBIT!', start: () => { if (!fail) fp.celebrate('level'); },
        cap: fail ? ['Telemetry', `${r.alt} km · short of orbit`, 'The crew salvaged the data. Try again once the pad is reset.'] : ['Telemetry', `ORBIT REACHED · ${r.alt} km`, r.reward] }),
    ];
  },
  harbor: () => [
    { from: [8, 7, 1.5], to: [30, 5, 1.5], look: [20, 2, 1.5], lookTo: [40, 2, 8], dur: 4.6, sfx: 'chime', cap: ['New district unlocked', 'Harbour Row', 'East along Pike Street: buoy lights and ship kits…'] },
    { from: [34, 3, 7], to: [37.5, 3, 10.5], look: [41.6, 1, 14.8], lookTo: [41.6, 4.5, 14.8], dur: 3.8, shake: 0.03, sfx: 'roar', cap: ['', '…and something under the dock', 'The Tidewater Kraken answers franchise owners. That’s you now.'], ...rageOn('kraken', 0.9) },
  ],
  franchise: () => {
    const tw = M.twist(state);
    return [{ from: [0, 5, 4], to: [0, 21, 18], look: [0, 2, -18], lookTo: [0, 0, -16], dur: 5, sfx: 'fanfare', start: () => fp.celebrate('level'),
      cap: [`Franchise #${state.franchises + 1}`, `${state.style.name} opens a new shop`, tw.name ? `${tw.icon} Twist: ${tw.name} — ${tw.desc}` : 'Same street, fresh start, a bigger brand.'] }];
  },
};
function bossIntro(which, open) {
  const can = { chief: () => D.canDuel(state), serpent: () => D.canSerpent(state), kraken: () => D.canKraken(state) }[which];
  if (!can()) return open();
  playScene('meet:' + which, SCENES.meet[which](), open);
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
  fp?.setBossMode(on ? which : null, !!on);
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
  sfx.roar(); fp?.bossHit(0.6); fp?.bossAttack('roar');
  playPattern();
}
function relay(ch) {
  if (!duel || duel.mode !== 'echo') return;
  lightRelay(ch, 200);
  duelResult(D.pulse(duel, ch));
}
function duelResult(r, timeout = false) {
  if (r === 'correct') { fp?.bossHurt(0.4); duel.deadline = performance.now() + duel.timer; return renderDuel('Matched!'); }
  if (r === 'hit') {
    sfx.error(); sfx.roar(); shakeSheet(1.2); fp?.bossAttack('hit');
    renderDuel(timeout ? 'Too slow! Integrity −1' : 'Feedback! Integrity −1');
    clearDuelTimers(); duelTimers.push(setTimeout(playPattern, 1100)); return;
  }
  if (r === 'lost') {
    clearDuelTimers(); sfx.miss(); shakeSheet(2); fp?.bossAttack('finisher');
    D.bossLost(state, duel.diff); bossFight(false); commit(); return renderDuel();
  }
  if (r === 'phase') {
    sfx.good(); sfx.roar(); shakeSheet(0.6); fp?.bossHurt(1.4);
    if (duel.phase === duel.phases) sfx.setBoss(2);
    renderDuel('Shield down!'); clearDuelTimers(); duelTimers.push(setTimeout(playPattern, 1200)); return;
  }
  if (r === 'won') winBoss('chief', duel.diff, w => { duel.rewardText = w; renderDuel(); });
}
function winBoss(boss, diff, show) {
  clearDuelTimers(); bossFight(false);
  const w = D.awardBoss(state, boss, diff, level(state));
  sfx.fanfare(); flash('cash'); celebrate(w?.hard ? 2.2 : 1.5); coins(w?.hard ? 16 : 10);
  const spot = { chief: [0, 32.4], serpent: [-6.6, 36.2], kraken: [40.5, 17] }[boss];
  fp?.celebrate('boss', spot[0], spot[1]);
  const name = { chief: 'Chief Pontiac.EXE', serpent: 'The Spool Serpent', kraken: 'The Tidewater Kraken' }[boss];
  const prize = { chief: 'Reactor core lamps', serpent: 'Serpent coil lamps', kraken: 'Kraken trophies' }[boss];
  const text = !w ? 'Victory!' : w.first ? `${name} defeated! +${money(w.cash)} · +${w.xp} XP · ${prize} unlocked${boss === 'chief' ? ' · the Spool Serpent stirs…' : ''}`
    : w.hard ? `Hard-mode win! +${money(w.cash)} · +${w.xp} XP · streak ×${w.streak}` : `Rematch won · +${money(w.cash)} · +${w.xp} XP`;
  banner(w?.hard ? '☠️ Hard mode cleared' : w?.first ? 'Boss defeated' : 'Rematch won', text, 'gold');
  toast('🏆 ' + text, 'good', 5000);
  if (w?.first) queueScene(() => playScene('win:' + boss, SCENES.win[boss]()));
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
  bossFight(true, 'serpent'); sfx.roar(); fp?.bossAttack('roar');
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
  if (r === 'perfect' || r === 'good' || r === 'won') fp?.bossHurt(r === 'perfect' ? 0.5 : 0.3);
  if (song.combo && song.combo % 10 === 0) { sfx.good(); $('serpMsg').textContent = `🔥 ${song.combo} combo — bonus damage!`; }
  if (r === 'won') endSerpent();
}
function drawSerpent() {
  const cv = $('serpcv'); if (!cv || !song) return;
  const c = cv.getContext('2d'), W = cv.width, H = cv.height, now = performance.now(), t = now - song.t0;
  const cfg = D.SERPENT[song.diff], hitY = H - 70, travel = 1700 / cfg.speed;
  const bites = D.serpentTick(song, t);
  if (bites) { shakeSheet(0.9); fp?.bossAttack('hit'); song.hurt = now; }
  const wave = song.notes.find(n => !n.state)?.wave ?? 2;
  if (wave !== song.wave) { song.wave = wave; if (wave > 0) { sfx.roar(); fp?.bossAttack('roar'); $('serpMsg').textContent = wave === 2 ? '⚠ FINAL WAVE — chords incoming!' : '⚠ Wave 2 — it’s speeding up!'; } if (wave === 2) sfx.setBoss(2); }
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

// The Tidewater Kraken: tentacles burst from six hatches. Strike them (1–6, or Q W E / A S D)
// before they slam the hull, and never strike a glowing ink sac.
let kraken = null;
const HATCH_KEYS = [['1', 'q'], ['2', 'w'], ['3', 'e'], ['4', 'a'], ['5', 's'], ['6', 'd']];
function openKraken() {
  const d = state.district;
  if (!D.canKraken(state)) { sfx.error(); return toast('🐙 The harbour horn only answers franchise owners. Franchise your shop once (Career tab).', 'warn', 4200); }
  const hardPay = money((8000 + 500 * level(state)) * (1 + 0.25 * Math.min(4, d.streak)));
  openModal(`<div class="kicker">Harbour Row · the deep berth</div><h2>The Tidewater Kraken</h2>
    <div class="bossintel kraken"><span class="snake">🐙</span><div><b>Something big lives under the container dock</b><p class="note" style="margin:4px 0 0">Tentacles burst from six hatches. Strike each one with <kbd>1</kbd>–<kbd>6</kbd> (or <kbd>Q</kbd><kbd>W</kbd><kbd>E</kbd> / <kbd>A</kbd><kbd>S</kbd><kbd>D</kbd>) or by tapping it, before it slams the hull. Quick strikes hit harder. <b>Never strike a glowing ink sac</b> — it costs hull. Three waves, each faster.</p></div></div>
    <div class="diffs">
      <button class="diff" data-act="krakenstart" data-diff="normal"><b>🐙 Standard</b><span>5 hull · ${D.KRAKEN.normal.per.reduce((a, b) => a + b)} tentacles</span><em>${d.boss3Won ? 'Rematch · ' + money(1200 + 60 * level(state)) : 'First clear · $9,000 + Kraken trophies'}</em></button>
      <button class="diff hard" data-act="krakenstart" data-diff="abyss" ${d.boss3Won ? '' : 'disabled'}><b>🌊 Abyss</b><span>3 hull · faster · more ink</span><em>${d.boss3Won ? hardPay + ' · streak bonus' : '🔒 Beat Standard first'}</em></button>
    </div>${streakLine()}`);
}
function startKraken(diff = 'normal') {
  if (diff === 'abyss' && !state.district.boss3Won) return;
  clearDuelTimers();
  kraken = D.makeKraken(diff);
  kraken.t0 = performance.now() + 500; kraken.fx = [];
  bossFight(true, 'kraken'); sfx.roar(); fp?.bossAttack('roar');
  $('sheet').innerHTML = `<button class="x" data-act="close" aria-label="Close">✕</button><div class="kicker">Harbour Row · ${D.KRAKEN[kraken.diff].label}</div><h2>The Tidewater Kraken</h2>
    <canvas class="serpcv krakcv" id="krakcv" width="420" height="380"></canvas>
    <div class="hatches">${HATCH_KEYS.map(([n, l], i) => `<button data-act="hatch" data-h="${i}"><kbd>${n}</kbd><small>${l.toUpperCase()}</small></button>`).join('')}</div>
    <div class="result" id="krakMsg"></div>`;
  $('sheet').classList.add('overclock');
  const cv = $('krakcv');
  cv.addEventListener('pointerdown', e => {
    const r = cv.getBoundingClientRect(), x = (e.clientX - r.left) / r.width, y = (e.clientY - r.top) / r.height;
    if (y < 0.18) return;
    krakenHatch(Math.min(2, Math.floor(x * 3)) + (y > 0.59 ? 3 : 0));
  });
  ui.keys = e => { const i = HATCH_KEYS.findIndex(k => k.includes(e.key.toLowerCase())); if (i < 0 || e.repeat) return false; krakenHatch(i); return true; };
  const loop = () => {
    if (!kraken) return;
    const t = performance.now() - kraken.t0;
    for (const ev of D.krakenTick(kraken, t)) {
      if (ev.type === 'slam') { shakeSheet(1.4); fp?.bossAttack('hit'); kraken.fx.push({ hole: ev.hole, kind: 'slam', at: t }); $('modal').classList.add('hurt'); setTimeout(() => $('modal').classList.remove('hurt'), 260); }
      if (ev.type === 'rise') { sfx.tone(ev.decoy ? 660 : 180, 0.12, ev.decoy ? 'sine' : 'sawtooth', 0, 0.12); }
      if (ev.type === 'wave') { sfx.roar(); kraken.banner = { text: ['', 'WAVE 2 — THE TIDE RISES', 'WAVE 3 — THE ABYSS OPENS'][ev.wave], at: t }; shakeSheet(1); }
    }
    drawKraken(t);
    if (kraken.mode === 'play') songRAF = requestAnimationFrame(loop); else endKraken();
  };
  songRAF = requestAnimationFrame(loop);
}
function krakenHatch(i) {
  if (!kraken || kraken.mode !== 'play') return;
  const t = performance.now() - kraken.t0, r = D.krakenStrike(kraken, i, t);
  if (!r) return;
  kraken.fx.push({ hole: i, kind: r, at: t });
  if (r === 'whiff') { sfx.click(); return; }
  if (r === 'ink' || r === 'lost') { sfx.error(); shakeSheet(1.6); fp?.bossAttack(r === 'lost' ? 'finisher' : 'hit'); $('modal').classList.add('hurt'); setTimeout(() => $('modal').classList.remove('hurt'), 260); }
  else { r === 'crit' ? sfx.perfect() : sfx.good(); fp?.bossHurt(r === 'crit' ? 1 : 0.6); }
  if (kraken.mode !== 'play') endKraken();
}
function drawKraken(t) {
  const cv = $('krakcv'); if (!cv) return;
  const c = cv.getContext('2d'), W = cv.width, H = cv.height, k = kraken, calmM = calm();
  const sea = c.createLinearGradient(0, 0, 0, H); sea.addColorStop(0, '#0b2233'); sea.addColorStop(1, '#06121c');
  c.fillStyle = sea; c.fillRect(0, 0, W, H);
  c.strokeStyle = 'rgba(95,200,232,.14)'; c.lineWidth = 2;
  for (let y = 70; y < H; y += 26) { c.beginPath(); for (let x = 0; x <= W; x += 12) c.lineTo(x, y + Math.sin(x / 30 + t / 400 + y) * 3); c.stroke(); }
  c.fillStyle = '#ff8fb8'; c.fillRect(16, 16, (W - 32) * k.hp, 10); c.strokeStyle = '#fff4'; c.strokeRect(16, 16, W - 32, 10);
  c.font = 'bold 13px ui-monospace, monospace'; c.fillStyle = '#e8f6ff'; c.textAlign = 'left';
  c.fillText('HULL ' + '■'.repeat(k.hull) + '□'.repeat(k.maxHull - k.hull), 16, 46);
  c.textAlign = 'right'; c.fillText(`WAVE ${Math.min(3, k.wave + 1)}/3`, W - 16, 46);
  const cx = i => W / 6 + (i % 3) * W / 3, cy = i => (i < 3 ? 150 : 290);
  for (let i = 0; i < 6; i++) {
    const h = k.holes[i], x = cx(i), y = cy(i);
    c.fillStyle = '#132d3d'; c.beginPath(); c.ellipse(x, y + 34, 52, 16, 0, 0, 7); c.fill();
    c.strokeStyle = '#5fc8e8'; c.lineWidth = 2; c.stroke();
    c.fillStyle = '#9fd6ff'; c.font = 'bold 12px ui-monospace, monospace'; c.textAlign = 'center'; c.fillText(HATCH_KEYS[i][0] + ' · ' + HATCH_KEYS[i][1].toUpperCase(), x, y + 66);
    if (!h) continue;
    const life = (t - h.born) / (h.until - h.born), rise = Math.min(1, life * 4), sway = calmM ? 0 : Math.sin(t / 120 + i) * 6;
    const top = y + 34 - 92 * rise;
    if (h.kind === 'decoy') {
      c.shadowColor = '#ffd166'; c.shadowBlur = 22; c.fillStyle = '#ffd166';
      c.beginPath(); c.ellipse(x + sway, top + 30, 26, 32 * rise, 0, 0, 7); c.fill(); c.shadowBlur = 0;
      c.fillStyle = '#2a2140'; c.font = 'bold 22px system-ui'; c.fillText('✕', x + sway, top + 38);
    } else {
      const warn = life > 0.7;
      c.strokeStyle = warn ? '#ff4b6b' : '#ff8fb8'; c.lineWidth = 22; c.lineCap = 'round';
      c.beginPath(); c.moveTo(x, y + 34); c.quadraticCurveTo(x + sway * 3, y - 10, x + sway, top); c.stroke();
      c.fillStyle = '#ffd1e1'; for (let s = 0; s < 4; s++) { c.beginPath(); c.arc(x + sway * (s / 4) - 6, y + 20 - s * 22 * rise, 3.5, 0, 7); c.fill(); }
      c.strokeStyle = warn ? '#ff4b6b' : '#5fe39a'; c.lineWidth = 4; c.beginPath(); c.arc(x, y + 34, 58, -Math.PI / 2, -Math.PI / 2 + Math.PI * 2 * (1 - life)); c.stroke();
    }
  }
  for (const f of k.fx) {
    const a = 1 - (t - f.at) / 500; if (a <= 0) continue;
    const x = cx(f.hole), y = cy(f.hole);
    c.globalAlpha = a; c.font = 'bold 22px system-ui'; c.textAlign = 'center';
    c.fillStyle = { hit: '#5fe39a', crit: '#ffd166', won: '#ffd166', whiff: '#9fb3c0', ink: '#ff4b6b', lost: '#ff4b6b', slam: '#ff4b6b' }[f.kind];
    c.fillText({ hit: 'HIT', crit: 'CRUSH!', won: 'CRUSH!', whiff: 'miss', ink: 'INKED!', lost: 'INKED!', slam: 'SLAM!' }[f.kind], x, y - 70 - (1 - a) * 20);
    c.globalAlpha = 1;
  }
  k.fx = k.fx.filter(f => t - f.at < 500);
  if (k.banner && t - k.banner.at < 1600) { c.fillStyle = 'rgba(6,18,28,.7)'; c.fillRect(0, H / 2 - 26, W, 44); c.fillStyle = '#ff8fb8'; c.font = 'bold 18px ui-monospace, monospace'; c.textAlign = 'center'; c.fillText(k.banner.text, W / 2, H / 2 + 3); }
}
function endKraken() {
  if (!kraken || kraken.ended) return;
  kraken.ended = true; cancelAnimationFrame(songRAF);
  drawKraken(performance.now() - kraken.t0);
  const msg = $('krakMsg'), diff = kraken.diff;
  if (kraken.mode === 'won') {
    winBoss('kraken', diff, text => { if (msg) msg.innerHTML = `<span class="win">🐙 ${esc(text)}</span><button class="cta" data-act="vaultorders" style="margin-top:12px">🖨️ Open product orders</button>`; });
  } else {
    bossFight(false); D.bossLost(state, diff); sfx.miss(); shakeSheet(2); commit();
    if (msg) msg.innerHTML = `${kraken.hull ? 'The tide went out' : 'The hull gave way'} with the Kraken at ${Math.round(kraken.hp * 100)}% health.<button class="cta" data-act="krakenstart" data-diff="${diff}" style="margin-top:12px">🐙 Try again</button>`;
  }
}

// ---------- filament stalls ----------
// True when bays sit idle (or orders wait) only because the filament ran out.
function stalled() {
  const s = state, minG = Math.min(...unlocked().filter(c => M.filOf(c) === 'pla').map(c => M.gramsFor(s, c)));
  const idle = s.machines.some(m => !m.job);
  if (!idle) return false;
  if (s.material < minG && !s.orders.some(o => o.status === 'Queued' && M.canAfford(s, product(o)))) return true;
  return s.orders.some(o => o.status === 'Queued') && !s.orders.some(o => o.status === 'Queued' && M.canAfford(s, product(o)));
}
// The filament type to restock: whatever is holding a queued job up, else the lowest type in use.
function restockType() {
  const need = M.neededFilament(state);
  if (need) return need;
  const used = [...M.filamentsInUse(state)];
  return used.sort((a, b) => M.stock(state, a) - M.stock(state, b))[0] || 'pla';
}
function restock(f = restockType()) {
  const big = M.bulkKey(f), small = M.spoolKey(f);
  const key = state.cash >= M.costOf(state, big) * 1.5 && level(state) >= 3 ? big : small;
  if (state.cash < M.costOf(state, key)) { sfx.error(); return toast(`Need ${money(M.costOf(state, key))} for ${M.FILAMENTS[f].name}.`, 'warn'); }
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
  if (M.dailyOn(state, now)) { const r = state.daily.run; return `<span>📅 <b>Daily rush</b> · ${r.feat.map(k => esc(contract(k).name)).join(' + ')} · score <b>${money(r.score)}</b> · <em data-until="${r.until}"></em></span><button data-act="daily">Details</button>`; }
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

// ---------- Skyport: R&D lab ----------
function openLab() {
  sfx.ensure();
  if (!SP.labOpen(state)) { sfx.error(); return toast(D.skyOpen(state, level(state)) ? '🔬 Scan the blueprints at Hangar 248 first.' : `🔬 The Skyport opens at level ${SP.SKY_LEVEL}.`, 'warn', 3600); }
  openModal(''); drawLab();
}
function drawLab(msg = '') {
  const L = state.lab;
  const card = r => {
    const b = SP.researchBlocker(state, r.id), done = SP.sci(state, r.id);
    const cls = done ? 'done' : !b ? 'ready' : b.startsWith('Needs') ? 'locked' : '';
    return `<div class="rcard ${cls}"><span class="ic">${r.icon}</span><div><b>${r.name}</b><p>${r.desc}</p>
      ${done ? '<em>✓ Researched</em>' : `<button class="cta ${b ? 'alt' : ''}" data-act="research" data-id="${r.id}" ${b ? 'disabled' : ''}>${b && !b.startsWith('Need ') ? b : `🔬 ${r.rp} RP + ${money(r.cash)}${b ? ' · ' + b.toLowerCase() : ''}`}</button>`}</div></div>`;
  };
  $('sheet').innerHTML = `<button class="x" data-act="close" aria-label="Close">✕</button><div class="kicker">Skyport</div><h2>R&amp;D lab</h2>
    <div class="rpbar"><b>🔬 ${L.rp.toFixed(1)} RP</b><span>Every box you ship earns research points (1 per 90 s of print time). Research is permanent: it survives every franchise.</span><em>${L.done.length} / ${SP.RESEARCH.length}</em></div>
    ${msg ? `<div class="result">${msg}</div>` : ''}
    <div class="rtree">${[1, 2, 3].map(k => `<div class="rtier"><h4>${['', 'Tier I · basics', 'Tier II · systems', 'Tier III · breakthroughs'][k]}</h4>${SP.RESEARCH.filter(r => r.tier === k).map(card).join('')}</div>`).join('')}</div>`;
}
function doResearch(id) {
  const r = SP.research(state, id);
  if (!r) { sfx.error(); return; }
  sfx.fanfare(); celebrate(0.6); coins(6);
  toast(`${r.icon} Research complete: ${r.name}`, 'good', 3600);
  banner('Research complete', `${r.name}: ${r.desc}`);
  if (id === 'rocketry') setTimeout(() => toast('🚀 Launch control is live. Walk to the console beside Hangar 248.', 'gold', 4200), 900);
  if (id === 'forge') setTimeout(() => toast('🔥 The Woogz Forge is in the Build tab.', 'gold', 4000), 900);
  commit(); drawLab(`${r.icon} <b>${r.name}</b> is online.`);
}

// ---------- Skyport: Launch Day ----------
let launch = null, launchRAF = 0;
function openLaunch() {
  sfx.ensure();
  if (!SP.labOpen(state)) { sfx.error(); return toast('🚀 Scan the Skyport blueprints at Hangar 248 first.', 'warn', 3200); }
  if (!SP.sci(state, 'rocketry')) { sfx.error(); return toast('🚀 Research Rocketry in the R&D lab to open launch control.', 'warn', 3600); }
  const w = SP.launchWait(state);
  if (w) { sfx.click(); return toast(`🚀 Refuelling the next rocket · ${mmss(Math.ceil(w / 1000))}`, '', 2600); }
  const lab = state.lab, first = !state.district.boss4Won, lvl = level(state);
  openModal(`<div class="kicker">Skyport · Launch control</div><h2>Launch Day</h2>
    <p class="note">Each stage burn has a sweeping needle: hit <b>IGNITE</b> (<kbd>Space</kbd>) while it's inside the gold band (dead centre is perfect). Between burns, alarms go off: flip the right switch (<kbd>A</kbd> <kbd>S</kbd> <kbd>D</kbd>) before the timer runs out.</p>
    <div class="diffs">
      <button class="diff" data-act="launchstart" data-diff="normal"><b>🚀 Test flight</b><span>3 burns · 2 alarms · ${SP.LAUNCH.normal.need} points to orbit</span><em>${first ? 'First orbit · $12,000 + payload capsules' : 'Orbit · ' + money(2500 + 150 * lvl) + ' · +5 RP'}</em></button>
      <button class="diff hard" data-act="launchstart" data-diff="maxq" ${first ? 'disabled' : ''}><b>☄️ Max Q</b><span>4 burns · 4 alarms · faster, thinner bands</span><em>${first ? 'Reach orbit once to unlock' : 'Orbit · ' + money(9000 + 700 * lvl) + ' · +10 RP'}</em></button>
    </div>
    <div class="streak">🛰️ Orbits ${lab.orbits} · launches ${lab.launches}${lab.best ? ' · best ' + lab.best + ' km' : ''}</div>`);
}
function startLaunch(diff) {
  if (diff === 'maxq' && !state.district.boss4Won) return;
  launch = { L: SP.makeLaunch(diff), aimAt: 0, alarmAt: 0, count: 3, flash: '' };
  ui.lock = launchIgnite;
  ui.keys = e => { const i = 'asd'.indexOf(e.key.toLowerCase()); if (i >= 0) { launchFlip(i); return true; } return false; };
  drawLaunch();
  const tick = n => { if (!launch) return; launch.count = n; drawLaunch(); sfx.tone(n ? 520 : 880, n ? 0.12 : 0.3, 'square', 0, 0.3); if (n) duelTimers.push(setTimeout(() => tick(n - 1), 650)); else { launch.aimAt = performance.now(); loopLaunch(); } };
  tick(3);
}
function drawLaunch() {
  if (!launch) return;
  const { L } = launch, D0 = SP.LAUNCH[L.diff], st = Math.min(L.stage, D0.stages - 1), [a, b] = L.bands[st];
  const alarm = L.phase === 'anomaly' && L.cur ? SP.SWITCHES[L.cur.sw] : null;
  const pct = Math.min(100, (L.alt / (D0.stages === 4 ? 330 : 140)) * 100);
  $('sheet').innerHTML = `<button class="x" data-act="close" aria-label="Close">✕</button><div class="kicker">Skyport · Launch control</div><h2>${D0.name}</h2>
    <div class="lgame ${alarm ? 'alarm' : ''}">
      <div class="lsky"><div class="lship" style="bottom:${6 + pct * 0.8}%">🚀</div><div class="lalt"><b>${Math.round(L.alt)}</b> km</div></div>
      <div class="lgauge"><div class="lband" style="bottom:${a * 100}%;height:${(b - a) * 100}%"><i></i></div><div class="lneedle" id="lneedle"></div></div>
      <div class="lpanel">
        <div class="lstage">${launch.count ? 'T-minus' : alarm ? '⚠️ ALARM' : `Stage ${Math.min(L.stage + 1, D0.stages)} / ${D0.stages} · burn`}</div>
        <div class="lmsg">${launch.count ? `<span class="lcount">${launch.count}</span>` : alarm ? `<b>${alarm.fix}!</b> Flip <b>${alarm.name}</b> (<kbd>${alarm.key}</kbd>)<div class="ltimer"><i id="ltimer"></i></div>` : launch.flash || 'Ignite inside the gold band'}</div>
        <button class="cta big" data-act="ignite" ${L.phase !== 'aim' || launch.count ? 'disabled' : ''}>🔥 IGNITE <kbd>Space</kbd></button>
        <div class="lswitches">${SP.SWITCHES.map(s => `<button data-act="lswitch" data-n="${s.id}" class="${alarm && alarm.id === s.id ? 'hot' : ''}" ${alarm ? '' : 'disabled'}>${s.name}<kbd>${s.key}</kbd></button>`).join('')}</div>
        <div class="lburns">${Array.from({ length: D0.stages }, (_, i) => `<i class="${L.burns[i] || ''}">${L.burns[i] === 'perfect' ? '★' : L.burns[i] === 'good' ? '●' : L.burns[i] === 'miss' ? '✕' : i + 1}</i>`).join('')}<span>${L.score} / ${D0.need} pts</span></div>
      </div>
    </div>`;
}
function loopLaunch() {
  cancelAnimationFrame(launchRAF);
  const step = () => {
    if (!launch) return;
    const { L } = launch, now = performance.now();
    if (L.phase === 'aim') { const n = $('lneedle'); if (n) n.style.bottom = (SP.needle(L, (now - launch.aimAt) / 1000) * 100) + '%'; }
    if (L.phase === 'anomaly' && L.cur) {
      const win = SP.LAUNCH[L.diff].window, k = (now - launch.alarmAt) / win, el = $('ltimer');
      if (el) el.style.width = Math.max(0, 100 - k * 100) + '%';
      if (k >= 1) { SP.anomalyTimeout(L); sfx.error(); shakeSheet(0.6); launch.flash = '❌ Too slow: the rocket wobbled.'; nextPhase(); }
    }
    launchRAF = requestAnimationFrame(step);
  };
  launchRAF = requestAnimationFrame(step);
}
function nextPhase() {
  const { L } = launch;
  if (L.done) return endLaunch();
  if (L.phase === 'anomaly') { launch.alarmAt = performance.now(); sfx.tone(300, 0.18, 'sawtooth', 0, 0.35); sfx.tone(300, 0.18, 'sawtooth', 0.25, 0.35); }
  if (L.phase === 'aim') launch.aimAt = performance.now();
  drawLaunch();
}
function launchIgnite() {
  if (!launch || launch.count || launch.L.phase !== 'aim') return;
  const r = SP.ignite(launch.L, (performance.now() - launch.aimAt) / 1000);
  if (!r) return;
  if (r.q === 'perfect') { sfx.perfect(); launch.flash = '★ PERFECT BURN'; shakeSheet(0.4); }
  else if (r.q === 'good') { sfx.good(); launch.flash = '● Good burn'; }
  else { sfx.error(); shakeSheet(0.8); launch.flash = '✕ Missed the window: weak burn'; }
  setTimeout(() => launch && nextPhase(), 380);
  drawLaunch();
}
function launchFlip(n) {
  if (!launch || launch.L.phase !== 'anomaly') return;
  const ok = SP.flip(launch.L, n);
  if (ok == null) return;
  if (ok) { sfx.good(); launch.flash = '✅ Fixed. Back on course.'; } else { sfx.error(); shakeSheet(0.6); launch.flash = '❌ Wrong switch!'; }
  nextPhase();
}
function endLaunch() {
  const L = launch.L;
  cancelAnimationFrame(launchRAF);
  const res = SP.awardLaunch(state, L, level(state));
  L.reward = `+${money(res.cash)} · +${res.rp} RP${res.first ? ' · payload capsules unlocked' : ''}`;
  launch = null; ui.lock = null; ui.keys = null;
  commit(); closeModal();
  const after = () => {
    if (res.orbit) { sfx.fanfare(); celebrate(1); coins(10); toast(`🛰️ Orbit reached · ${L.alt} km · ${L.reward}`, 'good', 4600); if (res.first) banner('Orbit!', 'Orbital payload capsules are now in your catalogue.'); }
    else { toast(`🚀 ${L.alt} km: short of orbit (${L.score} / ${SP.LAUNCH[L.diff].need} pts) · +${money(res.cash)} · +2 RP`, 'warn', 4600); }
    commit();
  };
  const can = isFirst() && fp;
  if (!(can && playScene('launch', SCENES.launch(L), after, { once: false }))) { fp?.launchRocket(); if (!can) after(); }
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
      if (isFirst()) fp.celebrate('ready', FPB[o.bay][0], FPB[o.bay][1], FPB[o.bay][2]);
    }
    commit();
    setTimeout(closeModal, 1100);
  };
}

// ---------- modals ----------

// ---------- Pontiac Dome: the Woogz Store, Game Days and the Halftime Show ----------
function stockOrder(id, quiet = false) {
  if (!DM.storeOpen(state)) { sfx.error(); return toast('🛍️ Scan the box office blueprints at the Pontiac Dome to open the Woogz Store.', 'warn', 3600); }
  const r = M.stockStore(state, id);
  if (!r) return false;
  if (r.full) { if (!quiet) { sfx.error(); toast(`🛍️ The shelves are full (${DM.storeCount(state.dome)} / ${DM.storeCap(state.dome)}). Ship this one, or buy more shelving.`, 'warn', 4200); } return false; }
  if (!quiet) {
    sfx.buy(); coins(4, originOf('desk'));
    toast(`🛍️ ${r.pieces} ${M.product(r.order).name.toLowerCase()} on the Woogz Store shelves · ${money(DM.piecePrice(state.dome, r.price))} each · +${r.xp} XP`, 'good', 3600);
    if (r.levelUp) levelUp(r.levelUp);
    commit();
  }
  return r;
}
function stockAll() {
  let n = 0, xp = 0, lv = 0;
  for (const o of state.orders.filter(o => o.status === 'Ready' && !o.town && !o.npc && !o.grp && state.carrying !== o.id)) { const r = stockOrder(o.id, true); if (!r || r.full) break; n++; xp += r.xp; lv = Math.max(lv, r.levelUp || 0); }
  if (!n) { sfx.error(); toast('🛍️ No finished boxes to stock (or the shelves are full).', 'warn'); return; }
  sfx.buy(); coins(6); toast(`🛍️ Stocked ${n} box${n > 1 ? 'es' : ''} in the Woogz Store · +${xp} XP`, 'good');
  if (lv) levelUp(lv);
  commit(); if ($('modal').classList.contains('open') && ui.storeOpen) drawStore();
}
function buyStoreUp(id) {
  if (!DM.buyStoreUp(state, id)) { sfx.error(); return; }
  sfx.upgrade(); coins(6); const u = DM.STORE_UP[id];
  toast(`${u.icon} ${u.name} · level ${state.dome.up[id]}`, 'good'); commit(); drawStore();
  if (id === 'mascot') banner('🦊 Woogz the fox', 'Your mascot now works the door on Game Day', 'gold');
}
function openStore() {
  sfx.ensure();
  if (!DM.storeOpen(state)) { sfx.error(); return toast(DM.domeOpen(state, level(state)) ? '🛍️ Scan the blueprints at the Dome box office first.' : `🏟️ The Pontiac Dome opens at level ${DM.DOME_LEVEL}.`, 'warn', 3600); }
  openModal(''); ui.storeOpen = true; drawStore();
}
function drawStore() {
  const d = state.dome, g = DM.gameDay(), now = Date.now(), cnt = DM.storeCount(d), cap = DM.storeCap(d);
  const ready = state.orders.filter(o => o.status === 'Ready' && !o.town && !o.npc && !o.grp && state.carrying !== o.id).length;
  const fpm = DM.footfall(state, now);
  const lines = d.stock.map(l => `<div class="sline"><i style="background:${l.hue}"></i><b>${esc(l.name)}</b><span>${l.n} pcs</span><em>${money(DM.piecePrice(d, l.price))} ea</em></div>`).join('') || '<p class="note">The shelves are empty. Stock a finished box from the Floor tab, or below.</p>';
  const ups = Object.entries(DM.STORE_UP).map(([id, u]) => {
    const lv = d.up[id] || 0, max = lv >= u.max, cost = DM.storeUpCost(d, id);
    return `<div class="supg"><span class="ic">${u.icon}</span><div><b>${u.name}</b><small>${u.desc}${u.max > 1 ? ` · level ${lv} / ${u.max}` : ''}</small></div>${max ? '<em>✓ Max</em>' : `<button class="mini" data-act="storeup" data-id="${id}" ${state.cash >= cost ? '' : 'disabled'}>${money(cost)}</button>`}</div>`;
  }).join('');
  $('sheet').innerHTML = `<button class="x" data-act="close" aria-label="Close">✕</button><div class="kicker">Pontiac Dome</div><h2>Woogz Store</h2>
    <div class="gdbar ${g.on ? 'live' : ''}">${g.on ? `<b>🏟️ GAME DAY · ${DM.matchup(g.id).join(' vs ')}</b><span>Crowds buy 3× faster for ${mmss(Math.ceil(g.left / 1000))}</span>` : `<b>🏟️ Next game in ${mmss(Math.ceil(g.next / 1000))}</b><span>${DM.matchup(g.id + 1).join(' vs ')}</span>`}${d.hype > now ? `<em>🔥 Hype ×1.5 · ${mmss(Math.ceil((d.hype - now) / 1000))}</em>` : ''}</div>
    <div class="tiles t4"><div><small>On the shelves</small><b>${cnt} / ${cap}</b></div><div><small>Shoppers</small><b>${fpm.toFixed(1)} / min</b></div><div><small>Sold</small><b>${d.sold.toLocaleString('en-US')}</b></div><div><small>Earned</small><b class="up">${money(d.earned)}</b></div></div>
    <div class="capbar"><i style="width:${Math.min(100, 100 * cnt / cap)}%"></i></div>
    <div class="row2"><button class="cta green" data-act="stockall" ${ready ? '' : 'disabled'}>🛍️ Stock ${ready || 'no'} ready box${ready === 1 ? '' : 'es'}</button>
      <button class="cta alt" data-act="autostock" ${state.clerk ? '' : 'disabled'}>${state.clerk ? (d.auto ? '✅ Clerk stocks the store' : '🧾 Clerk ships to customers') : '🧾 Hire a clerk to auto-stock'}</button></div>
    <h3 class="sec">On the shelves</h3><div class="slines">${lines}</div>
    <h3 class="sec">Store upgrades</h3><div class="supgs">${ups}</div>
    <p class="note">Shoppers buy one piece at a time at +50% over the wholesale payout, even while you're away (up to 8 hours). Game Days and halftime hype bring bigger crowds.</p>`;
}

let half = null, halfRAF = 0;
function openHalftime() {
  sfx.ensure();
  if (!DM.storeOpen(state)) { sfx.error(); return toast(DM.domeOpen(state, level(state)) ? '🎽 Scan the blueprints at the Dome box office first.' : `🏟️ The Pontiac Dome opens at level ${DM.DOME_LEVEL}.`, 'warn', 3600); }
  const g = DM.gameDay(), d = state.dome, first = !state.district.boss5Won;
  if (!DM.halfReady(state)) {
    openModal(`<div class="kicker">Pontiac Dome</div><h2>Halftime Show</h2>
      <p class="lede">${g.on ? 'You already fired the cannon this game. The crowd wants more next time!' : `No game on right now. Next kickoff in <b>${mmss(Math.ceil(g.next / 1000))}</b>: ${DM.matchup(g.id + 1).join(' vs ')}.`}</p>
      <div class="tiles"><div><small>Best score</small><b>${d.halfBest}</b></div><div><small>MVPs</small><b>${d.mvp}</b></div><div><small>Shows</small><b>${d.games}</b></div></div>
      <p class="note">During every Game Day you get one Halftime Show. Fans in six stands jump up and wave: fire a T-shirt before they sit down (tap them, or press 1–6). Gold fans are worth 3. Win to hype the store for 4 minutes; earn MVP to unlock championship rings.</p>`);
    return;
  }
  openModal(`<div class="kicker">Pontiac Dome · ${DM.matchup(g.id).join(' vs ')}</div><h2>Halftime Show</h2>
    <p class="lede">Fans jump up in six stands. Fire a T-shirt before they sit down! Tap a stand or press <kbd>1</kbd>–<kbd>6</kbd>. ⭐ Gold fans score 3, streaks of 5+ score a bonus, wasted shirts cost a point.</p>
    <div class="diffs">
      <button class="diff" data-act="halfstart" data-diff="rookie"><b>🎽 Rookie</b><span>${DM.HALF.rookie.time} s · win ${DM.HALF.rookie.need} · MVP ${DM.HALF.rookie.mvp}</span><em>${first ? 'First MVP: $9,000 + championship rings' : 'Win: store hype ×1.5 for 4 min'}</em></button>
      <button class="diff hard" data-act="halfstart" data-diff="pro" ${first ? 'disabled' : ''}><b>🌟 All-Star</b><span>${DM.HALF.pro.time} s · faster fans · MVP ${DM.HALF.pro.mvp}</span><em>${first ? 'Earn MVP on Rookie first' : '2.2× cash'}</em></button>
    </div>
    <div class="streak">🏆 MVPs ${d.mvp} · best ${d.halfBest}</div>`);
}
function startHalf(diff) {
  if (!DM.halfReady(state) || (diff === 'pro' && !state.district.boss5Won)) return;
  half = { H: DM.makeHalf(diff), t0: 0, count: 3, flash: '', shirts: [] };
  ui.keys = e => { const n = '123456'.indexOf(e.key); if (n >= 0) { halfFire(n); return true; } return false; };
  const fans = Array.from({ length: DM.STANDS }, (_, i) => `<button class="stand" data-act="hfire" data-n="${i}" id="stand${i}"><div class="seats"></div><div class="fan"><i class="hd"></i><i class="bd" style="--j:${['#e04f5f', '#2f6fd6', '#ffd166', '#5fd48f', '#bc9cfc', '#ff9b54'][i]}"><span>${[7, 23, 11, 4, 32, 9][i]}</span></i><i class="arm l"></i><i class="arm r"></i></div><kbd>${i + 1}</kbd></button>`).join('');
  $('sheet').innerHTML = `<div class="kicker">Halftime Show · ${DM.HALF[diff].name}</div>
    <div class="hhud"><div><small>Score</small><b id="hscore">0</b></div><div><small>Streak</small><b id="hstreak">0</b></div><div><small>Time</small><b id="htime">${DM.HALF[diff].time}</b></div><div><small>MVP at</small><b>${DM.HALF[diff].mvp}</b></div></div>
    <div class="arena-wrap"><div class="stands" id="stands">${fans}</div><div class="cannon" id="hcannon">🎽</div><div class="hcount" id="hcount">3</div><div class="hflash" id="hflash"></div></div>`;
  const tick = n => { if (!half) return; half.count = n; const el = $('hcount'); if (el) el.textContent = n || 'GO!'; sfx.tone(n ? 520 : 880, n ? 0.12 : 0.3, 'square', 0, 0.3); if (n) duelTimers.push(setTimeout(() => tick(n - 1), 650)); else { duelTimers.push(setTimeout(() => { const el = $('hcount'); if (el) el.hidden = true; }, 400)); half.t0 = performance.now(); loopHalf(); } };
  tick(3);
}
function loopHalf() {
  cancelAnimationFrame(halfRAF);
  const step = () => {
    if (!half) return;
    const ms = performance.now() - half.t0, H = half.H;
    DM.halfStep(H, ms);
    for (let i = 0; i < DM.STANDS; i++) { const f = H.fans[i], el = $('stand' + i); if (!el) continue; el.classList.toggle('up', !!f.up && !f.hit); el.classList.toggle('gold', !!f.up && f.gold); el.classList.toggle('hit', !!f.hit); }
    const T = $('htime'); if (T) T.textContent = Math.max(0, Math.ceil(DM.HALF[H.diff].time - ms / 1000));
    if (H.done) return endHalf();
    halfRAF = requestAnimationFrame(step);
  };
  halfRAF = requestAnimationFrame(step);
}
function halfFire(i) {
  if (!half || half.count || half.H.done) return;
  const r = DM.fire(half.H, i); if (!r) return;
  fp?.cannonKick();
  const st = $('stand' + i), wrap = st?.parentElement?.parentElement;
  if (st && wrap) {   // a shirt flies from the cannon to the stand
    const a = wrap.getBoundingClientRect(), b = st.getBoundingClientRect(), sh = document.createElement('i');
    sh.className = 'shirt'; sh.textContent = '👕'; sh.style.setProperty('--x', (b.left + b.width / 2 - a.left - a.width / 2) + 'px'); sh.style.setProperty('--y', (b.top + b.height * 0.35 - a.bottom + 30) + 'px');
    wrap.appendChild(sh); setTimeout(() => sh.remove(), 600);
  }
  if (r.ok) { r.gold ? sfx.perfect() : sfx.good(); } else { sfx.error(); shakeSheet(0.3); }
  const S = $('hscore'), K = $('hstreak'), F = $('hflash');
  if (S) S.textContent = half.H.score; if (K) K.textContent = half.H.streak;
  if (F) { F.textContent = r.ok ? (r.gold ? '+3 ⭐ GOLD FAN' : half.H.streak >= 5 ? `+${r.pts} 🔥 STREAK` : '+1') : '−1 missed'; F.className = 'hflash ' + (r.ok ? 'ok' : 'bad'); void F.offsetWidth; F.classList.add('pop'); }
}
function endHalf() {
  cancelAnimationFrame(halfRAF);
  const H = half.H; half = null; ui.keys = null;
  const lv0 = level(state), res = DM.awardHalf(state, H, level(state));
  if (level(state) > lv0) setTimeout(() => levelUp(level(state)), 1600);
  const title = res.grade === 'mvp' ? '🏆 MVP!' : res.grade === 'win' ? '🎉 Crowd goes wild' : '😅 Tough crowd';
  if (res.grade === 'lose') sfx.error(); else { sfx.fanfare(); coins(12); celebrate(res.grade === 'mvp' ? 1.2 : 0.6); }
  if (res.first) { banner('🏆 Halftime MVP', 'Championship rings unlocked', 'gold'); setTimeout(() => toast('💍 Championship rings unlocked: the best-paying design at the Dome.', 'gold', 5000), 1200); }
  $('sheet').innerHTML = `<button class="x" data-act="close" aria-label="Close">✕</button><div class="kicker">Halftime Show · ${DM.HALF[H.diff].name}</div><h2>${title}</h2>
    <div class="tiles t4"><div><small>Score</small><b>${H.score}</b></div><div><small>Hits</small><b>${H.hits}</b></div><div><small>Best streak</small><b>${H.best}</b></div><div><small>Reward</small><b class="up">+${money(res.cash)}</b></div></div>
    <p class="lede">${res.grade === 'lose' ? `You needed ${DM.HALF[H.diff].need} to win. The crowd still tipped you ${money(res.cash)}.` : `+${res.xp} XP · the Woogz Store is hyped: shoppers ×1.5 for 4 minutes.${res.grade === 'mvp' ? ' MVP!' : ` MVP needs ${DM.HALF[H.diff].mvp}.`}`}</p>
    <button class="cta" data-act="storemenu">🛍️ Open the Woogz Store</button>`;
  commit(); checkAch();
}
// Game Day chip, kickoff/final whistle toasts, store sales summaries.
let gdPrev = null, storeAcc = { pieces: 0, cash: 0, at: 0 }, gdSales = 0;
function domeTick(now) {
  const open = DM.storeOpen(state), g = DM.gameDay(now), chip = $('gameChip');
  const sold = DM.storeTick(state, now);
  if (sold.pieces) {
    state.cash += sold.cash; state.revenue += sold.cash; state.runRevenue = (state.runRevenue || 0) + sold.cash;
    storeAcc.pieces += sold.pieces; storeAcc.cash += sold.cash; gdSales += sold.cash; dirty = true;
    if (!state.dome.stock.length) { toast('🛍️ The Woogz Store shelves are empty! Stock more boxes to keep selling.', 'warn', 4200); }
    if (ui.storeOpen && $('modal').classList.contains('open')) drawStore();
  }
  if (storeAcc.cash && now - storeAcc.at > 45000) { toast(`🛍️ Woogz Store sold ${storeAcc.pieces} piece${storeAcc.pieces > 1 ? 's' : ''} · +${money(storeAcc.cash)}`, 'good', 3000); sfx.ui('coin', 0.3); storeAcc = { pieces: 0, cash: 0, at: now }; }
  if (!storeAcc.at) storeAcc.at = now;
  if (chip) {
    chip.hidden = !open;
    if (open) {
      const txt = g.on ? `🏟️ LIVE ${mmss(Math.ceil(g.left / 1000))}${DM.halfReady(state, now) ? ' · 🎽 Halftime!' : ''}` : `🏟️ Next game ${mmss(Math.ceil(g.next / 1000))}`;
      if (chip.dataset.t !== txt) { chip.textContent = txt; chip.dataset.t = txt; }
      chip.classList.toggle('live', g.on);
      chip.classList.toggle('hot', g.on && DM.halfReady(state, now));
    }
  }
  if (gdPrev && open && gdPrev.on !== g.on) {
    if (g.on) { gdSales = 0; sfx.ui('notify', 0.5); toast(`🏟️ Game Day! ${DM.matchup(g.id).join(' vs ')} · the Woogz Store is packed (3× shoppers) and the T-shirt cannon is ready.`, 'gold', 5200); }
    else if (!gdSales && !DM.storeCount(state.dome)) toast('🏁 Final whistle! The Woogz Store shelves were empty, so the crowd bought nothing. Stock finished boxes there (🛍️ on any ready box) before the next kickoff.', 'warn', 6000);
    else toast(`🏁 Final whistle! Game Day sales at the Woogz Store: +${money(gdSales)}`, gdSales ? 'good' : '', 4200);
    dirty = true;
  }
  gdPrev = g;
}
function openModal(html, closable = true) {
  ui.townModal = null; ui.storeOpen = false;
  if (cine) interruptScene();
  if (ui.duelOpen) abandonFight();
  ui.keys = null; clearDuelTimers();
  $('sheet').classList.remove('overclock', 'mapmode');
  $('sheet').innerHTML = (closable ? '<button class="x" data-act="close" aria-label="Close">✕</button>' : '') + html;
  if (!$('modal').classList.contains('open')) sfx.ui('open', 0.4);
  $('modal').classList.add('open');
  world.keys.clear(); fp?.keys.clear();
}
function closeModal() {
  ui.townModal = null;
  if ($('modal').classList.contains('open')) sfx.ui('close', 0.35);
  $('modal').classList.remove('open', 'hurt'); $('sheet').classList.remove('mapmode'); ui.mv = null; cancelAnimationFrame(tuneLoop); ui.lock = null; ui.keys = null; clearDuelTimers();
  if (ui.duelOpen) abandonFight();
  duel = null; song = null; race = null; stall = null; kraken = null;
  if (launch && !launch.L.done) toast('🚀 Launch scrubbed. The crew will reset the pad.', '', 2400);
  launch = null; cancelAnimationFrame(launchRAF); ui.storeOpen = false;
  half = null; cancelAnimationFrame(halfRAF);
}
// Walking away from a fight in progress counts as a loss (and breaks a hard-mode streak).
function abandonFight() {
  const live = (duel && ['watch', 'echo'].includes(duel.mode)) || (song && song.mode === 'play') || (kraken && kraken.mode === 'play');
  if (live) { D.bossLost(state, duel?.diff || song?.diff || kraken?.diff); commit(); }
  bossFight(false);
}
function openHelp() {
  openModal(`
    <div class="kicker">The Foundry</div><h2>How to play</h2>
    <div class="steps">
      <div><span>👋</span><b>Meet the neighbours</b><p>Walk up to someone and press <b>E</b> to chat. They have tips and stories, and after five chats each gives you a gift. Pet Biscuit the dog!</p></div>
      <div><span>🧭</span><b>Follow the next step</b><p>The gold pill under the shop name always shows a good next move. Tap it to walk there, and follow the light beam in first person.</p></div>
      <div><span>🖨️</span><b>Start a batch</b><p>Tap <b>Start print</b> for a contract. The bay loads filament and starts printing.</p></div>
      <div><span>📈</span><b>Tune for a bonus</b><p>While a printer runs, tap <b>Tune this print</b>. Lock the marker in green for a faster finish and extra cash.</p></div>
      <div><span>🚚</span><b>Deliver it yourself</b><p>Pick up the finished box and carry it to the shipping belt for 10% extra, or ship from the desk for an instant payout.</p></div>
      <div><span>🔥</span><b>Hot orders and express</b><p>Hot orders on the Orders tab pay up to <b>2×</b> but expire. <b>Express</b> pays +30% if you ship within 12 seconds of the print finishing.</p></div>
      <div><span>⬆️</span><b>Upgrade and automate</b><p>Level each printer up to 5 for up to 1.8× speed. Assistants keep bays busy, a shipping clerk ships boxes, and a supply contract restocks filament, even while you’re away.</p></div>
      <div><span>⭐</span><b>Franchise</b><p>Once a shop earns ${money(M.FRANCHISE_MIN)}, sell it for permanent brand stars (+15% on every payout each) and start over stronger. Printers, upgrades and assistants get pricier the more you own.</p></div>
      <div><span>🚐</span><b>Oakwood deliveries</b><p>From level ${M.DELIVERY_LEVEL}, buy a delivery van (Build → Upgrades). Oakwood families post orders for their homes (Orders tab or the post office). Print them, then send a van, which drives there and pays at the door, or carry the box to the front door yourself for +25%. Arrive before it’s due for +30%.</p></div>
      <div><span>🚶</span><b>Explore in first person</b><p>Drag to look and use the joystick or <kbd>WASD</kbd> to walk (<kbd>Shift</kbd> runs, <kbd>Space</kbd> jumps, arrows turn). Tap a station or press <kbd>E</kbd> to use it. Chat with locals for tips. Day turns to night every few minutes.</p></div>
      <div><span>🗺️</span><b>Find the district blueprints</b><p>Use the <b>Map</b> (<kbd>M</kbd>) to travel. Scan the counters at Maker Row and Motor Works to unlock new products and power the Signal Vault. <b>Scan</b> (<kbd>Q</kbd>) points you at hidden objects.</p></div>
      <div><span>🤖</span><b>Beat Chief Pontiac.EXE</b><p>Watch the boss flash a relay pattern, then echo it with <kbd>1</kbd> <kbd>2</kbd> <kbd>3</kbd> before the timer runs out. Later phases scramble the relays and make you echo backwards. Win to unlock reactor core lamps and the <b>Overclocked</b> mode.</p></div>
      <div><span>🐍</span><b>The Spool Serpent</b><p>After the Chief, a second boss wakes in the vault: strike the coils with <kbd>1</kbd> <kbd>2</kbd> <kbd>3</kbd> as they cross the line. Hard modes pay big and build a win streak.</p></div>
      <div><span>⚠️</span><b>Critical jobs and combos</b><p>Some orders are critical: tuned they pay +60%, untuned 40% less. Perfect tunes in a row build a combo worth up to +30%.</p></div>
      <div><span>⚡</span><b>Shop events</b><p>From level 3: power cuts (reset the breaker), printer jams (punch in the arrow code) and city festivals (one product pays ×1.5). Press <kbd>B</kbd> to deal with them.</p></div>
      <div><span>🏁</span><b>Street activities</b><p>Race at Motor Works and run the pop-up stall at Maker Row for cash every few minutes.</p></div>
      <div><span>🧵</span><b>Filament types</b><p>Most jobs use PLA. Signage and lightboxes need tough <b>PETG</b>, tags and passes need flexible <b>TPU</b>, and lamps, figures and trophies need shiny <b>Silk</b>. Stock up under Build → Supplies; <kbd>R</kbd> buys whatever is holding a job up.</p></div>
      <div><span>🏆</span><b>Assembly contracts</b><p>From level 4: a customer wants several parts (in different filaments) by a deadline. Each part prints on its own bay; you're paid when the last one is packed. On time raises your star rating, which unlocks bigger contracts.</p></div>
      <div><span>📅</span><b>Daily rush</b><p>Once a day, a three-minute sprint with two featured products that pay extra. Play on consecutive days to grow a streak bonus.</p></div>
      <div><span>⚓</span><b>After your first franchise</b><p>Each new shop gets a twist you choose. Harbour Row opens east along Pike Street with new blueprints and a third boss, the <b>Tidewater Kraken</b>: strike tentacles with <kbd>1</kbd>–<kbd>6</kbd>, never the glowing ink sacs.</p></div>
      <div><span>🏛️</span><b>Legacy perks and achievements</b><p>Spend big money on perks that survive every franchise, and collect achievements on the Career tab.</p></div>
      <div><span>⌨️</span><b>Shortcuts</b><p><kbd>G</kbd> guide · <kbd>R</kbd> restock · <kbd>H</kbd> hot order · <kbd>C</kbd> claim · <kbd>U</kbd> upgrade · <kbd>B</kbd> fix event · <kbd>J</kbd> journal · <kbd>M</kbd> map · <kbd>Q</kbd> scan · <kbd>F</kbd> snowball · <kbd>N</kbd> snowman · <kbd>P</kbd> photo · <kbd>V</kbd> view · <kbd>1</kbd>–<kbd>4</kbd> tabs · <kbd>?</kbd> help</p></div>
    </div>
    <button class="cta" data-act="close">▶ Back to the factory</button>`);
}
function openSettings() {
  const q = state.quality;
  openModal(`
    <div class="kicker">Settings</div><h2>Game settings</h2>
    <button class="cta alt" data-act="help" style="margin:0 0 12px">❔ How to play</button>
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
    <label class="toggle">Cutscenes (first visits, boss intros and victories) <input type="checkbox" id="cineToggle" ${state.cutscenes !== false ? 'checked' : ''}></label>
    <label class="toggle">Random “Meanwhile…” scenes <input type="checkbox" id="mwToggle" ${state.meanwhile !== false ? 'checked' : ''}></label>
    <label class="toggle">Gags in cutscenes (UFOs, ducks, pigeons…) <input type="checkbox" id="gagToggle" ${state.cineGags !== false ? 'checked' : ''}></label>
    <div class="field">Cutscene director<div class="seg" id="cineStyle">${[['random', '🎲 Random'], ['classic', '🎬 Classic']].map(([k, l]) => `<button class="${(state.cineStyle || 'random') === k ? 'on' : ''}" data-cs="${k}">${l}</button>`).join('')}</div></div>
    <label class="toggle">Footsteps <input type="checkbox" id="stepToggle" ${state.footsteps !== false ? 'checked' : ''}></label>
    <div class="row2"><button class="cta alt" data-act="replayintro">🎬 Replay the intro</button><button class="cta alt" data-act="meanwhile">🎲 Random scene</button></div>
    <div class="sec">Save code</div>
    <p class="note">Progress saves automatically in this browser only. Copy a save code to keep a backup or move your shop to another device, then paste it there.</p>
    <div class="row2"><button class="cta alt" data-act="exportsave">📤 Show my save code</button><button class="cta alt" data-act="importsave">📥 Load a save code</button></div>
    <div id="saveBox"></div>
    <p class="note">The shop keeps running for up to 8 hours while the tab is closed.</p>
    <button class="danger" data-act="reset">Reset factory (erase save)</button>`);
  $('shopName').oninput = e => { state.style.name = e.target.value.trim().slice(0, 24) || 'WoogzMadeit'; applyStyle(); commit(); };
  $('swatches').onclick = e => { const b = e.target.closest('[data-c]'); if (!b) return; state.style.accent = b.dataset.c; applyStyle(); $('swatches').querySelectorAll('button').forEach(x => x.classList.toggle('on', x === b)); sfx.click(); commit(); };
  $('guideToggle').onchange = e => { state.guideOn = e.target.checked; ui.guideHTML = null; commit(); };
  $('calmToggle').onchange = e => { state.reduceMotion = e.target.checked; applyStyle(); commit(); };
  $('cbToggle').onchange = e => { state.cbMode = e.target.checked; applyStyle(); commit(); };
  $('cineToggle').onchange = e => { state.cutscenes = e.target.checked; commit(); };
  $('stepToggle').onchange = e => { state.footsteps = e.target.checked; commit(); };
  $('mwToggle').onchange = e => { state.meanwhile = e.target.checked; commit(); };
  $('gagToggle').onchange = e => { state.cineGags = e.target.checked; commit(); };
  $('cineStyle').onclick = e => { const b = e.target.closest('[data-cs]'); if (!b) return; state.cineStyle = b.dataset.cs; $('cineStyle').querySelectorAll('button').forEach(x => x.classList.toggle('on', x === b)); sfx.click(); commit(); };
  $('sndToggle').onchange = e => { sfx.enabled = e.target.checked; syncSound(); commit(); };
  $('musToggle').onchange = e => { state.music = e.target.checked; syncSound(); commit(); };
  $('vol').oninput = e => { sfx.volume = +e.target.value; sfx.ensure(); sfx.click(); commit(); };
  $('qual').onclick = e => {
    const b = e.target.closest('[data-q]'); if (!b) return;
    state.quality = b.dataset.q; state.autoTier = null; if (fp) { fp.autoTier = null; fp.applyQuality(); }
    $('qual').querySelectorAll('button').forEach(x => x.classList.toggle('on', x === b)); sfx.click(); commit();
  };
}
// ---------- save codes: copy your shop to another device ----------
const SAVE_PREFIX = 'WFT1:';
function saveCode() {
  persist();
  const json = JSON.stringify(state);
  const bytes = new TextEncoder().encode(json);
  let bin = ''; for (let i = 0; i < bytes.length; i += 0x8000) bin += String.fromCharCode(...bytes.subarray(i, i + 0x8000));
  return SAVE_PREFIX + btoa(bin);
}
function readCode(code) {
  const raw = String(code || '').trim().replace(/\s+/g, '');
  if (!raw.startsWith(SAVE_PREFIX)) throw new Error('That is not a Factory Tycoon save code (it should start with ' + SAVE_PREFIX + ').');
  let json;
  try { const bin = atob(raw.slice(SAVE_PREFIX.length)); json = new TextDecoder().decode(Uint8Array.from(bin, ch => ch.charCodeAt(0))); }
  catch { throw new Error('The code looks damaged. Copy the whole code and try again.'); }
  const data = JSON.parse(json);
  // Validate by loading it into a scratch store first.
  const probe = M.load({ getItem: () => json }, Date.now());
  if (!Array.isArray(data.machines) || !probe.machines.length) throw new Error('The code has no shop in it.');
  return { json, data };
}
function exportSave() {
  const code = saveCode();
  $('saveBox').innerHTML = `<textarea id="saveCode" readonly rows="4">${code}</textarea><button class="cta green" data-act="copysave">📋 Copy code</button>
    <p class="note">${(code.length / 1024).toFixed(1)} KB · saved ${new Date().toLocaleString()}.</p>`;
  $('saveCode').onclick = e => e.target.select();
}
async function copySave() {
  const ta = $('saveCode'); if (!ta) return;
  ta.select();
  let ok = false;
  try { await navigator.clipboard.writeText(ta.value); ok = true; } catch { try { ok = document.execCommand('copy'); } catch {} }
  toast(ok ? 'Save code copied.' : 'Select the code and copy it (Ctrl+C or long-press).', ok ? 'good' : 'gold');
}
function importPrompt() {
  $('saveBox').innerHTML = `<textarea id="loadCode" rows="4" placeholder="Paste a save code that starts with ${SAVE_PREFIX}"></textarea>
    <button class="cta" data-act="loadsave">Check code</button><p class="note" id="loadMsg"></p>`;
  $('loadCode').focus();
}
function loadSave(btn) {
  const msg = $('loadMsg');
  let res;
  try { res = readCode($('loadCode').value); } catch (e) { sfx.error(); msg.textContent = '⚠️ ' + e.message; return; }
  const d = res.data, L = M.level({ xp: d.xp || 0 });
  if (!btn.dataset.armed) {
    btn.dataset.armed = '1'; btn.textContent = 'Replace my shop with this one';
    btn.classList.add('danger');
    msg.innerHTML = `Found <b>${esc(d.style?.name || 'WoogzMadeit')}</b>: level ${L}, ${money(d.cash || 0)}, ${d.machines.length} printer${d.machines.length > 1 ? 's' : ''}, ${d.stars || 0} brand stars. Tap again to replace the shop in this browser.`;
    sfx.click(); return;
  }
  try { store.setItem(M.SAVE_KEY, res.json); } catch { msg.textContent = '⚠️ This browser would not save it.'; return; }
  resetting = true; location.reload();
}
function syncSound() {
  $('soundBtn').textContent = sfx.enabled ? '🔊' : '🔇';
  const on = sfx.enabled && state.music !== false;
  $('musicBtn').classList.toggle('off', !on);
  $('musicBtn').title = on ? 'Music on' : 'Music off';
  sfx.setMusic(on);
}

// ---------- rendering ----------
function openTab(tab, sub) { setTab(tab, sub); setSheet(true); ui.lastSheetTab = tab; }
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
      <h3>${esc(c.name)}</h3><div class="client">${c.season ? '🎄 ' : ''}${esc(c.client)}</div>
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
    html += co.npc ? `<button class="cta" data-act="walknpc">🙏 Walk it to ${esc(co.npc)} (+2 ❤)</button><div class="sub">A favour: hand it over in person.</div>`
      : co.town ? `<button class="cta" data-act="walkdoor">🚪 Walk it to ${esc(D.houseById(co.town).addr)} (+25%)</button>
      <button class="cta alt" data-act="van" data-id="${co.id}">🚐 Send it in a van instead</button>`
      : `<button class="cta" data-act="walkbelt">🚚 Walk to shipping belt</button>
      <button class="cta alt" data-act="ship" data-id="${co.id}">Ship from desk (no hand bonus)</button>`;
  } else if (o && o.status === 'Ready') {
    const c = product(o), pay = M.payout(state, o, now), g = o.grp && state.groups.find(g => g.gid === o.grp);
    const lines = g ? `<span>${M.ASSEMBLIES[g.kind].icon} Part ${g.done + 1} of ${g.parts} · ${esc(M.ASSEMBLIES[g.kind].name)} <b>${money(g.pay * M.payMult(state))}</b></span>` : [
      o.mult > 1 && `<span>Hot order <b>×${o.mult}</b></span>`,
      pay.fest && `<span>🎪 Festival <b>×${M.FESTIVAL_MULT}</b></span>`,
      pay.tuneBonus && `<span>Tune bonus <b>+${money(pay.tuneBonus)}</b></span>`,
      pay.comboBonus && `<span>Combo ×${o.combo} <b>+${money(pay.comboBonus)}</b></span>`,
      pay.critBonus && `<span>Critical job <b class="${pay.critBonus < 0 ? 'neg' : ''}">${pay.critBonus > 0 ? '+' : '−'}${money(Math.abs(pay.critBonus))}</b></span>`,
      o.rush && `<span>Express bonus <b data-rushbonus="${o.id}">+${money(Math.round(pay.base * M.RUSH_BONUS))}</b></span>`,
      pay.daily && `<span>📅 Daily rush <b>×${pay.daily}</b></span>`,
      pay.starBonus && `<span>Brand stars <b>+${money(pay.starBonus)}</b></span>`,
    ].filter(Boolean).join('');
    html += jobCard(c, {
      state: g ? 'Part ready to pack' : o.npc ? `Favour for ${esc(o.npc)}` : o.town ? 'Ready for Oakwood' : 'Ready to ship', stateClass: 'ready', rush: o.rush, hot: o.mult,
      stats: stat('Payout', g ? 'On delivery' : money(pay.total), 'money') + stat('Shipped to', o.npc ? esc(o.npc) : o.town ? esc(D.houseById(o.town).addr) : esc(c.client.split(' ')[0])) + stat('Express', o.rush ? `<span data-rushleft="${o.id}"></span>` : '—'),
      extra: lines ? `<div class="breakdown">${lines}</div>` : '',
    });
    html += o.npc ? `<button class="cta" data-act="pickup" data-id="${o.id}">🙏 Pick it up for ${esc(o.npc)}</button><div class="sub">Favours are hand-delivered: carry it to ${esc(o.npc)} and press E.</div>`
      : o.town ? `<div class="row2"><button class="cta green" data-act="van" data-id="${o.id}" ${M.vansFree(state) > 0 ? '' : 'disabled'}>🚐 Send van</button><button class="cta" data-act="pickup" data-id="${o.id}">🚪 Carry +25%</button></div>
      <div class="sub">For ${esc(D.houseById(o.town).who)} at ${esc(D.houseById(o.town).addr)}, Oakwood. ${M.vansFree(state) > 0 ? 'Arrive on time for +30%.' : 'All vans are out — carry it, or wait for one.'}</div>`
      : g ? `<button class="cta green" data-act="ship" data-id="${o.id}">📦 Pack this part</button><div class="sub">The customer pays when every part is packed.</div>`
      : `<div class="row2"><button class="cta green" data-act="ship" data-id="${o.id}">💵 Ship now</button><button class="cta" data-act="pickup" data-id="${o.id}">📦 Carry +10%</button></div>
      ${DM.storeOpen(state) ? `<button class="cta alt stockbtn" data-act="stock" data-id="${o.id}">🛍️ Stock the Woogz Store · ${money(pay.total * DM.MARKUP * (1 + 0.1 * (state.dome.up.window || 0)))} over time</button>` : ''}
      <div class="sub">Carry the box to the shipping belt for a hand-delivery bonus${DM.storeOpen(state) ? ', or put it on the store shelves to sell piece by piece at +50%' : ''}.</div>`;
  } else if (o && o.status === 'Printing') {
    const c = product(o), jammed = m.jam > now, dark = state.power > now;
    html += jobCard(c, {
      state: jammed ? '🔧 Jammed — print paused' : dark ? '⚡ Power out — paused' : o.crit ? '⚠️ Critical job' : 'On the print bed', stateClass: jammed || dark || o.crit ? 'alert' : 'printing', rush: o.rush, hot: o.mult,
      stats: stat('Payout', o.grp ? 'Assembly part' : money(M.payout(state, o, now).total), 'money') + stat('Filament', grams(M.gramsFor(state, c)) + ' ' + M.FILAMENTS[M.filOf(c)].name) + stat('Time left', `<span data-left="${i}"></span>`),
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
      stats: stat('Payout', money(c.pay * (ui.express ? 1 + M.RUSH_BONUS : 1) * M.payMult(state)), 'money') + stat('Filament', grams(M.gramsFor(state, c)) + ' ' + M.FILAMENTS[M.filOf(c)].name) + stat('Print time', t + 's'),
    });
    const fk = c.g > 1000 ? M.bulkKey(M.filOf(c)) : M.spoolKey(M.filOf(c));
    if (short) html += `<button class="cta" data-act="buy" data-key="${fk}">🧵 Buy ${SUPPLIES[fk].name} · ${money(M.costOf(state, fk))}</button>`;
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

// Filament tag for a product: PLA stays quiet, the special types get a coloured chip.
const filTag = c => { const f = M.filOf(c); return f === 'pla' ? '' : `<i class="fil f-${f}${M.canAfford(state, c) ? '' : ' short'}">${M.FILAMENTS[f].name}</i>`; };
function assemblySection() {
  if (level(state) < M.ASM_MIN_LEVEL) return `<div class="sec">🏆 Assembly contracts <span class="meta">🔒 Level ${M.ASM_MIN_LEVEL}</span></div>`;
  const now = Date.now();
  let html = `<div class="sec">🏆 Assembly contracts <span class="meta">Rating <b class="stars">${stars(state.rep || 0)}</b></span></div><div class="list">`;
  for (const g of state.groups) {
    const A = M.ASSEMBLIES[g.kind], parts = state.orders.filter(o => o.grp === g.gid), late = now > g.due;
    const chips = A.parts.map((k, i) => {
      const o = parts.find(o => o.key === k), c = contract(k);
      const st = !o ? 'done' : o.status === 'Ready' ? 'ready' : o.status === 'Printing' ? 'printing' : M.canAfford(state, c) ? 'queued' : 'short';
      return `<span class="part ${st}" title="${esc(c.name)} · ${M.FILAMENTS[M.filOf(c)].name}">${st === 'done' ? '✓' : st === 'ready' ? '📦' : st === 'printing' ? '🖨️' : st === 'short' ? '🧵' : '·'} ${esc(c.name)}</span>`;
    }).join('');
    html += `<div class="item asm ${late ? 'late' : ''}"><span class="ic big">${A.icon}</span><span class="tx"><b>${esc(A.name)} <small>${g.done}/${g.parts}</small></b>
      <span>${late ? '⚠️ Late — half pay' : 'Due in'} <em data-until="${late ? g.due + g.limit * 1000 : g.due}"></em>${late ? ' before they cancel' : ''}</span><span class="parts">${chips}</span></span>
      <span class="end"><b>${money(g.pay * (late ? 0.5 : 1) * M.payMult(state))}</b></span></div>`;
  }
  state.asmOffers.forEach((off, i) => {
    const A = M.ASSEMBLIES[off.kind], b = M.asmBlocker(state, i);
    const fils = [...new Set(A.parts.map(k => M.filOf(contract(k))))].map(f => `<i class="fil f-${f}">${M.FILAMENTS[f].name}</i>`).join('');
    html += `<button class="item asmoffer" data-act="asm" data-i="${i}" ${b ? 'disabled' : ''}><span class="ic big">${A.icon}</span>
      <span class="tx"><b>${esc(A.name)}</b><span>${esc(A.client)} · ${A.parts.length} parts · ${mmss(M.asmLimit(state, off.kind))} deadline ${fils}</span></span>
      <span class="end"><b>${money(M.asmPay(state, off.kind) * M.payMult(state))}</b><span>${b ? esc(b) : 'Accept ›'}</span></span></button>`;
  });
  const next = Object.entries(M.ASSEMBLIES).find(([, A]) => A.rep > Math.floor(state.rep || 0));
  html += `</div><p class="note">Every part ships separately; the customer pays when the last one arrives. On time: +½★ rating. Late: half pay and −1★.${next ? ` ${next[1].icon} ${next[1].name} contracts unlock at ${next[1].rep}★.` : ''}</p>`;
  return html;
}
function ordersPanel() {
  let html = `<div class="ph"><h2>Order board</h2><span class="meta">${state.orders.length} / ${M.maxOrders(state)} active</span></div>`;
  if (state.hot.length) {
    html += `<div class="sec">🔥 Hot orders <span class="meta">Premium pay · limited time</span></div><div class="list">`;
    for (const h of state.hot) {
      const c = contract(h.key);
      html += `<button class="item hot" data-act="hot" data-key="${h.key}"><span class="ic"><img src="${art(c.key, c.hue)}" alt=""></span>
        <span class="tx"><b>${esc(c.name)} <i class="mult">×${h.mult}</i></b><span>${esc(h.client)} · ${grams(M.gramsFor(state, c))} ${filTag(c)} · <em data-hotleft="${h.key}"></em></span></span>
        <span class="end"><b>${money(c.pay * h.mult * M.payMult(state))}</b><span>${M.idleBay(state) >= 0 ? 'Print ›' : 'Queue ›'}</span></span></button>`;
    }
    html += '</div>';
  }
  html += townSection();
  html += assemblySection();
  html += `<div class="seg" style="margin-top:12px"><button class="${ui.express ? '' : 'on'}" data-act="express" data-v="0">Standard</button><button class="${ui.express ? 'on' : ''}" data-act="express" data-v="1">⚡ Express +30%</button></div>
    <p class="note">${ui.express ? 'Express pays 30% more if you ship within 12 s of the print finishing.' : 'Pick a contract to start printing. Busy bays and low filament send new orders to the queue.'}</p>
    <div class="sec">Available contracts <span class="meta">${state.stars ? '⭐ +' + state.stars * 15 + '% incl.' : 'Base payout'}</span></div><div class="list">`;
  for (const c of unlocked()) {
    html += `<button class="item" data-act="print" data-key="${c.key}" data-anybay="1"><span class="ic"><img src="${art(c.key, c.hue)}" alt=""></span>
      <span class="tx"><b>${esc(c.name)}${c.season ? ' 🎄' : ''}</b><span>${esc(c.client)} · ${grams(M.gramsFor(state, c))} ${filTag(c)} · ${c.t}s</span></span>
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
      const g = o.grp && state.groups.find(g => g.gid === o.grp);
      const hh = o.town && D.houseById(o.town);
      html += `<div class="item"><span class="ic"><img src="${art(c.key, c.hue)}" alt=""></span><span class="tx"><b>${esc(c.name)}${c.season ? ' 🎄' : ''}${o.rush ? ' ⚡' : ''}${o.mult > 1 && !hh ? ' 🔥' : ''}${hh ? ' 🏡' : ''} ${filTag(c)}</b><span>#${String(o.id).padStart(3, '0')} · ${g ? M.ASSEMBLIES[g.kind].icon + ' part of the ' + esc(M.ASSEMBLIES[g.kind].name.toLowerCase()) : hh ? esc(hh.addr) + ' · due <em data-until="' + o.due + '"></em>' : esc(c.client)}</span></span>${pill}
        ${o.status === 'Ready' && state.carrying !== o.id ? (hh ? `<button class="mini" data-act="van" data-id="${o.id}" ${M.vansFree(state) > 0 ? '' : 'disabled'}>🚐 Send</button>` : `<button class="mini" data-act="ship" data-id="${o.id}">${g ? 'Pack' : 'Ship'}</button>`) : ''}${o.status === 'Queued' && !g ? `<button class="mini" data-act="cancel" data-id="${o.id}">✕</button>` : ''}</div>`;
    }
    html += '</div>';
  }
  return html;
}

// Oakwood deliveries: vans on the road, town boxes in the shop, and new requests from the neighbourhood.
function townSection() {
  const s = state, now = Date.now();
  if (!s.delivery) {
    if (level(s) < M.DELIVERY_LEVEL - 1) return '';
    return `<div class="sec">🚐 Oakwood deliveries <span class="meta">🔒</span></div><p class="note town-lock">Families in Oakwood want prints at their front door: tips up to ×1.8 and +30% on time. Buy the <b>Oakwood delivery van</b> (Build → Upgrades${level(s) < M.DELIVERY_LEVEL ? `, from level ${M.DELIVERY_LEVEL}` : ''}) to open the route.</p>`;
  }
  const free = M.vansFree(s);
  let html = `<div class="sec">🚐 Oakwood deliveries <span class="meta">${free}/${s.vans} van${s.vans > 1 ? 's' : ''} free · ${s.delivered || 0} delivered</span></div><div class="list">`;
  for (const d of s.deliveries) {
    const h = D.houseById(d.town), c = product(d), go = now < d.arrive;
    html += `<div class="item town"><span class="ic sm">🚐</span><span class="tx"><b>Van ${d.van + 1} → ${esc(h.addr)}</b><span>${esc(c.name)} · ${go ? 'arrives in <em data-until="' + d.arrive + '"></em>' : `delivered ${d.pay ? money(d.pay) : ''} · back in <em data-until="${d.back}"></em>`}</span></span><span class="pill ${go ? 'printing' : 'ready'}">${go ? 'On the road' : 'Returning'}</span></div>`;
  }
  s.townOffers.forEach((t, i) => {
    const c = contract(t.key), h = D.houseById(t.house), pay = c.pay * t.tip * M.payMult(s);
    html += `<button class="item hot town" data-act="town" data-i="${i}"><span class="ic"><img src="${art(c.key, c.hue)}" alt=""></span>
      <span class="tx"><b>${esc(c.name)} <i class="mult">tip ×${t.tip}</i></b><span>🏡 ${esc(h.who)} · ${esc(h.addr)} · for ${esc(t.why)} · ${grams(M.gramsFor(s, c))} ${filTag(c)} · <em data-until="${t.until}"></em></span></span>
      <span class="end"><b>${money(pay)}</b><span>+30% on time ›</span></span></button>`;
  });
  if (!s.townOffers.length) html += `<p class="note">No new requests right now. Oakwood posts another every half a minute or so.</p>`;
  html += '</div>';
  return html;
}
function openTown(where = 'Oakwood Post Office') {
  const s = state;
  openModal(`<div class="kicker">${esc(where)}</div><h2>Town deliveries</h2>
    ${s.delivery ? '' : `<p class="note">Families in Oakwood order prints to their homes. Open the route to start taking their orders.</p>
      <button class="cta green" data-act="buy" data-key="delivery" ${M.blocker(s, 'delivery') ? 'disabled' : ''}>🚐 ${M.blocker(s, 'delivery') || 'Buy the delivery van · ' + money(M.costOf(s, 'delivery'))}</button>`}
    ${townSection()}
    ${s.delivery && s.vans < M.MAX_VANS ? `<button class="cta alt" data-act="buy" data-key="van" ${M.blocker(s, 'van') ? 'disabled' : ''}>🚐 Another van · ${M.blocker(s, 'van') || money(M.costOf(s, 'van'))}</button>` : ''}
    <p class="note">How it works: accept a request, print it like any job, then <b>send a van</b> (it drives there and pays at the door) or <b>carry the box</b> to the front door yourself for +25%.</p>`);
  ui.townModal = where;
}
const refreshTownModal = () => { if (ui.townModal && $('modal').classList.contains('open')) openTown(ui.townModal); };
function acceptTownOrder(i) {
  if (state.orders.length >= M.maxOrders(state)) { sfx.error(); return toast(`Order board is full (${M.maxOrders(state)} active).`, 'warn'); }
  const t = state.townOffers[i];
  const o = t && M.acceptTown(state, i, Date.now(), -1);
  if (!o) { sfx.error(); return toast('That request was just withdrawn.', 'warn'); }
  const h = D.houseById(o.town);
  toast(`📮 ${h.who} at ${h.addr}: ${contract(o.key).name.toLowerCase()} · tip ×${t.tip} · due in ${mmss(Math.round(t.window / 1000))}`, 'gold', 4200);
  afterAccept(o, contract(o.key), false);
  refreshTownModal();
}
function sendVan(id) {
  if (M.vansFree(state) <= 0) { sfx.error(); return toast('All vans are out. One will be back soon, or carry the box yourself (+25%).', 'warn'); }
  const d = M.dispatch(state, id, Date.now());
  if (!d) return;
  const h = D.houseById(d.town);
  sfx.start(); toast(`🚐 Van ${d.van + 1} is on its way to ${h.addr} · arrives in ${Math.ceil((d.arrive - d.leave) / 1000)} s`, 'gold');
  commit(); refreshTownModal();
}
function delivered(x) {
  const h = D.houseById(x.order.town), byHand = x.handBonus > 0;
  sfx.cash(); coins(Math.min(14, 3 + Math.round(x.total / 140)));
  if (isFirst()) fp.celebrate('ship', h.door[0], h.door[1]);
  const extras = [x.onTime ? `on time +${money(x.townBonus)}` : 'late, no on-time bonus', byHand && `doorstep +${money(x.handBonus)}`, x.wxBonus && `${['snow', 'flurries'].includes(state.weather) ? '❄️' : '🌧️'} weather tip +${money(x.wxBonus)}`, x.starBonus && `⭐ +${money(x.starBonus)}`].filter(Boolean).join(' · ');
  toast(`🏡 ${byHand ? 'You delivered' : 'Delivered'} the ${product(x.order).name} to ${h.addr} · ${money(x.total)} (${extras}) · +${x.xp} XP`, 'good', 4200);
  if (byHand && isFirst()) { const n = fp.npcs.find(n => Math.hypot(n.x - h.door[0], n.z - h.door[1]) < 9); if (n) fp.talk(n.id, ['Special delivery! 👏', 'Door to door, love it!', 'That’s service!'][Math.floor(Math.random() * 3)]); }
  if (x.levelUp) levelUp(x.levelUp);
  commit();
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
    html += `</div><p class="note">Each printer runs its own batch. Tap a machine on the floor to use that bay.${!state.expanded ? ' Buy the <b>Foundry annex</b> under Upgrades for six more bays.' : !state.loft ? ' The <b>Foundry Loft</b> (Upgrades) adds a second floor with six more bays.' : ''}</p>`;
  } else if (ui.sub === 'supplies') {
    const used = M.filamentsInUse(state);
    for (const f of M.FIL_KEYS) {
      const F = M.FILAMENTS[f], have = M.stock(state, f), users = CONTRACTS.filter(c => M.filOf(c) === f && !M.designLock(state, c));
      const buyBtn = k => { const b = M.blocker(state, k); return `<button class="buy" data-act="buy" data-key="${k}" ${b ? 'disabled' : ''}>${SUPPLIES[k].grams / 1000} kg · ${b || money(M.costOf(state, k))}</button>`; };
      html += `<div class="item filrow" style="--fc:${F.color}"><span class="ic sm filchip">${F.name}</span><span class="tx"><b>${F.name} · ${grams(have)}${have < 1500 && used.has(f) ? ' <i class="lowtag">low</i>' : ''}</b>
        <span>${F.desc}${users.length ? ' · used by ' + users.slice(0, 3).map(c => esc(c.name.toLowerCase())).join(', ') + (users.length > 3 ? ` +${users.length - 3}` : '') : f === 'pla' ? '' : ' · nothing unlocked needs it yet'}</span>
        ${state.supply ? `<label class="minitoggle"><input type="checkbox" data-act="supplymix" data-f="${f}" ${state.supplyOff[f] ? '' : 'checked'}> Auto-restock${f === 'pla' ? '' : ' when in use'}</label>` : ''}</span>
        <span class="btns">${buyBtn(M.spoolKey(f))}${buyBtn(M.bulkKey(f))}</span></div>`;
    }
    html += `</div><p class="note">Each product prints in one filament type; special types cost more and pay more. <kbd>R</kbd> restocks whichever type is holding a job up.${state.supply ? ' Your supply contract tops up each ticked type below 1,500 g.' : ' A <b>supply contract</b> (Upgrades) restocks automatically.'}${M.twist(state).fil ? ' 🧵 Supplier glut: filament is half price.' : ''}</p>`;
  } else {
    for (const [k, p] of Object.entries(UPGRADES)) html += row(k, p, p.summary + (k === 'staff' ? ` (${state.staff}/${M.maxStaff(state)} hired)` : ''));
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
    <div class="row2" style="margin-top:10px"><button class="cta alt" style="margin:0;font-size:14px" data-act="map">🗺️ District map</button><button class="cta alt" style="margin:0;font-size:14px" data-act="journal">⭐ Journal ${state.district.relics.length}/${D.RELICS.length}</button><button class="cta alt" style="margin:0;font-size:14px" data-act="secrets">🥚 ${state.eggs.length}/${D.EGGS.length}</button></div>
    ${dailyCard()}
    <div class="sec">Franchise <span class="meta">⭐ ${state.stars || 0} star${state.stars === 1 ? '' : 's'} · +${(state.stars || 0) * 15}% payouts</span></div>
    ${state.twist ? `<div class="twistnow"><span>${M.TWISTS[state.twist].icon}</span><div><b>This shop: ${M.TWISTS[state.twist].name}</b><small>${M.TWISTS[state.twist].desc}</small></div></div>` : ''}
    <div class="franchise ${canF ? 'ready' : ''}"><img src="${art('star')}" alt="">
      <div class="tx"><b>${canF ? `Sell for +${avail} brand star${avail > 1 ? 's' : ''}` : 'Grow this shop to franchise'}</b>
      <p>Start shop #${(state.franchises || 0) + 2} with ${money(500 + 500 * ((state.stars || 0) + Math.max(1, avail)) + 5000 * M.perk(state, 'investor'))}, and every payout +15% per star, forever. You pick a twist for the new shop. Districts, blueprints, Easter eggs, objectives and your catalog carry over.${D.harborOpen(state) ? '' : ' <b>Your first franchise opens Harbour Row.</b>'}</p>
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

function dailyCard() {
  if (level(state) < 2) return '';
  const now = Date.now(), d = state.daily, plan = M.dailyPlan(state, M.dayKey(now)), mod = M.DAILY_MODS[plan.mod];
  const played = d.lastKey === plan.key, best = d.key === plan.key ? d.best : 0;
  const on = M.dailyOn(state, now);
  return `<div class="sec">📅 Daily rush <span class="meta">🔥 ${d.streak || 0}-day streak${d.top ? ' · best ever ' + money(d.top) : ''}</span></div>
    <div class="daily ${on ? 'live' : ''}"><div class="feat">${plan.feat.map(k => { const c = contract(k); return `<span><img src="${art(c.key, c.hue)}" alt="">${esc(c.name)}</span>`; }).join('')}</div>
      <p><b>${mod.name}</b> · ${mod.desc} Three minutes, using your own shop. Score = everything you ship.${played ? '' : ' First run today pays a streak bonus.'}</p>
      ${on ? `<p class="live">Running · score <b>${money(d.run.score)}</b> · <em data-until="${d.run.until}"></em> left</p>` : `<button class="buy" data-act="daily">${played ? `Play again · today’s best ${money(best)}` : '▶ Start today’s rush'}</button>`}</div>`;
}
function openDaily() {
  const now = Date.now();
  if (M.dailyOn(state, now)) { openTab('career'); return toast(`📅 Daily rush running · score ${money(state.daily.run.score)}.`, 'gold'); }
  const plan = M.dailyPlan(state, M.dayKey(now)), mod = M.DAILY_MODS[plan.mod];
  openModal(`<div class="kicker">${M.dayKey(now)} · same picks for everyone at your level</div><h2>📅 Daily rush</h2>
    <div class="daily"><div class="feat">${plan.feat.map(k => { const c = contract(k); return `<span><img src="${art(c.key, c.hue)}" alt="">${esc(c.name)}</span>`; }).join('')}</div>
    <p><b>${mod.name}</b> · ${mod.desc}</p></div>
    <p class="note">You get 3 minutes. Everything you ship counts toward your score, and the featured products pay extra. The first run each day adds a bonus of 10% of your score per streak day (up to 50%). Tip: queue featured products on every bay before you start.</p>
    <button class="cta" data-act="dailygo">▶ Start the 3-minute rush</button>`);
}
function startDaily() {
  const r = M.startDaily(state, Date.now());
  if (!r) return;
  closeModal(); sfx.fanfare();
  banner('📅 Daily rush', `${r.feat.map(k => contract(k).name).join(' + ')} · ${M.DAILY_MODS[r.mod].name} · 3:00`, 'gold');
  ui.featured = r.feat[0]; setTab('orders');
  commit();
}
function dailyStep(now) {
  const res = M.finishDaily(state, now);
  if (!res) return;
  sfx.fanfare(); celebrate(res.newBest ? 1.6 : 0.8);
  openModal(`<div class="kicker">Daily rush · ${M.DAILY_MODS[res.mod].name}</div><h2>${res.newBest ? '🏅 New best for today!' : 'Time!'}</h2>
    <div class="tiles"><div><small>Score</small><b class="up">${money(res.score)}</b></div><div><small>Today’s best</small><b>${money(res.best)}</b></div><div><small>Streak</small><b>🔥 ${res.streak}</b></div></div>
    ${res.bonus ? `<p class="note">Streak bonus paid: <b>${money(res.bonus)}</b> (${Math.min(5, res.streak) * 10}% of your score).</p>` : res.first ? '' : '<p class="note">The streak bonus is paid on your first run each day. Replays only chase your best.</p>'}
    <p class="note">Come back tomorrow for new picks and to keep your streak going.</p>
    <button class="cta green" data-act="close">Back to work</button>`);
  commit();
}
function ticketHTML() {
  const i = ui.bay < state.machines.length ? ui.bay : 0;
  const o = orderOnBay(i);
  let small, name, detail, btn, c;
  if (state.carrying !== null) {
    const co = state.orders.find(x => x.id === state.carrying); c = product(co);
    small = 'Carrying'; name = c.name; detail = co.npc ? `Favour for ${esc(co.npc)} · hand it over` : co.town ? `Front door at ${esc(D.houseById(co.town).addr)} · +25%` : 'Drop at the shipping belt · +10%';
    btn = `<button class="cta" style="margin:0;width:auto;padding:10px 16px" data-act="${co.npc ? 'walknpc' : co.town ? 'walkdoor' : 'walkbelt'}">${co.npc ? '🙏' : co.town ? '🚪' : '🚚'} Deliver</button>`;
  } else if (o?.status === 'Ready') {
    c = product(o); small = `${bayName(i)} · Ready`; name = c.name; detail = o.grp ? 'Assembly part · pack it' : `${money(M.payout(state, o).total)} · box waiting`;
    btn = `<button class="cta green" style="margin:0;width:auto;padding:10px 16px" data-act="${o.npc ? 'pickup' : o.town ? 'van' : 'ship'}" data-id="${o.id}">${o.npc ? '🙏 Carry' : o.grp ? '📦 Pack' : o.town ? '🚐 Send' : '💵 Ship'}</button>`;
  } else if (o?.status === 'Printing') {
    c = product(o); small = `${bayName(i)} · Printing${o.mult > 1 ? ' · 🔥' : ''}`; name = c.name; detail = `${o.grp ? 'Assembly part' : money(M.payout(state, o).total)} · <span data-left="${i}"></span> left`;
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
  return `<span class="flag">${done ? '🎁' : '🚩'}</span><span><small>Next goal</small><strong>${m.name}</strong></span><span class="side">${done ? 'Claim ' + money(m.prize) : v + '/' + m.goal + ' ›'}</span><i class="mprog"><i style="--p:${Math.round(100 * v / m.goal)}%"></i></i>`;
}

function renderUI() {
  const panel = { floor: floorPanel, orders: ordersPanel, build: buildPanel, career: careerPanel }[ui.tab]();
  if (panel !== ui.panelHTML) {
    const P = $('panel'), swap = ui.shownTab !== ui.tab + (ui.sub || ''), sc = swap ? 0 : P.scrollTop;
    P.innerHTML = panel; P.scrollTop = sc; ui.panelHTML = panel;
    if (swap) { ui.shownTab = ui.tab + (ui.sub || ''); P.classList.remove('swap'); void P.offsetWidth; P.classList.add('swap'); clearTimeout(ui.swapT); ui.swapT = setTimeout(() => P.classList.remove('swap'), 600); }
  }
  const t = ticketHTML(); if (t !== ui.ticketHTML) { $('ticket').innerHTML = t; ui.ticketHTML = t; }
  document.body.classList.toggle('tab-floor', ui.tab === 'floor');
  const mi = missionHTML(); if (mi !== ui.missionHTML) { $('missionBar').innerHTML = mi; ui.missionHTML = mi; }
  const m = M.nextMission(state);
  $('missionBar').classList.toggle('done', !!m && m.read(state) >= m.goal);
  $('missionBar').title = m ? m.desc : 'Every objective complete';
  const nextG = state.guideOn === false ? null : nextStep();
  // Don't yank the player back mid-walk to a far station for something that can wait.
  const farKinds = ['scan', 'boss', 'serpent', 'kraken', 'race', 'stall'];
  const keep = ui.step && nextG && !nextG.urgent && farKinds.includes(ui.step.st?.kind) && isFirst() && fp?.path.length && fp.pathStation?.kind === ui.step.st.kind;
  if (!keep) ui.step = nextG;
  const ev = eventBarHTML(Date.now());
  if (ev !== ui.eventHTML) { $('eventBar').innerHTML = ev; $('eventBar').hidden = !ev; ui.eventHTML = ev; $('eventBar').className = 'eventbar ' + (state.power > Date.now() || state.machines.some(m => m.jam > Date.now()) ? 'alert' : 'fest'); }
  const isStalled = stalled();
  const inUse = [...M.filamentsInUse(state)];
  $('material').closest('.vital').classList.toggle('low', isStalled || inUse.some(f => M.stock(state, f) < 300));
  if (isStalled && !ui.stallWarned) { ui.stallWarned = true; sfx.error(); toast(`🧵 Out of ${M.FILAMENTS[restockType()].name} — bays are stalled. Press R to restock.`, 'warn', 4200); }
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
  const mat = grams(state.material) + inUse.filter(f => f !== 'pla').map(f => `<i class="fdot f-${f}${M.stock(state, f) < 300 ? ' low' : ''}" title="${M.FILAMENTS[f].name}: ${grams(M.stock(state, f))}">${(M.stock(state, f) / 1000).toFixed(1)}k</i>`).join('');
  if (mat !== ui.matHTML) { $('material').innerHTML = mat; ui.matHTML = mat; $('material').title = M.FIL_KEYS.map(f => `${M.FILAMENTS[f].name}: ${grams(M.stock(state, f))}`).join(' · '); }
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
  // A floating "+$70" chip whenever cash changes.
  if (ui.lastCash === undefined) ui.lastCash = state.cash;
  if (state.cash !== ui.lastCash) {
    const dd = Math.round(state.cash - ui.lastCash); ui.lastCash = state.cash;
    if (Math.abs(dd) >= 1 && !state.reduceMotion) {
      const el = document.createElement('span'); el.className = 'delta' + (dd < 0 ? ' neg' : '');
      el.textContent = (dd > 0 ? '+' : '−') + money(Math.abs(dd)); $('cash').closest('.vital').append(el);
      setTimeout(() => el.remove(), 1400);
    }
  }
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
    const txt = `${weatherIcon(fp) || (night > 0.5 ? '🌙' : '☀️')} ${((h + 11) % 12) + 1}:${pad2(mm)} ${h < 12 ? 'AM' : 'PM'}`;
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
    case 'tab': {
      // Phones held sideways: the tab slides its panel in over the view; the same tab again closes it.
      if (sideways()) {
        const open = document.body.classList.contains('sheet-open');
        setTab(d.tab, d.sub); sfx.click();
        setSheet(!(open && b.closest('.tabs') && ui.lastSheetTab === d.tab));
        ui.lastSheetTab = d.tab;
        break;
      }
      // On phones the panel sits below the 3D view: a tab tap scrolls to it; Floor (or tapping the open tab again) goes back to the game.
      const phone = matchMedia('(max-width: 820px)').matches, again = ui.tab === d.tab && scrollY > 80;
      setTab(d.tab, d.sub); sfx.click();
      if (phone) scrollTo({ top: again || d.tab === 'floor' ? 0 : $('panel').getBoundingClientRect().top + scrollY - 8, behavior: state.reduceMotion ? 'auto' : 'smooth' });
      break;
    }
    case 'sub': ui.sub = d.sub; sfx.click(); break;
    case 'sheetclose': setSheet(false); sfx.click(); break;
    case 'jump': fp?.jump(); break;
    case 'fullscreen': toggleFullscreen(); break;
    case 'bay': ui.bay = +d.bay; sfx.click(); break;
    case 'print': startPrint(d.key, d.anybay ? -1 : ui.bay, ui.express); break;
    case 'hot': acceptHot(d.key); break;
    case 'townmenu': openTown(); break;
    case 'town': acceptTownOrder(+d.i); break;
    case 'van': sendVan(+d.id); break;
    case 'walkdoor': { const co = state.orders.find(o => o.id === state.carrying); if (co?.town) { if (!isFirst()) setView('first'); fp?.goTo({ kind: 'house', id: co.town }); closeModal(); } break; }
    case 'startq': startQueued(+d.id, +d.bay); break;
    case 'cancel': M.cancel(state, +d.id); sfx.click(); commit(); break;
    case 'ship': shipOrder(+d.id); break;
    case 'shipall': shipAll(); break;
    case 'pickup': pickUp(+d.id); break;
    case 'tune': openTune(+d.id); break;
    case 'lock': ui.lock?.(); break;
    case 'buy': buy(d.key); break;
    case 'upgrade': upgradeBay(+d.bay); break;
    case 'claim': claim(d.id); break;
    case 'franchise': franchise(); break;
    case 'twistpick': franchiseWith(d.id); break;
    case 'asm': acceptAssembly(+d.i); break;
    case 'supplymix': state.supplyOff = { ...state.supplyOff, [d.f]: !b.checked }; if (b.checked) delete state.supplyOff[d.f]; sfx.click(); commit(); break;
    case 'daily': openDaily(); break;
    case 'dailygo': startDaily(); break;
    case 'exportsave': exportSave(); sfx.click(); break;
    case 'copysave': copySave(); break;
    case 'importsave': importPrompt(); sfx.click(); break;
    case 'loadsave': loadSave(b); break;
    case 'krakenmenu': openKraken(); break;
    case 'krakenstart': startKraken(d.diff); break;
    case 'hatch': krakenHatch(+d.h); break;
    case 'express': ui.express = d.v === '1'; sfx.click(); break;
    case 'guide': followStep(); break;
    case 'collect': { closeModal(); const off = state.offline; state.offline = null; if (off?.earned > 0) { sfx.cash(); coins(Math.min(16, 4 + off.shipped)); } commit(); break; }
    case 'cycle': {
      const list = unlocked(), i = list.findIndex(c => c.key === ui.featured);
      ui.featured = list[(i + +d.dir + list.length) % list.length].key; ui.pinned = true; sfx.click(); break;
    }
    case 'walkbelt':
      if (isFirst()) { fp.goTo({ kind: 'belt' }); break; }
      { const st = world.stations().find(s => s.kind === 'belt'); world.target = { x: st.ax, y: st.ay, station: st }; break; }
    case 'view': setView(state.district.view === 'first' ? 'overview' : 'first'); sfx.click(); break;
    case 'map': openMap(); sfx.click(); break;
    case 'journal': openJournal(); sfx.click(); break;
    case 'secrets': openSecrets(); sfx.click(); break;
    case 'advent': openAdventCal(); sfx.click(); break;
    case 'adventopen': {
      const g = M.openAdvent(state); if (!g) break;
      sfx.fanfare(); const r = b.getBoundingClientRect(); confetti(r.left + r.width / 2, r.top + r.height / 2, g.day === 24 ? 220 : 90, g.day === 24 ? 1.6 : 1);
      if (g.cash) coins(g.day === 24 ? 18 : 8, [r.left + r.width / 2, r.top]);
      toast(`🎁 Door ${g.day}: ${[g.cash && money(g.cash), g.g && grams(g.g) + ' filament', '+' + g.xp + ' XP'].filter(Boolean).join(' · ')}`, 'gold', 4200);
      commit(); syncAdvent(); setTimeout(openAdventCal, 50); break;
    }
    case 'scan': scan(); break;
    case 'travel': travel(d.id); break;
    case 'fpuse': if (fp?.focus) fp.activate(fp.focus); break;
    case 'photo': setPhoto(!ui.photo); break;
    case 'photofilter': if (ui.photo) { ui.photo.f = (ui.photo.f + 1) % PHOTO_FILTERS.length; syncPhoto(); sfx.click(); } break;
    case 'phototime': if (ui.photo) { fp.setHour((fp.hours ?? 12) + +d.dir); setTimeout(syncPhoto, 60); sfx.click(); } break;
    case 'photowx': if (ui.photo) { const i = WEATHER_KINDS.indexOf(fp.wx.kind); fp.setWeather(WEATHER_KINDS[(i + 1) % WEATHER_KINDS.length]); syncPhoto(); sfx.click(); } break;
    case 'photosnap': snapPhoto(); break;
    case 'snowball': if (isFirst() && fp.throwSnowball()) sfx.whoosh(); break;
    case 'snowman': if (isFirst() && !fp.buildSnowman()) toast('⛄ Not enough room here. Face an open patch of snow.', '', 1800); break;
    case 'duelstart': startDuel(d.diff); break;
    case 'serpentstart': startSerpent(d.diff); break;
    case 'lane': serpentLane(+d.lane); break;
    case 'bossmenu': openBoss(); break;
    case 'serpentmenu': openSerpent(); break;
    case 'race': openRace(); break;
    case 'stall': openStall(); break;
    case 'racego': raceAction(); break;
    case 'labmenu': openLab(); break;
    case 'storemenu': openStore(); break;
    case 'halfmenu': openHalftime(); break;
    case 'stock': stockOrder(+d.id); break;
    case 'stockall': stockAll(); break;
    case 'storeup': buyStoreUp(d.id); break;
    case 'autostock': state.dome.auto = !state.dome.auto; sfx.click(); commit(); drawStore(); break;
    case 'halfstart': startHalf(d.diff); break;
    case 'hfire': halfFire(+d.n); break;
    case 'gamechip': if (DM.halfReady(state)) { if (isFirst()) fp.goTo({ kind: 'halftime' }); else openHalftime(); } else openStore(); break;
    case 'research': doResearch(d.id); break;
    case 'launchmenu': openLaunch(); break;
    case 'launchstart': startLaunch(d.diff); break;
    case 'ignite': launchIgnite(); break;
    case 'lswitch': launchFlip(+d.n); break;
    case 'stallprice': stallPrice(+d.tier); break;
    case 'breaker': openBreaker(); break;
    case 'fixjam': openJam(+d.bay); break;
    case 'switch': ui.flip?.(+d.n); break;
    case 'arrow': ui.arrow?.(d.k); break;
    case 'festprint': fixEvent(); break;
    case 'perk': buyPerk(d.id); break;
    case 'relay': relay(+d.ch); break;
    case 'replay': if (duel?.mode === 'echo' && duel.replays > 0) { const r = duel.replays - 1; playPattern(); duel.replays = r; } break;
    case 'vaultorders': closeModal(); openTab('orders'); break;
    case 'mission': {
      const m = M.nextMission(state);
      if (m && m.read(state) >= m.goal) claim(m.id); else { openTab('career'); sfx.click(); }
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
    case 'maplayer': case 'mapzoom': case 'mapdesel': case 'mapplace': case 'mapwp': case 'mapgo': mapAct(act, d.id); break;
    case 'npcchat': case 'npctip': case 'npcstory': case 'npcfav': case 'npcnofav': case 'npcgift': talkAct(d.act); break;
    case 'walknpc': { const co = state.orders.find(o => o.id === state.carrying), n = co?.npc && npcBy(co.npc); if (n) { if (!isFirst()) setView('first'); fp?.goTo({ kind: 'npc', id: n.id }); closeModal(); } break; }
    case 'cineskip': skipScene(); break;
    case 'meanwhile': closeModal(); if (!isFirst()) setView('first'); queueScene(() => playMeanwhile(true)); break;
    case 'replayintro': closeModal(); if (!isFirst()) setView('first'); queueScene(() => playScene('intro', SCENES.intro(), null, { force: true, once: false })); break;
    case 'reset':
      if (b.dataset.armed) { try { store.removeItem(M.SAVE_KEY); } catch {} resetting = true; location.reload(); }
      else { b.dataset.armed = '1'; b.textContent = 'Tap again to erase everything'; }
      break;
  }
  dirty = true;
});
$('modal').addEventListener('pointerdown', e => { if (e.target === $('modal') && !ui.lock) closeModal(); });
addEventListener('keydown', e => {
  if (cine) { if (['Escape', ' ', 'Enter'].includes(e.key)) { e.preventDefault(); if (!e.repeat) skipScene(); } return; }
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
  if (ui.photo) {
    if (e.key === 'Escape' || e.key.toLowerCase() === 'p') { setPhoto(false); return; }
    if (e.key === ' ' || e.key === 'Enter') { e.preventDefault(); if (!e.repeat) snapPhoto(); return; }
  }
  const coding = eggs?.key(e);
  const k = e.key.toLowerCase();
  if (coding && k.length === 1 && !'wasd'.includes(k)) { dirty = true; return; }
  const tabs = { 1: 'floor', 2: 'orders', 3: 'build', 4: 'career' };
  if (tabs[e.key]) { openTab(tabs[e.key]); sfx.click(); }
  if (k === 'z' && state.district.view !== 'first') world.zoomed = !world.zoomed;
  if (k === 'm' && !e.repeat) { openMap(); sfx.click(); }
  if (k === 'q' && !e.repeat) scan();
  if (k === 'p' && !e.repeat) setPhoto(true);
  if (k === 'n' && isFirst() && canThrow(fp) && !e.repeat) { if (!fp.buildSnowman()) toast('⛄ Not enough room here. Face an open patch of snow.', '', 1800); }
  if (k === 'f' && isFirst()) { if (fp.throwSnowball()) sfx.whoosh(); else if (!e.repeat && !ui.snowTip) { ui.snowTip = true; toast('❄️ Snowballs need settled snow outside. Wait for a snowy day!'); } }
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
  CIN = await import('./cinema.js').catch(e => { console.warn('cinema', e); return null; });
  fp = new mod.FirstPerson($('fp'), {
    state,
    blocked: () => $('modal').classList.contains('open'),
    onUse: st => { sfx.ensure(); useStation(st); dirty = true; },
    onEnter,
    onPlayerHit: p => {
      sfx.bite(); if (p > 1.5) sfx.boom?.();
      $('modal').classList.remove('hurt'); void $('modal').offsetWidth; $('modal').classList.add('hurt');
      if (!calm()) { document.body.classList.remove('ouch'); void document.body.offsetWidth; document.body.classList.add('ouch'); }
    },
    onBossSfx: k => ({ laser: () => sfx.tone(1400, 0.35, 'sawtooth', 0, 0.22, -900), slam: () => sfx.impact?.(), missile: () => sfx.whoosh(), spit: () => sfx.tone(240, 0.12, 'square', 0, 0.2, 300), bite: () => sfx.bite() })[k]?.(),
    guide: () => ui.step,
    quality: () => state.quality,
    onTier: t => { state.autoTier = t; commit(); },
    onFirework: (dist, crackle, pop) => {
      if (!state.sound) return;
      const delay = Math.min(1.2, dist / 340) * 1000, vol = Math.max(0.05, 0.4 - dist / 140);
      setTimeout(() => {
        if (pop) { for (let i = 0; i < 6; i++) sfx.burst?.(0.04, 2500, 7000, vol * 0.5, i * 0.05 + Math.random() * 0.04); return; }
        sfx.burst?.(0.5, 60, 420, vol); if (crackle) sfx.burst?.(0.3, 1800, 6000, vol * 0.3, 0.05);
      }, delay);
    },
    onFetch: n => { sfx.chat?.(); eggs?.fetch(n); bumpFun('fetches'); },
    onSnowman: () => { sfx.burst?.(0.35, 200, 1400, 0.25); eggs?.snowman(); bumpFun('snowmen'); },
    onSnowHit: () => { sfx.burst?.(0.12, 400, 2600, 0.2); eggs?.snowHit(); },
    onSplat: () => { const s = $('splat'); s.classList.remove('on'); void s.offsetWidth; s.classList.add('on'); sfx.burst?.(0.2, 300, 2200, 0.35); toast('❄️ Splat! Got you back.', '', 1800); },
    onSnowPoof: d => { if (d < 14) sfx.burst?.(0.09, 500, 3000, 0.12 * (1 - d / 14)); },
    onGagFx: gagFx,
    onStep: kind => { if (state.footsteps !== false) sfx.footstep(kind); },
    onJump: () => { if (state.footsteps !== false) sfx.burst?.(0.08, 400, 1800, 0.07); bumpFun('jumps'); },
    onLand: k => { if (state.footsteps !== false) { sfx.footstep(fp.zone === 'foundry' ? 'floor' : 'street'); if (k > 0.5) sfx.tone(80, 0.08, 'sine', 0, 0.12 * k); } },
    onWeather: k => { state.weather = k; if (!cine && isFirst()) toast({ rain: '🌧️ Rain rolls in over Pontiac.', drizzle: '🌦️ A light drizzle starts.', snow: '❄️ It’s snowing! Pontiac is turning white.', flurries: '🌨️ A few snowflakes drift down.', fog: '🌫️ Fog creeps up from the waterfront.', cloudy: '☁️ Clouds roll over the town.', clear: '☀️ The sky clears up.' }[k] + (M.WET_WEATHER.includes(k) ? ' Doorstep deliveries tip +20% while it lasts.' : '') || weatherName(k), '', 4200); },
    stalled, activityTag, calm, chatter, onShot, npcNews, greet,
    onHint: (st, near) => {
      const b = $('fpUse');
      if (!st || state.district.view !== 'first') { b.hidden = true; return; }
      b.hidden = false;
      b.classList.toggle('near', near);
      b.innerHTML = `${near ? '' : '🎯 Walk to '}${esc(near ? hintText(st) : st.kind === 'bay' ? bayName(st.bay) : st.kind === 'relic' ? 'odd object' : st.kind === 'egg' ? 'something odd' : st.label)} <kbd>E</kbd>`;
    },
  });
} catch (err) {
  console.warn('First-person view unavailable:', err);
  state.district.view = 'overview';
}
const eggs = createEggs({ state, sfx, toast, banner, coins, commit, celebrate, fp: () => (isFirst() ? fp : null),
  blocked: () => cine || $('modal').classList.contains('open'),
  confetti: (colors, n) => { const W = innerWidth; for (let i = 0; i < 5; i++) { const at = bits.length; confetti(W * (0.1 + i * 0.2), -10, n / 5, 0.7); for (let j = at; j < bits.length; j++) { bits[j].c = colors[j % colors.length]; bits[j].vy = Math.abs(bits[j].vy) * 0.3; } } } });
// Phones: the 3D view fills the space between the header and the fixed tab bar.
{ const mast = document.querySelector('.mast'); if (mast) new ResizeObserver(() => document.documentElement.style.setProperty('--mastH', mast.offsetHeight + 'px')).observe(mast); }
setView(state.district.view);
window.__ft = { state, sfx, talkTo, talkAct, rollFavours, useStation: st => useStation?.(st), get eggs() { return eggs; }, get fp() { return fp; }, ui, get duel() { return duel; }, get song() { return song; }, get race() { return race; }, get stall() { return stall; }, get kraken() { return kraken; }, SCENES, playScene, playMeanwhile, get CIN() { return CIN; }, get cine() { return cine; }, get launch() { return launch; }, SP, DM, get half() { return half; } };

let miniAcc = 0, last = performance.now(), tickAcc = 0, hotAcc = 1, clerkAcc = null, bgTick = 0;
function frame(t) {
  const dt = Math.min(0.05, (t - last) / 1000); last = t;
  if (!ui.introQueued && ui.bootAt && t > ui.bootAt + 1500) { ui.introQueued = true; queueScene(() => playScene('intro', SCENES.intro())); }
  if (sceneQueue.length && !cine && !$('modal').classList.contains('open')) sceneQueue.shift()();
  const now = Date.now();
  tickAcc += dt; hotAcc += dt;
  if (isFirst() && !cine && (miniAcc += dt) > 0.08) { miniAcc = 0; drawMini($('minimap'), state, fp, t, { guide: guideTarget(), waypoint: ui.waypoint, news: npcNews }); if (ui.waypoint && Math.hypot(ui.waypoint.x - state.district.pose.x, ui.waypoint.z - state.district.pose.z) < 3) { toast(`📍 You reached ${ui.waypoint.label}.`, 'good'); ui.waypoint = null; } const th = $('fpThrow'), ok = canThrow(fp); if (th.hidden === ok) { th.hidden = !ok; $('fpSnowman').hidden = !ok; } }
  if (tickAcc > 0.1) {
    tickAcc = 0;
    const r = M.tick(state, now);
    if (r.ready.length) {
      sfx.ready();
      for (const o of r.ready) {
        const [x, y] = baySpot(o.bay); world.burst(x, y, '#ffb05c', 'READY');
        if (isFirst()) fp.celebrate('ready', FPB[o.bay][0], FPB[o.bay][1], FPB[o.bay][2]);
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
      for (const x of r.shipped) if (x.groupDone) assemblyShipped(x, true);
      const lv = Math.max(0, ...r.shipped.map(x => x.levelUp));
      if (lv) levelUp(lv);
      commit();
    }
    if (r.stocked?.length) { sfx.buy(); toast(`🧾 Clerk stocked the Woogz Store · ${r.stocked.map(x => M.product(x.order).name.toLowerCase()).join(', ')}`, 'good'); const lv = Math.max(0, ...r.stocked.map(x => x.levelUp || 0)); if (lv) levelUp(lv); commit(); }
    if (now - (ui.domeAt || 0) >= 500) { ui.domeAt = now; domeTick(now); }
    for (const x of r.delivered || []) delivered(x);
    for (const d of r.dispatched || []) { toast(`🧾 The clerk sent van ${d.van + 1} to ${D.houseById(d.town).addr}.`); commit(); }
    if (clerkAcc && now - clerkAcc.at > (now - (ui.clerkToastAt || 0) > 60000 ? 2500 : 20000)) { ui.clerkToastAt = now; toast(`🧾 Clerk shipped ${clerkAcc.n > 1 ? clerkAcc.n + ' orders' : clerkAcc.name} · +${money(clerkAcc.total)}`, 'good'); clerkAcc = null; }
    if (r.rescued) { flash('material'); toast('🧵 Out of filament and cash: your supplier fronted you a free 1,000 g spool.', 'gold', 4200); commit(); }
    if (r.bought) { flash('material'); ui.supplyN = (ui.supplyN || 0) + r.bought; if (now - (ui.supplyAt || 0) > 120000) { toast(`🚚 Supply contract delivered ${ui.supplyN} bulk box${ui.supplyN > 1 ? 'es' : ''} of filament.`); ui.supplyAt = now; ui.supplyN = 0; } commit(); }
    for (const g of r.expired || []) { sfx.error(); toast(`😞 The ${M.ASSEMBLIES[g.kind].name.toLowerCase()} customer gave up waiting. Parts scrapped, rating ${stars(state.rep)}.`, 'warn', 5000); commit(); }
  }
  if (hotAcc > 1) {
    hotAcc = 0;
    const before = new Set(state.hot.map(h => h.key + h.until)), n0 = state.hot.length;
    M.refreshHot(state, now);
    const t0 = state.townOffers.length;
    if (rollFavours(now)) dirty = true;
    if (M.refreshTown(state, now) || state.townOffers.length !== t0 || state.deliveries.length) { dirty = true; if (state.townOffers.length > t0) { const t = state.townOffers[state.townOffers.length - 1]; const who = D.houseById(t.house).who; if (now - (ui.townToastAt || 0) > 90000 && state.townOffers.length <= 3) { ui.townToastAt = now; toast(`📮 New Oakwood request: ${who} ${/^the |&/.test(who) ? 'want' : 'wants'} ${lc1(contract(t.key).name)} · tip ×${t.tip}`, 'gold', 3600); } } }
    const fresh = state.hot.filter(h => !before.has(h.key + h.until));
    if (fresh.length || state.hot.length !== n0) dirty = true;
    for (const h of fresh) if (h.mult >= 2) toast(`🔥 2× hot order: ${contract(h.key).name.toLowerCase()} · ${h.client}`, 'gold', 3600);
    eventStep(); checkAch();
    if (M.refreshAssembly(state, now)) dirty = true;
    if (state.daily.run && state.daily.run.until <= now && !$('modal').classList.contains('open')) dailyStep(now);
    if (state.groups.length || M.dailyOn(state, now)) dirty = true;
    if (ui.eventHTML || (state.power === 0 && ui.lastPower)) dirty = true;
    ui.lastPower = state.power;
  }
  // Behind an open dialog the scene is blurred anyway: redraw it at a fraction of the rate.
  bgTick = $('modal').classList.contains('open') ? (bgTick + 1) % 5 : 0;
  state.weather = isFirst() ? fp.wx?.kind : null;
  sfx.ambience?.(isFirst() && fp.wx ? fp.wx.rain : 0, isFirst() && fp.wx ? Math.max(fp.wx.snow * 0.7, fp.wx.fog * 0.3, fp.wx.rain * 0.4) : 0);
  if (isFirst()) { fp.update(dt); CIN?.updateGags(fp, dt); meanwhileTick(dt); if (!cine) eggs?.tick(dt); if (bgTick === 0) fp.render(now); else fp.lastFrame = 0; }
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
ui.bootAt = performance.now();
// New players get the intro flyover and the guide; the full help is one tap away rather than a wall of text up front.
// Phones held upright: suggest turning sideways once, a little after the game has started.
setTimeout(() => {
  if (state.seen.includes('rotatetip') || !matchMedia('(pointer: coarse) and (orientation: portrait) and (max-width: 820px)').matches) return;
  if (cine || $('modal').classList.contains('open')) return;
  state.seen.push('rotatetip'); commit();
  toast('📱↻ Turn your phone sideways for full-screen play.', '', 4200);
}, 20000);
if (firstVisit) setTimeout(() => { if (!cine) toast(matchMedia('(max-width: 820px)').matches ? '❔ Stuck? How to play is in ⚙️ Settings.' : '❔ Stuck? Tap “How to play” (or press ?) any time.', '', 4200); }, 45000);
// Offline Woogz Store sales are settled now, so the away report can show them.
if (!firstVisit && DM.storeOpen(state)) {
  const sold = DM.storeTick(state);
  if (sold.pieces) {
    state.cash += sold.cash; state.revenue += sold.cash; state.runRevenue = (state.runRevenue || 0) + sold.cash;
    if (state.offline) { state.offline.store = sold; state.offline.earned += sold.cash; }
    else setTimeout(() => toast(`🛍️ While you were away the Woogz Store sold ${sold.pieces} piece${sold.pieces > 1 ? 's' : ''} · +${money(sold.cash)}`, 'good', 4200), 1500);
  }
}
else if (state.offline) setTimeout(() => openOffline(state.offline), 300);
else if (state.orders.some(o => o.status === 'Ready')) toast('Welcome back — finished prints are waiting.', 'gold');
persist();
if (M.holidayOn() && !firstVisit) setTimeout(() => { if (!cine) toast('🎄 Holiday season! Ornaments, cookie cutters and menorahs are in the order book.', 'gold', 5200); }, 9000);

// What's new: returning players get one card per update listing the features they haven't seen yet.
const NEWS_ID = 'news-2026-12i';
const NEWS = [
  ['🛰️', 'A brand-new map', 'The map (M) is now a live satellite photo of the real 3D city. Drag, scroll or pinch to zoom right into a printer bay, tap anything for details and a walking route, fast travel, or drop a waypoint that your minimap points to.'],
  ['🏘️', 'Neighbours come alive', 'Townsfolk now live real days: they sit on benches, window-shop on Woodward, toss coins in the fountain, peek through the Foundry gate, cheer at the Dome on Game Day, hurry home in the rain and walk home to Oakwood at night.'],
  ['💬', 'Talk to anyone', 'Press E on a neighbour to open a real conversation: chat, ask for tips, hear their story, or give them the box you are carrying. Earn up to 10 hearts — best friends get a big reward.'],
  ['🙏', 'Favours', 'Neighbours you know ask for special prints that pay ×1.5 or more. Print it, carry it to them and hand it over in person. They remember what you did, too.'],
  ['🏟️', 'Expansion: the Pontiac Dome', `A stadium district south of Woodward Avenue (opens at level ${DM.DOME_LEVEL}), through the gate opposite the crosswalk. Scan the box office for six new sports designs.`],
  ['🛍️', 'The Woogz Store', 'Your own shop. Stock finished boxes on its shelves and shoppers buy them one piece at a time at +50%, even while you are away. Upgrade shelving, a neon sign, display windows and a mascot. Your clerk can stock it for you.'],
  ['📣', 'Game Days', 'Every 6 minutes a game kicks off at the Dome. Fans pack the plaza and the store sells 3× faster. Watch the 🏟️ chip at the top of the screen.'],
  ['🎽', 'Halftime Show', 'Fire the T-shirt cannon at fans who jump up in the stands (tap, or keys 1–6). Win to hype the store, and earn MVP to unlock championship rings and the All-Star show.'],
  ['🔊', 'Real sound', 'Every click, cash register, level-up, boss roar and explosion is now a real recorded sound, with reverb and proper mixing. Bosses have a full orchestral battle theme.'],
  ['🖨️', 'Better-looking factory', 'Printers sit on white steel benches with wooden tops, the enclosed printers have glass sides and a lit chamber, and the whole view is colour graded with less haze.'],
  ['🎨', 'Sharper interface', 'Crisp line icons replace emoji across the HUD and panels, new bundled fonts, and less clutter on screen.'],
  ['✨', 'A fresh new look', 'The whole interface got a redesign: glass HUD over the city, a cleaner shop, notifications that stay out of your way, floating cash gains, goal progress bars, smooth panels and a one-row header on phones.'],
  ['👹', 'Bosses, rebuilt', 'Chief Pontiac.EXE is now a walking mech with missile pods and a laser visor. The Spool Serpent coils, lunges and spits. The Kraken swings eight tentacles. They move, they attack you, and your hits blast them back.'],
  ['🛣️', 'Woodward Avenue', 'The city got bigger: a four-lane boulevard south of the Foundry with shops, a bus stop, a giant billboard and two-way traffic. Walk through the park gate to get there.'],
  ['🗺️', 'Bigger map', 'The district map and corner minimap are larger and show more of the city.'],
  ['🚀', 'Expansion: the Skyport', `A whole new district at the west end of Maple Avenue (opens at level ${SP.SKY_LEVEL}): Hangar 248, an R&amp;D lab, launch control, drones and a real rocket. Six new products.`],
  ['🔬', 'Research tree', 'Every box you ship earns research points. Spend them in the lab on 12 permanent upgrades: Smart queue, Auto-tuner, Jam guard, Drone couriers, Satellite uplink and more.'],
  ['🧬', 'Carbon fibre + the Woogz Forge', 'A fifth filament for drone frames, rocket fins and payload capsules, and a 3.2× industrial printer from the lab.'],
  ['☄️', 'Launch Day', 'Time three engine burns and fix mid-flight alarms to reach orbit, then watch your rocket actually take off. Beat it once to unlock Max Q.'],
  ['🎬', 'Cutscenes, but unhinged', 'Every scene gets a random director: blockbuster, anime, noir, VHS, nature documentary, silent film, found footage, sports replay, telenovela or 8-bit. Watch out for UFOs, giant ducks and pigeons. And now and then… <i>meanwhile</i>.'],
  ['🕺', 'Neighbours with moves', 'Everyone has their own walk, blinks, talks with their hands and has new habits: dancing, jumping jacks, yawning, sneezing, shivering in the snow.'],
  ['🏃', 'Better first person', 'Momentum, footstep head bob, a sprint zoom, camera lean, and <kbd>Space</kbd> to jump.'],
  ['📷', 'Photo mode', 'Press <kbd>P</kbd> (or 📷) in first person. Pick a filter, scrub the time and weather, then snap a picture to keep.'],
  ['🎄', 'Holiday season', 'String lights over Pike Street, a tree in the park, wreaths on every door, and seasonal orders: ornaments, cookie cutters and silk menorahs.'],
  ['🗓️', 'Advent calendar', 'Every day from December 1 to 24, open a door (the 🎁 button) for cash, filament or XP. Door 24 is the big one.'],
  ['⛄', 'Snow days', 'When snow settles, press <kbd>F</kbd> to throw snowballs (the neighbours throw back, Biscuit plays fetch) and <kbd>N</kbd> to build a snowman.'],
];
function openNews() {
  openModal(`<div class="kicker">What’s new</div><h2>Fresh from the print shop</h2><div class="news">${NEWS.filter(n => (n[1] !== "Holiday season" || M.holidayOn()) && (n[1] !== "Advent calendar" || M.adventDay())).map(([i, t, d]) => `<div><span>${i}</span><b>${t}</b><p>${d}</p></div>`).join('')}</div><button class="cta" data-act="close">Let’s go</button>`);
}
if (!firstVisit && !state.seen.includes(NEWS_ID)) {
  let tries = 0;
  const tryNews = () => { if (cine || $('modal').classList.contains('open')) { if (++tries < 12) setTimeout(tryNews, 5000); return; } state.seen.push(NEWS_ID); persist(); openNews(); };
  setTimeout(tryNews, 2500);
} else if (firstVisit && !state.seen.includes(NEWS_ID)) state.seen.push(NEWS_ID);

// Advent calendar (Dec 1–24): one door a day, 🎁 next to the photo button.
function syncAdvent() {
  const b = $('adventBtn'), day = M.adventDay();
  b.hidden = !day; b.classList.toggle('ready', !!day && !M.adventOpened(state, day));
}
function openAdventCal() {
  const today = M.adventDay(); if (!today) return;
  let doors = '';
  for (let d = 1; d <= 24; d++) {
    const open = M.adventOpened(state, d), g = M.adventGift(state, d);
    const icon = d === 24 ? '🌟' : g.g && !g.cash ? '🧵' : d % 5 === 0 ? '⭐' : '🪙';
    doors += d === today && !open ? `<button class="door today${d === 24 ? ' big' : ''}" data-act="adventopen"><b>${d}</b><span>Open!</span></button>`
      : `<div class="door${open ? ' open' : d < today ? ' missed' : ''}${d === 24 ? ' big' : ''}"><b>${d}</b>${open ? `<span>${icon}</span>` : d < today ? '<span>·</span>' : d === 24 ? '<span>🎁</span>' : ''}</div>`;
  }
  const done = M.adventOpened(state, today);
  openModal(`<div class="kicker">December at the print works</div><h2>Advent calendar</h2><p class="adv-sub">${done ? 'Today’s door is open. Come back tomorrow for the next one.' : 'A new door every day until the 24th. Door 24 is the big one.'}</p><div class="advent">${doors}</div>`);
}
syncAdvent(); setInterval(syncAdvent, 60000);

sfx.festive = M.holidayOn();

// Ship every finished (non-town) box at once, a beat apart so each payout still pops.
function shipAll() {
  const ids = state.orders.filter(o => o.status === 'Ready' && !o.town && !o.npc).map(o => o.id);
  ids.forEach((id, i) => setTimeout(() => { if (state.orders.some(o => o.id === id && o.status === 'Ready')) shipOrder(id); }, i * 220));
}
