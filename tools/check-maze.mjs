// Solvability and counts check for Bramble & Bloom.
// Builds every level, proves the exit is reachable through the key and
// door state space, checks every star and key is reachable, and prints
// the exact counts the README and title screen claim.

import { buildAllLevels, formatClock } from '../game/src/levels.js';
import { verifyLevelSolvable } from '../game/src/maze.js';

const levels = buildAllLevels();
let failures = 0;
let totalDoors = 0;
let totalStars = 0;
let totalKeys = 0;
let totalBeetles = 0;
let totalThorns = 0;
let fogLevels = 0;
const algorithms = new Set();

console.log('Bramble & Bloom level check');
console.log('level  name              size    algorithm     seed  keys doors stars thorns beetles fog   par   shortest  solvable');

for (const level of levels) {
  const result = verifyLevelSolvable(level);
  const def = level.def;
  algorithms.add(def.algorithm);
  totalDoors += level.doors.length;
  totalStars += level.stars.length;
  totalKeys += level.keys.length;
  totalBeetles += level.beetles.length;
  totalThorns += level.thorns.size;
  if (def.fog) fogLevels++;
  const countsOk = level.keys.length === def.keys
    && level.doors.length === def.keys
    && level.stars.length === def.stars
    && level.thorns.size === def.thorns
    && level.beetles.length === def.beetles;
  const ok = result.solvable && result.starsReachable && countsOk;
  if (!ok) failures++;
  console.log(
    String(def.n).padEnd(6)
    + def.name.padEnd(18)
    + (def.cols + 'x' + def.rows).padEnd(8)
    + def.algorithm.padEnd(14)
    + String(def.seed).padEnd(6)
    + String(level.keys.length).padEnd(5)
    + String(level.doors.length).padEnd(6)
    + String(level.stars.length).padEnd(6)
    + String(level.thorns.size).padEnd(7)
    + String(level.beetles.length).padEnd(8)
    + (def.fog ? 'r' + def.fogRadius : 'off').padEnd(6)
    + formatClock(level.parSeconds).padEnd(6)
    + String(level.shortestTiles).padEnd(10)
    + (ok ? 'yes' : 'NO')
  );
  if (!result.solvable) console.log('  FAIL: exit not reachable in key/door state space');
  if (!result.starsReachable) console.log('  FAIL: a star or key is not reachable');
  if (!countsOk) console.log('  FAIL: placed counts differ from the level definition');
}

console.log('');
console.log('levels: ' + levels.length);
console.log('tiers: 3 (Sprout, Bloom, Bramble)');
console.log('algorithms: ' + [...algorithms].sort().join(', ') + ' (' + algorithms.size + ')');
console.log('keys total: ' + totalKeys + ', doors total: ' + totalDoors);
console.log('stars total: ' + totalStars + ', thorns total: ' + totalThorns + ', beetles total: ' + totalBeetles);
console.log('dusk (fog) levels: ' + fogLevels);
console.log('pars: ' + levels.map((l) => 'L' + l.def.n + ' ' + formatClock(l.parSeconds)).join(', '));

if (failures > 0) {
  console.log('RESULT: FAIL (' + failures + ' level(s) failed)');
  process.exitCode = 1;
} else {
  console.log('RESULT: PASS — all ' + levels.length + ' levels solvable, every star and key reachable');
}
