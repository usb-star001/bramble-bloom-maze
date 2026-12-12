// Run state and play rules for Bramble & Bloom: smooth movement with
// circle collision, keys and doors, thorn and beetle hazards, pickups,
// the win check, and the explored-tile set behind the filling map.

import { findPathBfs, findPathWithKeys, isFloor, tileKey } from './maze.js';

export const PLAYER_SPEED = 4.2;
export const PLAYER_RADIUS = 0.32;
export const SIGHT_RADIUS = 3;
export const INVULNERABLE_SECONDS = 1.5;

export function createRunState(level) {
  const run = {
    level,
    status: 'playing',
    player: {
      x: level.start.x + 0.5,
      y: level.start.y + 0.5,
      dirX: 0,
      dirY: 0,
      bufferedX: 0,
      bufferedY: 0,
      facingX: 1,
      facingY: 0,
      moving: false,
    },
    clickPath: null,
    clickIndex: 0,
    hearts: 3,
    hits: 0,
    keysHeld: 0,
    collectedKeys: new Set(),
    openedDoors: new Set(),
    collectedStars: new Set(),
    steps: 0,
    lastTileKey: tileKey(level.start.x, level.start.y),
    lastSafeTile: { x: level.start.x, y: level.start.y },
    timeSeconds: 0,
    timerStarted: false,
    invulnerableFor: 0,
    explored: new Set(),
    exploredFloor: 0,
    beetles: level.beetles.map((b, i) => ({
      x: b.start.x + 0.5,
      y: b.start.y + 0.5,
      waypoints: b.waypoints,
      waypointIndex: i % Math.max(1, b.waypoints.length),
      path: null,
      pathIndex: 0,
      repathIn: 0,
      chasing: false,
      speed: level.def.tier === 2 ? 2.6 : 2.2,
    })),
    events: [],
  };
  markExplored(run, level.start.x, level.start.y);
  return run;
}

export function playerTile(run) {
  return { x: Math.floor(run.player.x), y: Math.floor(run.player.y) };
}

export function markExplored(run, cx, cy) {
  const grid = run.level.grid;
  const r = SIGHT_RADIUS;
  for (let y = cy - r; y <= cy + r; y++) {
    for (let x = cx - r; x <= cx + r; x++) {
      if (x < 0 || y < 0 || x >= grid.width || y >= grid.height) continue;
      const dx = x - cx;
      const dy = y - cy;
      if (dx * dx + dy * dy > r * r + 0.5) continue;
      const key = tileKey(x, y);
      if (!run.explored.has(key)) {
        run.explored.add(key);
        if (grid.tiles[y][x] === 0) run.exploredFloor++;
      }
    }
  }
}

export function exploredPercent(run) {
  if (run.level.totalFloorTiles === 0) return 0;
  return Math.round((run.exploredFloor / run.level.totalFloorTiles) * 100);
}

function tileBlocksPlayer(run, tx, ty) {
  if (!isFloor(run.level.grid, tx, ty)) return true;
  const key = tileKey(tx, ty);
  const isDoor = run.level.doors.some((d) => d.x === tx && d.y === ty);
  if (isDoor && !run.openedDoors.has(key)) {
    if (run.keysHeld > 0) {
      run.openedDoors.add(key);
      run.keysHeld--;
      run.events.push('door');
      return false;
    }
    return true;
  }
  return false;
}

function circleHitsWall(run, px, py) {
  const r = PLAYER_RADIUS;
  const minTx = Math.floor(px - r);
  const maxTx = Math.floor(px + r);
  const minTy = Math.floor(py - r);
  const maxTy = Math.floor(py + r);
  for (let ty = minTy; ty <= maxTy; ty++) {
    for (let tx = minTx; tx <= maxTx; tx++) {
      if (!tileBlocksPlayer(run, tx, ty)) continue;
      const nearX = Math.max(tx, Math.min(px, tx + 1));
      const nearY = Math.max(ty, Math.min(py, ty + 1));
      const dx = px - nearX;
      const dy = py - nearY;
      if (dx * dx + dy * dy < r * r) return true;
    }
  }
  return false;
}

function canStandAt(run, px, py) {
  return !circleHitsWall(run, px, py);
}

function directionOpen(run, dx, dy) {
  const p = run.player;
  const probeX = p.x + dx * 0.55;
  const probeY = p.y + dy * 0.55;
  return canStandAt(run, probeX, probeY);
}

export function setBufferedDirection(run, dx, dy) {
  run.player.bufferedX = dx;
  run.player.bufferedY = dy;
  run.clickPath = null;
}

export function setClickTarget(run, tile) {
  const from = playerTile(run);
  let goal = tile;
  if (!isFloor(run.level.grid, goal.x, goal.y)) goal = nearestFloorTile(run.level, goal);
  let path = findPathWithKeys(run.level, from, goal, run.keysHeld, run.openedDoors, run.collectedKeys);
  if (!path) {
    goal = nearestReachableToward(run, goal);
    if (goal) path = findPathWithKeys(run.level, from, goal, run.keysHeld, run.openedDoors, run.collectedKeys);
  }
  if (path && path.length > 1) {
    run.clickPath = path;
    run.clickIndex = 1;
    run.player.bufferedX = 0;
    run.player.bufferedY = 0;
  }
}

function nearestFloorTile(level, tile) {
  let best = level.start;
  let bestScore = Infinity;
  for (let y = 0; y < level.grid.height; y++) {
    for (let x = 0; x < level.grid.width; x++) {
      if (level.grid.tiles[y][x] !== 0) continue;
      const score = Math.abs(x - tile.x) + Math.abs(y - tile.y);
      if (score < bestScore) { bestScore = score; best = { x, y }; }
    }
  }
  return best;
}

function nearestReachableToward(run, goal) {
  const from = playerTile(run);
  const blocked = new Set();
  for (const door of run.level.doors) {
    const key = tileKey(door.x, door.y);
    if (!run.openedDoors.has(key) && run.keysHeld === 0) blocked.add(key);
  }
  let best = null;
  let bestScore = Infinity;
  for (let y = 0; y < run.level.grid.height; y++) {
    for (let x = 0; x < run.level.grid.width; x++) {
      if (run.level.grid.tiles[y][x] !== 0) continue;
      const path = findPathBfs(run.level.grid, from, { x, y }, blocked);
      if (!path) continue;
      const score = Math.abs(x - goal.x) + Math.abs(y - goal.y);
      if (score < bestScore) { bestScore = score; best = { x, y }; }
    }
  }
  return best;
}

function followClickPath(run, dt) {
  const p = run.player;
  if (!run.clickPath || run.clickIndex >= run.clickPath.length) {
    run.clickPath = null;
    p.dirX = 0;
    p.dirY = 0;
    return;
  }
  const target = run.clickPath[run.clickIndex];
  const tx = target.x + 0.5;
  const ty = target.y + 0.5;
  const dx = tx - p.x;
  const dy = ty - p.y;
  const dist = Math.hypot(dx, dy);
  if (dist < 0.08) {
    run.clickIndex++;
    return;
  }
  const step = Math.min(dist, PLAYER_SPEED * dt);
  const nx = p.x + (dx / dist) * step;
  const ny = p.y + (dy / dist) * step;
  if (canStandAt(run, nx, ny)) {
    p.x = nx;
    p.y = ny;
    p.facingX = dx / dist;
    p.facingY = dy / dist;
    p.moving = true;
  } else if (canStandAt(run, nx, p.y)) {
    p.x = nx;
    p.moving = true;
  } else if (canStandAt(run, p.x, ny)) {
    p.y = ny;
    p.moving = true;
  } else {
    run.clickPath = null;
  }
}

export function updatePlayer(run, dt) {
  const p = run.player;
  p.moving = false;
  if (run.clickPath) {
    followClickPath(run, dt);
  } else {
    // Buffered turns: switch to the buffered direction as soon as Pip is
    // near a tile centre and that way is open, so corners feel responsive.
    if ((p.bufferedX !== 0 || p.bufferedY !== 0)
      && (p.bufferedX !== p.dirX || p.bufferedY !== p.dirY)) {
      const nearCentreX = Math.abs(p.x - (Math.floor(p.x) + 0.5)) < 0.22;
      const nearCentreY = Math.abs(p.y - (Math.floor(p.y) + 0.5)) < 0.22;
      const reversing = p.bufferedX === -p.dirX && p.bufferedY === -p.dirY && (p.dirX !== 0 || p.dirY !== 0);
      if (reversing || ((nearCentreX || p.bufferedY === 0) && (nearCentreY || p.bufferedX === 0) && directionOpen(run, p.bufferedX, p.bufferedY))) {
        if (p.bufferedX !== 0) p.y = Math.floor(p.y) + 0.5;
        if (p.bufferedY !== 0) p.x = Math.floor(p.x) + 0.5;
        p.dirX = p.bufferedX;
        p.dirY = p.bufferedY;
      }
    }
    if (p.dirX !== 0 || p.dirY !== 0) {
      const nx = p.x + p.dirX * PLAYER_SPEED * dt;
      const ny = p.y + p.dirY * PLAYER_SPEED * dt;
      if (canStandAt(run, nx, ny)) {
        p.x = nx;
        p.y = ny;
        p.moving = true;
      } else {
        // Slide to the wall face instead of stopping short of it.
        const slideX = p.x + p.dirX * PLAYER_SPEED * dt * 0.5;
        const slideY = p.y + p.dirY * PLAYER_SPEED * dt * 0.5;
        if (canStandAt(run, slideX, slideY)) {
          p.x = slideX;
          p.y = slideY;
          p.moving = true;
        }
      }
      if (p.moving) {
        p.facingX = p.dirX;
        p.facingY = p.dirY;
      }
    }
  }

  if (p.moving && !run.timerStarted) run.timerStarted = true;
  if (run.timerStarted) run.timeSeconds += dt;
  if (run.invulnerableFor > 0) run.invulnerableFor -= dt;

  const tile = playerTile(run);
  const key = tileKey(tile.x, tile.y);
  if (key !== run.lastTileKey) {
    run.lastTileKey = key;
    run.steps++;
    run.events.push('step');
    markExplored(run, tile.x, tile.y);
    if (!run.level.thorns.has(key)) run.lastSafeTile = { x: tile.x, y: tile.y };
  }
  collectPickups(run);
  checkHazards(run);
  checkWin(run);
}

export function collectPickups(run) {
  const tile = playerTile(run);
  const key = tileKey(tile.x, tile.y);
  for (const item of run.level.keys) {
    if (item.x === tile.x && item.y === tile.y && !run.collectedKeys.has(key)) {
      run.collectedKeys.add(key);
      run.keysHeld++;
      run.events.push('key');
    }
  }
  for (const star of run.level.stars) {
    if (star.x === tile.x && star.y === tile.y && !run.collectedStars.has(key)) {
      run.collectedStars.add(key);
      run.events.push('star');
    }
  }
}

export function applyHazardHit(run) {
  if (run.invulnerableFor > 0 || run.status !== 'playing') return;
  run.hearts--;
  run.hits++;
  run.events.push('hurt');
  run.clickPath = null;
  run.player.dirX = 0;
  run.player.dirY = 0;
  run.player.bufferedX = 0;
  run.player.bufferedY = 0;
  run.player.x = run.lastSafeTile.x + 0.5;
  run.player.y = run.lastSafeTile.y + 0.5;
  run.lastTileKey = tileKey(run.lastSafeTile.x, run.lastSafeTile.y);
  run.invulnerableFor = INVULNERABLE_SECONDS;
  if (run.hearts <= 0) {
    run.status = 'failed';
    run.events.push('fail');
  }
}

function checkHazards(run) {
  if (run.status !== 'playing' || run.invulnerableFor > 0) return;
  const tile = playerTile(run);
  if (run.level.thorns.has(tileKey(tile.x, tile.y))) {
    applyHazardHit(run);
    return;
  }
  for (const beetle of run.beetles) {
    const dx = beetle.x - run.player.x;
    const dy = beetle.y - run.player.y;
    if (dx * dx + dy * dy < 0.55 * 0.55) {
      applyHazardHit(run);
      return;
    }
  }
}

export function checkWin(run) {
  const tile = playerTile(run);
  if (tile.x === run.level.exit.x && tile.y === run.level.exit.y && run.status === 'playing') {
    run.status = 'won';
    run.events.push('win');
  }
}

export function winRating(run) {
  let rating = 1;
  if (run.timeSeconds <= run.level.parSeconds) rating++;
  if (run.collectedStars.size >= run.level.stars.length) rating++;
  return rating;
}

function beetlePathTo(run, beetle, goal) {
  const from = { x: Math.floor(beetle.x), y: Math.floor(beetle.y) };
  const blocked = new Set([tileKey(run.level.exit.x, run.level.exit.y)]);
  return findPathBfs(run.level.grid, from, goal, blocked);
}

export function updateBeetles(run, dt) {
  const pTile = playerTile(run);
  for (const beetle of run.beetles) {
    beetle.repathIn -= dt;
    if (beetle.repathIn <= 0) {
      beetle.repathIn = 0.4;
      const probe = beetlePathTo(run, beetle, pTile);
      const distance = probe ? probe.length - 1 : Infinity;
      beetle.chasing = distance <= 6;
      if (beetle.chasing && probe) {
        beetle.path = probe;
        beetle.pathIndex = 1;
      } else if (!beetle.path || beetle.pathIndex >= beetle.path.length) {
        const target = beetle.waypoints[beetle.waypointIndex % beetle.waypoints.length];
        beetle.waypointIndex++;
        if (target) {
          beetle.path = beetlePathTo(run, beetle, target);
          beetle.pathIndex = 1;
        }
      }
    }
    if (!beetle.path || beetle.pathIndex >= beetle.path.length) continue;
    const target = beetle.path[beetle.pathIndex];
    const tx = target.x + 0.5;
    const ty = target.y + 0.5;
    const dx = tx - beetle.x;
    const dy = ty - beetle.y;
    const dist = Math.hypot(dx, dy);
    if (dist < 0.06) {
      beetle.pathIndex++;
      continue;
    }
    const step = Math.min(dist, beetle.speed * dt);
    beetle.x += (dx / dist) * step;
    beetle.y += (dy / dist) * step;
  }
}

export function updateRun(run, dt) {
  if (run.status !== 'playing') return;
  updatePlayer(run, dt);
  if (run.status === 'playing') updateBeetles(run, dt);
}
