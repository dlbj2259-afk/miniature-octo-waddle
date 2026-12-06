import { SKY, SKY_LEVEL } from './skyport.js';
import { DOME, DOME_LEVEL, domeOpen } from './dome.js';

// Pike Street districts, blueprints, hidden objects and the Signal Vault duel.
// World units are metres; +z is north. The Foundry sits south of Pike Street.

// Everything south of Pike Street's roadway (z < SEAM) was moved SHIFT metres south to open up a wide promenade
// in front of the park, the Foundry, the depot and the waterfront. Static scenery is still written in the old
// layout and moved once after it is built (see FirstPerson.shiftSouth); runtime positions use the new layout.
// sz() maps an old-layout z to the new one; oz() maps a new z south of the promenade back to the old layout.
export const SEAM = 0, SHIFT = 8;
export const sz = z => (z < SEAM ? z - SHIFT : z);
export const oz = z => (z < SEAM - SHIFT ? z + SHIFT : z);
export const PROMENADE = { z0: SEAM - SHIFT, z1: SEAM };
export const DISTRICTS = [
  { id: 'foundry', name: 'The Foundry', short: 'Foundry', color: '#ffad63', x: -12, z: -28, w: 24, d: 20, spawn: { x: 0.25, z: -24.5, yaw: -0.38 }, detail: 'Your printer bays and shipping belt' },
  { id: 'market', name: 'Maker Row', short: 'Maker Row', color: '#73e1c6', x: -26, z: 3, w: 18, d: 19, spawn: { x: -17, z: 5.2, yaw: 0 }, detail: 'Team merch and stadium lightboxes' },
  { id: 'garage', name: 'Motor Works', short: 'Motor Works', color: '#79bdff', x: 8, z: 3, w: 18, d: 19, spawn: { x: 17, z: 5.2, yaw: 0 }, detail: 'Pit passes and scale model kits' },
  { id: 'vault', name: 'Signal Vault', short: 'Signal Vault', color: '#e197f5', x: -10, z: 22, w: 20, d: 18, spawn: { x: 0, z: 23.0, yaw: 0 }, detail: 'Chief Pontiac.EXE and the core blueprint' },
  { id: 'harbor', name: 'Harbour Row', short: 'Harbour', color: '#5fc8e8', x: 29, z: 4, w: 16, d: 18, spawn: { x: 37, z: 5.4, yaw: 0 }, detail: 'Buoy lights, ship kits and the Tidewater Kraken' },
  { id: 'sky', name: 'Skyport', short: 'Skyport', color: '#f7c948', x: -27, z: 41, w: 38.5, d: 17, spawn: { x: 9.2, z: 41.5, yaw: -Math.PI / 2 }, detail: 'R&D lab, carbon fibre and Launch Day' },
  { id: 'town', name: 'Oakwood', short: 'Oakwood', color: '#9fdc7c', x: 12, z: 24, w: 34.5, d: 34.5, spawn: { x: 27.5, z: 25.2, yaw: 0 }, detail: 'Homes, shops and your delivery route' },
  { id: 'dome', name: 'Pontiac Dome', short: 'The Dome', color: '#ff6b7a', x: -27.5, z: -80, w: 74, d: 34, spawn: { x: 20, z: -48.2, yaw: Math.PI }, detail: 'The Woogz Store, Game Days and the Halftime Show' },
  { id: 'blvd', name: 'Woodward Avenue', short: 'Woodward Ave', color: '#ff9b54', x: -27.5, z: -46, w: 74, d: 17.5, spawn: { x: -22.6, z: -29.6, yaw: Math.PI }, detail: 'A four-lane boulevard with shops, a bus stop and busy traffic' },
];
// The world runs from x = WORLD.x0 to WORLD.x1 (Pike Street continues east to Harbour Row).
// Oakwood (north-east) and the Skyport (north-west, behind a wall at z = 40.5) push the north edge out to z = 58.5.
// Woodward Avenue runs along the south edge (z -38..-20.5), reached through a gap in the park wall (x -24..-21).
// The Skyport is reached along Maple Avenue, through a gate in Oakwood's west wall (x = 12, z 40..43).
// The Pontiac Dome sits south of Woodward Avenue (z -72..-38), through a gate opposite the east crosswalk (x 17.6..22.4).
export const WORLD = { x0: -27.5, x1: 46.5, z0: -80, z1: 58.5, zWest: 40.5, xTown: 12 };
export const SKY_GATE = { z0: 39.9, z1: 43.1 };
// Oakwood streets: Elm Street runs north from Pike Street (x 26..29), Maple Avenue crosses it (z 40..43).
export const ELM = { x0: 26, x1: 29, z0: 3, z1: 58.5, cx: 27.5 };
export const MAPLE = { x0: 12, x1: 46.5, z0: 40, z1: 43, cz: 41.5 };
// Houses: footprint (x, z, w, d), the side the front door faces, wall and roof colours.
// door/ax/az are filled in below (door centre and the spot on the path in front of it).
export const HOUSES = [
  { id: 'h1', addr: '3 Elm St', who: 'the Nguyens', x: 19.5, z: 44.5, w: 4.5, d: 4.6, face: 'east', wall: '#f3e3c3', roof: '#b5543c' },
  { id: 'h2', addr: '7 Elm St', who: 'Mr. Okafor', x: 19.5, z: 51, w: 4.5, d: 4.6, face: 'east', wall: '#cfe3ef', roof: '#3f5f86' },
  { id: 'h3', addr: '4 Elm St', who: 'the Brennans', x: 31, z: 44.5, w: 4.5, d: 4.6, face: 'west', wall: '#f6d6d0', roof: '#7a3e4a' },
  { id: 'h4', addr: '8 Elm St', who: 'Grandma Ines', x: 31, z: 51, w: 4.5, d: 4.6, face: 'west', wall: '#e2edd2', roof: '#4f7044' },
  { id: 'h5', addr: '21 Maple Ave', who: 'the Parks', x: 36.8, z: 45, w: 4.4, d: 4.5, face: 'south', wall: '#fbeab0', roof: '#8a5a2e' },
  { id: 'h6', addr: '25 Maple Ave', who: 'Dr. Haddad', x: 41.6, z: 45, w: 4.4, d: 4.5, face: 'south', wall: '#d9d3f0', roof: '#4b4470' },
  { id: 'h7', addr: '11 Maple Ave', who: 'the Kowalskis', x: 13.2, z: 45, w: 4.6, d: 4.5, face: 'south', wall: '#f0d9b5', roof: '#5a4a3a' },
  { id: 'h8', addr: '22 Maple Ave', who: 'Sam & Alex', x: 37, z: 34, w: 4.4, d: 4.5, face: 'north', wall: '#c9ecdf', roof: '#2f6b5a' },
  { id: 'h9', addr: '26 Maple Ave', who: 'Coach Lee’s mum', x: 41.6, z: 34, w: 4.4, d: 4.5, face: 'north', wall: '#f5c9a8', roof: '#9a3f2c' },
  { id: 'h10', addr: '12 Maple Ave', who: 'the Moreaus', x: 13.2, z: 34, w: 4.6, d: 4.5, face: 'north', wall: '#e8e1d4', roof: '#38414e' },
  { id: 'h11', addr: '1 Elm St', who: 'Pastor Dee', x: 19.5, z: 34, w: 4.5, d: 4.5, face: 'east', wall: '#ffe6c9', roof: '#a5673a' },
];
for (const h of HOUSES) {
  const cx = h.x + h.w / 2, cz = h.z + h.d / 2;
  h.door = h.face === 'east' ? [h.x + h.w, cz] : h.face === 'west' ? [h.x, cz] : h.face === 'south' ? [cx, h.z] : [cx, h.z + h.d];
  const o = { east: [1, 0], west: [-1, 0], south: [0, -1], north: [0, 1] }[h.face];
  h.ax = h.door[0] + o[0] * 1.05; h.az = h.door[1] + o[1] * 1.05;
}
export const houseById = id => HOUSES.find(h => h.id === id);
// Oakwood shops on the east side of Elm Street (doors face west onto the street).
export const SHOPS = [
  { id: 'cafe', name: 'Maple Leaf Café', x: 30.6, z: 24.6, w: 5, d: 4.4, wall: '#f4e2c8', trim: '#6b3f2a', awn: ['#e04f5f', '#fff4e4'] },
  { id: 'bakery', name: 'Rise & Shine Bakery', x: 30.6, z: 29.4, w: 5, d: 4.2, wall: '#fde3ea', trim: '#8a4a5e', awn: ['#ff9fb8', '#fff4e4'] },
  { id: 'post', name: 'Oakwood Post Office', x: 30.6, z: 34, w: 5, d: 4.6, wall: '#d8e6f4', trim: '#24456e', awn: ['#2f6fd6', '#f4f0e4'] },
];
// Drive time from the Foundry dock to a house (real ms): roughly the road length at van speed.
export const vanTrip = h => Math.round(9000 + (Math.abs(h.ax - 27.5) + Math.abs(h.az - 1.5) + 33) * 260);
// Harbour Row only opens its blueprints and its boss to shops that have franchised at least once.
export const harborOpen = s => (s.franchises || 0) >= 1;
// The Skyport trades with shops at level 6+ (or any franchise owner).
export const skyOpen = (s, lvl) => lvl >= SKY_LEVEL || (s.franchises || 0) >= 1;
export const STREET = { id: 'street', name: 'Pike Street', short: 'Pike St.', color: '#ffdb91' };
export const districtById = id => DISTRICTS.find(d => d.id === id);
export const districtAt = (x, z) => DISTRICTS.find(a => x >= a.x && x <= a.x + a.w && z >= a.z && z <= a.z + a.d) || STREET;

export const RELICS = [
  { id: 'spool', zone: 'foundry', name: 'First-layer gold', hint: 'The shop kept its very first spool. Look behind the filament rack.', cash: 100, x: -6.4, z: -27.3 },
  { id: 'tape', zone: 'market', name: 'The 248 mixtape', hint: 'Someone left a mixtape behind the striped market stall.', cash: 150, x: -22.6, z: 19.6 },
  { id: 'car', zone: 'garage', name: 'Pocket pace car', hint: 'A tiny racer is hiding by the back of the blue service lift.', cash: 200, x: 22.8, z: 19.8 },
  { id: 'token', zone: 'vault', name: 'Midnight token', hint: 'Follow the violet conduit beside the vault’s rear cabinets.', cash: 250, x: 8.6, z: 38.4 },
];

export const EXPANSION = [
  { key: 'jersey', name: 'Jersey number tags', client: 'Waterford team store', qty: 24, pay: 180, g: 190, t: 15, lvl: 1, hue: '#80e6c5', plan: 'market', fil: 'tpu' },
  { key: 'stadium', name: 'Stadium lightboxes', client: 'Pontiac fan shop', qty: 8, pay: 1010, g: 1250, t: 43, lvl: 5, hue: '#79d9a9', plan: 'market', fil: 'petg' },
  { key: 'pitpass', name: 'NFC pit passes', client: 'Pike Street race crew', qty: 32, pay: 360, g: 340, t: 25, lvl: 2, hue: '#74cfff', plan: 'garage', fil: 'tpu' },
  { key: 'roadster', name: 'Scale race car kits', client: 'Motor Works garage', qty: 12, pay: 1650, g: 2100, t: 62, lvl: 7, hue: '#70adff', plan: 'garage' },
  { key: 'corelamp', name: 'Reactor core lamps', client: 'Signal Vault lighting', qty: 6, pay: 2650, g: 2700, t: 90, lvl: 1, hue: '#dfa4ff', plan: 'boss', fil: 'silk' },
  { key: 'automaton', name: 'Foundry collector figures', client: '248 collectors club', qty: 48, pay: 3650, g: 3500, t: 110, lvl: 1, hue: '#ffbb72', plan: 'relics', fil: 'silk' },
  { key: 'serpent', name: 'Serpent coil lamps', client: 'Vault after-hours club', qty: 4, pay: 4850, g: 3800, t: 125, lvl: 1, hue: '#7dffb0', plan: 'boss2', fil: 'silk' },
];
// Harbour Row products: only for franchise owners (scan the harbour counter, beat the Kraken).
export const HARBOR = [
  { key: 'buoy', name: 'Harbour buoy lights', client: 'Lake Orion marina', qty: 16, pay: 2300, g: 2400, t: 70, lvl: 1, hue: '#5fc8e8', plan: 'harbor', fil: 'petg' },
  { key: 'shipkit', name: 'Ship-in-a-bottle kits', client: 'Harbour Row gift shop', qty: 20, pay: 3900, g: 3300, t: 105, lvl: 1, hue: '#8fd3ff', plan: 'harbor' },
  { key: 'kraken', name: 'Kraken trophies', client: 'Tidewater collectors', qty: 3, pay: 7400, g: 4800, t: 150, lvl: 1, hue: '#ff8fb8', plan: 'boss3', fil: 'silk' },
];

// Easter eggs: hidden objects to inspect, secret codes to type, odd things to do and hidden UI clicks.
// cat: obj (find it in the world), code (type it anywhere), deed (do something), ui (poke the interface)
export const EGGS = [
  { id: 'duck', cat: 'obj', icon: '🦆', name: 'Fountain duck', hint: 'Someone is bathing in the park fountain.', done: 'A rubber duck, living its best life.' },
  { id: 'fairy', cat: 'obj', icon: '🚪', name: 'Fairy door', hint: 'Knock on the smallest door in Pontiac. Try the park trees.', done: 'Tiny residents. Strictly no visitors.' },
  { id: 'crop', cat: 'obj', icon: '👽', name: 'Close encounter', hint: 'The park grass has strange circles. They only mean something after dark.', done: 'Take me to your printer.' },
  { id: 'bust', cat: 'obj', icon: '🗿', name: 'The founder', hint: 'A statue watches over the Foundry floor from the west wall.', done: 'Every great shop starts with one printer and a bad first layer.' },
  { id: 'spaghetti', cat: 'obj', icon: '🍝', name: 'Spaghetti bin', hint: 'Where do failed prints go to rest? Near the Foundry’s west wall.', done: '0 days without spaghetti.' },
  { id: 'redbutton', cat: 'obj', icon: '🔴', name: 'Do not press', hint: 'There’s a button in the Foundry you are absolutely not allowed to press.', done: 'You pressed it. Of course you did.' },
  { id: 'arcade', cat: 'obj', icon: '🕹️', name: 'Retro cabinet', hint: 'An old arcade machine hides at the far west end of Maker Row.', done: 'HIGH SCORE · WOOGZ · 999,999' },
  { id: 'cat', cat: 'obj', icon: '🐈', name: 'Roof cat', hint: 'Someone is napping on a warm car roof in the parking lot.', done: 'The cat allowed exactly one pet.' },
  { id: 'payphone', cat: 'obj', icon: '☎️', name: 'The payphone', hint: 'A payphone on the avenue rings now and then. Answer it.', done: 'A voice said something about filament. Then it hung up.' },
  { id: 'vending', cat: 'obj', icon: '🥤', name: 'Snack machine', hint: 'Thirsty? There’s a vending machine on the avenue between Maker Row and Motor Works.', done: 'It only ate one of your coins. Probably.' },
  { id: 'benchy', cat: 'obj', icon: '🚤', name: 'The Benchy', hint: 'Every printer’s first boat is floating in the harbour basin.', done: 'The legendary Benchy. It floats!' },
  { id: 'bottle', cat: 'obj', icon: '🍾', name: 'Message in a bottle', hint: 'Something bobs at the edge of the waterfront, south of Pike Street.', done: '“If found, return to Woogz. Also, level your bed.”' },
  { id: 'frog', cat: 'obj', icon: '🐸', name: 'Pond frog', hint: 'Ribbit. Check the lily pads in Oakwood’s pond.', done: 'Ribbit.' },
  { id: 'gnome', cat: 'obj', icon: '🧙', name: 'The wandering gnome', hint: 'A garden gnome is hiding somewhere on Oakwood’s lawns. It moves.', done: 'Found him. He won’t stay put though.' },
  { id: 'capsule', cat: 'obj', icon: '⏳', name: 'Time capsule', hint: 'A little mound of dirt on Oakwood Green looks freshly dug.', done: '“Pontiac, 1999. Are hoverboards real yet?”' },
  { id: 'dino', cat: 'obj', icon: '🦖', name: 'Sandbox rex', hint: 'Benny lost his favourite toy in the sandbox.', done: 'RAWR. A 1:20 T. rex.' },
  { id: 'cactus', cat: 'obj', icon: '🌵', name: 'Cool cactus', hint: 'Someone too cool to water sits outside the post office.', done: 'A cactus in sunglasses.' },
  { id: 'disco', cat: 'obj', icon: '🪩', name: 'Vault disco ball', hint: 'The Signal Vault has a party secret in its south-west corner.', done: 'The vault really knows how to party.' },
  { id: 'graffiti', cat: 'obj', icon: '🎨', name: 'Fresh tag', hint: 'Someone tagged the back of the Signal Vault. It glows at night.', done: 'A big W. Someone’s a fan.' },
  { id: 'nozzle', cat: 'obj', icon: '✨', name: 'Golden nozzle', hint: 'A legendary nozzle was dropped in a corner of the parking lot.', done: 'A golden 0.4 mm nozzle. It never clogs.' },
  { id: 'glove', cat: 'obj', icon: '🧤', name: 'Giant glove', hint: 'Somebody with enormous hands lost a glove in Harbour Row.', done: 'Size XXXL. Or tentacles.' },
  { id: 'cone', cat: 'obj', icon: '🥳', name: 'Party cone', hint: 'A traffic cone is having a party at the far west end of Pike Street.', done: 'It’s having a better time than you.' },
  { id: 'letter', cat: 'obj', icon: '✉️', name: 'Dead letter box', hint: 'An old letterbox at the east end of Maple Avenue has mail for you.', done: '“Thanks for playing. — W”' },
  { id: 'skate', cat: 'obj', icon: '🛹', name: 'Kickflip', hint: 'Someone left a skateboard by the basketball court.', done: 'You did not land the kickflip.' },
  { id: 'hoops', cat: 'obj', icon: '🏀', name: 'Nothing but net', hint: 'Take a shot on Oakwood’s court. Keep trying.', done: 'SWISH!' },
  { id: 'konami', cat: 'code', icon: '🕺', name: 'Disco Foundry', hint: 'A very old cheat code. Up, up…', done: '↑↑↓↓←→←→BA' },
  { id: 'woogz', cat: 'code', icon: '👑', name: 'Say my name', hint: 'Type the boss’s name.', done: 'Hi, Woogz!' },
  { id: 'brrr', cat: 'code', icon: '💸', name: 'Money printer', hint: 'What sound does a money printer make?', done: 'Money printer go brrr.' },
  { id: 'pasta', cat: 'code', icon: '🍝', name: 'Pasta party', hint: 'Type what every failed print turns into.', done: 'Spaghetti rain!' },
  { id: 'area', cat: 'code', icon: '🎆', name: 'Pontiac pride', hint: 'Type Pontiac’s area code.', done: '248 forever.' },
  { id: 'bigboat', cat: 'code', icon: '🛳️', name: 'Mega Benchy', hint: 'Type the name of the most printed boat in the world.', done: 'Behold: a Benchy the size of a house.' },
  { id: 'roll', cat: 'code', icon: '🌀', name: 'Barrel roll', hint: 'Type what a famous fox would tell you to do.', done: 'Do a barrel roll!' },
  { id: 'time', cat: 'code', icon: '🕰️', name: 'Time lord', hint: 'Type a time of day. Night? Noon? Sunrise?', done: 'Day and night bow to you.' },
  { id: 'fireworks', cat: 'code', icon: '🎆', name: 'Pyrotechnician', hint: 'Spell out what lights up New Year’s Eve.', done: 'Typed FIREWORKS for a show over Pontiac.' },
  { id: 'weather', cat: 'code', icon: '🌦️', name: 'Weather maker', hint: 'Out walking? Type the weather you’d like.', done: 'Snow, rain, fog or sunny: just type it.' },
  { id: 'fetch', cat: 'deed', icon: '🐕', name: 'Good boy!', hint: 'Biscuit loves a game. Snow makes a fine ball.', done: 'Played fetch with Biscuit three times.' },
  { id: 'snowman', cat: 'deed', icon: '⛄', name: 'Snow sculptor', hint: 'Snow is for more than throwing.', done: 'Built a snowman (N or the ⛄ button).' },
  { id: 'snowball', cat: 'deed', icon: '☃️', name: 'Snowball champion', hint: 'When the snow settles, the neighbours are fair game.', done: 'Five direct hits (F or the ❄️ button).' },
  { id: 'pets', cat: 'deed', icon: '🐶', name: 'Good boy', hint: 'Biscuit deserves a lot of pets. Like, a lot.', done: 'Ten pets. Biscuit is in heaven.' },
  { id: 'dizzy', cat: 'deed', icon: '😵', name: 'Dizzy', hint: 'Spin around. Fast. Three times.', done: 'The world won’t stop spinning.' },
  { id: 'owl', cat: 'deed', icon: '🦉', name: 'Night owl', hint: 'Be out on the streets at 3 AM.', done: 'Nothing good happens after 3 AM. Except this.' },
  { id: 'marathon', cat: 'deed', icon: '🏃', name: 'Marathon', hint: 'Walk two kilometres around Pontiac.', done: '2 km on foot. Your step counter is proud.' },
  { id: 'afk', cat: 'deed', icon: '💤', name: 'AFK', hint: 'Stand completely still for a minute and a half.', done: 'Biscuit fell asleep on your feet.' },
  { id: 'neighbour', cat: 'deed', icon: '🏡', name: 'Good neighbour', hint: 'Knock on every door in Oakwood.', done: 'All eleven doors. Everyone knows you now.' },
  { id: 'stubborn', cat: 'deed', icon: '🙄', name: 'Stubborn', hint: 'Press the button that says not to. Again. And again.', done: 'Fine. Here’s $500. Stop pressing it.' },
  { id: 'gnomes', cat: 'deed', icon: '🗺️', name: 'Gnome tracker', hint: 'Find the wandering gnome in all five of his hiding spots.', done: 'He’s run out of places to hide.' },
  { id: 'logo', cat: 'ui', icon: '🏅', name: 'Golden logo', hint: 'Tap the shop’s logo. Keep tapping.', done: 'Shiny.' },
  { id: 'poke', cat: 'ui', icon: '🪙', name: 'Stop poking it', hint: 'Your cash display is very ticklish.', done: 'Stop poking your money.' },
  { id: 'lapse', cat: 'ui', icon: '⏩', name: 'Time-lapse', hint: 'Tap the clock a few times quickly.', done: 'Whoosh.' },
];
export const EGG_PAY = { obj: 150, code: 248, deed: 300, ui: 100 };
export const eggById = id => EGGS.find(e => e.id === id);

export function freshDistrict() {
  const s = DISTRICTS[0].spawn;
  return {
    view: 'first', mapV: 2, pose: { x: s.x, z: s.z, yaw: s.yaw, pitch: 0, lv: 0 }, visited: ['foundry'], patterns: [], relics: [], bossWon: false,
    boss2Won: false, boss3Won: false, boss4Won: false, boss5Won: false, hardWins: 0, streak: 0, cool: { race: 0, stall: 0 }, best: { race: 0, stall: 0 }, runs: { race: 0, stall: 0 },
  };
}
export function restoreDistrict(raw) {
  const d = freshDistrict();
  if (!raw || typeof raw !== 'object') return d;
  const keep = (arr, ok) => ok.filter(k => Array.isArray(arr) && arr.includes(k));
  d.view = raw.view === 'overview' ? 'overview' : 'first';
  d.visited = [...new Set(['foundry', ...keep(raw.visited, DISTRICTS.map(a => a.id))])];
  d.patterns = keep(raw.patterns, ['market', 'garage', 'harbor', 'sky', 'dome']);
  d.relics = keep(raw.relics, RELICS.map(r => r.id));
  d.bossWon = raw.bossWon === true;
  d.boss2Won = raw.boss2Won === true;
  d.boss3Won = raw.boss3Won === true;
  d.boss4Won = raw.boss4Won === true;
  d.boss5Won = raw.boss5Won === true;
  const num = v => (Number.isFinite(v) && v > 0 ? v : 0);
  d.hardWins = num(raw.hardWins); d.streak = num(raw.streak);
  for (const k of ['cool', 'best', 'runs']) for (const a of ['race', 'stall']) d[k][a] = num(raw[k]?.[a]);
  const p = raw.pose;
  if (p && [p.x, p.z, p.yaw].every(Number.isFinite) && p.x >= -27 && p.x <= 46 && p.z >= WORLD.z0 && p.z <= 58) {
    // Saves from before the promenade (no mapV) stored the old layout: move southern spots to where they are now.
    const z = raw.mapV >= 2 ? p.z : sz(p.z), lv = raw.mapV >= 2 && p.lv === 1 ? 1 : 0;
    d.pose = { x: p.x, z, yaw: p.yaw, pitch: Math.max(-0.56, Math.min(0.56, Number.isFinite(p.pitch) ? p.pitch : 0)), lv };
  }
  return d;
}

// Why a design can't be printed yet ('' when it can).
export function blueprintLock(s, c) {
  if (!c.plan) return '';
  if (c.plan === 'boss') return s.district.bossWon ? '' : 'Beat Chief Pontiac.EXE';
  if (c.plan === 'boss2') return s.district.boss2Won ? '' : 'Defeat the Spool Serpent';
  if (c.plan === 'boss3') return s.district.boss3Won ? '' : 'Defeat the Tidewater Kraken';
  if (c.plan === 'boss4') return s.district.boss4Won ? '' : 'Reach orbit on Launch Day';
  if (c.plan === 'boss5') return s.district.boss5Won ? '' : 'Earn MVP in the Halftime Show';
  if (c.plan === 'harbor' && !harborOpen(s)) return 'Franchise once to open Harbour Row';
  if (c.plan === 'relics') return s.district.relics.length === RELICS.length ? '' : 'Find all 4 Easter eggs';
  return s.district.patterns.includes(c.plan) ? '' : 'Scan at ' + districtById(c.plan).name;
}

export function visit(s, id) {
  if (!DISTRICTS.some(d => d.id === id) || s.district.visited.includes(id)) return false;
  s.district.visited.push(id);
  return true;
}

export function scanBlueprint(s, id, lvl = 1) {
  const d = s.district;
  if (!['market', 'garage', 'harbor', 'sky', 'dome'].includes(id) || d.patterns.includes(id)) return null;
  if (id === 'dome' && !domeOpen(s, lvl)) return { locked: true, title: 'The Dome only trades with established shops', detail: `Reach level ${DOME_LEVEL} and the box office will take your calls.` };
  if (id === 'sky' && !skyOpen(s, lvl)) return { locked: true, title: 'The Skyport is closed to small shops', detail: `Reach level ${SKY_LEVEL} and the launch crew will trade with you.` };
  if (id === 'harbor' && !harborOpen(s)) return { locked: true, title: 'Harbour Row is closed to new shops', detail: 'The harbour only trades with franchise owners. Franchise your shop once to open it.' };
  d.patterns.push(id);
  return { title: districtById(id).name + ' blueprints', detail: [...EXPANSION, ...HARBOR, ...SKY, ...DOME].filter(p => p.plan === id).map(p => p.name).join(' + ') };
}

export function findRelic(s, id) {
  const d = s.district, r = RELICS.find(r => r.id === id);
  if (!r || d.relics.includes(id)) return null;
  d.relics.push(id);
  s.cash += r.cash;
  s.xp += 20;
  return { title: r.name, detail: `+$${r.cash} · +20 XP` + (d.relics.length === RELICS.length ? ' · Collector figures unlocked' : '') };
}

export const canDuel = s => ['market', 'garage'].every(id => s.district.patterns.includes(id));
export const canSerpent = s => s.district.bossWon;
export const canKraken = s => harborOpen(s);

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

// ---------- Boss 3: the Tidewater Kraken, a six-hatch strike fight ----------
// Tentacles burst from six hatches. Strike each one before it slams the hull; never strike a
// glowing ink sac (decoy). Three waves, each faster, with more tentacles up at once.
export const KRAKEN = {
  normal: { label: 'Standard', hull: 5, per: [10, 14, 18], up: [1500, 1200, 950], gap: [950, 700, 520], decoy: 0.14, need: 0.72 },
  abyss:  { label: 'Abyss',    hull: 3, per: [12, 16, 22], up: [1150, 900, 700],  gap: [720, 520, 400], decoy: 0.22, need: 0.78 },
};
export function makeKraken(diff = 'normal') {
  const cfg = KRAKEN[diff] || KRAKEN.normal;
  return { diff: KRAKEN[diff] ? diff : 'normal', wave: 0, waveLeft: cfg.per[0], hull: cfg.hull, maxHull: cfg.hull, hp: 1, hits: 0, slams: 0, inked: 0,
    holes: Array(6).fill(null), next: 1400, mode: 'play', total: cfg.per.reduce((a, b) => a + b, 0), spawned: 0, pause: 0 };
}
const krakenDamage = k => 1 / Math.ceil((k.total - Math.round(k.total * KRAKEN[k.diff].decoy)) * KRAKEN[k.diff].need);
// Advance to time t (ms since the fight began). Returns a list of events for the UI.
export function krakenTick(k, t, rnd = Math.random) {
  const ev = [];
  if (k.mode !== 'play') return ev;
  const cfg = KRAKEN[k.diff];
  k.holes.forEach((h, i) => {
    if (!h || t < h.until) return;
    if (h.kind === 'tent') { k.hull--; k.slams++; ev.push({ type: 'slam', hole: i }); }
    k.holes[i] = null;
  });
  if (k.hull <= 0) { k.hull = 0; k.mode = 'lost'; ev.push({ type: 'lost' }); return ev; }
  if (t >= k.next && k.wave < 3) {
    if (k.waveLeft <= 0) {
      if (k.holes.every(h => !h)) { k.wave++; if (k.wave < 3) { k.waveLeft = cfg.per[k.wave]; k.next = t + 1600; ev.push({ type: 'wave', wave: k.wave }); } }
    } else {
      const free = k.holes.map((h, i) => (h ? -1 : i)).filter(i => i >= 0);
      if (free.length) {
        const i = free[Math.floor(rnd() * free.length)];
        const decoy = k.spawned > 2 && rnd() < cfg.decoy;
        k.holes[i] = { kind: decoy ? 'decoy' : 'tent', born: t, until: t + cfg.up[k.wave] * (decoy ? 1.25 : 1) };
        k.spawned++; k.waveLeft--;
        ev.push({ type: 'rise', hole: i, decoy });
      }
      k.next = t + cfg.gap[k.wave] * (0.75 + rnd() * 0.5);
    }
  }
  if (k.wave >= 3 && k.mode === 'play') { k.mode = k.hp <= 0.0001 ? 'won' : 'lost'; ev.push({ type: k.mode }); }
  return ev;
}
// Strike a hatch. Returns hit | won | ink | whiff.
export function krakenStrike(k, i, t) {
  if (k.mode !== 'play' || i < 0 || i > 5) return null;
  const h = k.holes[i];
  if (!h) return 'whiff';
  k.holes[i] = null;
  if (h.kind === 'decoy') { k.hull--; k.inked++; if (k.hull <= 0) { k.hull = 0; k.mode = 'lost'; return 'lost'; } return 'ink'; }
  k.hits++;
  // Fast strikes (in the first third of the rise) hit harder.
  const quick = t - h.born < (h.until - h.born) / 3;
  k.hp = Math.max(0, k.hp - krakenDamage(k) * (quick ? 1.3 : 1));
  if (k.hp <= 0.0001) { k.mode = 'won'; return 'won'; }
  return quick ? 'crit' : 'hit';
}

// ---------- Boss rewards ----------
// Returns { cash, xp, first, label } or null.
export function awardBoss(s, boss = 'chief', diff = 'normal', lvl = 1) {
  const d = s.district;
  if (boss === 'chief' && !canDuel(s)) return null;
  if (boss === 'serpent' && !canSerpent(s)) return null;
  if (boss === 'kraken' && !canKraken(s)) return null;
  const hard = diff === 'overclock' || diff === 'venom' || diff === 'abyss';
  const B = { chief: { key: 'bossWon', first: [1250, 250], again: 300, hard: [3000, 300] }, serpent: { key: 'boss2Won', first: [4000, 400], again: 600, hard: [5000, 450] },
    kraken: { key: 'boss3Won', first: [9000, 600], again: 1200, hard: [8000, 600] } }[boss];
  let cash, xp, first = false;
  if (!hard && !d[B.key]) { first = true; d[B.key] = true; [cash, xp] = B.first; }
  else if (!hard) { cash = B.again + 60 * lvl; xp = 40; }
  else {
    d.streak++; d.hardWins++;
    cash = Math.round((B.hard[0] + 500 * lvl) * (1 + 0.25 * Math.min(4, d.streak - 1)));
    xp = B.hard[1];
  }
  s.cash += cash; s.xp += xp;
  return { cash, xp, first, hard, streak: d.streak };
}
export const bossLost = (s, diff) => { if (diff === 'overclock' || diff === 'venom' || diff === 'abyss') s.district.streak = 0; };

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
