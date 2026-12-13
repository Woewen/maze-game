# Lantern Keeper

[![make.fun · best-maze-game-20261212-1200](https://make.fun/badge/best-maze-game-20261212-1200.svg)](https://make.fun/bounty/best-maze-game-20261212-1200?utm_source=github&utm_medium=readme&utm_campaign=best-maze-game-20261212-1200)
[![rank](https://make.fun/badge/best-maze-game-20261212-1200/Woewen/maze-game/rank.svg)](https://make.fun/bounty/best-maze-game-20261212-1200/leaderboard?utm_source=github&utm_medium=readme&utm_campaign=best-maze-game-20261212-1200)
[![reward](https://make.fun/badge/best-maze-game-20261212-1200/Woewen/maze-game/reward.svg)](https://make.fun/bounty/best-maze-game-20261212-1200?utm_source=github&utm_medium=readme&utm_campaign=best-maze-game-20261212-1200)

An original maze game for the make.fun "Make the best maze game" bounty.
You carry a lantern through a hedge maze at dusk: find the brass key,
then reach the glowing golden **EXIT** gate before your lantern oil
runs out.

The whole maze is always in view, dimmed beyond your lantern's warm
pool of light. Fireflies refill the oil, shadow wisps drink it, and
the map in the corner fills in amber as you explore — every run is
timed, step-counted and graded S/A/B/C against par.

## How to play

| Key | Action |
| --- | --- |
| WASD / Arrow keys | Walk |
| Mouse click on a corridor | Pathfind and walk there |
| P / Esc | Pause |
| R | Restart the garden |
| M | Mute |
| 1 / 2 / 3, Enter | Pick a garden on the title screen |

## The gardens

Three seeded, procedurally carved hedge mazes with braided loops, so a
wrong turn costs oil rather than the run:

1. **First Dusk** — 21×15, one shadow wisp, par 1:20
2. **Hedge Rows** — 27×19, two wisps, par 1:55
3. **The Long Dark** — 33×23, three faster wisps, par 2:35

Each garden hides one brass key off the direct route, three optional
stars in far dead ends, and fireflies scattered through the corridors.
Best times are kept per garden.

## Build

No build step — plain static files under `game/`, canvas 2D, WebAudio
synthesised sound (no audio files, no network requests). Serve and open:

```sh
node serve.ts
# open http://127.0.0.1:8080/
```

## Screenshots

Four screenshots in `screenshots/` (mid-run, title, near the gate, the
win screen), staged by `game/src/shots.js` — which plays the run
forward along the true route — and captured from the running game.

## Structure

- `game/src/config.js` — tuning numbers, level definitions, palette
- `game/src/random.js` — seeded random (mulberry32)
- `game/src/maze.js` — maze carving, braided loops, route placement
- `game/src/world.js` — run rules: keeper, oil, wisps, win/lose
- `game/src/input.js` — keyboard + mouse
- `game/src/audio.js` — synthesised WebAudio effects and dusk pad
- `game/src/render.js` — lantern-lit maze, minimap, HUD, screens
- `game/src/shots.js` — screenshot staging by real play
- `game/src/main.js` — startup, fixed-step loop, screen flow
- `main.ts` — entry program: copies `game/` + `screenshots/` to
  `/output` and writes `dossier.json`
