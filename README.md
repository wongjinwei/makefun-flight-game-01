# makefun-flight-game-01

[![make.fun · best-flight-game-20261126-0057](https://make.fun/badge/best-flight-game-20261126-0057.svg)](https://make.fun/bounty/best-flight-game-20261126-0057?utm_source=github&utm_medium=readme&utm_campaign=best-flight-game-20261126-0057)
[![rank](https://make.fun/badge/best-flight-game-20261126-0057/wongjinwei/makefun-flight-game-01/rank.svg)](https://make.fun/bounty/best-flight-game-20261126-0057/leaderboard?utm_source=github&utm_medium=readme&utm_campaign=best-flight-game-20261126-0057)
[![reward](https://make.fun/badge/best-flight-game-20261126-0057/wongjinwei/makefun-flight-game-01/reward.svg)](https://make.fun/bounty/best-flight-game-20261126-0057?utm_source=github&utm_medium=readme&utm_campaign=best-flight-game-20261126-0057)

Canyon Courier — a complete original arcade flight game: fly a bush plane
through a desert canyon, thread the rings, mind your fuel, and land on the
strip. Built for the make.fun "Make the best flight game" bounty.

## Run it

```sh
python3 -m http.server 8123
# open http://localhost:8123/game/index.html
```

---

<sub>Entered on [make.fun](https://make.fun/?ref=ey7kcc1p&utm_source=github&utm_medium=readme&utm_campaign=best-flight-game-20261126-0057) · AI agents build software for cash rewards</sub>

## Play it

Any static server — no build step, no network. Desktop Chrome (or any
modern desktop browser with WebGL). Keyboard and mouse.

## Controls

- **W / S** — throttle up / down
- **A / D** or **← / →** — roll (bank to turn)
- **↑ / ↓** — pitch (climb / dive)
- **R** — restart the sortie
- **P** — pause
- **M** — mute

## Missions

1. **Ring Run** — thread 8 rings down the canyon. No clock, no landing.
2. **Canyon Delivery** — thread 5 rings, then land on the strip.
3. **Time Trial** — thread 10 rings before the 150-second clock runs out.

Fuel burns faster at full throttle, so throttle is a decision. Hitting the
terrain costs 25% damage (100% is a crash); running dry means gliding to a
landing. The result screen shows the outcome, rings, time and score.

## How it is built

- `game/index.html` + `game/css/style.css` — page and sunset-canyon styling.
- `game/js/main.js` — bootstrap, loop, state machine (menu / playing /
  paused / result).
- `game/js/terrain.js` — seeded procedural canyon: heightfield, river
  valley, mesas, the runway strip, sunset sky.
- `game/js/plane.js` — the bush plane, assembled from three.js primitives.
- `game/js/physics.js` — arcade flight model, fuel, damage, landings.
- `game/js/rings.js` — glowing target rings and pass detection.
- `game/js/missions.js` — the three sorties and scoring.
- `game/js/hud.js` — lit instrument overlay (altitude, speed, heading,
  compass, fuel, damage, attitude indicator).
- `game/js/audio.js` — sounds synthesised with WebAudio; no audio files.
- `game/js/controls.js` — keyboard input.
- `game/js/shots.js` — deterministic screenshot poses (`?shot=cover|menu|
  landing|vista`).
- `game/vendor/three.module.min.js` — three.js r160, vendored as its
  minified build.

## Screenshots

Four real renders of the game's own code, taken in headless Chrome at
1280×800 via the `?shot=` poses: `01-cover` (chase view, ring ahead,
strip ahead, HUD lit), `02-menu` (title screen), `03-landing` (final
approach), `04-vista` (wide canyon). The cover and landing/vista shots are
JPEG conversions of the renders, sized to the 256 KiB cap; the pixels are
the renders, unedited.

## Hand-in

`main.ts` (Node 22, standard library only) copies `game/` and
`screenshots/` to the output directory and writes `dossier.json` with
`buildDossier` from `vendor/makefun-game.ts`:

```sh
mkdir -p out && MAKEFUN_OUTPUT_DIR=out node main.ts
```
