# WoogzMadeit · Factory Tycoon

A browser tycoon game about running a 3D-print shop in Pontiac, Michigan. Walk the factory in first person
(or switch to the isometric overview), start print jobs, tune nozzles for bonuses, carry boxes to the shipping
belt, explore the Pike Street districts and take back the Signal Vault from Chief Pontiac.EXE.

No build step and no image or audio assets: the world, printers, product icons and sounds are drawn or
synthesized in code. The 3D view uses a bundled copy of three.js (MIT, `vendor/`).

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
- **Deliver**: ship instantly from the desk, or carry the box to the shipping belt for +10%.
- **Build**: Bambu A1 / X1C / X2D printers (each printer you own makes the next one pricier), bay upgrades
  (Lv 1–5, +20% speed per level), filament, production assistants (keep 4 bays busy each and re-run the last
  product), a shipping clerk (ships from the desk automatically), a supply contract (auto-buys bulk filament),
  the high-flow kit (1.35× speed) and the Foundry annex (+6 bays).
- **Career**: XP levels, factory ranks and 16 shift objectives with cash rewards.
- **Franchise**: once a shop earns $1,000,000, sell it for permanent brand stars (+15% on every payout each) and
  start shop #2 stronger. Districts, blueprints, Easter eggs, objectives and your catalog carry over.
- **Away report**: printers, assistants and the clerk keep working while the tab is closed (up to 8 hours), and
  the game shows what they earned when you come back.
- **Districts**: the Foundry, Maker Row, Motor Works and the Signal Vault along Pike Street, with neighbours,
  passing cars and a day/night cycle (one full day every 8 minutes). A district map lets you fast-travel.
- **Blueprints**: scan the counters at Maker Row and Motor Works to unlock jersey tags, stadium lightboxes, NFC pit passes and race car kits.
- **Boss**: echo Chief Pontiac.EXE's relay patterns (3 phases, 3 mistakes) to unlock reactor core lamps.
- **Easter eggs**: four hidden objects, with clues in the field journal and bearings from the field scanner. Find all four to unlock collector figures.
- **Graphics**: physically based lighting, soft shadows, bloom, sky with sun, moon and stars, and lit windows at
  night. Quality is automatic (it steps down on slow devices) or can be set in Settings.
- **Sound**: synthesized effects and a procedural lo-fi soundtrack that shifts to a darker mix at night.
- Progress auto-saves to localStorage.

Controls: drag to look, `WASD` to walk (`Shift` runs, arrows turn), tap a station or press `E` to use it, `M` map,
`Q` scan, `G` follow the guide, `V` switch between first person and overview, `1`–`4` tabs, `Space` to lock a tune, `1`–`3` relays in the boss duel.
Touch devices get an on-screen joystick.

## Files

| File | Purpose |
| --- | --- |
| `model.js` | Game data and rules (pure state functions, save/load) |
| `world.js` | Isometric overview renderer, movement, stations |
| `fp.js` | First-person 3D renderer for the Foundry and districts |
| `district.js` | District data, blueprints, Easter eggs, boss duel rules |
| `main.js` | UI panels, actions, tune mini-game, map, boss duel, game loop |
| `art.js` | Procedural product/item icons |
| `audio.js` | Web Audio sound effects and procedural music |
| `vendor/` | three.js and its post-processing passes (MIT) |
