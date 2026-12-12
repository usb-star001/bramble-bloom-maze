// Maze generation and placement for Bramble & Bloom.
// Two generators (recursive backtracker and randomized Prim), a braid pass
// that opens a few loops, and placement for the exit, keys, doors, stars,
// thorns and beetles. Solvability is proved with a state-space search over
// position plus collected keys plus opened doors.

import { makeRng, rngInt, shuffleWithRng } from './rng.js';

export const TILE_WALL = 1;
export const TILE_FLOOR = 0;

export function tileKey(x, y) {
  return x + ',' + y;
}

export function parseTileKey(key) {
  const parts = key.split(',');
  return { x: Number(parts[0]), y: Number(parts[1]) };
}

function emptyCellGrid(cols, rows) {
  const cells = [];
  for (let y = 0; y < rows; y++) {
    const row = [];
    for (let x = 0; x < cols; x++) row.push({ x, y, visited: false, walls: [true, true, true, true] });
    cells.push(row);
  }
  return cells;
}

const DIRS = [
  { x: 0, y: -1 },
  { x: 1, y: 0 },
  { x: 0, y: 1 },
  { x: -1, y: 0 },
];

function carveBetween(cells, a, b) {
  const dx = b.x - a.x;
  const dy = b.y - a.y;
  if (dx === 1) { a.walls[1] = false; b.walls[3] = false; }
  if (dx === -1) { a.walls[3] = false; b.walls[1] = false; }
  if (dy === 1) { a.walls[2] = false; b.walls[0] = false; }
  if (dy === -1) { a.walls[0] = false; b.walls[2] = false; }
}

export function generateMazeBacktracker(cols, rows, rng) {
  const cells = emptyCellGrid(cols, rows);
  const stack = [cells[0][0]];
  cells[0][0].visited = true;
  while (stack.length > 0) {
    const current = stack[stack.length - 1];
    const options = [];
    for (const d of DIRS) {
      const nx = current.x + d.x;
      const ny = current.y + d.y;
      if (nx >= 0 && ny >= 0 && nx < cols && ny < rows && !cells[ny][nx].visited) {
        options.push(cells[ny][nx]);
      }
    }
    if (options.length === 0) {
      stack.pop();
    } else {
      const next = options[rngInt(rng, options.length)];
      carveBetween(cells, current, next);
      next.visited = true;
      stack.push(next);
    }
  }
  return cells;
}

export function generateMazePrim(cols, rows, rng) {
  const cells = emptyCellGrid(cols, rows);
  const start = cells[rngInt(rng, rows)][rngInt(rng, cols)];
  start.visited = true;
  const frontier = [];
  const addFrontier = (cell) => {
    for (const d of DIRS) {
      const nx = cell.x + d.x;
      const ny = cell.y + d.y;
      if (nx >= 0 && ny >= 0 && nx < cols && ny < rows && !cells[ny][nx].visited) {
        frontier.push({ from: cell, to: cells[ny][nx] });
      }
    }
  };
  addFrontier(start);
  while (frontier.length > 0) {
    const idx = rngInt(rng, frontier.length);
    const edge = frontier[idx];
    frontier.splice(idx, 1);
    if (edge.to.visited) continue;
    carveBetween(cells, edge.from, edge.to);
    edge.to.visited = true;
    addFrontier(edge.to);
  }
  return cells;
}

export function buildTileGrid(cells, cols, rows) {
  const width = cols * 2 + 1;
  const height = rows * 2 + 1;
  const tiles = [];
  for (let y = 0; y < height; y++) {
    const row = [];
    for (let x = 0; x < width; x++) row.push(TILE_WALL);
    tiles.push(row);
  }
  for (let cy = 0; cy < rows; cy++) {
    for (let cx = 0; cx < cols; cx++) {
      const tx = cx * 2 + 1;
      const ty = cy * 2 + 1;
      tiles[ty][tx] = TILE_FLOOR;
      const cell = cells[cy][cx];
      if (!cell.walls[0]) tiles[ty - 1][tx] = TILE_FLOOR;
      if (!cell.walls[1]) tiles[ty][tx + 1] = TILE_FLOOR;
      if (!cell.walls[2]) tiles[ty + 1][tx] = TILE_FLOOR;
      if (!cell.walls[3]) tiles[ty][tx - 1] = TILE_FLOOR;
    }
  }
  return { tiles, width, height };
}

export function braidMaze(grid, rng, probability) {
  const { tiles, width, height } = grid;
  for (let y = 1; y < height - 1; y++) {
    for (let x = 1; x < width - 1; x++) {
      if (tiles[y][x] !== TILE_WALL) continue;
      const horizontal = tiles[y][x - 1] === TILE_FLOOR && tiles[y][x + 1] === TILE_FLOOR;
      const vertical = tiles[y - 1][x] === TILE_FLOOR && tiles[y + 1][x] === TILE_FLOOR;
      if ((horizontal || vertical) && rng() < probability) tiles[y][x] = TILE_FLOOR;
    }
  }
}

export function isFloor(grid, x, y) {
  return x >= 0 && y >= 0 && x < grid.width && y < grid.height && grid.tiles[y][x] === TILE_FLOOR;
}

export function bfsDistances(grid, start, blocked) {
  const dist = new Map();
  const queue = [start];
  dist.set(tileKey(start.x, start.y), 0);
  let head = 0;
  while (head < queue.length) {
    const cur = queue[head++];
    const d = dist.get(tileKey(cur.x, cur.y));
    for (const dir of DIRS) {
      const nx = cur.x + dir.x;
      const ny = cur.y + dir.y;
      const key = tileKey(nx, ny);
      if (!isFloor(grid, nx, ny) || dist.has(key)) continue;
      if (blocked && blocked.has(key)) continue;
      dist.set(key, d + 1);
      queue.push({ x: nx, y: ny });
    }
  }
  return dist;
}

export function findPathBfs(grid, start, goal, blocked) {
  const prev = new Map();
  const queue = [start];
  prev.set(tileKey(start.x, start.y), null);
  let head = 0;
  while (head < queue.length) {
    const cur = queue[head++];
    if (cur.x === goal.x && cur.y === goal.y) break;
    for (const dir of DIRS) {
      const nx = cur.x + dir.x;
      const ny = cur.y + dir.y;
      const key = tileKey(nx, ny);
      if (!isFloor(grid, nx, ny) || prev.has(key)) continue;
      if (blocked && blocked.has(key) && !(nx === goal.x && ny === goal.y)) continue;
      prev.set(key, cur);
      queue.push({ x: nx, y: ny });
    }
  }
  if (!prev.has(tileKey(goal.x, goal.y))) return null;
  const path = [];
  let cur = goal;
  while (cur) {
    path.push({ x: cur.x, y: cur.y });
    cur = prev.get(tileKey(cur.x, cur.y));
  }
  path.reverse();
  return path;
}

// Path search that understands keys and doors. State is the tile plus the
// set of collected keys and opened doors, so a route can detour to fetch a
// key before it reaches a locked door. Thorn tiles cost extra so routes
// prefer clean paths.
export function findPathWithKeys(level, start, goal, startKeysHeld, openedDoors, collectedKeys, avoidTiles) {
  const grid = level.grid;
  const keyIndex = new Map(level.keys.map((k, i) => [tileKey(k.x, k.y), i]));
  const doorIndex = new Map(level.doors.map((d, i) => [tileKey(d.x, d.y), i]));
  const startKeyMask = level.keys.reduce((mask, k, i) => (collectedKeys.has(tileKey(k.x, k.y)) ? mask | (1 << i) : mask), 0);
  const startDoorMask = level.doors.reduce((mask, d, i) => (openedDoors.has(tileKey(d.x, d.y)) ? mask | (1 << i) : mask), 0);
  const heldFrom = (keyMask, doorMask) => {
    let collected = 0;
    let opened = 0;
    for (let i = 0; i < level.keys.length; i++) if (keyMask & (1 << i)) collected++;
    for (let i = 0; i < level.doors.length; i++) if (doorMask & (1 << i)) opened++;
    return startKeysHeld + (collected - countBits(startKeyMask)) - (opened - countBits(startDoorMask));
  };
  const stateKey = (x, y, km, dm) => x + ',' + y + '|' + km + '|' + dm;
  const dist = new Map();
  const prev = new Map();
  const startState = { x: start.x, y: start.y, km: startKeyMask, dm: startDoorMask };
  dist.set(stateKey(start.x, start.y, startKeyMask, startDoorMask), 0);
  // Small Dijkstra: thorn tiles add cost, everything else costs 1.
  const open = [{ state: startState, cost: 0 }];
  let goalState = null;
  while (open.length > 0) {
    let bestIdx = 0;
    for (let i = 1; i < open.length; i++) if (open[i].cost < open[bestIdx].cost) bestIdx = i;
    const { state, cost } = open.splice(bestIdx, 1)[0];
    const sk = stateKey(state.x, state.y, state.km, state.dm);
    if (dist.get(sk) < cost) continue;
    if (state.x === goal.x && state.y === goal.y) { goalState = state; break; }
    for (const dir of DIRS) {
      const nx = state.x + dir.x;
      const ny = state.y + dir.y;
      if (!isFloor(grid, nx, ny)) continue;
      let km = state.km;
      let dm = state.dm;
      const nKey = tileKey(nx, ny);
      if (keyIndex.has(nKey)) km |= 1 << keyIndex.get(nKey);
      if (doorIndex.has(nKey) && !(dm & (1 << doorIndex.get(nKey)))) {
        if (heldFrom(km, dm) <= 0) continue;
        dm |= 1 << doorIndex.get(nKey);
      }
      let stepCost = level.thorns.has(nKey) ? 20 : 1;
      if (avoidTiles && avoidTiles.has(nKey)) stepCost += 40;
      const nsk = stateKey(nx, ny, km, dm);
      const nextCost = cost + stepCost;
      if (dist.has(nsk) && dist.get(nsk) <= nextCost) continue;
      dist.set(nsk, nextCost);
      prev.set(nsk, sk);
      open.push({ state: { x: nx, y: ny, km, dm }, cost: nextCost });
    }
  }
  if (!goalState) return null;
  const path = [];
  let curKey = stateKey(goalState.x, goalState.y, goalState.km, goalState.dm);
  while (curKey) {
    const [pos] = curKey.split('|');
    path.push(parseTileKey(pos));
    curKey = prev.get(curKey);
  }
  path.reverse();
  return path;
}

function countBits(n) {
  let c = 0;
  let v = n;
  while (v) { c += v & 1; v >>= 1; }
  return c;
}

function pickSpaced(rng, candidates, count, minGap) {
  const shuffled = shuffleWithRng(rng, candidates);
  const picked = [];
  for (const cand of shuffled) {
    if (picked.length >= count) break;
    let farEnough = true;
    for (const p of picked) {
      if (Math.abs(p.x - cand.x) + Math.abs(p.y - cand.y) < minGap) { farEnough = false; break; }
    }
    if (farEnough) picked.push(cand);
  }
  if (picked.length < count) {
    for (const cand of shuffled) {
      if (picked.length >= count) break;
      if (!picked.includes(cand)) picked.push(cand);
    }
  }
  return picked;
}

export function placeExitKeysDoorsStars(def) {
  const rng = makeRng(def.seed);
  const cells = def.algorithm === 'prim'
    ? generateMazePrim(def.cols, def.rows, rng)
    : generateMazeBacktracker(def.cols, def.rows, rng);
  const grid = buildTileGrid(cells, def.cols, def.rows);
  braidMaze(grid, rng, def.braid);

  const start = { x: 1, y: 1 };
  const distAll = bfsDistances(grid, start, null);
  const floorTiles = [];
  for (let y = 0; y < grid.height; y++) {
    for (let x = 0; x < grid.width; x++) {
      if (grid.tiles[y][x] === TILE_FLOOR) floorTiles.push({ x, y });
    }
  }

  // Exit: the floor tile farthest from the start by BFS distance. The
  // candidate list is shuffled with the level seed first, so ties break in
  // seed order and the exit is stable for a given seed.
  let exit = start;
  let bestDist = -1;
  for (const tile of shuffleWithRng(rng, floorTiles)) {
    const d = distAll.get(tileKey(tile.x, tile.y));
    if (d !== undefined && d > bestDist) { bestDist = d; exit = tile; }
  }
  const shortestPath = findPathBfs(grid, start, exit, null);
  const shortestTiles = shortestPath.length - 1;
  const onPath = new Set(shortestPath.map((t) => tileKey(t.x, t.y)));

  // Doors sit on the shortest path, spaced along it, one per key.
  const doors = [];
  const doorSet = new Set();
  for (let i = 0; i < def.keys; i++) {
    const frac = (i + 1) / (def.keys + 1);
    let idx = Math.floor(frac * (shortestPath.length - 1));
    idx = Math.max(2, Math.min(shortestPath.length - 3, idx));
    while (idx < shortestPath.length - 2 && doorSet.has(tileKey(shortestPath[idx].x, shortestPath[idx].y))) idx++;
    const tile = shortestPath[idx];
    doors.push({ x: tile.x, y: tile.y });
    doorSet.add(tileKey(tile.x, tile.y));
  }

  // Keys are reachable without passing any closed door, so every level can
  // always be opened in order.
  const distNoDoors = bfsDistances(grid, start, doorSet);
  const keyCandidates = floorTiles.filter((t) => {
    const key = tileKey(t.x, t.y);
    const d = distNoDoors.get(key);
    return d !== undefined && d >= 4 && !doorSet.has(key) && !(t.x === exit.x && t.y === exit.y);
  });
  const keys = pickSpaced(rng, keyCandidates, def.keys, 5);
  const keySet = new Set(keys.map((k) => tileKey(k.x, k.y)));

  const nearStartPath = new Set(shortestPath.slice(0, 3).map((t) => tileKey(t.x, t.y)));
  const starCandidates = floorTiles.filter((t) => {
    const key = tileKey(t.x, t.y);
    return !(t.x === start.x && t.y === start.y) && !(t.x === exit.x && t.y === exit.y)
      && !doorSet.has(key) && !keySet.has(key) && !nearStartPath.has(key);
  });
  const stars = pickSpaced(rng, starCandidates, def.stars, 4);
  const starSet = new Set(stars.map((s) => tileKey(s.x, s.y)));

  const thornCandidates = floorTiles.filter((t) => {
    const key = tileKey(t.x, t.y);
    return !(t.x === start.x && t.y === start.y) && !(t.x === exit.x && t.y === exit.y)
      && !doorSet.has(key) && !keySet.has(key) && !starSet.has(key) && !onPath.has(key);
  });
  const thornTiles = pickSpaced(rng, thornCandidates, def.thorns, 3);
  const thorns = new Set(thornTiles.map((t) => tileKey(t.x, t.y)));

  const beetleCandidates = floorTiles.filter((t) => {
    const d = distAll.get(tileKey(t.x, t.y));
    return d !== undefined && d >= 10 && !(t.x === exit.x && t.y === exit.y) && !doorSet.has(tileKey(t.x, t.y));
  });
  const beetleStarts = pickSpaced(rng, beetleCandidates, def.beetles, 6);
  const beetles = beetleStarts.map((tile) => {
    const waypoints = pickSpaced(rng, beetleCandidates, 3, 5);
    return { start: tile, waypoints };
  });

  return {
    def,
    grid,
    start,
    exit,
    doors,
    keys,
    stars,
    thorns,
    beetles,
    shortestPath,
    shortestTiles,
  };
}

// State-space proof: search position plus collected keys plus opened doors
// until the exit is reached, then check every star is reachable in the
// full floor graph.
export function verifyLevelSolvable(level) {
  const path = findPathWithKeys(level, level.start, level.exit, 0, new Set(), new Set());
  if (!path) return { solvable: false, starsReachable: false, pathLength: 0 };
  const distAll = bfsDistances(level.grid, level.start, null);
  let starsReachable = true;
  for (const star of level.stars) {
    if (!distAll.has(tileKey(star.x, star.y))) starsReachable = false;
  }
  for (const key of level.keys) {
    if (!distAll.has(tileKey(key.x, key.y))) starsReachable = false;
  }
  return { solvable: true, starsReachable, pathLength: path.length - 1 };
}
