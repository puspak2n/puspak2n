// The coach: after a flight, it tries a small change to each setting in the
// simulator, sees which one helps the most, and says so using the pilot's
// own numbers. It points the way and explains why; it does not hand over
// the best answer. In a mission it aims at that mission's goal (a mat, a
// ring, time in the air), not simply at distance.

import { simulate, LIMITS } from './physics.js';

// What to try for each setting, how to write it in code, and why it matters.
const KNOBS = [
  { key: 'speed', step: 3, code: (v) => `speed=${v}`, kind: 'throw', min: 1,
    up: 'More speed gives the plane more energy to spend.',
    down: 'This plane is going too fast for its wings: it zooms up and wastes its energy.' },
  { key: 'angle', step: 5, code: (v) => `angle=${v}`, kind: 'throw', min: LIMITS.angle[0], max: LIMITS.angle[1],
    up: 'Aiming higher gives it more room to glide.',
    down: 'Aiming lower keeps it from climbing, slowing down and stalling.' },
  { key: 'wingspan', step: 1, code: (v) => `plane.wingspan = ${v}`, kind: 'design', min: LIMITS.wingspan[0], max: LIMITS.wingspan[1],
    up: 'Wider wings make more lift, so it floats longer.',
    down: 'Narrower wings have less drag, so a fast plane keeps its speed.' },
  { key: 'length', step: 1, code: (v) => `plane.length = ${v}`, kind: 'design', min: LIMITS.length[0], max: LIMITS.length[1],
    up: 'A longer plane has more wing and is steadier.',
    down: 'A shorter plane has less wing to drag through the air.' },
  { key: 'noseClips', step: 1, code: (v) => `plane.nose_clips = ${v}`, kind: 'design', min: LIMITS.noseClips[0], max: LIMITS.noseClips[1],
    up: 'Weight on the nose stops it rearing up and stalling.',
    down: 'Less weight means the wings have less to carry.' },
  { key: 'elevator', step: 2, code: (v) => `plane.elevator = ${v}`, kind: 'design', min: LIMITS.elevator[0], max: LIMITS.elevator[1],
    up: 'Bending the back edge up lifts the nose, so a slow plane does not dive.',
    down: 'Less up-bend stops a fast plane from ballooning upward.' },
  { key: 'motor', step: 1, code: (v) => `plane.motor = ${v}`, kind: 'design', min: LIMITS.motor[0], max: LIMITS.motor[1],
    up: 'More power pushes harder, so it climbs and keeps its speed.',
    down: 'Too much power makes it rear up and stall, and drains the battery faster.' },
  { key: 'battery', step: 1, code: (v) => `plane.battery = ${v}`, kind: 'design', min: LIMITS.battery[0], max: LIMITS.battery[1],
    up: 'More cells keep the motor running longer.',
    down: 'Every cell is weight the wings have to carry.' },
];

/**
 * flight: the result of the last throw. arena: { length, ceiling, wind, obstacles }.
 * allowed: setting names the pilot may change; maxSpeed: 30 by hand, 60 with the launcher.
 * Returns { text } or null when there is nothing useful to say.
 */
export function coach(flight, arena, { allowed = [], maxSpeed = 30, precision = 1, keep = [], score = (f) => f.distance, code = null, quietAtTop = false } = {}) {
  const design = flight.design;
  const launch = { speed: flight.launch.speed, angle: flight.launch.angle, height: flight.launch.height };
  const usesLauncher = !!flight.launch.pull;
  // `keep` lists settings a mission says must not change (for example "keep speed 30").
  const may = (knob) => !keep.includes(knob.key) && (knob.kind === 'throw' || allowed.includes(knob.key === 'noseClips' ? 'nose_clips' : knob.key));
  const base = score(flight);
  let best = null;
  for (const knob of KNOBS.filter(may)) {
    const now = knob.kind === 'throw' ? launch[knob.key] : design[knob.key];
    const step = knob.key === 'speed' && usesLauncher ? 5 : knob.step;   // one inch of pull is 5 ft/s
    for (const dir of [1, -1]) {
      const next = Math.round((now + dir * step) * 10) / 10;
      const hi = knob.key === 'speed' ? maxSpeed : knob.max;
      if (next > hi || next < knob.min) continue;
      const d2 = knob.kind === 'design' ? { ...design, [knob.key]: next } : design;
      const l2 = knob.kind === 'throw' ? { ...launch, [knob.key]: next } : launch;
      const tried = simulate(d2, l2, arena, { precision });
      const gain = score(tried) - base;
      if (!best || gain > best.gain) best = { knob, now, next, dir, gain };
    }
  }
  if (!best || best.gain < 0.5) {
    if (quietAtTop) return null;
    return { text: 'Coach: small changes will not beat this one. You are near the top of this hill. Try a different plane style, or change two things at once.' };
  }
  const { knob, now, next, dir } = best;
  let have = knob.code(now), tryThis = knob.code(next);
  if (knob.key === 'speed' && usesLauncher) { have = `pull=${now / 5}`; tryThis = `pull=${next / 5}`; }
  // A setting the pilot has not written yet is a new line to add, not a number to change.
  const word = knob.key === 'noseClips' ? 'nose_clips' : knob.key;
  if (code !== null && knob.kind === 'design' && !new RegExp(`plane\\.${word}\\b`).test(code)) {
    return { text: `Coach: there is a setting you have not used yet. Add a line: ${tryThis}. ${dir > 0 ? knob.up : knob.down}` };
  }
  return { text: `Coach: you have ${have}. Try ${dir > 0 ? 'more' : 'less'}, like ${tryThis}. ${dir > 0 ? knob.up : knob.down}` };
}

/** What "better" means for a mission, as a number to push up. */
export function missionScore(mission) {
  if (mission.coach === 'time') return (f) => f.time * 4;
  if (mission.mark && mission.mark.kind === 'mat') {
    const mid = (mission.mark.from + mission.mark.to) / 2;
    return (f) => -Math.abs(f.distance - mid);
  }
  // Hitting something is worse than any clean flight; among hits, higher and farther is closer to clearing it.
  return (f) => (f.events.length ? -200 + f.events[0].y * 8 + f.events[0].x + f.launch.speed * 0.3 : f.distance);
}
