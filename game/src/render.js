// Canvas drawing for Bramble & Bloom: the clay garden maze, Pip the
// sprout, striped beetles, the gold exit gate, the dusk torch overlay,
// and the filling side-panel map. HUD text lives in the DOM and is
// refreshed from here so numbers stay large and readable.

import { tileHash } from './rng.js';
import { tileKey } from './maze.js';
import { exploredPercent } from './state.js';
import { formatClock } from './levels.js';

export const COLORS = {
  pink: '#EC4899',
  violet: '#8B5CF6',
  gold: '#F59E0B',
  background: '#FDF2F8',
  ink: '#0F172A',
  card: '#FFFFFF',
  muted: '#475569',
  hazard: '#DC2626',
  cream: '#FFF7E8',
  creamAlt: '#FDEBD2',
  hedgeDark: '#7C3AED',
  leaf: '#22C55E',
  leafDark: '#15803D',
};

export function computeTileSize(grid, maxWidth, maxHeight) {
  const size = Math.floor(Math.min(maxWidth / grid.width, maxHeight / grid.height));
  return Math.max(10, size);
}

function roundedRect(ctx, x, y, w, h, r) {
  const radius = Math.min(r, w / 2, h / 2);
  ctx.beginPath();
  ctx.moveTo(x + radius, y);
  ctx.lineTo(x + w - radius, y);
  ctx.arcTo(x + w, y, x + w, y + radius, radius);
  ctx.lineTo(x + w, y + h - radius);
  ctx.arcTo(x + w, y + h, x + w - radius, y + h, radius);
  ctx.lineTo(x + radius, y + h);
  ctx.arcTo(x, y + h, x, y + h - radius, radius);
  ctx.lineTo(x, y + radius);
  ctx.arcTo(x, y, x + radius, y, radius);
  ctx.closePath();
}

export function drawMaze(ctx, run, tileSize, nowMs) {
  const level = run.level;
  const grid = level.grid;
  ctx.fillStyle = COLORS.cream;
  ctx.fillRect(0, 0, grid.width * tileSize, grid.height * tileSize);

  for (let y = 0; y < grid.height; y++) {
    for (let x = 0; x < grid.width; x++) {
      const px = x * tileSize;
      const py = y * tileSize;
      if (grid.tiles[y][x] === 0) {
        ctx.fillStyle = (x + y) % 2 === 0 ? COLORS.cream : COLORS.creamAlt;
        ctx.fillRect(px, py, tileSize, tileSize);
      } else {
        drawHedgeBlock(ctx, px, py, tileSize, x, y, level.def.seed);
      }
    }
  }

  for (const key of level.thorns) {
    const [x, y] = key.split(',').map(Number);
    drawThornTile(ctx, x * tileSize, y * tileSize, tileSize);
  }
  for (const door of level.doors) {
    if (!run.openedDoors.has(tileKey(door.x, door.y))) {
      drawDoor(ctx, door.x * tileSize, door.y * tileSize, tileSize);
    } else {
      drawOpenDoorway(ctx, door.x * tileSize, door.y * tileSize, tileSize);
    }
  }
  drawExitGate(ctx, level.exit.x * tileSize, level.exit.y * tileSize, tileSize, nowMs);
  for (const key of level.keys) {
    if (!run.collectedKeys.has(tileKey(key.x, key.y))) {
      drawKeyShape(ctx, key.x * tileSize, key.y * tileSize, tileSize);
    }
  }
  for (const star of level.stars) {
    if (!run.collectedStars.has(tileKey(star.x, star.y))) {
      drawStarShape(ctx, star.x * tileSize, star.y * tileSize, tileSize, nowMs);
    }
  }
  for (const beetle of run.beetles) drawBeetle(ctx, beetle, tileSize, nowMs);
  drawPip(ctx, run, tileSize, nowMs);
  if (level.def.fog) drawDuskOverlay(ctx, run, tileSize);
}

function drawHedgeBlock(ctx, px, py, size, tx, ty, seed) {
  const inset = Math.max(1, size * 0.06);
  ctx.fillStyle = 'rgba(15,23,42,0.18)';
  roundedRect(ctx, px + inset, py + inset + size * 0.08, size - inset * 2, size - inset * 2, size * 0.28);
  ctx.fill();
  ctx.fillStyle = COLORS.violet;
  roundedRect(ctx, px + inset, py + inset, size - inset * 2, size - inset * 2, size * 0.28);
  ctx.fill();
  ctx.strokeStyle = COLORS.hedgeDark;
  ctx.lineWidth = Math.max(1.5, size * 0.07);
  ctx.stroke();
  ctx.fillStyle = 'rgba(255,255,255,0.35)';
  roundedRect(ctx, px + inset + size * 0.12, py + inset + size * 0.08, size * 0.5, size * 0.18, size * 0.09);
  ctx.fill();
  const dotCount = tileHash(tx, ty, seed) > 0.55 ? 2 : 1;
  ctx.fillStyle = COLORS.pink;
  for (let i = 0; i < dotCount; i++) {
    const dx = px + size * (0.3 + tileHash(tx * 3 + i, ty, seed + 7) * 0.4);
    const dy = py + size * (0.35 + tileHash(tx, ty * 3 + i, seed + 13) * 0.35);
    ctx.beginPath();
    ctx.arc(dx, dy, Math.max(1.6, size * 0.09), 0, Math.PI * 2);
    ctx.fill();
  }
}

function drawThornTile(ctx, px, py, size) {
  ctx.fillStyle = '#FEE2E2';
  ctx.fillRect(px + 1, py + 1, size - 2, size - 2);
  ctx.fillStyle = COLORS.hazard;
  const spikes = 3;
  for (let i = 0; i < spikes; i++) {
    const baseY = py + size * 0.82;
    const cx = px + size * (0.25 + i * 0.25);
    ctx.beginPath();
    ctx.moveTo(cx - size * 0.11, baseY);
    ctx.lineTo(cx, py + size * 0.2);
    ctx.lineTo(cx + size * 0.11, baseY);
    ctx.closePath();
    ctx.fill();
  }
}

function drawDoor(ctx, px, py, size) {
  ctx.fillStyle = COLORS.pink;
  roundedRect(ctx, px + size * 0.08, py + size * 0.05, size * 0.84, size * 0.9, size * 0.2);
  ctx.fill();
  ctx.strokeStyle = '#BE185D';
  ctx.lineWidth = Math.max(2, size * 0.09);
  ctx.stroke();
  ctx.fillStyle = COLORS.ink;
  ctx.beginPath();
  ctx.arc(px + size * 0.5, py + size * 0.42, size * 0.11, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillRect(px + size * 0.45, py + size * 0.48, size * 0.1, size * 0.24);
}

function drawOpenDoorway(ctx, px, py, size) {
  ctx.strokeStyle = COLORS.pink;
  ctx.lineWidth = Math.max(2, size * 0.08);
  ctx.setLineDash([size * 0.18, size * 0.12]);
  ctx.strokeRect(px + size * 0.12, py + size * 0.12, size * 0.76, size * 0.76);
  ctx.setLineDash([]);
}

export function drawExitGate(ctx, px, py, size, nowMs) {
  const pulse = 0.5 + 0.5 * Math.sin(nowMs / 380);
  ctx.fillStyle = 'rgba(245,158,11,' + (0.25 + pulse * 0.2).toFixed(3) + ')';
  ctx.beginPath();
  ctx.arc(px + size / 2, py + size / 2, size * 0.75, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = COLORS.gold;
  roundedRect(ctx, px + size * 0.06, py + size * 0.16, size * 0.88, size * 0.8, size * 0.16);
  ctx.fill();
  ctx.strokeStyle = '#B45309';
  ctx.lineWidth = Math.max(2, size * 0.08);
  ctx.stroke();
  ctx.strokeStyle = '#92400E';
  ctx.lineWidth = Math.max(1.5, size * 0.06);
  for (let i = 1; i <= 3; i++) {
    ctx.beginPath();
    ctx.moveTo(px + size * (0.06 + i * 0.22), py + size * 0.2);
    ctx.lineTo(px + size * (0.06 + i * 0.22), py + size * 0.92);
    ctx.stroke();
  }
  // Flag on a pole above the gate.
  ctx.strokeStyle = COLORS.ink;
  ctx.lineWidth = Math.max(1.5, size * 0.06);
  ctx.beginPath();
  ctx.moveTo(px + size * 0.5, py + size * 0.16);
  ctx.lineTo(px + size * 0.5, py - size * 0.12);
  ctx.stroke();
  ctx.fillStyle = COLORS.pink;
  ctx.beginPath();
  ctx.moveTo(px + size * 0.5, py - size * 0.12);
  ctx.lineTo(px + size * 0.82, py - size * 0.02);
  ctx.lineTo(px + size * 0.5, py + size * 0.08);
  ctx.closePath();
  ctx.fill();
  // EXIT sign, kept big enough to read when the sheet shrinks the shot.
  const signW = size * 2.2;
  const signH = Math.max(16, size * 0.78);
  const signX = px + size / 2 - signW / 2;
  const signY = Math.max(2, py - signH - size * 0.22);
  ctx.fillStyle = COLORS.ink;
  roundedRect(ctx, signX, signY, signW, signH, 5);
  ctx.fill();
  ctx.strokeStyle = COLORS.gold;
  ctx.lineWidth = 2;
  ctx.stroke();
  ctx.fillStyle = '#FFFFFF';
  ctx.font = '700 ' + Math.max(11, size * 0.6) + 'px system-ui, sans-serif';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText('EXIT', px + size / 2, signY + signH / 2 + 1);
}

function drawKeyShape(ctx, px, py, size) {
  const cx = px + size * 0.42;
  const cy = py + size * 0.5;
  ctx.strokeStyle = '#B45309';
  ctx.lineWidth = Math.max(2.5, size * 0.13);
  ctx.beginPath();
  ctx.arc(cx, cy, size * 0.2, 0, Math.PI * 2);
  ctx.stroke();
  ctx.beginPath();
  ctx.moveTo(cx + size * 0.18, cy);
  ctx.lineTo(px + size * 0.88, cy);
  ctx.stroke();
  ctx.beginPath();
  ctx.moveTo(px + size * 0.72, cy);
  ctx.lineTo(px + size * 0.72, cy + size * 0.2);
  ctx.moveTo(px + size * 0.88, cy);
  ctx.lineTo(px + size * 0.88, cy + size * 0.24);
  ctx.stroke();
  ctx.fillStyle = COLORS.gold;
  ctx.beginPath();
  ctx.arc(cx, cy, size * 0.1, 0, Math.PI * 2);
  ctx.fill();
}

function drawStarShape(ctx, px, py, size, nowMs) {
  const cx = px + size / 2;
  const cy = py + size / 2;
  const outer = size * (0.34 + 0.03 * Math.sin(nowMs / 300 + px));
  const inner = outer * 0.48;
  ctx.fillStyle = COLORS.gold;
  ctx.strokeStyle = '#B45309';
  ctx.lineWidth = Math.max(1.5, size * 0.06);
  ctx.beginPath();
  for (let i = 0; i < 10; i++) {
    const radius = i % 2 === 0 ? outer : inner;
    const angle = -Math.PI / 2 + (i * Math.PI) / 5;
    const x = cx + Math.cos(angle) * radius;
    const y = cy + Math.sin(angle) * radius;
    if (i === 0) ctx.moveTo(x, y);
    else ctx.lineTo(x, y);
  }
  ctx.closePath();
  ctx.fill();
  ctx.stroke();
}

export function drawBeetle(ctx, beetle, tileSize, nowMs) {
  const cx = beetle.x * tileSize;
  const cy = beetle.y * tileSize;
  const r = tileSize * 0.34;
  ctx.strokeStyle = COLORS.ink;
  ctx.lineWidth = Math.max(1.5, tileSize * 0.07);
  const legSwing = Math.sin(nowMs / 90) * tileSize * 0.06;
  for (let i = -1; i <= 1; i++) {
    ctx.beginPath();
    ctx.moveTo(cx - r * 0.7, cy + i * r * 0.5);
    ctx.lineTo(cx - r * 1.25, cy + i * r * 0.5 + legSwing * (i === 0 ? -1 : 1));
    ctx.moveTo(cx + r * 0.7, cy + i * r * 0.5);
    ctx.lineTo(cx + r * 1.25, cy + i * r * 0.5 - legSwing * (i === 0 ? -1 : 1));
    ctx.stroke();
  }
  ctx.fillStyle = '#1F2937';
  ctx.beginPath();
  ctx.ellipse(cx, cy, r, r * 0.82, 0, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = COLORS.pink;
  ctx.fillRect(cx - r * 0.62, cy - r * 0.72, r * 0.3, r * 1.44);
  ctx.fillRect(cx + r * 0.32, cy - r * 0.72, r * 0.3, r * 1.44);
  ctx.fillStyle = COLORS.hazard;
  ctx.beginPath();
  ctx.arc(cx, cy - r * 0.75, r * 0.22, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = '#FFFFFF';
  ctx.beginPath();
  ctx.arc(cx - r * 0.12, cy - r * 0.82, r * 0.07, 0, Math.PI * 2);
  ctx.arc(cx + r * 0.12, cy - r * 0.82, r * 0.07, 0, Math.PI * 2);
  ctx.fill();
}

export function drawPip(ctx, run, tileSize, nowMs) {
  // Invulnerability blinks Pip translucent instead of hiding him, so the
  // player is never invisible on screen.
  const blinking = run.invulnerableFor > 0 && Math.floor(nowMs / 120) % 2 === 0;
  ctx.save();
  if (blinking) ctx.globalAlpha = 0.35;
  const p = run.player;
  const cx = p.x * tileSize;
  const cy = p.y * tileSize;
  const r = tileSize * 0.36;
  const bob = p.moving ? Math.sin(nowMs / 110) * tileSize * 0.03 : 0;
  ctx.fillStyle = 'rgba(15,23,42,0.2)';
  ctx.beginPath();
  ctx.ellipse(cx, cy + r * 0.85, r * 0.8, r * 0.28, 0, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = COLORS.leaf;
  ctx.beginPath();
  ctx.arc(cx, cy + bob, r, 0, Math.PI * 2);
  ctx.fill();
  ctx.strokeStyle = COLORS.leafDark;
  ctx.lineWidth = Math.max(2, tileSize * 0.08);
  ctx.stroke();
  // Leaf sprout on top.
  ctx.fillStyle = COLORS.leafDark;
  ctx.beginPath();
  ctx.ellipse(cx + r * 0.25, cy - r * 1.05 + bob, r * 0.42, r * 0.2, -0.6, 0, Math.PI * 2);
  ctx.fill();
  ctx.strokeStyle = COLORS.leafDark;
  ctx.beginPath();
  ctx.moveTo(cx, cy - r * 0.85 + bob);
  ctx.lineTo(cx + r * 0.18, cy - r * 1.05 + bob);
  ctx.stroke();
  // Eyes look toward the facing direction.
  const eyeDx = p.facingX * r * 0.18;
  const eyeDy = p.facingY * r * 0.18;
  ctx.fillStyle = COLORS.ink;
  ctx.beginPath();
  ctx.arc(cx - r * 0.32 + eyeDx, cy - r * 0.1 + eyeDy + bob, r * 0.11, 0, Math.PI * 2);
  ctx.arc(cx + r * 0.32 + eyeDx, cy - r * 0.1 + eyeDy + bob, r * 0.11, 0, Math.PI * 2);
  ctx.fill();
  ctx.strokeStyle = COLORS.ink;
  ctx.lineWidth = Math.max(1.5, tileSize * 0.05);
  ctx.beginPath();
  ctx.arc(cx + eyeDx, cy + r * 0.22 + eyeDy + bob, r * 0.28, 0.15 * Math.PI, 0.85 * Math.PI);
  ctx.stroke();
  ctx.restore();
}

export function drawDuskOverlay(ctx, run, tileSize) {
  const grid = run.level.grid;
  const w = grid.width * tileSize;
  const h = grid.height * tileSize;
  const cx = run.player.x * tileSize;
  const cy = run.player.y * tileSize;
  const radius = run.level.def.fogRadius * tileSize;
  // The lit core is the torch radius; a soft falloff ring beyond it keeps
  // the edge readable instead of a hard black circle.
  const falloff = radius * 1.55;
  const gradient = ctx.createRadialGradient(cx, cy, radius * 0.3, cx, cy, falloff);
  gradient.addColorStop(0, 'rgba(15,23,42,0)');
  gradient.addColorStop(0.55, 'rgba(15,23,42,0.08)');
  gradient.addColorStop(0.8, 'rgba(15,23,42,0.55)');
  gradient.addColorStop(1, 'rgba(15,23,42,0.88)');
  ctx.fillStyle = gradient;
  ctx.fillRect(0, 0, w, h);
  // Solid dark beyond the falloff, with a circular hole cut out.
  ctx.beginPath();
  ctx.rect(0, 0, w, h);
  ctx.arc(cx, cy, falloff, 0, Math.PI * 2, true);
  ctx.fillStyle = 'rgba(15,23,42,0.88)';
  ctx.fill('evenodd');
  // Warm torch glow ring so the lit edge reads at a glance.
  ctx.strokeStyle = 'rgba(245,158,11,0.55)';
  ctx.lineWidth = Math.max(2, tileSize * 0.12);
  ctx.beginPath();
  ctx.arc(cx, cy, radius, 0, Math.PI * 2);
  ctx.stroke();
}

export function drawMinimap(ctx, run, mapWidth, mapHeight) {
  const grid = run.level.grid;
  const scale = Math.min(mapWidth / grid.width, mapHeight / grid.height);
  const offsetX = (mapWidth - grid.width * scale) / 2;
  const offsetY = (mapHeight - grid.height * scale) / 2;
  ctx.fillStyle = '#1E1B2E';
  ctx.fillRect(0, 0, mapWidth, mapHeight);
  for (let y = 0; y < grid.height; y++) {
    for (let x = 0; x < grid.width; x++) {
      if (!run.explored.has(tileKey(x, y))) continue;
      ctx.fillStyle = grid.tiles[y][x] === 1 ? COLORS.violet : COLORS.cream;
      ctx.fillRect(offsetX + x * scale, offsetY + y * scale, Math.ceil(scale), Math.ceil(scale));
    }
  }
  const dot = (tx, ty, color, radiusScale) => {
    if (!run.explored.has(tileKey(tx, ty))) return;
    ctx.fillStyle = color;
    ctx.beginPath();
    ctx.arc(offsetX + (tx + 0.5) * scale, offsetY + (ty + 0.5) * scale, Math.max(2.2, scale * radiusScale), 0, Math.PI * 2);
    ctx.fill();
  };
  dot(run.level.exit.x, run.level.exit.y, COLORS.gold, 0.62);
  for (const door of run.level.doors) {
    if (!run.openedDoors.has(tileKey(door.x, door.y))) dot(door.x, door.y, COLORS.pink, 0.5);
  }
  for (const key of run.level.keys) {
    if (!run.collectedKeys.has(tileKey(key.x, key.y))) dot(key.x, key.y, COLORS.gold, 0.42);
  }
  for (const star of run.level.stars) {
    if (!run.collectedStars.has(tileKey(star.x, star.y))) dot(star.x, star.y, COLORS.gold, 0.34);
  }
  const pTileX = Math.floor(run.player.x);
  const pTileY = Math.floor(run.player.y);
  ctx.fillStyle = '#FFFFFF';
  ctx.beginPath();
  ctx.arc(offsetX + (pTileX + 0.5) * scale, offsetY + (pTileY + 0.5) * scale, Math.max(3, scale * 0.55), 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = COLORS.leaf;
  ctx.beginPath();
  ctx.arc(offsetX + (pTileX + 0.5) * scale, offsetY + (pTileY + 0.5) * scale, Math.max(2, scale * 0.38), 0, Math.PI * 2);
  ctx.fill();
}

export function drawHud(run, els) {
  const level = run.level;
  els.levelLabel.textContent = 'Level ' + level.def.n + ' · ' + level.def.name;
  els.timeLabel.textContent = 'Time ' + formatClock(run.timeSeconds) + ' / Par ' + formatClock(level.parSeconds);
  els.stepsLabel.textContent = 'Steps ' + run.steps;
  els.starsLabel.textContent = 'Stars ' + run.collectedStars.size + ' / ' + level.stars.length;
  els.keysLabel.textContent = 'Keys ' + run.keysHeld;
  els.heartsLabel.textContent = 'Hearts ' + run.hearts + ' / 3';
  els.exploredLabel.textContent = 'Explored ' + exploredPercent(run) + '%';
  els.seedLabel.textContent = 'Seed ' + level.def.seed + ' · ' + level.def.cols + 'x' + level.def.rows + ' · ' + level.def.algorithm;
  const hearts = els.heartShapes.querySelectorAll('.heart-shape');
  hearts.forEach((heart, i) => {
    heart.classList.toggle('heart-lost', i >= run.hearts);
  });
}
