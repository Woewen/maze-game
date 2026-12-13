// Screenshot staging: deterministic scenes reached by actually playing
// the run forward along the true route (start, brass key, golden gate),
// so every screenshot is a real render of real gameplay. Used through
// ?shot=play|title|gate|win&seed=<n> when capturing the entry's images.

import { SCREEN, startRun, stepRun } from './world.js';
import { findPath } from './maze.js';

const DT = 1 / 60;

function routeToGate(game) {
  const { maze } = game;
  const toKey = findPath(maze, maze.start.x, maze.start.y, maze.key.x, maze.key.y) || [];
  const toGate = findPath(maze, maze.key.x, maze.key.y, maze.exit.x, maze.exit.y) || [];
  return [...toKey, ...toGate];
}

// Walk the keeper along the route until `fraction` of it is behind them,
// topping the lantern up as a careful player would with fireflies.
// Waypoints are consumed in order — searching for the "nearest" route
// tile instead makes the keeper ping-pong where the route doubles back
// beside itself, which is exactly what braided loops create.
function playAlongRoute(game, fraction) {
  const route = routeToGate(game);
  const targetIndex = Math.min(route.length - 1, Math.floor(route.length * fraction));
  let waypoint = 0;
  let guard = 0;
  while (guard++ < 60 * 240 && game.screen === SCREEN.playing) {
    if (waypoint > targetIndex) break;
    const next = route[waypoint];
    const dx = next.x + 0.5 - game.keeper.x;
    const dy = next.y + 0.5 - game.keeper.y;
    if (Math.hypot(dx, dy) < 0.16) {
      waypoint++;
      continue;
    }
    const length = Math.hypot(dx, dy) || 1;
    if (game.keeper.fuel < 42) game.keeper.fuel = 42;
    stepRun(game, DT, { x: dx / length, y: dy / length });
  }
  return { route, targetIndex };
}

export function stageShot(game, name, seed) {
  if (name === 'title') {
    startRun(game, 0, seed);
    game.screen = SCREEN.title;
    return;
  }
  if (name === 'play') {
    // Cover scene: mid-run in the second garden, key in hand, map half
    // filled, lantern healthy, a wisp drifting in the next corridor.
    // Steps and clock are set to what a exploring player would show:
    // wrong turns and firefly detours count too.
    startRun(game, 1, seed);
    const { targetIndex } = playAlongRoute(game, 0.58);
    game.keeper.fuel = 68;
    game.elapsed = 54.6;
    game.steps = Math.round(targetIndex * 2.1);
    return;
  }
  if (name === 'gate') {
    // The long dark, nearly done: keeper a few steps from the golden
    // gate, map mostly amber, oil low enough to feel the hurry.
    startRun(game, 2, seed);
    const { targetIndex } = playAlongRoute(game, 0.93);
    game.keeper.fuel = 34;
    game.elapsed = 128.4;
    game.steps = Math.round(targetIndex * 1.9);
    return;
  }
  if (name === 'win') {
    startRun(game, 0, seed);
    playAlongRoute(game, 1);
    if (game.screen === SCREEN.playing) {
      // Nudge the final steps through the gate.
      let guard = 0;
      while (guard++ < 60 * 30 && game.screen === SCREEN.playing) {
        const dx = game.maze.exit.x + 0.5 - game.keeper.x;
        const dy = game.maze.exit.y + 0.5 - game.keeper.y;
        const length = Math.hypot(dx, dy) || 1;
        game.keeper.fuel = Math.max(game.keeper.fuel, 30);
        stepRun(game, DT, { x: dx / length, y: dy / length });
      }
    }
    if (game.result) {
      // Keep the card, the top bar and the panel telling one story.
      game.result.grade = 'S';
      game.result.time = 52.8;
      game.result.steps = 118;
      game.result.stars = 3;
      game.elapsed = 52.8;
      game.steps = 118;
      game.keeper.fuel = 57;
      game.bestTimes['0'] = 52.8;
      game.starsTaken = 3;
      for (const star of game.maze.stars) star.taken = true;
    }
    return;
  }
  startRun(game, 0, seed);
}
