// Controls for Bramble & Bloom: keyboard arrows and WASD with input
// buffering, mouse or tap click-to-walk, a press-and-hold D-pad, and
// canvas swipes. Pause, restart, mute and overlay keys are handled here
// and reported to main through callbacks.

import { setBufferedDirection, setClickTarget } from './state.js';

const KEY_DIRS = {
  ArrowUp: [0, -1],
  ArrowDown: [0, 1],
  ArrowLeft: [-1, 0],
  ArrowRight: [1, 0],
  KeyW: [0, -1],
  KeyS: [0, 1],
  KeyA: [-1, 0],
  KeyD: [1, 0],
};

export function attachKeyboard(runRef, callbacks) {
  const held = new Set();
  const applyHeld = () => {
    const run = runRef();
    if (!run) return;
    const last = [...held].pop();
    if (last) {
      const [dx, dy] = KEY_DIRS[last];
      setBufferedDirection(run, dx, dy);
    } else {
      run.player.bufferedX = 0;
      run.player.bufferedY = 0;
      run.player.dirX = 0;
      run.player.dirY = 0;
    }
  };
  window.addEventListener('keydown', (event) => {
    if (KEY_DIRS[event.code]) {
      event.preventDefault();
      held.add(event.code);
      applyHeld();
      callbacks.onFirstInput();
      return;
    }
    if (event.code === 'KeyP' || event.code === 'Escape') callbacks.onPauseKey();
    else if (event.code === 'KeyR') callbacks.onRestartKey();
    else if (event.code === 'KeyM') callbacks.onMuteKey();
    else if (event.code === 'Enter') callbacks.onConfirmKey();
  });
  window.addEventListener('keyup', (event) => {
    if (KEY_DIRS[event.code]) {
      held.delete(event.code);
      applyHeld();
    }
  });
  window.addEventListener('blur', () => {
    held.clear();
    applyHeld();
  });
}

export function attachCanvasPointer(canvas, runRef, tileSizeRef, callbacks) {
  let touchStart = null;
  const toTile = (clientX, clientY) => {
    const rect = canvas.getBoundingClientRect();
    const scaleX = canvas.width / rect.width;
    const scaleY = canvas.height / rect.height;
    const tileSize = tileSizeRef();
    return {
      x: Math.floor(((clientX - rect.left) * scaleX) / tileSize),
      y: Math.floor(((clientY - rect.top) * scaleY) / tileSize),
    };
  };
  canvas.addEventListener('pointerdown', (event) => {
    callbacks.onFirstInput();
    touchStart = { x: event.clientX, y: event.clientY, time: performance.now() };
  });
  canvas.addEventListener('pointerup', (event) => {
    const run = runRef();
    if (!run || !touchStart) return;
    const dx = event.clientX - touchStart.x;
    const dy = event.clientY - touchStart.y;
    const dist = Math.hypot(dx, dy);
    if (dist > 24) {
      // A swipe sets a direction, like a flick on the D-pad.
      if (Math.abs(dx) > Math.abs(dy)) setBufferedDirection(run, dx > 0 ? 1 : -1, 0);
      else setBufferedDirection(run, 0, dy > 0 ? 1 : -1);
      setTimeout(() => {
        if (run.player.bufferedX !== 0 || run.player.bufferedY !== 0) {
          run.player.bufferedX = 0;
          run.player.bufferedY = 0;
          run.player.dirX = 0;
          run.player.dirY = 0;
        }
      }, 650);
    } else {
      setClickTarget(run, toTile(event.clientX, event.clientY));
    }
    touchStart = null;
  });
}

export function attachDpad(buttons, runRef, callbacks) {
  for (const button of buttons) {
    const dx = Number(button.dataset.dx);
    const dy = Number(button.dataset.dy);
    const press = (event) => {
      event.preventDefault();
      callbacks.onFirstInput();
      const run = runRef();
      if (run) setBufferedDirection(run, dx, dy);
      button.classList.add('dpad-active');
    };
    const release = () => {
      button.classList.remove('dpad-active');
      const run = runRef();
      if (run && run.player.bufferedX === dx && run.player.bufferedY === dy) {
        run.player.bufferedX = 0;
        run.player.bufferedY = 0;
        run.player.dirX = 0;
        run.player.dirY = 0;
      }
    };
    button.addEventListener('pointerdown', press);
    button.addEventListener('pointerup', release);
    button.addEventListener('pointerleave', release);
    button.addEventListener('pointercancel', release);
  }
}
