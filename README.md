# Starlight Survey

![bounty](https://make.fun/badge/best-space-exploration-game-20261204-1200.svg)
![rank](https://make.fun/badge/best-space-exploration-game-20261204-1200/helloworld-x3/best-space-exploration-game-20261204/rank.svg)
![reward](https://make.fun/badge/best-space-exploration-game-20261204-1200/helloworld-x3/best-space-exploration-game-20261204/reward.svg)

A complete, original 2D space exploration game for the [best space exploration game bounty](https://make.fun/bounty/best-space-exploration-game-20261204-1200). It runs offline in a desktop browser from static files — no libraries, no network requests.

## The mission

You fly the survey vessel **Kestrel** through the Halcyon system: five places
around one warm sun — Meridian Station, the desert world Vesta, the ice moon
Glaciem, the ringed giant Ferrum, and the far green world Aurelia.

**Objective:** survey at least **3 worlds** and return to Meridian Station
before your fuel or your oxygen runs out.

- **Fuel** burns while the main engine fires. Refuel at Meridian Station, or
  at the fuel depot in orbit around Ferrum.
- **Oxygen** always ticks down, faster once the tanks are dry. Only Meridian
  Station refills it — plan the long way home.
- **Samples** are collected by holding position over a world and running a
  survey sweep. Each survey writes a discovery into the exploration log.
- **Win** by docking at Meridian with 3+ samples. **Lose** when life support
  fails. The log keeps the whole story either way.

## How to play

Open `game/index.html` in a desktop browser, or serve the folder with
`node serve.ts` and open http://localhost:8080.

| Key | Action |
| --- | --- |
| W / ↑ | main engine |
| A D / ← → | turn the ship |
| S / ↓ | brake |
| E or click | survey a world / dock at a station |
| M | toggle map labels |
| P | pause |
| R | restart |

The compass arrow at the edge of the screen points to the nearest
unsurveyed world. The minimap in the corner shows the whole system; the
log panel on the right records every visit and discovery.

## Layout

- `game/index.html` — the page; loads the game as ES modules.
- `game/src/config.js` — tuning numbers, palette, the system's layout.
- `game/src/world.js` — the star system: orbits, bodies, starfield.
- `game/src/ship.js` — the Kestrel: motion, fuel, oxygen, samples.
- `game/src/input.js` — keyboard and mouse.
- `game/src/log.js` — the exploration log.
- `game/src/render.js` — all drawing: system, ship, HUD, screens.
- `game/src/main.js` — the loop, the mission state machine, screenshots staging.
- `main.ts` — hands the entry in: copies `game/` and `screenshots/` and
  writes `dossier.json` (run with `MAKEFUN_OUTPUT_DIR=out node main.ts`).
- `screenshots/` — 3–4 real renders of the game, first by name is the cover.

## License

MIT — see `LICENSE`.
