// The run itself: keeper, lantern oil, shadow wisps, pickups, the map
// filling in, and the win/lose judgement. Pure rules — rendering and
// sound listen to the events this module returns each step.

import { LEVELS, PLAYER } from './config.js';
import { generateMaze, isOpen, findPath, tileIndex } from './maze.js';
import { levelSeed, makeRng } from './random.js';

export const SCREEN = {
  title: 'title',
  playing: 'playing',
  paused: 'paused',
  won: 'won',
  lost: 'lost',
};

export function createGame() {
  return {
    screen: SCREEN.title,
    levelIndex: 0,
    runSeed: (Date.now() % 1000000000) >>> 0,
    maze: null,
    keeper: null,
    wisps: [],
    visited: null,
    visitedCount: 0,
    elapsed: 0,
    steps: 0,
    firefliesTaken: 0,
    starsTaken: 0,
    hasKey: false,
    gateWarnedAt: -10,
    clickPath: null,
    pathFlash: 0,
    result: null,
    bestTimes: loadBestTimes(),
    clock: 0,
  };
}

function loadBestTimes() {
  try {
    const raw = localStorage.getItem('lantern-keeper-best');
    if (raw) return JSON.parse(raw);
  } catch { /* storage may be unavailable; best times are a nicety */ }
  return {};
}

function saveBestTime(game) {
  const key = String(game.levelIndex);
  if (game.bestTimes[key] && game.bestTimes[key] <= game.elapsed) return false;
  game.bestTimes[key] = game.elapsed;
  try {
    localStorage.setItem('lantern-keeper-best', JSON.stringify(game.bestTimes));
  } catch { /* ignore */ }
  return true;
}

export function startRun(game, levelIndex, runSeed) {
  game.levelIndex = levelIndex;
  if (runSeed !== undefined) game.runSeed = runSeed >>> 0;
  const level = LEVELS[levelIndex];
  game.maze = generateMaze(level, levelSeed(game.runSeed, levelIndex));
  game.keeper = {
    x: game.maze.start.x + 0.5,
    y: game.maze.start.y + 0.5,
    tileX: game.maze.start.x,
    tileY: game.maze.start.y,
    facing: 1,
    fuel: PLAYER.startFuel,
    invulnerable: 0,
    walkPhase: 0,
    moving: false,
  };
  game.wisps = game.maze.wispDens.map((den, i) => ({
    x: den.x + 0.5,
    y: den.y + 0.5,
    tileX: den.x,
    tileY: den.y,
    targetX: den.x,
    targetY: den.y,
    dirX: 0,
    dirY: 0,
    phase: i * 1.7,
    rng: makeRng(levelSeed(game.runSeed, levelIndex) ^ (0x51ab + i * 977)),
  }));
  game.visited = new Uint8Array(game.maze.cols * game.maze.rows);
  game.visitedCount = 0;
  game.elapsed = 0;
  game.steps = 0;
  game.firefliesTaken = 0;
  game.starsTaken = 0;
  game.hasKey = false;
  game.gateWarnedAt = -10;
  game.clickPath = null;
  game.result = null;
  game.screen = SCREEN.playing;
  revealAroundKeeper(game);
}

export function exploredShare(game) {
  if (!game.maze) return 0;
  return game.visitedCount / game.maze.corridorCount;
}

function revealAroundKeeper(game) {
  const { maze, keeper } = game;
  const r = PLAYER.revealRadiusTiles;
  const x0 = Math.max(0, Math.floor(keeper.x - r));
  const x1 = Math.min(maze.cols - 1, Math.floor(keeper.x + r));
  const y0 = Math.max(0, Math.floor(keeper.y - r));
  const y1 = Math.min(maze.rows - 1, Math.floor(keeper.y + r));
  for (let y = y0; y <= y1; y++) {
    for (let x = x0; x <= x1; x++) {
      if (!isOpen(maze, x, y)) continue;
      const dx = x + 0.5 - keeper.x;
      const dy = y + 0.5 - keeper.y;
      if (dx * dx + dy * dy > r * r) continue;
      const i = tileIndex(maze, x, y);
      if (!game.visited[i]) {
        game.visited[i] = 1;
        game.visitedCount++;
      }
    }
  }
}

// Circle-against-tiles collision, resolved one axis at a time so the
// keeper slides along hedges instead of sticking to them.
function moveKeeper(game, dx, dy) {
  const { maze, keeper } = game;
  const r = PLAYER.radiusTiles;
  const blocked = (x, y) => {
    const x0 = Math.floor(x - r);
    const x1 = Math.floor(x + r);
    const y0 = Math.floor(y - r);
    const y1 = Math.floor(y + r);
    for (let ty = y0; ty <= y1; ty++) {
      for (let tx = x0; tx <= x1; tx++) {
        if (isOpen(maze, tx, ty)) continue;
        const nearX = Math.max(tx, Math.min(x, tx + 1));
        const nearY = Math.max(ty, Math.min(y, ty + 1));
        const ddx = x - nearX;
        const ddy = y - nearY;
        if (ddx * ddx + ddy * ddy < r * r) return true;
      }
    }
    return false;
  };
  if (!blocked(keeper.x + dx, keeper.y)) keeper.x += dx;
  if (!blocked(keeper.x, keeper.y + dy)) keeper.y += dy;
}

function steerKeeper(game, dt, walkVector, events) {
  const keeper = game.keeper;
  let vx = 0;
  let vy = 0;
  if (walkVector) {
    game.clickPath = null;
    vx = walkVector.x;
    vy = walkVector.y;
  } else if (game.clickPath && game.clickPath.length > 0) {
    const next = game.clickPath[0];
    const dx = next.x + 0.5 - keeper.x;
    const dy = next.y + 0.5 - keeper.y;
    const dist = Math.hypot(dx, dy);
    if (dist < 0.09) {
      game.clickPath.shift();
    } else {
      vx = dx / dist;
      vy = dy / dist;
    }
  }
  keeper.moving = vx !== 0 || vy !== 0;
  if (!keeper.moving) return;
  if (vx !== 0) keeper.facing = vx > 0 ? 1 : -1;
  const step = PLAYER.speedTilesPerSecond * dt;
  moveKeeper(game, vx * step, vy * step);
  keeper.walkPhase += dt * 9;
  const tileX = Math.floor(keeper.x);
  const tileY = Math.floor(keeper.y);
  if (tileX !== keeper.tileX || tileY !== keeper.tileY) {
    keeper.tileX = tileX;
    keeper.tileY = tileY;
    game.steps++;
    events.push('step');
  }
}

// Wisps drift corridor to corridor, preferring to keep their heading at
// junctions and only doubling back at dead ends — predictable enough to
// dodge, costly enough to respect.
function stepWisp(game, wisp, dt) {
  const level = LEVELS[game.levelIndex];
  const dx = wisp.targetX + 0.5 - wisp.x;
  const dy = wisp.targetY + 0.5 - wisp.y;
  const dist = Math.hypot(dx, dy);
  const step = level.wispSpeed * dt;
  if (dist <= step) {
    wisp.x = wisp.targetX + 0.5;
    wisp.y = wisp.targetY + 0.5;
    wisp.tileX = wisp.targetX;
    wisp.tileY = wisp.targetY;
    const options = [];
    for (const d of [{ x: 1, y: 0 }, { x: -1, y: 0 }, { x: 0, y: 1 }, { x: 0, y: -1 }]) {
      if (!isOpen(game.maze, wisp.tileX + d.x, wisp.tileY + d.y)) continue;
      const isBack = d.x === -wisp.dirX && d.y === -wisp.dirY;
      options.push({ d, weight: isBack ? 0.4 : (d.x === wisp.dirX && d.y === wisp.dirY ? 3 : 1.4) });
    }
    if (options.length === 0) return;
    let total = 0;
    for (const o of options) total += o.weight;
    let roll = wisp.rng() * total;
    let chosen = options[0].d;
    for (const o of options) {
      roll -= o.weight;
      if (roll <= 0) { chosen = o.d; break; }
    }
    wisp.dirX = chosen.x;
    wisp.dirY = chosen.y;
    wisp.targetX = wisp.tileX + chosen.x;
    wisp.targetY = wisp.tileY + chosen.y;
  } else {
    wisp.x += (dx / dist) * step;
    wisp.y += (dy / dist) * step;
  }
}

function collectPickups(game, events) {
  const { maze, keeper } = game;
  const near = (t) => Math.hypot(t.x + 0.5 - keeper.x, t.y + 0.5 - keeper.y) < 0.62;
  for (const firefly of maze.fireflies) {
    if (firefly.taken || !near(firefly)) continue;
    firefly.taken = true;
    game.firefliesTaken++;
    keeper.fuel = Math.min(PLAYER.maxFuel, keeper.fuel + PLAYER.fireflyFuel);
    events.push('firefly');
  }
  for (const star of maze.stars) {
    if (star.taken || !near(star)) continue;
    star.taken = true;
    game.starsTaken++;
    events.push('star');
  }
  if (!maze.key.taken && near(maze.key)) {
    maze.key.taken = true;
    game.hasKey = true;
    events.push('key');
  }
}

function judgeGateAndDark(game, events) {
  const { maze, keeper } = game;
  const atGate =
    Math.hypot(maze.exit.x + 0.5 - keeper.x, maze.exit.y + 0.5 - keeper.y) < 0.55;
  if (atGate && game.hasKey) {
    finishRun(game, true);
    events.push('win');
    return;
  }
  if (atGate && !game.hasKey && game.elapsed - game.gateWarnedAt > 2.5) {
    game.gateWarnedAt = game.elapsed;
    events.push('lockedGate');
  }
  if (keeper.fuel <= 0) {
    keeper.fuel = 0;
    finishRun(game, false);
    events.push('lose');
  }
}

export function gradeFor(game) {
  const level = LEVELS[game.levelIndex];
  const timeShare = game.elapsed / level.parSeconds;
  let points = 0;
  if (timeShare <= 0.75) points += 3;
  else if (timeShare <= 1) points += 2;
  else if (timeShare <= 1.4) points += 1;
  points += game.starsTaken;
  if (exploredShare(game) >= 0.6) points += 1;
  if (points >= 6) return 'S';
  if (points >= 5) return 'A';
  if (points >= 3) return 'B';
  return 'C';
}

function finishRun(game, won) {
  game.screen = won ? SCREEN.won : SCREEN.lost;
  game.result = {
    won,
    grade: won ? gradeFor(game) : null,
    time: game.elapsed,
    steps: game.steps,
    explored: exploredShare(game),
    stars: game.starsTaken,
    fireflies: game.firefliesTaken,
    newBest: won ? saveBestTime(game) : false,
  };
}

// Advance the live run by dt seconds; returns event names for sound.
export function stepRun(game, dt, walkVector) {
  const events = [];
  if (game.screen !== SCREEN.playing) return events;
  const level = LEVELS[game.levelIndex];
  game.elapsed += dt;
  const keeper = game.keeper;
  keeper.fuel -= level.fuelDrainPerSecond * dt;
  if (keeper.invulnerable > 0) keeper.invulnerable -= dt;
  if (game.pathFlash > 0) game.pathFlash -= dt;

  steerKeeper(game, dt, walkVector, events);
  revealAroundKeeper(game);
  collectPickups(game, events);

  for (const wisp of game.wisps) {
    stepWisp(game, wisp, dt);
    const touch = Math.hypot(wisp.x - keeper.x, wisp.y - keeper.y);
    if (touch < 0.58 && keeper.invulnerable <= 0) {
      keeper.fuel -= PLAYER.wispFuelLoss;
      keeper.invulnerable = PLAYER.invulnerableSeconds;
      const away = Math.atan2(keeper.y - wisp.y, keeper.x - wisp.x);
      moveKeeper(
        game,
        Math.cos(away) * PLAYER.wispKnockbackTiles,
        Math.sin(away) * PLAYER.wispKnockbackTiles,
      );
      keeper.tileX = Math.floor(keeper.x);
      keeper.tileY = Math.floor(keeper.y);
      revealAroundKeeper(game);
      events.push('wispHit');
    }
  }

  judgeGateAndDark(game, events);
  return events;
}

// Click-to-walk: pathfind over corridors and stroll the route; any key
// press takes back control.
export function orderWalkTo(game, tileX, tileY) {
  if (game.screen !== SCREEN.playing) return false;
  const path = findPath(
    game.maze,
    Math.floor(game.keeper.x),
    Math.floor(game.keeper.y),
    tileX,
    tileY,
  );
  if (!path || path.length === 0) return false;
  game.clickPath = path;
  game.pathFlash = 1.6;
  return true;
}
