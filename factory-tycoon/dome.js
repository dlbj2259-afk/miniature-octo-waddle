// Pontiac Dome expansion: a stadium district south of Woodward Avenue with the Woogz Store (your own retail
// shop), Game Days that pack the plaza, and the Halftime Show (a T-shirt cannon minigame).
// Pure data and rules: no DOM, no three.js. model.js imports this.

export const DOME_LEVEL = 5;

// Dome products: scan the box-office counter (plan 'dome'). Championship rings need an MVP halftime (plan 'boss5').
export const DOME = [
  { key: 'foamfinger', name: 'Foam #1 fingers',        client: 'Dome concessions',       qty: 30, pay: 420,  g: 300,  t: 20,  lvl: 5, hue: '#ff9b54', plan: 'dome' },
  { key: 'bobble',     name: 'Bobblehead players',     client: 'Pontiac Pistons fan club', qty: 16, pay: 900, g: 700, t: 36,  lvl: 5, hue: '#79bdff', plan: 'dome' },
  { key: 'mascot',     name: 'Mascot masks',           client: 'Dome cheer squad',       qty: 6,  pay: 1600, g: 1500, t: 55,  lvl: 6, hue: '#5fd48f', plan: 'dome', fil: 'petg' },
  { key: 'trophy',     name: 'Trophy replicas',        client: 'Pontiac sports museum',  qty: 4,  pay: 2700, g: 2000, t: 78,  lvl: 7, hue: '#ffd166', plan: 'dome', fil: 'silk' },
  { key: 'scoreboard', name: 'Mini scoreboard lamps',  client: 'Dome sports bar',        qty: 8,  pay: 3600, g: 2400, t: 96,  lvl: 8, hue: '#e04f5f', plan: 'dome' },
  { key: 'ring',       name: 'Championship rings',     client: 'The champions',          qty: 10, pay: 7600, g: 3200, t: 130, lvl: 1, hue: '#ffe27a', plan: 'boss5', fil: 'silk' },
];

// ---------- Woogz Store: stock finished boxes on shelves, shoppers buy one piece at a time ----------
// Store prices carry a markup over the wholesale payout, so stocking pays more but slowly.
export const MARKUP = 1.5;
export const STORE_UP = {
  shelf:   { name: 'More shelving',    icon: '🧱', max: 4, base: 2500, grow: 2.2, desc: 'Holds 60 more pieces.' },
  sign:    { name: 'Neon sign',        icon: '💡', max: 3, base: 4000, grow: 2.4, desc: '+30% shoppers.' },
  window:  { name: 'Display window',   icon: '🪟', max: 3, base: 6000, grow: 2.5, desc: 'Prices +10%.' },
  mascot:  { name: 'Woogz mascot',     icon: '🦊', max: 1, base: 15000, grow: 1, desc: 'Game Day crowds buy twice as fast again.' },
};
export const storeUpCost = (d, id) => Math.round(STORE_UP[id].base * Math.pow(STORE_UP[id].grow, d.up[id] || 0) / 10) * 10;
export const storeCap = d => 80 + 60 * (d.up.shelf || 0);
export const storeCount = d => d.stock.reduce((n, l) => n + l.n, 0);
export const freshDome = () => ({ stock: [], frac: 0, last: 0, sold: 0, earned: 0, best: 0, up: { shelf: 0, sign: 0, window: 0, mascot: 0 }, hype: 0, games: 0, halfBest: 0, mvp: 0, allstar: 0, lastHalf: -1, today: 0, auto: false });
export function restoreDome(raw) {
  const d = freshDome();
  if (!raw || typeof raw !== 'object') return d;
  const num = v => (Number.isFinite(v) && v > 0 ? v : 0);
  for (const k of ['frac', 'last', 'sold', 'earned', 'best', 'hype', 'games', 'halfBest', 'mvp', 'allstar', 'today']) d[k] = num(raw[k]);
  d.lastHalf = Number.isFinite(raw.lastHalf) ? raw.lastHalf : -1;
  d.auto = raw.auto === true;
  for (const k of Object.keys(STORE_UP)) d.up[k] = Math.min(STORE_UP[k].max, Math.max(0, raw.up?.[k] | 0));
  d.stock = (Array.isArray(raw.stock) ? raw.stock : []).filter(l => l && typeof l.key === 'string' && l.n > 0 && l.price > 0)
    .slice(0, 40).map(l => ({ key: l.key, name: String(l.name || l.key).slice(0, 40), hue: /^#[0-9a-f]{6}$/i.test(l.hue) ? l.hue : '#ffad5a', n: Math.floor(l.n), price: +l.price }));
  return d;
}
export const domeOpen = (s, lvl) => lvl >= DOME_LEVEL || (s.franchises || 0) >= 1;
export const storeOpen = s => !!(s.district && s.district.patterns.includes('dome'));

// ---------- Game Day: a fixed schedule so everyone's stadium fills at the same time ----------
// Every 6 minutes a 2.5-minute game is played; the halftime show can be fired up once per game.
export const GAME = { period: 360e3, length: 150e3 };
export function gameDay(now = Date.now()) {
  const id = Math.floor(now / GAME.period), t = now - id * GAME.period;
  const on = t < GAME.length;
  return { id, on, t, left: on ? GAME.length - t : 0, next: on ? 0 : GAME.period - t };
}
export const TEAMS = ['Pontiac Pistons', 'Detroit Dynamos', 'Flint Foxes', 'Lansing Lynx', 'Troy Thunder', 'Saginaw Sharks', 'Ann Arbor Owls', 'Royal Oak Rockets'];
export const matchup = id => { const a = ((id * 5) % 7 + 7) % 7 + 1; return [TEAMS[0], TEAMS[a]]; };

// Shoppers per minute (pieces sold) at a given moment.
export function footfall(s, now = Date.now()) {
  const d = s.dome, g = gameDay(now);
  let k = 1 + 0.3 * (d.up.sign || 0);
  if (g.on) k *= 3 * (d.up.mascot ? 2 : 1);
  if (d.hype > now) k *= 1.5;
  return 5 * k;
}
// Average over a whole game cycle, used for long offline spans.
export function avgFootfall(s) {
  const d = s.dome, base = 5 * (1 + 0.3 * (d.up.sign || 0)), gk = 3 * (d.up.mascot ? 2 : 1), share = GAME.length / GAME.period;
  return base * (share * gk + (1 - share));
}
export const piecePrice = (d, unit) => unit * (1 + 0.1 * (d.up.window || 0));
// Sell from the shelves (oldest stock first). Returns { pieces, cash }. Offline spans are capped at 8 hours.
export function storeTick(s, now = Date.now()) {
  const d = s.dome;
  if (!d) return { pieces: 0, cash: 0 };
  if (!d.last || d.last > now) { d.last = now; return { pieces: 0, cash: 0 }; }
  let dt = Math.min(now - d.last, 8 * 3600e3);
  d.last = now;
  if (!d.stock.length) { d.frac = 0; return { pieces: 0, cash: 0 }; }
  const rate = dt > 60e3 ? avgFootfall(s) : footfall(s, now);
  d.frac += rate * dt / 60e3;
  let pieces = 0, cash = 0;
  while (d.frac >= 1 && d.stock.length) {
    const l = d.stock[0];
    const take = Math.min(l.n, Math.floor(d.frac));
    l.n -= take; d.frac -= take; pieces += take; cash += take * piecePrice(d, l.price);
    if (l.n <= 0) d.stock.shift();
  }
  if (!d.stock.length) d.frac = 0;
  cash = Math.round(cash);
  d.sold += pieces; d.earned += cash; d.today += cash;
  return { pieces, cash };
}
export function buyStoreUp(s, id) {
  const d = s.dome, u = STORE_UP[id];
  if (!u || (d.up[id] || 0) >= u.max) return false;
  const cost = storeUpCost(d, id);
  if (s.cash < cost) return false;
  s.cash -= cost; d.up[id] = (d.up[id] || 0) + 1;
  return true;
}

// ---------- Halftime Show: a T-shirt cannon. Fans in six stands jump up; fire before they sit down ----------
export const HALF = {
  rookie: { name: 'Rookie', time: 25, up: [1300, 1900], gap: [380, 650], gold: 0.12, need: 65, mvp: 95 },
  pro:    { name: 'All-Star', time: 25, up: [850, 1250], gap: [260, 480], gold: 0.18, need: 100, mvp: 145 },
};
export const STANDS = 6;
export function makeHalf(diff = 'rookie', rnd = Math.random) {
  return { diff, t: 0, score: 0, hits: 0, misses: 0, streak: 0, best: 0, fans: Array.from({ length: STANDS }, () => ({ up: 0, until: 0, gold: false, hit: 0 })), nextAt: 400, done: false, rnd };
}
// Advance the show to `ms` since it started: fans pop up and sit back down.
export function halfStep(H, ms) {
  const C = HALF[H.diff] || HALF.rookie, rnd = H.rnd || Math.random;
  H.t = ms;
  for (const f of H.fans) if (f.up && ms >= f.until) { f.up = 0; if (!f.hit) { H.streak = 0; H.misses++; } f.hit = 0; }
  while (ms >= H.nextAt && ms < C.time * 1000) {
    const free = H.fans.map((f, i) => (f.up ? -1 : i)).filter(i => i >= 0);
    if (free.length) {
      const i = free[Math.floor(rnd() * free.length)], f = H.fans[i];
      f.up = 1; f.hit = 0; f.gold = rnd() < C.gold; f.until = H.nextAt + C.up[0] + rnd() * (C.up[1] - C.up[0]);
    }
    const speed = 1 - 0.35 * (ms / (C.time * 1000));   // it gets busier towards the end
    H.nextAt += (C.gap[0] + rnd() * (C.gap[1] - C.gap[0])) * speed;
  }
  if (ms >= C.time * 1000) H.done = true;
  return H;
}
// Fire at stand i. Returns { ok, pts, gold } (ok = false is a wasted shirt).
export function fire(H, i) {
  if (H.done) return null;
  const f = H.fans[i];
  if (!f || !f.up || f.hit) { H.streak = 0; H.score = Math.max(0, H.score - 1); return { ok: false, pts: -1 }; }
  f.hit = 1; f.until = Math.min(f.until, H.t + 260);
  H.streak++; H.best = Math.max(H.best, H.streak); H.hits++;
  const pts = (f.gold ? 3 : 1) + (H.streak >= 5 ? 1 : 0);
  H.score += pts;
  return { ok: true, pts, gold: f.gold };
}
export const halfGrade = H => { const C = HALF[H.diff] || HALF.rookie; return H.score >= C.mvp ? 'mvp' : H.score >= C.need ? 'win' : 'lose'; };
// Rewards: cash scales with level, a win hypes the store for 4 minutes, the first MVP unlocks championship rings.
export function awardHalf(s, H, lvl = 1, now = Date.now()) {
  const d = s.dome, g = halfGrade(H), pro = H.diff === 'pro';
  d.games++; d.halfBest = Math.max(d.halfBest, H.score); d.lastHalf = gameDay(now).id;
  if (g === 'lose') { const cash = 100 * lvl; s.cash += cash; return { grade: g, cash, xp: 25, first: false }; }
  d.hype = now + 240e3;
  const first = g === 'mvp' && !s.district.boss5Won;
  if (g === 'mvp') { d.mvp++; if (pro) d.allstar++; s.district.boss5Won = true; }
  const cash = first ? 9000 : Math.round((g === 'mvp' ? 1400 : 700) * (pro ? 2.2 : 1) + (g === 'mvp' ? 160 : 90) * lvl);
  const xp = first ? 600 : g === 'mvp' ? (pro ? 400 : 160) : 80;
  s.cash += cash; s.xp += xp;
  return { grade: g, cash, xp, first, pro };
}
// One halftime show per game (the crowd only wants so many shirts).
export const halfReady = (s, now = Date.now()) => { const g = gameDay(now); return g.on && s.dome.lastHalf !== g.id; };
