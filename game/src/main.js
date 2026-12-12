// Boot, screen switching and the game loop for Bramble & Bloom. Screens
// are DOM overlays over the canvas frame: title, level select, pause,
// win, fail and help. Shot mode (?shot=cover and friends) stages a real
// simulated run for screenshots and marks the document ready.

import { buildAllLevels, buildLevel, formatClock, LEVEL_DEFS, TIER_NAMES } from './levels.js';
import { createRunState, exploredPercent, updateRun, winRating } from './state.js';
import { computeTileSize, drawHud, drawMaze, drawMinimap } from './render.js';
import { ensureAudio, isMuted, playRunEvent, playUiClick, setMuted } from './audio.js';
import { attachCanvasPointer, attachDpad, attachKeyboard } from './input.js';
import { stageCoverShot, stageDuskShot, stageWinShot } from './shots.js';

const SAVE_KEY = 'bramble-bloom-save-v1';
const MAX_CANVAS_W = 860;
const MAX_CANVAS_H = 470;

const els = {};
let run = null;
let currentLevelNumber = 1;
let screen = 'title';
let tileSize = 20;
let lastFrameMs = 0;
let levelCardTimer = null;
let save = loadSave();

function loadSave() {
  const fallback = { unlocked: 1, best: {}, muted: false };
  try {
    const raw = localStorage.getItem(SAVE_KEY);
    if (!raw) return fallback;
    const parsed = JSON.parse(raw);
    return {
      unlocked: Math.max(1, Math.min(12, parsed.unlocked || 1)),
      best: parsed.best || {},
      muted: Boolean(parsed.muted),
    };
  } catch (err) {
    return fallback;
  }
}

function storeSave() {
  try {
    localStorage.setItem(SAVE_KEY, JSON.stringify(save));
  } catch (err) {
    // Storage can be unavailable; the game still plays without saving.
  }
}

function grabElements() {
  const ids = [
    'game-canvas', 'map-canvas', 'hud-level', 'hud-time', 'hud-steps', 'hud-stars',
    'hud-keys', 'hud-hearts-text', 'heart-shapes', 'hud-explored', 'hud-seed',
    'panel-level', 'panel-goal', 'overlay-title', 'overlay-levels', 'overlay-pause',
    'overlay-win', 'overlay-fail', 'overlay-help', 'level-grid', 'win-stats',
    'fail-stats', 'win-rating', 'level-card', 'level-card-tier', 'level-card-name',
    'level-card-meta', 'btn-mute', 'btn-pause-mute',
  ];
  for (const id of ids) els[id] = document.getElementById(id);
  els.canvas = els['game-canvas'];
  els.mapCanvas = els['map-canvas'];
  els.hud = {
    levelLabel: els['hud-level'],
    timeLabel: els['hud-time'],
    stepsLabel: els['hud-steps'],
    starsLabel: els['hud-stars'],
    keysLabel: els['hud-keys'],
    heartsLabel: els['hud-hearts-text'],
    exploredLabel: els['hud-explored'],
    seedLabel: els['hud-seed'],
    heartShapes: els['heart-shapes'],
  };
}

function showOverlay(name) {
  screen = name;
  const map = {
    title: 'overlay-title',
    levels: 'overlay-levels',
    pause: 'overlay-pause',
    win: 'overlay-win',
    fail: 'overlay-fail',
    help: 'overlay-help',
    playing: null,
  };
  for (const key of Object.keys(map)) {
    const id = map[key];
    if (id) els[id].classList.toggle('hidden', key !== name);
  }
}

function sizeCanvasForLevel(level) {
  tileSize = computeTileSize(level.grid, MAX_CANVAS_W, MAX_CANVAS_H);
  els.canvas.width = level.grid.width * tileSize;
  els.canvas.height = level.grid.height * tileSize;
}

function showLevelCard(level) {
  els['level-card-tier'].textContent = 'Tier ' + level.def.tierName + ' · Level ' + level.def.n + ' of 12';
  els['level-card-name'].textContent = level.def.name;
  els['level-card-meta'].textContent = 'Seed ' + level.def.seed + ' · Par ' + formatClock(level.parSeconds)
    + (level.def.fog ? ' · Dusk: torch radius ' + level.def.fogRadius + ' tiles' : '');
  els['level-card'].classList.remove('hidden');
  if (levelCardTimer) clearTimeout(levelCardTimer);
  levelCardTimer = setTimeout(() => els['level-card'].classList.add('hidden'), 2400);
}

function startLevel(levelNumber, options) {
  const opts = options || {};
  currentLevelNumber = levelNumber;
  const level = buildLevel(levelNumber);
  run = createRunState(level);
  sizeCanvasForLevel(level);
  els['panel-level'].textContent = 'Level ' + level.def.n + ' of 12 · Tier ' + level.def.tierName
    + ' · ' + level.def.cols + 'x' + level.def.rows + ' · Par ' + formatClock(level.parSeconds);
  els['panel-goal'].textContent = level.def.fog
    ? 'Reach the gold EXIT gate. Dusk: only the torch radius around Pip is lit.'
    : 'Reach the gold EXIT gate.';
  showOverlay('playing');
  if (!opts.skipCard) showLevelCard(level);
  renderFrame(performance.now());
}

function buildLevelSelect() {
  const grid = els['level-grid'];
  grid.innerHTML = '';
  const levels = buildAllLevels();
  for (let tier = 0; tier < 3; tier++) {
    const heading = document.createElement('h3');
    heading.className = 'tier-heading';
    heading.textContent = 'Tier ' + TIER_NAMES[tier];
    grid.appendChild(heading);
    const row = document.createElement('div');
    row.className = 'tier-row';
    for (const level of levels) {
      if (level.def.tier !== tier) continue;
      const button = document.createElement('button');
      button.type = 'button';
      button.className = 'level-btn';
      const locked = level.def.n > save.unlocked;
      button.disabled = locked;
      const best = save.best[level.def.n];
      const starsText = best ? 'Best rating ' + best.rating + ' of 3 · Best time ' + formatClock(best.time) : 'Not finished yet';
      button.innerHTML = '<span class="level-btn-title">'
        + level.def.n + '. ' + level.def.name + (locked ? ' (locked)' : '') + '</span>'
        + '<span class="level-btn-meta">' + level.def.cols + 'x' + level.def.rows + ' · ' + level.def.algorithm
        + ' · Par ' + formatClock(level.parSeconds) + (level.def.fog ? ' · Dusk' : '') + '</span>'
        + '<span class="level-btn-stars">' + starsText + '</span>';
      button.addEventListener('click', () => {
        playUiClick();
        startLevel(level.def.n);
      });
      row.appendChild(button);
    }
    grid.appendChild(row);
  }
}

function fillStats(listEl, runState) {
  const level = runState.level;
  const rows = [
    ['Time', formatClock(runState.timeSeconds)],
    ['Par', formatClock(level.parSeconds)],
    ['Steps', String(runState.steps)],
    ['Stars', runState.collectedStars.size + ' of ' + level.stars.length],
    ['Hits', String(runState.hits)],
    ['Explored', exploredPercent(runState) + '%'],
  ];
  listEl.innerHTML = rows.map(([k, v]) => '<dt>' + k + '</dt><dd>' + v + '</dd>').join('');
}

function onRunFinished() {
  if (run.status === 'won') {
    const rating = winRating(run);
    els['win-rating'].textContent = 'Rating: ' + rating + ' of 3 stars';
    fillStats(els['win-stats'], run);
    const n = run.level.def.n;
    const previous = save.best[n];
    if (!previous || rating > previous.rating || (rating === previous.rating && run.timeSeconds < previous.time)) {
      save.best[n] = { rating, time: Math.round(run.timeSeconds * 10) / 10 };
    }
    if (n >= save.unlocked && n < 12) save.unlocked = n + 1;
    storeSave();
    document.getElementById('btn-win-next').disabled = n >= 12;
    document.getElementById('btn-win-next').textContent = n >= 12 ? 'Last level done' : 'Next level';
    showOverlay('win');
  } else if (run.status === 'failed') {
    fillStats(els['fail-stats'], run);
    showOverlay('fail');
  }
}

function renderFrame(nowMs) {
  if (!run) return;
  const ctx = els.canvas.getContext('2d');
  drawMaze(ctx, run, tileSize, nowMs);
  const mapCtx = els.mapCanvas.getContext('2d');
  drawMinimap(mapCtx, run, els.mapCanvas.width, els.mapCanvas.height);
  drawHud(run, els.hud);
}

function gameLoop(nowMs) {
  requestAnimationFrame(gameLoop);
  if (!run) return;
  const dt = Math.min(0.05, Math.max(0, (nowMs - lastFrameMs) / 1000 || 0));
  lastFrameMs = nowMs;
  if (screen === 'playing' && run.status === 'playing') {
    updateRun(run, dt);
    for (const eventName of run.events) playRunEvent(eventName);
    run.events.length = 0;
    if (run.status !== 'playing') onRunFinished();
  }
  renderFrame(nowMs);
}

function updateMuteButtons() {
  const label = isMuted() ? 'Sound: off' : 'Sound: on';
  els['btn-mute'].textContent = label;
  els['btn-pause-mute'].textContent = label;
}

function toggleMute() {
  setMuted(!isMuted());
  save.muted = isMuted();
  storeSave();
  updateMuteButtons();
}

function togglePause() {
  if (screen === 'playing') showOverlay('pause');
  else if (screen === 'pause') showOverlay('playing');
}

function confirmPrimary() {
  if (screen === 'title') startLevel(Math.min(save.unlocked, 12));
  else if (screen === 'win' && currentLevelNumber < 12) startLevel(currentLevelNumber + 1);
  else if (screen === 'fail') startLevel(currentLevelNumber);
  else if (screen === 'pause') showOverlay('playing');
  else if (screen === 'help') showOverlay(run && run.status === 'playing' ? 'playing' : 'title');
}

function wireButtons() {
  const click = (id, fn) => document.getElementById(id).addEventListener('click', () => { ensureAudio(); playUiClick(); fn(); });
  click('btn-play', () => startLevel(Math.min(save.unlocked, 12)));
  click('btn-title-help', () => showOverlay('help'));
  click('btn-title-levels', () => { buildLevelSelect(); showOverlay('levels'); });
  click('btn-levels-back', () => showOverlay(run && run.status === 'playing' ? 'playing' : 'title'));
  click('btn-resume', () => showOverlay('playing'));
  click('btn-pause-restart', () => startLevel(currentLevelNumber));
  click('btn-pause-levels', () => { buildLevelSelect(); showOverlay('levels'); });
  click('btn-pause-mute', toggleMute);
  click('btn-win-next', () => { if (currentLevelNumber < 12) startLevel(currentLevelNumber + 1); });
  click('btn-win-replay', () => startLevel(currentLevelNumber));
  click('btn-win-levels', () => { buildLevelSelect(); showOverlay('levels'); });
  click('btn-fail-retry', () => startLevel(currentLevelNumber));
  click('btn-fail-levels', () => { buildLevelSelect(); showOverlay('levels'); });
  click('btn-help-close', () => showOverlay(run && run.status === 'playing' ? 'playing' : 'title'));
  click('btn-pause', togglePause);
  click('btn-restart', () => startLevel(currentLevelNumber));
  click('btn-mute', toggleMute);
  click('btn-help', () => showOverlay('help'));
  click('btn-levels', () => { buildLevelSelect(); showOverlay('levels'); });
}

function runShotMode(shotName) {
  if (shotName === 'title') {
    const level = buildLevel(5);
    run = createRunState(level);
    sizeCanvasForLevel(level);
    showOverlay('title');
  } else if (shotName === 'cover') {
    const level = buildLevel(5);
    run = stageCoverShot(level);
    currentLevelNumber = 5;
    sizeCanvasForLevel(level);
    showOverlay('playing');
  } else if (shotName === 'dusk') {
    const level = buildLevel(9);
    run = stageDuskShot(level);
    currentLevelNumber = 9;
    sizeCanvasForLevel(level);
    showOverlay('playing');
  } else if (shotName === 'win') {
    const level = buildLevel(4);
    run = stageWinShot(level);
    currentLevelNumber = 4;
    sizeCanvasForLevel(level);
    onRunFinished();
  }
  els['panel-level'].textContent = 'Level ' + run.level.def.n + ' of 12 · Tier ' + run.level.def.tierName
    + ' · ' + run.level.def.cols + 'x' + run.level.def.rows + ' · Par ' + formatClock(run.level.parSeconds);
  els['panel-goal'].textContent = run.level.def.fog
    ? 'Reach the gold EXIT gate. Dusk: only the torch radius around Pip is lit.'
    : 'Reach the gold EXIT gate.';
  renderFrame(1200);
  document.body.dataset.ready = '1';
}

function boot() {
  grabElements();
  setMuted(save.muted);
  updateMuteButtons();
  wireButtons();
  attachKeyboard(() => run, {
    onFirstInput: ensureAudio,
    onPauseKey: togglePause,
    onRestartKey: () => { if (screen === 'playing' || screen === 'pause') startLevel(currentLevelNumber); },
    onMuteKey: toggleMute,
    onConfirmKey: confirmPrimary,
  });
  attachCanvasPointer(els.canvas, () => run, () => tileSize, { onFirstInput: ensureAudio });
  attachDpad(document.querySelectorAll('.dpad-btn'), () => run, { onFirstInput: ensureAudio });

  const params = new URLSearchParams(window.location.search);
  const shot = params.get('shot');
  if (shot) {
    runShotMode(shot);
    return;
  }
  const level = buildLevel(1);
  run = createRunState(level);
  sizeCanvasForLevel(level);
  showOverlay('title');
  renderFrame(performance.now());
  requestAnimationFrame(gameLoop);
}

boot();
