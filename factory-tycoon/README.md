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

- **Orders**: 7 contracts (keychains → regional wholesale), unlocked by factory level. Express orders pay +30% if shipped within 12 s of finishing.
- **Tune**: lock the moving marker in the green band. Perfect = +20% pay and half the remaining time; good = +10% and 32% faster.
- **Deliver**: ship instantly from the desk, or carry the box to the shipping belt for +10%.
- **Build**: Bambu A1 / X1C / X2D printers, filament, production assistants (auto-start the queue), high-flow kit (1.5× speed), Foundry annex (+6 bays).
- **Career**: XP levels, factory ranks and 13 shift objectives with cash rewards.
- **Districts**: the Foundry, Maker Row, Motor Works and the Signal Vault along Pike Street. A district map lets you fast-travel.
- **Blueprints**: scan the counters at Maker Row and Motor Works to unlock jersey tags, stadium lightboxes, NFC pit passes and race car kits.
- **Boss**: echo Chief Pontiac.EXE's relay patterns (3 phases, 3 mistakes) to unlock reactor core lamps.
- **Easter eggs**: four hidden objects, with clues in the field journal and bearings from the field scanner. Find all four to unlock collector figures.
- Progress auto-saves to localStorage; prints keep running in real time while the tab is closed.

Controls: drag to look, `WASD` to walk (`Shift` runs, arrows turn), tap a station or press `E` to use it, `M` map,
`Q` scan, `V` switch between first person and overview, `1`–`4` tabs, `Space` to lock a tune, `1`–`3` relays in the boss duel.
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
| `audio.js` | Web Audio sound effects |
