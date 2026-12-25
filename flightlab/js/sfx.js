// Sound effects, made on the spot with the Web Audio API (no sound files).
// Browsers only allow sound after a tap or key press, so the first call that
// happens inside one wakes the audio up.

let ctx = null;
let on = true;
let woken = false;

export function setSound(enabled) { on = !!enabled; }
export function soundOn() { return on; }

function audio() {
  if (!on || !woken) return null;
  try {
    if (!ctx) {
      const Ctor = window.AudioContext || window.webkitAudioContext;
      if (!Ctor) return null;
      ctx = new Ctor();
    }
    if (ctx.state === 'suspended') ctx.resume().catch(() => {});
    return ctx;
  } catch {
    return null;
  }
}

/** Call from a tap handler so later sounds are allowed to play. */
export function wake() { woken = true; audio(); }

function tone(freq, { to = freq, start = 0, length = 0.18, gain = 0.16, type = 'sine' } = {}) {
  const ac = audio();
  if (!ac) return;
  try {
    const t = ac.currentTime + start;
    const osc = ac.createOscillator();
    const vol = ac.createGain();
    osc.type = type;
    osc.frequency.setValueAtTime(freq, t);
    osc.frequency.exponentialRampToValueAtTime(Math.max(20, to), t + length);
    vol.gain.setValueAtTime(0.0001, t);
    vol.gain.exponentialRampToValueAtTime(gain, t + 0.012);
    vol.gain.exponentialRampToValueAtTime(0.0001, t + length);
    osc.connect(vol).connect(ac.destination);
    osc.start(t);
    osc.stop(t + length + 0.03);
  } catch { /* sound is a bonus; never let it break the game */ }
}

function noise({ start = 0, length = 0.3, gain = 0.2, from = 600, to = 2400, q = 1.2 } = {}) {
  const ac = audio();
  if (!ac) return;
  try {
    const t = ac.currentTime + start;
    const frames = Math.floor(ac.sampleRate * length);
    const buffer = ac.createBuffer(1, frames, ac.sampleRate);
    const data = buffer.getChannelData(0);
    for (let i = 0; i < frames; i++) data[i] = Math.random() * 2 - 1;
    const src = ac.createBufferSource();
    src.buffer = buffer;
    const filter = ac.createBiquadFilter();
    filter.type = 'bandpass';
    filter.Q.value = q;
    filter.frequency.setValueAtTime(from, t);
    filter.frequency.exponentialRampToValueAtTime(to, t + length);
    const vol = ac.createGain();
    vol.gain.setValueAtTime(0.0001, t);
    vol.gain.exponentialRampToValueAtTime(gain, t + length * 0.25);
    vol.gain.exponentialRampToValueAtTime(0.0001, t + length);
    src.connect(filter).connect(vol).connect(ac.destination);
    src.start(t);
  } catch { /* see above */ }
}

// Kept deliberately quiet and few: air and paper sounds, and one soft chime
// when a mission is won. Nothing beeps on every tap.
export const whoosh = () => noise({ length: 0.34, gain: 0.1, from: 420, to: 1500, q: 0.7 });
export const land = () => noise({ length: 0.12, gain: 0.07, from: 520, to: 180, q: 0.6 });
export const bonk = () => { tone(120, { to: 70, length: 0.16, gain: 0.1, type: 'sine' }); noise({ length: 0.07, gain: 0.06, from: 260, to: 120, q: 0.6 }); };
export const ding = () => tone(1047, { length: 0.3, gain: 0.045 });
export const star = () => tone(784, { length: 0.35, gain: 0.045 });
export const win = () => [523, 659, 784].forEach((f, i) => tone(f, { start: i * 0.13, length: 0.45, gain: 0.05 }));
export const oops = () => {};
export const tick = () => {};
export const windup = () => {};
// The rubber band letting go: a quick low twang.
export const twang = () => { tone(180, { to: 70, length: 0.22, gain: 0.09, type: 'triangle' }); noise({ length: 0.2, gain: 0.08, from: 700, to: 2200, q: 0.8 }); };
