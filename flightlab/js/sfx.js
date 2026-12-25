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

export const whoosh = () => noise({ length: 0.42, gain: 0.26, from: 500, to: 3200 });
export const land = () => { noise({ length: 0.16, gain: 0.2, from: 900, to: 260, q: 0.8 }); tone(150, { to: 80, length: 0.12, gain: 0.12, type: 'triangle' }); };
export const bonk = () => { tone(190, { to: 55, length: 0.26, gain: 0.3, type: 'triangle' }); noise({ length: 0.1, gain: 0.22, from: 300, to: 120, q: 0.6 }); };
export const ding = () => { tone(988, { length: 0.14, gain: 0.16 }); tone(1480, { start: 0.09, length: 0.3, gain: 0.16 }); };
export const star = () => { tone(784, { length: 0.12 }); tone(1175, { start: 0.1, length: 0.25 }); };
export const win = () => [523, 659, 784, 1047, 1319].forEach((f, i) => tone(f, { start: i * 0.11, length: 0.3, gain: 0.17, type: 'triangle' }));
export const oops = () => { tone(330, { to: 262, length: 0.2, gain: 0.12, type: 'triangle' }); tone(247, { to: 196, start: 0.19, length: 0.26, gain: 0.12, type: 'triangle' }); };
export const tick = () => tone(660, { length: 0.05, gain: 0.08, type: 'square' });
export const windup = () => tone(220, { to: 440, length: 0.38, gain: 0.07, type: 'sawtooth' });
