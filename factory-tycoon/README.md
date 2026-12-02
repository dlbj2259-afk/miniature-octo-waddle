# WoogzMadeit · Factory Tycoon

A browser tycoon game about running a 3D-print shop in Pontiac, Michigan. Walk the isometric factory floor,
start print jobs, tune nozzles for bonuses, carry boxes to the shipping belt, and grow from one Bambu A1
to a 12-bay production hub.

No build step and no assets: everything (factory, printers, product icons, sounds) is drawn or synthesized in code.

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
- **Career**: XP levels, factory ranks and 8 shift objectives with cash rewards.
- Progress auto-saves to localStorage; prints keep running in real time while the tab is closed.

Controls: tap or click to walk or use a station, `WASD`/arrows to move, `E` to use, `1`–`4` to switch tabs, `Z` to zoom, `Space` to lock a tune.

## Files

| File | Purpose |
| --- | --- |
| `model.js` | Game data and rules (pure state functions, save/load) |
| `world.js` | Isometric canvas renderer, movement, stations |
| `main.js` | UI panels, actions, tune mini-game, game loop |
| `art.js` | Procedural product/item icons |
| `audio.js` | Web Audio sound effects |
