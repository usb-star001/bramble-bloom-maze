// Screenshot staging for Bramble & Bloom. Each shot runs the real game
// rules in fixed 1/60 steps: an autopilot follows key-aware BFS routes
// (fetch a key, open the door, detour for a star, head to the exit), so
// the timer, steps, stars and map in every screenshot come from a real
// simulated run, never from typed-in numbers.

import { findPathWithKeys, tileKey } from './maze.js';
import { createRunState, playerTile, updateRun } from './state.js';

const STEP = 1 / 60;

function beetleAvoidTiles(run) {
  // Tiles on and around each beetle cost extra, so the autopilot routes
  // around a chasing beetle instead of walking into it. Thorn tiles are
  // priced the same way: a route that trades a beetle for thorns still
  // costs hearts.
  const avoid = new Set(run.level.thorns);
  for (const beetle of run.beetles) {
    const bx = Math.floor(beetle.x);
    const by = Math.floor(beetle.y);
    for (let y = by - 1; y <= by + 1; y++) {
      for (let x = bx - 1; x <= bx + 1; x++) avoid.add(tileKey(x, y));
    }
  }
  return avoid;
}

function planRoute(run, targets) {
  const tiles = [];
  let from = playerTile(run);
  const held = { keys: run.keysHeld, opened: new Set(run.openedDoors), collected: new Set(run.collectedKeys) };
  const avoid = beetleAvoidTiles(run);
  for (const target of targets) {
    const path = findPathWithKeys(run.level, from, target, held.keys, held.opened, held.collected, avoid);
    if (!path) continue;
    for (let i = 1; i < path.length; i++) {
      tiles.push(path[i]);
      const key = tileKey(path[i].x, path[i].y);
      if (run.level.keys.some((k) => k.x === path[i].x && k.y === path[i].y) && !held.collected.has(key)) {
        held.collected.add(key);
        held.keys++;
      }
      if (run.level.doors.some((d) => d.x === path[i].x && d.y === path[i].y) && !held.opened.has(key) && held.keys > 0) {
        held.opened.add(key);
        held.keys--;
      }
    }
    from = target;
  }
  return tiles;
}

function routeTargets(run, starDetours) {
  const targets = [];
  for (const key of run.level.keys) targets.push({ x: key.x, y: key.y });
  const stars = run.level.stars.slice(0, starDetours);
  for (const star of stars) targets.push({ x: star.x, y: star.y });
  targets.push({ x: run.level.exit.x, y: run.level.exit.y });
  return targets;
}

function fleeTarget(run) {
  // When a beetle closes in, break off and run to the nearby tile that
  // puts the most distance between Pip and every beetle.
  const from = playerTile(run);
  let best = null;
  let bestScore = -Infinity;
  for (let y = from.y - 4; y <= from.y + 4; y++) {
    for (let x = from.x - 4; x <= from.x + 4; x++) {
      if (run.level.grid.tiles[y] === undefined || run.level.grid.tiles[y][x] !== 0) continue;
      let minBeetle = Infinity;
      for (const beetle of run.beetles) {
        minBeetle = Math.min(minBeetle, Math.hypot(beetle.x - (x + 0.5), beetle.y - (y + 0.5)));
      }
      const score = minBeetle * 2 - (Math.abs(x - from.x) + Math.abs(y - from.y)) * 0.3;
      if (score > bestScore) { bestScore = score; best = { x, y }; }
    }
  }
  return best;
}

function nearestBeetleDistance(run) {
  let best = Infinity;
  for (const beetle of run.beetles) {
    best = Math.min(best, Math.hypot(beetle.x - run.player.x, beetle.y - run.player.y));
  }
  return best;
}

function simulate(run, stopWhen, maxSteps) {
  let steps = 0;
  let plan = planRoute(run, routeTargets(run, 2));
  let planIndex = 0;
  let replanIn = 0;
  let fleeingFor = 0;
  const totalPlan = Math.max(1, plan.length);
  while (run.status === 'playing' && steps < maxSteps) {
    replanIn -= STEP;
    if (nearestBeetleDistance(run) < 2.1) fleeingFor = 0.8;
    if (fleeingFor > 0) {
      fleeingFor -= STEP;
      const target = fleeTarget(run);
      if (target) {
        const path = findPathWithKeys(run.level, playerTile(run), target, run.keysHeld, run.openedDoors, run.collectedKeys, beetleAvoidTiles(run));
        if (path && path.length > 1) {
          plan = path.slice(1);
          planIndex = 0;
        }
      }
    } else if (replanIn <= 0 || planIndex >= plan.length) {
      replanIn = 0.3;
      plan = planRoute(run, remainingTargets(run));
      planIndex = 0;
    }
    if (planIndex < plan.length) {
      run.clickPath = [playerTile(run), ...plan.slice(planIndex, planIndex + 12)];
      run.clickIndex = 1;
    }
    const before = playerTile(run);
    updateRun(run, STEP);
    const after = playerTile(run);
    if (after.x !== before.x || after.y !== before.y) planIndex++;
    steps++;
    if (stopWhen(run, steps, totalPlan)) break;
  }
  run.clickPath = null;
  run.player.dirX = 0;
  run.player.dirY = 0;
  run.player.moving = false;
  return run;
}

function remainingTargets(run) {
  const targets = [];
  for (const key of run.level.keys) {
    if (!run.collectedKeys.has(tileKey(key.x, key.y))) targets.push({ x: key.x, y: key.y });
  }
  const uncollectedStars = run.level.stars.filter((s) => !run.collectedStars.has(tileKey(s.x, s.y)));
  if (uncollectedStars.length > 0 && run.collectedStars.size < 2) {
    targets.push({ x: uncollectedStars[0].x, y: uncollectedStars[0].y });
  }
  targets.push({ x: run.level.exit.x, y: run.level.exit.y });
  return targets;
}

export function stageCoverShot(level) {
  const run = createRunState(level);
  const total = planRoute(run, routeTargets(run, 2)).length;
  simulate(run, (r) => {
    const progressed = r.steps >= Math.floor(total * 0.55);
    return progressed && r.collectedStars.size >= 1;
  }, 60 * 120);
  return run;
}

export function stageDuskShot(level) {
  const run = createRunState(level);
  const total = planRoute(run, routeTargets(run, 2)).length;
  simulate(run, (r) => (r.steps >= Math.floor(total * 0.5) && r.collectedStars.size >= 1)
    || r.steps >= Math.floor(total * 0.8), 60 * 120);
  return run;
}

export function stageWinShot(level) {
  const run = createRunState(level);
  simulate(run, (r) => r.status === 'won', 60 * 240);
  return run;
}
