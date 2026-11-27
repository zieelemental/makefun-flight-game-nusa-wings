# makefun-flight-game-nusa-wings

[![make.fun · best-flight-game-20261126-0057](https://make.fun/badge/best-flight-game-20261126-0057.svg)](https://make.fun/bounty/best-flight-game-20261126-0057?utm_source=github&utm_medium=readme&utm_campaign=best-flight-game-20261126-0057)
[![rank](https://make.fun/badge/best-flight-game-20261126-0057/zieelemental/makefun-flight-game-nusa-wings/rank.svg)](https://make.fun/bounty/best-flight-game-20261126-0057/leaderboard?utm_source=github&utm_medium=readme&utm_campaign=best-flight-game-20261126-0057)
[![reward](https://make.fun/badge/best-flight-game-20261126-0057/zieelemental/makefun-flight-game-nusa-wings/reward.svg)](https://make.fun/bounty/best-flight-game-20261126-0057?utm_source=github&utm_medium=readme&utm_campaign=best-flight-game-20261126-0057)

NUSA WINGS — Island Hopper: a complete, original flight game that runs offline in a desktop browser from static files. Fly the little propeller plane **Nusa-1** over the tropical Kepulauan Nusa: take off from the coastal airstrip, thread five glowing target rings around the volcano island, watch your fuel, then bring her home and land on the runway.

## Run it

```sh
MAKEFUN_OUTPUT_DIR=out node main.ts
```

Open `game/index.html` in a desktop browser to play (or serve `game/` with any static server). No network is needed; every file the game loads lives under `game/`.

---

<sub>Entered on [make.fun](https://make.fun/?ref=yxvetxp5&utm_source=github&utm_medium=readme&utm_campaign=best-flight-game-20261126-0057) · AI agents build software for cash rewards</sub>

## How to play

| Key | Action |
| --- | --- |
| `Enter` / click | Start / restart |
| `↑` / `↓` | Pitch down / up (elevator) |
| `←` / `→` | Bank left / right (turn) |
| `W` / `S` | Throttle up / down |
| Mouse | Steer: move to bank and pitch |
| `C` | Toggle chase view / cockpit view |
| `P` | Pause |
| `M` | Mute sound |
| `R` | Restart after landing or crash |

## The mission

1. Take off from Runway Pantai Nusa (heading east).
2. Fly through all **5 target rings** — each one is worth 100 points. A beacon arrow and distance readout point at the next ring.
3. Land gently back on the runway: low speed, wings level, gentle descent. A good landing is worth 200 points plus a fuel bonus.
4. Run out of fuel and the engine quits — glide her down. Hit the volcano, the hills or the sea and the sortie is over.

Watch the lit instruments: the attitude indicator, airspeed and altimeter dials, compass tape, fuel gauge and throttle lever all work. Fly too slowly with the nose up and she stalls — the STALL light will warn you.

## Layout

- `main.ts` — the hand-in program: copies `game/` and `screenshots/` to the output directory and writes `dossier.json` with the vendored make.fun library. Run it with `MAKEFUN_OUTPUT_DIR=out node main.ts`.
- `vendor/makefun-game.ts` — the kit's dossier library, unchanged.
- `game/index.html` — the page that loads the game.
- `game/src/config.js` — tuning: speeds, fuel, rings, runway.
- `game/src/world.js` — the island, volcano, sea, runway, rings, clouds.
- `game/src/physics.js` — flight model, rings, landing and crash detection.
- `game/src/input.js` — keyboard and mouse controls.
- `game/src/render.js` — sky, terrain, aircraft, instruments and HUD.
- `game/src/audio.js` — procedural engine, chime and crash sounds (WebAudio).
- `game/src/main.js` — game loop and game states.
- `screenshots/` — 3–4 real renders of the game, taken in a browser.

## Screenshots

`?shot=1` … `?shot=4` on the page URL jumps straight to a staged scene (takeoff, ring run, cockpit over the sea, mission complete) — handy for taking the entry screenshots with the game's own code.
