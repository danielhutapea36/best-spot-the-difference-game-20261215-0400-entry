// audio.js — every sound is synthesised with WebAudio; there are no
// audio files. The context is created lazily on the first user gesture
// (browsers block audio before one), and every call is guarded so the
// game plays silently — never crashes — when audio is unavailable,
// muted, or running headless.
let ctx = null;
let muted = false;

function ensureContext() {
  if (ctx) return ctx;
  try {
    const AC = window.AudioContext || window.webkitAudioContext;
    if (!AC) return null;
    ctx = new AC();
  } catch {
    ctx = null;
  }
  return ctx;
}

// One short tone: a sine or triangle blip that slides from f0 to f1.
function blip({ type = 'sine', from = 440, to = 440, at = 0, dur = 0.12, gain = 0.18 }) {
  const ac = ensureContext();
  if (!ac || muted) return;
  try {
    if (ac.state === 'suspended') void ac.resume();
    const t0 = ac.currentTime + at;
    const osc = ac.createOscillator();
    const amp = ac.createGain();
    osc.type = type;
    osc.frequency.setValueAtTime(from, t0);
    osc.frequency.exponentialRampToValueAtTime(Math.max(1, to), t0 + dur);
    amp.gain.setValueAtTime(gain, t0);
    amp.gain.exponentialRampToValueAtTime(0.001, t0 + dur);
    osc.connect(amp);
    amp.connect(ac.destination);
    osc.start(t0);
    osc.stop(t0 + dur + 0.02);
  } catch {
    // Sound is garnish; a failure here must never stop the game.
  }
}

export const audio = {
  get muted() {
    return muted;
  },
  toggleMute() {
    muted = !muted;
    return muted;
  },
  // Call from a real user gesture so the browser lets audio start.
  unlock() {
    ensureContext();
  },
  // A happy pop when a difference is found; higher as the streak grows.
  find(streak = 0) {
    const base = 520 + Math.min(streak, 8) * 40;
    blip({ type: 'sine', from: base, to: base * 1.6, dur: 0.14, gain: 0.2 });
    blip({ type: 'triangle', from: base * 2, to: base * 2.4, at: 0.05, dur: 0.1, gain: 0.1 });
  },
  // A low buzz for a wrong click.
  miss() {
    blip({ type: 'sawtooth', from: 160, to: 90, dur: 0.18, gain: 0.12 });
  },
  // A soft chime when a hint is spent.
  hint() {
    blip({ type: 'sine', from: 880, to: 880, dur: 0.1, gain: 0.12 });
    blip({ type: 'sine', from: 1320, to: 1320, at: 0.09, dur: 0.14, gain: 0.1 });
  },
  // A rising arpeggio when a scene clears.
  clear() {
    [523, 659, 784, 1047].forEach((f, i) =>
      blip({ type: 'triangle', from: f, to: f, at: i * 0.09, dur: 0.22, gain: 0.16 }),
    );
  },
  // A short tick when the timer drops under ten seconds.
  tick() {
    blip({ type: 'square', from: 980, to: 980, dur: 0.05, gain: 0.05 });
  },
};
