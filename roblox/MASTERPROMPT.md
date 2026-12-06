# Master prompt: Woogz Foundry Tycoon (Roblox)

Copy everything below the line into your AI builder (Roblox Assistant, Claude, ChatGPT, Cursor…). It is written to be pasted in one go. If the tool has a length limit, paste it section by section in order and say "continue" between parts.

---

## 0. Your job

You are a senior Roblox engineer and game designer. Build **Woogz Foundry Tycoon**, a multiplayer 3D-printing factory tycoon, in **Luau** for Roblox Studio. This first version is the **core tycoon loop only**. Districts, bosses and the stadium come in later phases (section 12), so structure the code so they can plug in.

Rules for how you work:

1. **Output real, complete code.** No pseudo-code, no "TODO: implement", no "…rest stays the same". Every script you give must run as pasted.
2. **Say where every script goes.** For each file, give its full Studio path and type, e.g. `ServerScriptService/Server/Main.server.luau (Script)` or `ReplicatedStorage/Shared/Config.luau (ModuleScript)`. Also show a Rojo-compatible folder tree (`src/server`, `src/client`, `src/shared`) and a `default.project.json`, so the project can be synced with Rojo or pasted by hand.
3. **Server is the authority.** The client never decides cash, XP, stock, timers or payouts. The client sends *requests* through RemoteEvents/RemoteFunctions; the server validates everything (ownership, distance, cooldowns, affordability) and replies.
4. **Build the world with code.** Generate the map, plots, printers and props from Parts/MeshParts in a `WorldBuilder` module (no Toolbox models, no free models, no copyrighted assets). Use a consistent, original, toy-like low-poly look (section 9).
5. **Work in milestones** (section 11). Finish and explain one milestone, list how to test it in Studio, then continue.
6. Use modern APIs: `task.wait/spawn/delay`, `ProximityPrompt`, `TweenService`, `CollectionService`, `DataStoreService` with `UpdateAsync`, `Players.PlayerRemoving` and `game:BindToClose`. Use strict typing (`--!strict`) in shared modules where practical.
7. Keep it original. All product, brand and printer names in this prompt are made up for this game. Do not use real brand names, logos or characters.

---

## 1. The game in one paragraph

You run a 3D-print shop in **Pontiac, Michigan**. Each player claims an empty **Foundry plot** on a shared street. You buy 3D printers, take print contracts from local customers, load filament, start prints, pick up the finished boxes, and carry them to your shipping belt (or ship from the desk) for cash and XP. Cash buys more and faster printers, upgrades and automation staff; XP raises your **Factory Level**, which unlocks bigger contracts. Neighbours (NPCs) walk the street, chat and give tips. Progress saves.

Target feel: cosy, satisfying, readable. Number pops, coin bursts, little printer animations, a clear "Next step" guide so new players are never lost.

---

## 2. World layout (multiplayer plots)

- One server holds up to **6 players**. The map is a short city block called **Pike Street**: a 2-lane road running east–west, sidewalks, street lamps, trees, benches, and a small **plaza with a fountain** in the middle (spawn point).
- **6 Foundry plots**: 3 on the north side of the street and 3 on the south side, each about **48 × 40 studs** of empty concrete pad with a low wall and an open gate facing the street.
- Each plot has, on the pad:
  - A **claim sign** at the gate ("Claim this Foundry"). Touch or prompt to claim. One plot per player. On leave, the plot resets and becomes free again.
  - **12 printer bay pads** in a 4 × 3 grid (glowing outline when buyable). The first bay comes with a free starter printer.
  - A **Dispatch desk** (ship boxes remotely, see contracts).
  - A **Filament rack** (buy filament).
  - A **Shipping belt** (drop a carried box here for a hand-delivery bonus). Animated conveyor.
  - A **Build board** (buy printers, upgrades, staff).
  - A floating **owner name sign** and a plot colour (the owner picks one of 6 colours on claim; it tints trims and signs).
- Street dressing generated in code: lamp posts that switch on at night, benches, bins, hydrants, string lights, simple storefronts across the end of the street (non-enterable), parked cars.
- A **day/night cycle**: one full day = 8 real minutes (`Lighting.ClockTime`). Lamps and window materials glow at night.

---

## 3. Core loop (exact rules)

### 3.1 Printers

| Id | Display name | Base cost | Speed |
|---|---|---|---|
| `sprout` | Sprout S1 (open frame) | $900 | 1.0× |
| `vector` | Vector V2 (enclosed) | $2,600 | 1.6× |
| `titan` | Titan T3 (flagship) | $6,500 | 2.2× |

- **Price scaling**: each new printer costs `baseCost × 1.55^(printersOwned − 1)`, rounded to the nearest $10. The free starter printer counts as owned.
- **Upgrades per printer**: level 1 → 5. Each level adds +20% speed (`speed × (1 + 0.2 × (lvl − 1))`). Upgrade cost: `baseCost × 0.75 × 2.6^(lvl − 1)`, rounded to $10.
- Printing time: `ceil(contract.time / (printer.speed × levelSpeed × globalBoost))` seconds.
- While printing, the print head moves, the bed moves, a part grows on the bed layer by layer (scale a coloured Part from 0 to full height), and a status light is green. When done: the light turns orange, a cardboard box bobs and spins over the bed, and a "Ready!" BillboardGui appears.
- A ready box blocks the bay until it is collected.

### 3.2 Filament

| Id | Name | Colour | Spool (1,000 g) | Bulk box (5,000 g) |
|---|---|---|---|---|
| `pla` | PLA | orange `#ff9b54` | $40 | $180 |
| `petg` | PETG | teal `#5be0c6` | $70 | $320 |
| `tpu` | TPU | purple `#bc9cfc` | $90 | $400 |
| `silk` | Silk | gold `#ffd166` | $120 | $540 |

- New players start with **2,500 g PLA**, **$900 cash**, 1 Sprout printer.
- Starting a print consumes the contract's grams immediately. If there isn't enough, the job is **queued** and starts automatically when stock arrives and a bay is free.
- Show filament stock per type in the HUD; turn the chip red under 300 g. Toast "Out of PLA: bays are stalled" once when a queued job can't start.

### 3.3 Contracts (products)

Pay is per job. `time` is seconds on a 1.0× printer. `lvl` is the Factory Level needed.

| Key | Product | Client | Pay | Grams | Time | Lvl | Filament |
|---|---|---|---|---|---|---|---|
| keys | Custom keychains (20 pcs) | Pontiac Art Crawl | $70 | 120 | 10 | 1 | PLA |
| sign | Vintage LED sign | Downtown coffee shop | $120 | 220 | 18 | 1 | PLA |
| mold | Silicone moulds (2) | Soap studio | $90 | 160 | 14 | 1 | PLA |
| nfc | NFC keychains (30) | Transport museum | $180 | 210 | 22 | 2 | PLA |
| tags | Flexible bag tags (40) | Pontiac High | $260 | 240 | 26 | 3 | TPU |
| lamp | Silk moon lamp | Gift shop | $420 | 380 | 34 | 4 | Silk |
| city | City keychain contract (300) | City of Pontiac | $1,050 | 1,800 | 62 | 3 | PLA |
| light | Outdoor lightbox | Maker Row market | $900 | 900 | 48 | 5 | PETG |
| office | Corporate signage (10) | County offices | $1,650 | 2,300 | 78 | 5 | PETG |
| trophy | Silk trophy | Panthers athletics | $1,400 | 1,100 | 70 | 7 | Silk |
| wholesale | Regional wholesale (500) | Southeast Michigan retailers | $2,800 | 4,200 | 105 | 8 | PLA |

- **Order board** (on the Dispatch desk UI and the bay UI): shows every unlocked contract with pay, grams, time, filament. A featured carousel picks a sensible default for the next bay.
- Max active orders = `4 + printersOwned` (queued + printing + ready).
- **Express option** on any job: pays +30% if shipped within 12 s of finishing; shown as a countdown on the box.
- **Hot orders**: every 25–60 s a random unlocked contract appears in a "🔥 Hot" slot for 45 s paying ×1.5 or ×2. Accepting removes it.

### 3.4 Tune minigame (optional skill bonus)

While a job prints, the player can **Tune** it once (prompt on the bay). A ScreenGui shows a bar with a moving marker and a green band (bright centre = perfect). Press/tap to lock:
- **Perfect** (centre 30% of the green band): +20% pay and the remaining print time −40%.
- **Good** (rest of the green band): +10% pay, −20% time.
- **Miss**: no bonus.
- **Combo**: consecutive perfect tunes build a combo (×2, ×3 …). Each combo step adds +5% pay on that job, capped at +40%. A miss resets it.

### 3.5 Collecting and shipping

- **Collect**: ProximityPrompt on a ready bay. The box becomes a carried model welded in front of the character (use a Tool or an attached Model; disable jumping while carrying is optional). One box at a time.
- **Ship by hand**: walk to your **shipping belt** and prompt "Ship box". Pays **+10%** hand bonus. The box rides the belt into a chute.
- **Ship from desk**: on the Dispatch desk, "Ship all ready boxes" pays base pay (no hand bonus). It's the convenient option.
- **Payout** = `round(base × (1 + tuneBonus + comboBonus) × hotMult × (express on time ? 1.3 : 1)) + handBonus`, where `base = contract.pay`.
- Each shipment gives XP = `round(pay / 6) + 5`, a coin-burst effect, a cash "+$X" pop, a sound, and increments "boxes shipped".

### 3.6 Levels and XP

- XP needed for level L: `xpFor(L) = 25 × L × (L − 1) × (L + 4) / 3`. Level = highest L with `xpFor(L) ≤ xp`.
- Level up: fanfare, banner "Factory Level 5!", list of newly unlocked contracts.
- Show level and an XP progress bar in the HUD.

### 3.7 Automation and upgrades (Build board)

| Upgrade | Cost | Effect |
|---|---|---|
| Production assistant | $1,500, then ×1.8 per extra (max 3) | An NPC worker in your Foundry. Each one keeps 4 bays busy: starts queued jobs and re-runs each bay's last product when it finishes (if affordable). |
| Shipping clerk | $4,000 | Ships ready boxes from the desk 4 s after they're ready. No hand bonus. |
| Supply contract | $2,500 | Auto-buys a bulk box of any filament type you use when stock drops below `1,500 + 350 × printersOwned` g. Maximum 2 boxes per type per minute. |
| High-flow kit | $40,000 | All new jobs print 1.35× faster. |

Assistants are visible NPC workers who walk to the bay they're starting and play a short "work" animation.

### 3.8 Missions (goal bar)

A top bar shows the next mission with progress and a "Claim" button when complete:

1. First shipment: ship 1 box ($50)
2. Double the output: own 2 printers ($200)
3. Hands-on: ship 3 boxes by hand ($150)
4. Dialled in: land a perfect tune ($200)
5. Busy floor: own 4 printers ($600)
6. Autopilot: hire an assistant, a clerk and a supply contract ($500)
7. Hot streak: ship 5 hot orders ($800)
8. In the zone: reach a ×5 tune combo ($800)
9. Full floor: own 12 printers ($5,000)
10. Level 10 ($3,000)

### 3.9 The "Next step" guide

A HUD chip always shows the single most useful next action, plus a 3D beam/arrow over the target (Beam from the player to the target Attachment, or a bouncing arrow BillboardGui). Priority order:

1. Out of filament → "Buy PLA at the filament rack"
2. A box is ready → "Collect the box at Bay 02"
3. Carrying a box → "Drop it on the shipping belt (+10%)"
4. An empty bay → "Start a print at Bay 03"
5. Mission complete → "Claim your reward"
6. Can afford a printer → "Buy a second printer"
7. Otherwise → "Tune a printer for a bonus"

---

## 4. Money balance (important)

The web version's late game got out of hand (income far above what anything costs). Keep this version balanced:

- Printer price growth 1.55× per printer, as above, and upgrade growth 2.6× per level.
- Assistant price ×1.8 each.
- Add **money sinks** that feel good: cosmetic plot decor (neon signs, floor colours, plants, trophies on a shelf: $500–$50,000), plot colour changes ($1,000), and the later-phase expansions.
- Target pacing for a new player: 2nd printer within about 3 minutes, level 5 within about 30 minutes, 12 printers within about 3–4 hours.
- Put every number in `Shared/Config.luau` so balance can be tweaked in one place. Write a small server-side simulation function `Balance.simulate(minutes)` that plays an optimal bot against the config and prints cash/level per 10 minutes to the Output window, so balance can be checked without playing.

---

## 5. NPCs (simple version for phase 1)

- 6 neighbours (blocky R15 rigs built from Parts or with `Players:CreateHumanoidModelFromDescription` using a plain HumanoidDescription with original colours). Names: Dana (runner, with a dog called Biscuit), Marcus (courier), Priya (art student), Theo (mechanic), Rosa (market vendor), Benny (kid).
- They walk between waypoints along Pike Street with `Humanoid:MoveTo` and `PathfindingService` (paths computed on the server, a few at a time). They pause, sit on benches, look at players who come close and wave.
- ProximityPrompt "Talk": a dialogue window with their name, a line of chat and buttons: **Chat** (+1 friendship, max once per 90 s per NPC), **Any tips?** (a random gameplay tip), **Bye**. Friendship shows as hearts (0–10). At 5 hearts each neighbour gives a one-time gift (cash, filament or XP). Store friendship per player.
- Speech bubbles via `TextChatService` bubble chat or BillboardGui.

---

## 6. UI (ScreenGuis, built in code or as described)

Style: dark navy glass panels (`#0c141e` at 15% transparency), rounded corners (UICorner 12), soft strokes, warm orange accent `#ffad5a`, green for money `#7cf0a6`. Font: `GothamBold`/`BuilderSans` style. Mobile-first: big touch targets, everything reachable with thumbs; use `UIScale` for small screens.

- **Top HUD**: Cash, Filament (per type on tap), Factory Level with XP bar. Animated number roll on change.
- **Next step chip** (top left) and **Mission bar** (top centre).
- **Bay panel** (opens from a bay prompt): printer name, level, speed, the current job with a progress bar and time left, buttons: Start print (with contract carousel), Tune, Collect, Upgrade (cost).
- **Dispatch desk panel**: tabs **Orders** (contracts, hot orders, express toggle), **Ready** (ship all), **Log** (last 10 shipments).
- **Build board panel**: tabs **Printers**, **Supplies**, **Upgrades**, **Decor**.
- **Toasts** (bottom centre, stacked, max 3) and a **level-up banner**.
- **Settings**: music volume, SFX volume, reduce motion.
- Keyboard: `E` interact (ProximityPrompt default), `G` follow the guide (auto-walk to the next target with `Humanoid:MoveTo` along a computed path), `1–4` open panels. Gamepad support via ProximityPrompt and `GuiService.SelectedObject`.

---

## 7. Saving (DataStores)

- One DataStore `WoogzFoundry_v1`, key `player_<UserId>`.
- Data shape:

```lua
{
  version = 1,
  cash = 900, xp = 0,
  fil = { pla = 2500, petg = 0, tpu = 0, silk = 0 },
  printers = { { id = "sprout", lvl = 1, last = "keys" } }, -- index = bay number
  orders = {},            -- active orders (queued/printing/ready), with absolute end times in os.time()
  staff = 0, clerk = false, supply = false, boost = false,
  combo = 0, bestCombo = 0,
  stats = { shipped = 0, handShips = 0, hotShipped = 0, perfectTunes = 0 },
  missionsClaimed = {}, friends = {}, gifts = {}, decor = {},
  plotColor = 1, lastSeen = 0,
}
```

- Load on join with retries (3 tries, backoff). If loading fails, kick with a friendly message rather than give a blank save.
- Save with `UpdateAsync` every 60 s while the player is in the game, on `PlayerRemoving`, and in `game:BindToClose` (save every player in parallel and wait for them all).
- **Session lock**: store `lockedBy = game.JobId` and `lockedAt` in the save; if another live server holds the lock (younger than 5 minutes), wait and retry, so two servers never overwrite each other.
- Migrate old versions in a `Migrate(data)` function.
- **Offline earnings**: on join, simulate what assistants and the clerk would have done while away (up to 8 hours) and show a "While you were away" window with cash, boxes and filament used.

---

## 8. Code architecture

```
src/
  shared/            (ReplicatedStorage/Shared)
    Config.luau          -- every number and table from sections 3–4
    Formulas.luau        -- pure functions: costs, payouts, xp, level, printTime
    Types.luau
    Remotes.luau         -- creates/fetches the RemoteEvents/Functions below
  server/            (ServerScriptService/Server)
    Main.server.luau     -- boots services in order
    PlotService.luau     -- claiming, releasing, plot ownership checks
    WorldBuilder.luau    -- builds the street, plots, bays, props from Parts
    PrinterService.luau  -- jobs, timers (Heartbeat with absolute times), queue, assistants
    EconomyService.luau  -- cash, purchases, payouts, missions, levels
    DataService.luau     -- DataStore load/save/session lock/migration/offline earnings
    NpcService.luau      -- neighbours, paths, dialogue, friendship
    GuideService.luau    -- computes each player's next step
    Balance.luau         -- simulation for tuning
  client/            (StarterPlayer/StarterPlayerScripts/Client)
    Main.client.luau
    Hud.luau, Panels.luau, Toasts.luau, TuneGame.luau, Dialogue.luau, Guide.luau, Effects.luau, Sounds.luau
```

**Remotes** (all in `ReplicatedStorage/Remotes`):

| Name | Type | Direction | Payload |
|---|---|---|---|
| `StateSync` | RemoteEvent | server → client | full player state on join, then diffs |
| `StartPrint` | RemoteFunction | client → server | bayIndex, contractKey, express |
| `TuneResult` | RemoteEvent | client → server | orderId, markerPos (0–1), server checks timing window |
| `Collect` | RemoteFunction | client → server | bayIndex |
| `ShipCarried` | RemoteFunction | client → server | (no args; server checks distance to own belt ≤ 12 studs) |
| `ShipAll` | RemoteFunction | client → server | — |
| `Buy` | RemoteFunction | client → server | itemKey, bayIndex? |
| `Upgrade` | RemoteFunction | client → server | bayIndex |
| `ClaimMission` | RemoteFunction | client → server | missionId |
| `ClaimPlot` | RemoteFunction | client → server | plotId, colour |
| `NpcTalk` | RemoteFunction | client → server | npcId, action ("chat", "tip") |
| `Toast` | RemoteEvent | server → client | text, style |

Security: rate-limit every remote per player (e.g. max 10 calls/s), validate types and ranges, check the player owns the plot and is within range of the object (ProximityPrompt `Triggered` on the server is preferred for physical actions), never trust client timestamps. Tune: the server records when the tune window opened and validates the marker against its own clock with a small latency allowance.

Performance: one Heartbeat loop updates all printing jobs using absolute end times (`workspace:GetServerTimeNow()`); clients animate printer parts locally from replicated attributes (`Attributes`: `JobKey`, `StartTime`, `EndTime`, `State`). Don't tween on the server.

---

## 9. Art direction

- Original toy-like low-poly look: smooth plastic and concrete materials (`SmoothPlastic`, `Concrete`, `Brick`, `Neon` for lights, `Glass` for windows), bevelled edges where cheap (wedges/cylinders), warm sunny lighting with `Future` lighting, soft shadows, light `Atmosphere`, `Bloom` and `ColorCorrection` (slight warm tint, +contrast).
- Printers built from parts: base frame, moving bed, moving gantry/head, a spool holder with a coloured spool cylinder that spins while printing, a status light (Neon), an enclosure of glass for the Vector and Titan.
- Boxes: kraft-brown cardboard with a tape stripe and a small logo decal made of parts (a "W").
- The Foundry: brick walls with pilasters, a stone plinth and wall lamps; a big sign "WOOGZ FOUNDRY" over the gate in the owner's colour.
- Particles: coin burst on shipping, sparkles on level-up, steam puffs from printers.
- Sounds: pick from Roblox's free audio library or upload your own; categories: click, buy, cash, level-up fanfare, printer hum loop, belt loop, ambient street, lo-fi music. Expose IDs in `Config.Sounds` so they can be swapped.

---

## 10. Polish checklist

- First 60 seconds: spawn at the plaza, an arrow points to a free plot, claim it, a short tutorial (5 steps via the guide chip): start a print → tune it → collect → carry to belt → buy a second printer.
- Every button press has a sound and a small scale "pop".
- Numbers use `$1,234` formatting; times use `1:05`.
- Works on phone, tablet, PC and console.
- No errors or warnings in the Output window during a 10-minute play session.

---

## 11. Milestones (do them in order)

1. **World and plots**: WorldBuilder street, 6 plots, claim/release, plot colours, spawn, day/night. *Test*: two players in a Studio "Local Server" test can each claim a different plot.
2. **Printing loop**: Config, Formulas, PrinterService, bay UI, start print, progress, collect, carry, ship by hand/desk, cash/XP, HUD. *Test*: start → collect → ship pays the right amount.
3. **Economy**: Build board, buying printers with scaling prices, upgrades, filament purchases, queueing, levels and unlocks, missions, hot orders, express.
4. **Saving**: DataService with session lock, autosave, BindToClose, offline earnings. *Test*: leave and rejoin keeps progress (enable Studio API access to DataStores).
5. **Automation and skill**: assistants (visible workers), clerk, supply contract, tune minigame and combo.
6. **NPCs and guide**: six neighbours, dialogue, friendship and gifts, the Next step guide with beam and G auto-walk.
7. **Polish**: effects, sounds, mobile layout, settings, balance simulation report.

After each milestone: list files changed, give complete code for each, and give a short "How to test in Studio" checklist.

---

## 12. Later phases (don't build yet, but leave hooks)

- **Districts** off Pike Street: Maker Row market (scan blueprints for new designs), Motor Works garage (drag-race reaction minigame), Signal Vault (rhythm boss "Chief Pontiac.EXE"), Harbour Row (Kraken boss), Oakwood neighbourhood (van deliveries to house doors with tips), the Pontiac Dome stadium (Game Days every 6 minutes, your own shop, halftime T-shirt cannon), the Skyport (research lab, rocket Launch Day).
- **Foundry annex and Loft**: +6 bays each, the Loft as a real second floor with stairs.
- **Neighbour favours**: NPCs request special prints that pay ×1.5 and must be hand-delivered to them.
- **Franchise / rebirth**: reset for permanent brand stars (+pay multiplier).
- **Social**: visit friends' Foundries, co-op big orders, leaderboards (OrderedDataStore) for shipped boxes and level.
- **Monetisation (optional, fair)**: cosmetic decor packs, a 2× speed gamepass that only affects your own printers, no pay-to-win trading.
