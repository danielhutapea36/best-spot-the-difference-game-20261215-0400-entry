// audio.js — every sound is synthesised with WebAudio, no audio files.
// A short blip on a find, a low buzz on a miss, a rising chime on a win,
// a soft tick when the hint fires. Mute is a plain flag; nothing is loaded.
let ctx = null;
let muted = false;

function audioCtx() {
  if (ctx === null) {
    const AC = window.AudioContext || window.webkitAudioContext;
    if (!AC) return null;
    ctx = new AC();
  }
  if (ctx.state === 'suspended') ctx.resume().catch(() => {});
  return ctx;
}

/** Call from the first user gesture so the browser allows sound. */
export function unlockAudio() {
  audioCtx();
}

export function setMuted(value) {
  muted = value;
}

export function isMuted() {
  return muted;
}

function tone(freq, seconds, type, gainValue, when = 0, slideTo = null) {
  if (muted) return;
  const ac = audioCtx();
  if (ac === null) return;
  const start = ac.currentTime + when;
  const osc = ac.createOscillator();
  const gain = ac.createGain();
  osc.type = type;
  osc.frequency.setValueAtTime(freq, start);
  if (slideTo !== null) osc.frequency.exponentialRampToValueAtTime(slideTo, start + seconds);
  gain.gain.setValueAtTime(0.0001, start);
  gain.gain.exponentialRampToValueAtTime(gainValue, start + 0.012);
  gain.gain.exponentialRampToValueAtTime(0.0001, start + seconds);
  osc.connect(gain);
  gain.connect(ac.destination);
  osc.start(start);
  osc.stop(start + seconds + 0.05);
}

export function playFind() {
  tone(660, 0.12, 'sine', 0.18);
  tone(990, 0.16, 'sine', 0.16, 0.07);
}

export function playMiss() {
  tone(140, 0.18, 'sawtooth', 0.07, 0, 90);
}

export function playHint() {
  tone(880, 0.1, 'triangle', 0.12);
  tone(1174, 0.14, 'triangle', 0.1, 0.09);
}

export function playWin() {
  [523, 659, 784, 1046].forEach((freq, i) => tone(freq, 0.22, 'sine', 0.16, i * 0.11));
}

export function playClick() {
  tone(520, 0.05, 'square', 0.05);
}

export function playTick() {
  tone(1046, 0.05, 'sine', 0.06);
}
