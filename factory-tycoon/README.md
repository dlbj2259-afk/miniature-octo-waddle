# WoogzMadeit · Factory Tycoon

A browser tycoon game about running a 3D-print shop in Pontiac, Michigan. Walk the factory in first person
(or switch to the isometric overview), start print jobs, tune nozzles for bonuses, carry boxes to the shipping
belt, explore the Pike Street districts and take back the Signal Vault from Chief Pontiac.EXE.

No build step. The world, printers and product icons are drawn in code. Sound effects and the boss theme are
CC0 recordings in `sounds/` (see `sounds/CREDITS.md`), with synthesized fallbacks. UI type is bundled Inter and
Outfit (SIL OFL, `fonts/`), and UI icons are Lucide line icons (ISC, `LICENSE-lucide.txt`). The 3D view uses a
bundled copy of three.js (MIT, `vendor/`).

## Run

```bash
cd factory-tycoon && python3 -m http.server 8000
```

Then open http://localhost:8000. A plain file:// open won't work because the game uses ES modules.

## How it plays

- **Next step**: the gold guide pill under the shop name always suggests a good move. Click it (or press `G`) and
  your character walks there, following a glowing waypoint in the 3D view.
- **Orders**: 13 contracts (keychains → regional wholesale, plus district products), unlocked by factory level,
  blueprints, the boss and the Easter eggs. Express orders pay +30% if shipped within 12 s of finishing.
- **Hot orders**: rotating premium requests that pay ×1.3–×2 for a limited time. One offer at a time, two from level 6.
- **Tune**: lock the moving marker in the green band. Perfect = +20% pay and 40% off the time left; good = +10% and 20% off.
  Back-to-back perfect tunes build a combo (+3% per step, up to +30%); a miss resets it.
- **Filament types**: most products print in PLA, but signage, lightboxes and buoys need PETG, tags and passes
  need TPU, and lamps, figures and trophies need silk. Each type is stocked and restocked separately.
- **Assembly contracts** (from level 4): a customer orders several parts in different filaments with one deadline.
  Each part prints on its own bay and you're paid when the last one is packed. Deliveries on time raise your star
  rating, which unlocks bigger assemblies (trophy → museum diorama → auto show display); late ones pay half.
- **Daily rush** (from level 2): a three-minute sprint, once a day, where two featured products pay ×2 or ×3. The
  picks are the same for everyone at your level that day, and playing on consecutive days builds a streak bonus.
- **Critical jobs** (from level 3): some orders are flagged critical. Tuned, they pay +60%; untuned, −40%.
- **Deliver**: ship instantly from the desk, or carry the box to the shipping belt for +10%.
- **Build**: Bambu A1 / X1C / X2D printers (each printer you own makes the next one pricier), bay upgrades
  (Lv 1–5, +20% speed per level), filament, production assistants (keep 4 bays busy each and re-run the last
  product), a shipping clerk (ships from the desk automatically), a supply contract (auto-buys bulk filament),
  the high-flow kit (1.35× speed) and the Foundry annex (+6 bays).
- **Career**: XP levels, factory ranks, 21 shift objectives with cash rewards, and a 24-badge achievement log.
- **Events** (from level 3): power cuts (flip the breakers back in order), printer jams (clear the nozzle with the
  arrow keys) and the city festival (some products pay ×1.5 for four minutes). Events only hit a shop that is
  running. The filament gauge warns before a stall.
- **District activities**: the Motor Works reaction-time race and the Maker Row pop-up stall, where you price items to
  each customer's mood. Both scale with your best order and have a short cooldown.
- **Franchise**: once a shop earns $1,000,000, sell it for permanent brand stars (+15% on every payout each) and
  start shop #2 stronger. Districts, blueprints, Easter eggs, objectives and your catalog carry over.
  Each new shop picks a **twist** (storm season, supplier glut, rush town, famous name, night shift or lean start).
  Your first franchise also opens **Harbour Row** at the east end of Pike Street, with its own products and a
  third boss. Stars also buy **legacy perks**: brand reach, filament recycler, extra hands, express lane, trade school and
  investor capital.
- **Woodward Avenue**: the city now extends south past the Foundry. Walk through the gate at the south end of the park
  onto a four-lane boulevard with a planted median, crosswalks, street lamps, a bus stop, a billboard, a row of
  storefronts and two-way traffic (cars stop for you at the crosswalks). The district map and minimap are bigger.
- **Boss fights in 3D**: Chief Pontiac.EXE is a walking mech (legs, arms, missile pods, a reactor core and a laser visor),
  the Spool Serpent is a 34-segment coiling snake that lunges, spits and tail-whips, and the Tidewater Kraken swings
  eight segmented tentacles. Each boss moves around its arena and attacks you: projectiles, shockwaves and beams hit the
  camera when you make a mistake, and your correct moves fire bolts that stagger the boss.
- **The Skyport expansion** (level 6, or any franchise owner): a new district through the gate at the west end of
  Maple Avenue, with Hangar 248, an R&D lab, launch control, racing drones and a real rocket on the pad.
  - **Research**: every box you ship earns research points (1 per 90 s of base print time). The lab has a
    12-project tree in three tiers. Projects include Overtime firmware (+10% speed), Lattice infill, Bulk buyer,
    Carbon fibre, Smart queue (assistants re-run your best-paying design), Jam guard, Drone couriers, Rocketry,
    Forge blueprints, the Auto-tuner, Market research and the Satellite uplink. Research is permanent and survives
    every franchise.
  - **Carbon fibre** is a fifth filament, and the **Woogz Forge** is a 3.2× industrial printer.
  - **Six Skyport products**: mission patches, drone frames, weather balloon pods, rocket fins, satellite models
    and orbital payload capsules.
  - **Launch Day** (after Rocketry): time each engine burn while a needle sweeps a gauge, and flip the right switch
    (`A` `S` `D`) when alarms go off between burns. Reach orbit to unlock payload capsules and **Max Q** difficulty,
    then watch the rocket lift off in a cutscene.
  - Five new objectives, five achievements and two new “Meanwhile…” scenes.
- **Away report**: printers, assistants and the clerk keep working while the tab is closed (up to 8 hours). When
  you come back, the game shows what they earned and how much time bays spent printing, out of filament, with
  nothing to print or paused, with a tip for the biggest problem.
- **Visible automation**: the supply contract adds an overhead spool conveyor, the shipping clerk adds a box line
  and a robot arm at the belt, level 4–5 bays get pick-and-place arms, and the high-flow kit adds coolant lines.
- **Districts**: the Foundry, Maker Row, Motor Works, the Signal Vault and Harbour Row along Pike Street, plus the
  **Oakwood** neighbourhood up Elm Street and the **Skyport** beyond it, with neighbours and a day/night cycle (one full day every 8 minutes).
- **Oakwood and the delivery service**: eleven houses with addresses, porches, mailboxes and lit windows, a café,
  a bakery and a post office, a park with a gazebo and playground, a duck pond, a community garden and a basketball
  court. From level 3 you can buy a delivery van (up to three). Oakwood families post orders for their homes with
  tips up to ×1.8. Print one, then send a van, which you can watch drive from the depot along Pike, Elm and Maple and
  pays at the door, or carry the box to the front door yourself for +25%. Arriving before it is due pays +30%.
  The shipping clerk sends vans for you. Knock on any door to chat; the café sells a coffee that makes you walk
  faster and the bakery's pastries win over the neighbours.
- **Street details**: working traffic lights, cars that stop for pedestrians, street signs, stop signs, hydrants,
  manholes, a bus stop, planters, rooftop clutter and billboards on the skyline.
- **Live map** (`M`): a detailed top-down map of the whole town with roads, buildings, water and parks, plus
  moving vans and cars, neighbours, delivery pins and your position. Fast-travel from it to any district. Tap any spot on
  it to walk there. In first person, a rotating minimap in the corner shows the streets around you and your route.
- **Smooth on big maps**: static scenery is merged into chunks the camera can skip, and far-away people and cars are
  hidden, so the larger town draws far fewer objects.
- **Blueprints**: scan the counters at Maker Row and Motor Works to unlock jersey tags, stadium lightboxes, NFC pit passes and race car kits.
- **Bosses**: echo Chief Pontiac.EXE's relay patterns against a per-input timer. Later phases scramble or reverse
  the relays, and the boss taunts, shakes the screen and switches the music to a boss track. Beat the Chief to unlock
  reactor core lamps, then build the Serpent rig to fight the **Spool Serpent**, a three-lane rhythm boss.
  After a franchise, the **Tidewater Kraken** at Harbour Row bursts tentacles from six hatches: strike them
  (`1`–`6` or `Q W E` / `A S D`) before they slam the hull, but never hit a glowing ink sac. Every boss has a
  harder mode (Overclocked / Venom / Abyss) that pays more for each consecutive win.
- **Easter eggs**: four hidden objects, with clues in the field journal and bearings from the field scanner. Find all four to unlock collector figures.
- **Graphics**: physically based lighting, soft shadows, bloom, sky with sun, moon and stars, and lit windows at
  night. Quality is automatic (it steps down on slow devices) or can be set in Settings.
- **Sound**: synthesized effects and a procedural lo-fi soundtrack that shifts to a darker mix at night.
- **Your shop**: rename it and pick an accent colour in Settings. The guide can be hidden, and there are
  reduce-motion and colour-blind (patterned bands, blue/orange palette) options.
- **Living street**: neighbours turn their heads to watch you, wave hello, check their phones, stretch, stop to
  chat with each other, comment on what's happening (power cuts, hot orders, festivals, night shifts) and cheer
  your shipments, level-ups and boss wins. Each has their own personality and story; chat with someone five
  times and they give you a thank-you gift. A ❗ floats over anyone who still has something new to tell you. Dana's dog Biscuit follows her around Pike Street. Walk up and pet him.
  Nell fishes at Harbour Row and young Ollie hangs around Pike Street's east end. In Oakwood, Mayor June strolls
  around the gazebo, Postie Ray walks his round, Mrs. Kowalski tends Maple Avenue and Benny plays on the sidewalk.
- **Body language**: everyone has their own walk (strolling, bouncy, swaggering, brisk or shuffling), blinks,
  moves their mouth when they talk, gestures mid-sentence and nods along when listening. Idle habits include
  checking a watch, scratching their head, dancing, jumping jacks, yawning, sneezing and, on snowy days,
  shivering. They laugh at each other's jokes, stagger when a snowball hits them (then wind up and throw one
  back), stop to clap and point at fireworks, and the dog gets the zoomies and tilts his head at you.
- **Cutscenes**: a letterboxed intro, first visits to each district, a first-meeting scene for each boss, a
  victory scene after each first clear, the Harbour Row reveal and a scene for every franchise. Each plays
  once; skip with `Esc`/`Space` or the Skip button, turn them off or replay the intro in Settings.
  Every scene is shot by a random **director**: Blockbuster (trailer voice, lens flare), Anime (speed lines,
  zoom punches), Film noir (black and white, rain), VHS tape, Nature documentary, Silent film (intertitles,
  iris wipes), Found footage (shaky, REC), Sports replay (slow-mo), Telenovela (dramatic zooms) or 8-bit
  (chunky pixels). Each brings its own colour grade, captions, transitions and camera habits (orbits, dutch
  angles, dolly zooms, hand-held wobble), and a scene may be crashed by a random gag: a UFO abducting a cow,
  a giant rubber duck, a flock of pigeons, a meteor, the legendary Sky Benchy, a disco ball (the whole street
  dances), a hot-air balloon, Biscuit sprinting through, fireworks, a pigeon landing on the lens, a phone
  notification from Mom… Now and then the game also cuts away to a random **“Meanwhile…”** scene somewhere
  in town (neighbour drama, the Chief plotting, the Kraken waving, Oakwood refreshing its tracking page).
  Settings let you pick Random or Classic direction, turn gags or Meanwhile scenes off, or play a random
  scene on demand.
- **First person feel**: movement has momentum, the head bob follows your footsteps, sprinting widens the
  view, strafing and turning lean the camera, `Space` jumps, and the scanner in your hand sways, lags behind
  turns and jabs forward when you use something. Reduce motion turns the camera effects off.
- **Smoother start**: after your first three hand deliveries the guide can ship boxes for you without the walk
  (carrying one to the belt still pays +10%). You start with 2.5 kg of PLA, and tapping a bay that is out of
  filament buys a spool and starts the print. Each franchise opens with an extra printer for every two brand stars
  (up to four printers in all).
- **Weather**: clear days, clouds, rain, drizzle, fog, and in winter, snow and flurries drift over Pontiac.
  Snow settles on streets, roofs and cars and melts again; rain leaves the streets dark and shiny. Rain and wind
  have their own ambient sound, footsteps crunch in snow and splash in puddles, and the clock shows the current
  weather. Carrying a box to a front door in rain or snow earns a +20% weather tip.
- **Snowball fights**: once snow has settled, press `F` (or the ❄️ button) to throw snowballs. Neighbours
  react, some throw one back (splat!), and Biscuit fetches the ones that land near him. Press `N` (or ⛄) to roll up a snowman;
  each gets its own scarf, and they melt when the snow goes.
- **Photo mode** (`P` or the 📷 button in first person): hides the HUD, lets you pick a filter (Warm, Film,
  Noir, Vivid, Frost), scrub the time of day and weather, then snap a watermarked picture to save.
- **Holiday season** (December to early January, or add `?holiday=1` to the URL): string lights over Pike
  Street and the avenue, a decorated tree with presents in the park, and wreaths on every Oakwood door.
  Seasonal jobs join the order book: holiday ornaments, cookie cutter sets and silk menorahs. Neighbours
  bundle up in knitted scarves and bobble beanies (also on any snowy day), and the Foundry crew wear Santa hats.
- **Fireworks**: shows light up the night sky on New Year’s Eve and New Year’s Day, after a boss win (at night), when you
  open a franchise, and for anyone who knows the secret word.
- **Advent calendar** (December 1 to 24): the 🎁 button opens one door a day for cash, filament or XP;
  door 24 is worth five ordinary days. The soundtrack picks up sleigh bells and a glockenspiel shimmer.
  Pedestrians open umbrellas when it rains.
- **49 hidden Easter eggs** all over Pontiac: 25 odd objects to inspect (a duck in the fountain, a fairy door,
  crop circles that bring a UFO at night, a wandering gnome with five hiding spots, a golden nozzle…), secret words
  you can type anywhere, odd things to do, and hidden clicks in the interface. Every find pays cash and XP, with
  bonuses at 10, 25 and all 49. Track them in the **Easter eggs** journal (map, field journal or Career). Spoilers
  are only shown once you've found each one; the rest have a hint.
- Progress auto-saves to localStorage. Settings → **Save code** copies your shop as text, so you can back it up
  or paste it into another browser or device.

Controls: drag to look, `WASD` to walk (`Shift` runs, arrows turn, `Space` jumps), tap a station or press `E` to use it, `M` map,
`Q` scan, `F` throw a snowball and `N` build a snowman (snowy days), `P` photo mode, `G` follow the guide, `V` switch between first person and overview, `1`–`4` tabs, `Space` to lock a tune, `1`–`3` relays and serpent lanes, `R` restock,
`H` take the hot order, `C` claim a finished objective, `U` buy the cheapest bay upgrade, `B` fix the
current power cut or jam, `J` field journal, `?` help.
Touch devices get an on-screen joystick and a jump button. Turn a phone sideways for full-screen play: the
3D view fills the screen, the tabs become a slim rail on the left and each tab slides its panel in from the
right (tap the tab again, the ✕ or the view to close it). Where the browser allows it, the ⛶ button on the
rail goes full screen and locks the phone to landscape. In portrait, cutscenes also take the whole screen.

## Files

| File | Purpose |
| --- | --- |
| `model.js` | Game data and rules (pure state functions, save/load) |
| `world.js` | Isometric overview renderer, movement, stations |
| `fp.js` | First-person 3D renderer for the Foundry and districts |
| `town.js` | Oakwood, the delivery depot and vans, town traffic, traffic lights and street details |
| `map.js` | The live district map |
| `district.js` | District data, blueprints, relics, the Easter egg list, boss duel rules |
| `weather.js` | Weather: rain and snow particles, settled snow, wet streets, overcast skies, fog |
| `holiday.js` | Seasonal decorations: street lights, the park tree, wreaths |
| `snowball.js` | Snowball throwing, hits and throw-backs, snowmen |
| `fireworks.js` | Fireworks shows: shells, trails and burst patterns |
| `cinema.js` | Cutscene directors, camera spice, gags and the random “Meanwhile…” scenes |
| `skyport.js` | Skyport rules: products, the research tree, Launch Day |
| `skyport3d.js` | The Skyport in 3D: hangar, lab, launch control, drones and the rocket launch |
| `dome.js` | Pontiac Dome rules: products, the Woogz Store, Game Day schedule, the Halftime Show |
| `dome3d.js` | The Pontiac Dome in 3D: stadium, store with live shelves, crowds, halftime stage |
| `south.js` | Woodward Avenue: the boulevard, storefronts and its traffic |
| `models.js` | Shared procedural model kit: trees, people, cars, vans and the box truck, street furniture, skyline towers, shopfronts, market stalls, garage and harbour props, boats, the dog, the crowd and Skyport craft |
| `bosses3d.js` | The three bosses in 3D: models, movement, attacks and hit effects |
| `eggs.js` | Easter egg objects in 3D, their animations, secret codes and rewards |
| `ui.css` | The interface design layer: glass HUD, panels, buttons, toasts, dialogs, phone layouts |
| `main.js` | UI panels, actions, tune mini-game, map, boss duel, game loop |
| `art.js` | Procedural product/item icons |
| `audio.js` | Web Audio: recorded sound effects, boss theme, procedural music, reverb and a master compressor |
| `icons.js` | UI icon set (Lucide); swaps emoji glyphs in the interface for crisp line icons |
| `sounds/` | CC0 sound effects and music, with credits and licences |
| `fonts/` | Inter and Outfit variable fonts (SIL OFL) |
| `vendor/` | three.js and its post-processing passes (MIT) |
