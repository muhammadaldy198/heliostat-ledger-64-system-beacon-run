# HELIOSTAT LEDGER — 64-System Beacon Run

![make.fun](https://make.fun/badge/best-space-exploration-game-20261204-1200.svg)
![rank](https://make.fun/badge/best-space-exploration-game-20261204-1200/muhammadaldy198/heliostat-ledger-64-system-beacon-run/rank.svg)
![reward](https://make.fun/badge/best-space-exploration-game-20261204-1200/muhammadaldy198/heliostat-ledger-64-system-beacon-run/reward.svg)

A complete space exploration game in plain static files — no build step, no
network. Open `game/index.html` in a desktop browser and play offline.

Twelve beacons have gone dark across **64 systems in 12 sectors**. You have
**90 days**, one brass-and-ink starship, and a ledger that must balance:
light all 12 beacons before day 90, or the ledger closes.

## The expedition, in numbers

Everything below is generated procedurally from the seed at load:

- **64 systems** across **12 sectors** — deeper sectors pay richer rewards
- **256 worlds** (4 per system), each with **4 landing sites — 1,024 sites**
- **160 discovery kinds**, and every one bends the next move: fuel caches,
  tailwind charts, beacon bearings, hull salvage, calm lanes, shortcuts
- **48 contracts** on the dock board, **36 refits** (9 lines × 4 tiers)
- **12 dark beacons**, **90 days**, fuel / hull / credits / samples / data

## How to play

- **Star chart** — click a star to plot a route priced in fuel and days.
  `J` jump, `F` fly the current system, `D` dock, `B` beacon compass.
- **Flight** — `WASD` thrust and drift with real momentum; the star's
  gravity pulls, solar wind pushes, asteroids bite. `Space` (or click)
  fires a scan pulse that reveals landing sites. `L` lands on the ringed
  world, `C` returns to the chart.
- **Surface** — `WASD` drives the rover over craters to glowing sites;
  `E` collects a discovery or boards the lander.
- **Dock** — click to accept contracts, buy refits, refuel and repair.

Win by lighting all 12 beacons. Lose to a broken hull, dry tanks between
stars, or day 90. `R` starts a new expedition after the end.

## Source layout

- `game/index.html` + `game/styles.css` — the page and its brass frame
- `game/src/config.js` — title, counts, palette, catalogues
- `game/src/random.js` — seeded randomness and name forging
- `game/src/world.js` — procedural generation of systems/worlds/sites/
  discoveries/contracts/refits, and route economics
- `game/src/input.js` — keyboard and mouse
- `game/src/render.js` — chart, flight, surface and dock screens
- `game/src/shots.js` — deterministic screenshot poses
  (`?shot=chart|flight|surface|dock&seed=2245`)
- `game/src/main.js` — game state, flight physics, discoveries, win/lose
- `main.ts` + `vendor/makefun-game.ts` — the make.fun hand-in program
- `screenshots/` — four real renders: chart, flight, surface, dock

Run `mkdir -p out && MAKEFUN_OUTPUT_DIR=out node main.ts` to build the
dossier exactly as the grader does.
