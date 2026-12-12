// Procedural WebAudio sound for Bramble & Bloom. No audio files: every
// effect is a short oscillator shape, and the music is a quiet pentatonic
// pluck loop. Sound starts after the first user interaction.

let audioContext = null;
let masterGain = null;
let musicGain = null;
let musicTimer = null;
let musicStep = 0;
let muted = false;

const PENTATONIC = [261.63, 293.66, 329.63, 392.0, 440.0, 523.25, 587.33, 659.25];
const MELODY = [0, 2, 4, 2, 5, 4, 2, 1, 0, 2, 4, 7, 5, 4, 2, 1];

export function isMuted() {
  return muted;
}

export function setMuted(value) {
  muted = value;
  if (masterGain) masterGain.gain.value = muted ? 0 : 0.9;
}

export function ensureAudio() {
  if (audioContext) {
    if (audioContext.state === 'suspended') audioContext.resume();
    return;
  }
  const AC = window.AudioContext || window.webkitAudioContext;
  if (!AC) return;
  audioContext = new AC();
  masterGain = audioContext.createGain();
  masterGain.gain.value = muted ? 0 : 0.9;
  masterGain.connect(audioContext.destination);
  musicGain = audioContext.createGain();
  musicGain.gain.value = 0.16;
  musicGain.connect(masterGain);
  startMusicLoop();
}

function tone(freq, duration, type, volume, slideTo) {
  if (!audioContext || muted) return;
  const now = audioContext.currentTime;
  const osc = audioContext.createOscillator();
  const gain = audioContext.createGain();
  osc.type = type;
  osc.frequency.setValueAtTime(freq, now);
  if (slideTo) osc.frequency.exponentialRampToValueAtTime(slideTo, now + duration);
  gain.gain.setValueAtTime(volume, now);
  gain.gain.exponentialRampToValueAtTime(0.001, now + duration);
  osc.connect(gain);
  gain.connect(masterGain);
  osc.start(now);
  osc.stop(now + duration + 0.02);
}

export function playStepTick() {
  tone(180 + (musicStep % 3) * 20, 0.05, 'triangle', 0.05);
}

export function playStarPickup() {
  tone(880, 0.12, 'sine', 0.22);
  setTimeout(() => tone(1318.5, 0.16, 'sine', 0.18), 60);
}

export function playKeyPickup() {
  tone(659.25, 0.1, 'square', 0.1);
  setTimeout(() => tone(987.77, 0.14, 'square', 0.1), 70);
}

export function playDoorOpen() {
  tone(220, 0.28, 'sawtooth', 0.1, 440);
  setTimeout(() => tone(523.25, 0.18, 'triangle', 0.16), 120);
}

export function playHurtBuzz() {
  tone(140, 0.25, 'sawtooth', 0.22, 70);
}

export function playWinJingle() {
  const notes = [523.25, 659.25, 783.99, 1046.5];
  notes.forEach((freq, i) => setTimeout(() => tone(freq, 0.3, 'triangle', 0.22), i * 120));
}

export function playFailDescent() {
  const notes = [392, 329.63, 261.63, 196];
  notes.forEach((freq, i) => setTimeout(() => tone(freq, 0.3, 'triangle', 0.2), i * 150));
}

export function playUiClick() {
  tone(660, 0.06, 'sine', 0.14);
}

function pluckNote(freq) {
  if (!audioContext || muted) return;
  const now = audioContext.currentTime;
  const osc = audioContext.createOscillator();
  const gain = audioContext.createGain();
  osc.type = 'triangle';
  osc.frequency.setValueAtTime(freq, now);
  gain.gain.setValueAtTime(0.5, now);
  gain.gain.exponentialRampToValueAtTime(0.001, now + 0.55);
  osc.connect(gain);
  gain.connect(musicGain);
  osc.start(now);
  osc.stop(now + 0.6);
}

export function startMusicLoop() {
  if (musicTimer || !audioContext) return;
  musicTimer = setInterval(() => {
    if (muted) return;
    const note = PENTATONIC[MELODY[musicStep % MELODY.length]];
    pluckNote(note);
    if (musicStep % 4 === 0) pluckNote(note / 2);
    musicStep++;
  }, 430);
}

export function playRunEvent(eventName) {
  if (eventName === 'step') playStepTick();
  else if (eventName === 'star') playStarPickup();
  else if (eventName === 'key') playKeyPickup();
  else if (eventName === 'door') playDoorOpen();
  else if (eventName === 'hurt') playHurtBuzz();
  else if (eventName === 'win') playWinJingle();
  else if (eventName === 'fail') playFailDescent();
}
