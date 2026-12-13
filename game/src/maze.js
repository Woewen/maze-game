// Maze carving and placement: a seeded recursive-backtracker garden with
// braided loops, then the gate, key, stars and fireflies set by walking
// distance so every run asks for a real route, never a straight line.

import { makeRng, shuffleInPlace, pickWeighted } from './random.js';

export const WALL = 1;
export const OPEN = 0;

const DIRS = [
  { x: 1, y: 0 },
  { x: -1, y: 0 },
  { x: 0, y: 1 },
  { x: 0, y: -1 },
];

export function tileIndex(maze, x, y) {
  return y * maze.cols + x;
}

export function isOpen(maze, x, y) {
  return (
    x >= 0 && y >= 0 && x < maze.cols && y < maze.rows &&
    maze.tiles[tileIndex(maze, x, y)] === OPEN
  );
}

function carvePassages(rng, cols, rows, tiles) {
  const visited = new Uint8Array(cols * rows);
  const stack = [{ x: 1, y: 1 }];
  tiles[cols + 1] = OPEN;
  visited[cols + 1] = 1;
  while (stack.length > 0) {
    const cell = stack[stack.length - 1];
    const options = [];
    for (const d of DIRS) {
      const nx = cell.x + d.x * 2;
      const ny = cell.y + d.y * 2;
      if (nx > 0 && ny > 0 && nx < cols - 1 && ny < rows - 1 &&
          !visited[ny * cols + nx]) {
        options.push({ x: nx, y: ny, wx: cell.x + d.x, wy: cell.y + d.y });
      }
    }
    if (options.length === 0) {
      stack.pop();
      continue;
    }
    const next = options[Math.floor(rng() * options.length)];
    tiles[next.wy * cols + next.wx] = OPEN;
    tiles[next.y * cols + next.x] = OPEN;
    visited[next.y * cols + next.x] = 1;
    stack.push({ x: next.x, y: next.y });
  }
}

// Knock out a share of the remaining inner walls so the garden has loops:
// a wrong turn costs time and lantern oil, not a dead restart.
function braidLoops(rng, cols, rows, tiles, share) {
  const candidates = [];
  for (let y = 1; y < rows - 1; y++) {
    for (let x = 1; x < cols - 1; x++) {
      if (tiles[y * cols + x] !== WALL) continue;
      const horizontal =
        tiles[y * cols + x - 1] === OPEN && tiles[y * cols + x + 1] === OPEN &&
        tiles[(y - 1) * cols + x] === WALL && tiles[(y + 1) * cols + x] === WALL;
      const vertical =
        tiles[(y - 1) * cols + x] === OPEN && tiles[(y + 1) * cols + x] === OPEN &&
        tiles[y * cols + x - 1] === WALL && tiles[y * cols + x + 1] === WALL;
      if (horizontal || vertical) candidates.push(y * cols + x);
    }
  }
  shuffleInPlace(rng, candidates);
  const knock = Math.floor(candidates.length * share);
  for (let i = 0; i < knock; i++) tiles[candidates[i]] = OPEN;
}

// Breadth-first walking distances from one tile; -1 where unreachable.
export function walkingDistances(maze, fromX, fromY) {
  const dist = new Int32Array(maze.cols * maze.rows).fill(-1);
  const queue = [tileIndex(maze, fromX, fromY)];
  dist[queue[0]] = 0;
  for (let head = 0; head < queue.length; head++) {
    const at = queue[head];
    const x = at % maze.cols;
    const y = Math.floor(at / maze.cols);
    for (const d of DIRS) {
      const nx = x + d.x;
      const ny = y + d.y;
      if (!isOpen(maze, nx, ny)) continue;
      const ni = tileIndex(maze, nx, ny);
      if (dist[ni] !== -1) continue;
      dist[ni] = dist[at] + 1;
      queue.push(ni);
    }
  }
  return dist;
}

// Shortest walking path as a list of tiles, start excluded, goal included.
export function findPath(maze, fromX, fromY, toX, toY) {
  if (!isOpen(maze, toX, toY)) return null;
  const prev = new Int32Array(maze.cols * maze.rows).fill(-2);
  const start = tileIndex(maze, fromX, fromY);
  const goal = tileIndex(maze, toX, toY);
  prev[start] = -1;
  const queue = [start];
  for (let head = 0; head < queue.length; head++) {
    const at = queue[head];
    if (at === goal) break;
    const x = at % maze.cols;
    const y = Math.floor(at / maze.cols);
    for (const d of DIRS) {
      const nx = x + d.x;
      const ny = y + d.y;
      if (!isOpen(maze, nx, ny)) continue;
      const ni = tileIndex(maze, nx, ny);
      if (prev[ni] !== -2) continue;
      prev[ni] = at;
      queue.push(ni);
    }
  }
  if (prev[goal] === -2) return null;
  const path = [];
  for (let at = goal; at !== start; at = prev[at]) {
    path.push({ x: at % maze.cols, y: Math.floor(at / maze.cols) });
  }
  path.reverse();
  return path;
}

function openTiles(maze) {
  const tiles = [];
  for (let y = 0; y < maze.rows; y++) {
    for (let x = 0; x < maze.cols; x++) {
      if (maze.tiles[y * maze.cols + x] === OPEN) tiles.push({ x, y });
    }
  }
  return tiles;
}

function deadEnds(maze) {
  return openTiles(maze).filter((t) => {
    let neighbours = 0;
    for (const d of DIRS) if (isOpen(maze, t.x + d.x, t.y + d.y)) neighbours++;
    return neighbours === 1;
  });
}

// Build one garden: tiles, start, gate, key, stars, fireflies, wisp dens.
export function generateMaze(level, seed) {
  const rng = makeRng(seed);
  const { cols, rows } = level;
  const tiles = new Uint8Array(cols * rows).fill(WALL);
  carvePassages(rng, cols, rows, tiles);
  braidLoops(rng, cols, rows, tiles, level.braid);
  const maze = { cols, rows, tiles };

  const start = { x: 1, y: 1 };
  const fromStart = walkingDistances(maze, start.x, start.y);
  const open = openTiles(maze);
  const farthest = open.reduce(
    (best, t) => (fromStart[tileIndex(maze, t.x, t.y)] >
      fromStart[tileIndex(maze, best.x, best.y)] ? t : best),
    start,
  );
  // The golden gate sits at the far end of the longest walk in the garden.
  const exit = { x: farthest.x, y: farthest.y };
  const fromExit = walkingDistances(maze, exit.x, exit.y);

  // The brass key hides off the direct route: far from the start, and a
  // real detour from the gate, so fetching it changes the route you walk.
  const keyCandidates = open.filter((t) => {
    const dStart = fromStart[tileIndex(maze, t.x, t.y)];
    const dExit = fromExit[tileIndex(maze, t.x, t.y)];
    return dStart > 8 && dExit > 8 && !(t.x === exit.x && t.y === exit.y);
  });
  const key = pickWeighted(rng, keyCandidates, (t) => {
    const dStart = fromStart[tileIndex(maze, t.x, t.y)];
    const dExit = fromExit[tileIndex(maze, t.x, t.y)];
    return Math.min(dStart, dExit);
  });

  // Three optional stars in far dead ends — worth the oil, never required.
  const starPool = shuffleInPlace(rng, deadEnds(maze).filter((t) =>
    fromStart[tileIndex(maze, t.x, t.y)] > 10 &&
    !(t.x === key.x && t.y === key.y) &&
    !(t.x === exit.x && t.y === exit.y)));
  starPool.sort((a, b) =>
    fromStart[tileIndex(maze, b.x, b.y)] - fromStart[tileIndex(maze, a.x, a.y)]);
  const stars = [];
  // Prefer well-spread dead ends, but always plant three stars: relax
  // the spacing, then fall back to any far corridor tile.
  for (const spacing of [6, 4, 2, 0]) {
    for (const t of starPool) {
      if (stars.length >= 3) break;
      if (stars.some((s) => s.x === t.x && s.y === t.y)) continue;
      if (stars.every((s) => Math.abs(s.x - t.x) + Math.abs(s.y - t.y) > spacing)) {
        stars.push({ x: t.x, y: t.y, taken: false });
      }
    }
    if (stars.length >= 3) break;
  }
  if (stars.length < 3) {
    const farTiles = open
      .filter((t) => fromStart[tileIndex(maze, t.x, t.y)] > 10 &&
        !(t.x === key.x && t.y === key.y) &&
        !(t.x === exit.x && t.y === exit.y))
      .sort((a, b) =>
        fromStart[tileIndex(maze, b.x, b.y)] - fromStart[tileIndex(maze, a.x, a.y)]);
    for (const t of farTiles) {
      if (stars.length >= 3) break;
      if (stars.some((s) => s.x === t.x && s.y === t.y)) continue;
      stars.push({ x: t.x, y: t.y, taken: false });
    }
  }

  // Fireflies spread over the corridors with breathing room between them.
  const fireflyPool = shuffleInPlace(rng, open.filter((t) =>
    fromStart[tileIndex(maze, t.x, t.y)] > 3 &&
    !(t.x === exit.x && t.y === exit.y) &&
    !(t.x === key.x && t.y === key.y)));
  const fireflies = [];
  for (const t of fireflyPool) {
    if (fireflies.length >= level.fireflies) break;
    if (fireflies.every((f) => Math.abs(f.x - t.x) + Math.abs(f.y - t.y) >= 4)) {
      fireflies.push({ x: t.x, y: t.y, taken: false, phase: rng() * Math.PI * 2 });
    }
  }

  // Shadow wisps den far from the start so the first steps stay gentle.
  const wispPool = shuffleInPlace(rng, open.filter((t) =>
    fromStart[tileIndex(maze, t.x, t.y)] > (cols + rows) / 2));
  const wispDens = [];
  for (const t of wispPool) {
    if (wispDens.length >= level.wisps) break;
    if (wispDens.every((w) => Math.abs(w.x - t.x) + Math.abs(w.y - t.y) > 8)) {
      wispDens.push({ x: t.x, y: t.y });
    }
  }

  return {
    cols,
    rows,
    tiles,
    start,
    exit,
    key: { x: key.x, y: key.y, taken: false },
    stars,
    fireflies,
    wispDens,
    corridorCount: open.length,
  };
}
