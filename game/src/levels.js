// The 12 levels of Bramble & Bloom in 3 tiers. One engine runs every
// level; a level is only data: size, generator, seed, and counts of keys,
// beetles, thorns and stars. Par times come from the shortest route.

import { placeExitKeysDoorsStars } from './maze.js';

export const TIER_NAMES = ['Sprout', 'Bloom', 'Bramble'];
export const TIER_FACTORS = [1.6, 1.45, 1.3];
export const TIER_BRAID = [0.05, 0.1, 0.15];

export const LEVEL_DEFS = [
  { n: 1, name: 'First Furrow', tier: 0, cols: 11, rows: 9, algorithm: 'backtracker', keys: 0, beetles: 0, thorns: 0, stars: 3, fog: false, fogRadius: 0 },
  { n: 2, name: 'Clover Corner', tier: 0, cols: 13, rows: 9, algorithm: 'prim', keys: 0, beetles: 0, thorns: 2, stars: 4, fog: false, fogRadius: 0 },
  { n: 3, name: 'Thorn Row', tier: 0, cols: 13, rows: 11, algorithm: 'backtracker', keys: 1, beetles: 0, thorns: 4, stars: 4, fog: false, fogRadius: 0 },
  { n: 4, name: 'Beetle Burrow', tier: 0, cols: 15, rows: 11, algorithm: 'prim', keys: 1, beetles: 1, thorns: 4, stars: 5, fog: false, fogRadius: 0 },
  { n: 5, name: 'Petal Gate', tier: 1, cols: 15, rows: 13, algorithm: 'backtracker', keys: 1, beetles: 1, thorns: 6, stars: 5, fog: false, fogRadius: 0 },
  { n: 6, name: 'Dusk Hollow', tier: 1, cols: 17, rows: 13, algorithm: 'prim', keys: 1, beetles: 1, thorns: 6, stars: 5, fog: true, fogRadius: 3.2 },
  { n: 7, name: 'Two Keys Meadow', tier: 1, cols: 17, rows: 15, algorithm: 'backtracker', keys: 2, beetles: 2, thorns: 8, stars: 6, fog: false, fogRadius: 0 },
  { n: 8, name: 'Bramble Bend', tier: 1, cols: 19, rows: 15, algorithm: 'prim', keys: 1, beetles: 2, thorns: 8, stars: 6, fog: false, fogRadius: 0 },
  { n: 9, name: 'Night Hedge', tier: 2, cols: 19, rows: 17, algorithm: 'backtracker', keys: 2, beetles: 2, thorns: 10, stars: 7, fog: true, fogRadius: 2.8 },
  { n: 10, name: 'Thorn Crown', tier: 2, cols: 21, rows: 17, algorithm: 'prim', keys: 2, beetles: 3, thorns: 12, stars: 7, fog: false, fogRadius: 0 },
  { n: 11, name: 'Deep Dusk', tier: 2, cols: 21, rows: 19, algorithm: 'backtracker', keys: 2, beetles: 3, thorns: 12, stars: 8, fog: true, fogRadius: 2.6 },
  { n: 12, name: 'The Bloom Gate', tier: 2, cols: 23, rows: 19, algorithm: 'prim', keys: 3, beetles: 3, thorns: 14, stars: 8, fog: true, fogRadius: 3.0 },
];

for (const def of LEVEL_DEFS) {
  def.seed = 1200 + def.n;
  def.braid = TIER_BRAID[def.tier];
  def.tierName = TIER_NAMES[def.tier];
}

export function computeParSeconds(shortestTiles, tier) {
  return Math.max(20, Math.round(shortestTiles * 0.34 * TIER_FACTORS[tier]));
}

const builtLevels = new Map();

export function buildLevel(levelNumber) {
  if (builtLevels.has(levelNumber)) return builtLevels.get(levelNumber);
  const def = LEVEL_DEFS[levelNumber - 1];
  const level = placeExitKeysDoorsStars(def);
  level.parSeconds = computeParSeconds(level.shortestTiles, def.tier);
  level.totalFloorTiles = 0;
  for (let y = 0; y < level.grid.height; y++) {
    for (let x = 0; x < level.grid.width; x++) {
      if (level.grid.tiles[y][x] === 0) level.totalFloorTiles++;
    }
  }
  builtLevels.set(levelNumber, level);
  return level;
}

export function buildAllLevels() {
  return LEVEL_DEFS.map((def) => buildLevel(def.n));
}

export function formatClock(totalSeconds) {
  const whole = Math.max(0, Math.floor(totalSeconds));
  const minutes = Math.floor(whole / 60);
  const seconds = whole % 60;
  return minutes + ':' + String(seconds).padStart(2, '0');
}
