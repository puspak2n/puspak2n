// Turns a mission into the settings the Python runner needs, and scores a run.
import { LIMITS, DEFAULT_DESIGN } from './physics.js';

const SETTINGS = {
  wingspan: {
    key: 'wingspan', min: LIMITS.wingspan[0], max: LIMITS.wingspan[1],
    tooHigh: 'A sheet of paper is only 8.5 inches wide.',
    tooLow: 'A wingspan under 2 inches leaves no wing to fly on.',
  },
  length: {
    key: 'length', min: LIMITS.length[0], max: LIMITS.length[1],
    tooHigh: 'A sheet of paper is only 11 inches long.',
    tooLow: 'A plane shorter than 6 inches cannot hold its folds.',
  },
  nose_clips: {
    key: 'noseClips', min: LIMITS.noseClips[0], max: LIMITS.noseClips[1],
    tooHigh: 'The nose can hold 5 paper clips at most.',
    tooLow: 'You cannot have fewer than 0 paper clips.',
  },
  motor: {
    key: 'motor', min: LIMITS.motor[0], max: LIMITS.motor[1],
    tooHigh: 'The motor has 5 power steps at most.',
    tooLow: 'Motor power cannot be less than 0. Use 0 for no motor.',
  },
  battery: {
    key: 'battery', min: LIMITS.battery[0], max: LIMITS.battery[1],
    tooHigh: 'The plane can carry 6 battery cells at most.',
    tooLow: 'The motor needs at least 1 battery cell.',
  },
  elevator: {
    key: 'elevator', min: LIMITS.elevator[0], max: LIMITS.elevator[1],
    tooHigh: 'The back edge can bend up 20 degrees at most.',
    tooLow: 'The back edge can bend down 10 degrees at most.',
  },
};

export const COLORS = ['white', 'red', 'orange', 'yellow', 'green', 'blue', 'purple', 'pink', 'black'];
export const STYLES = ['dart', 'jet', 'glider', 'shuttle', 'hybrid'];
export const PAPERS = ['plain', 'lined', 'grid'];
export const PLAIN_LOOK = { color: 'white', style: 'dart', paper: 'plain' };

export function runConfig(world, mission, seed = 1, look = PLAIN_LOOK) {
  const settings = {};
  for (const [name, rule] of Object.entries(SETTINGS)) {
    settings[name] = {
      value: DEFAULT_DESIGN[rule.key], min: rule.min, max: rule.max,
      tooHigh: rule.tooHigh, tooLow: rule.tooLow,
      locked: !(world.unlocked || []).includes(name),
    };
  }
  return {
    settings,
    launcher: !!world.launcher,
    looks: { color: COLORS, style: STYLES, paper: PAPERS },
    look: { ...PLAIN_LOOK, ...look },
    throw: {
      speed: {
        min: LIMITS.speed[0], max: LIMITS.speed[1],
        tooHigh: 'Your arm can throw 30 feet per second at most.',
        tooLow: 'A throw needs a speed of 1 or more.',
      },
      angle: {
        min: LIMITS.angle[0], max: LIMITS.angle[1],
        tooHigh: 'Straight up is 90 degrees. The steepest throw allowed is 80.',
        tooLow: 'The lowest throw allowed is -45 degrees.',
      },
    },
    maxThrows: mission.maxThrows ?? 12,
    launchHeight: mission.launchHeight ?? world.arena.launchHeight,
    arena: {
      length: world.arena.length,
      ceiling: world.arena.ceiling,
      wind: mission.wind ?? 0,
      obstacles: mission.obstacles ?? [],
    },
    wobble: mission.wobble ?? 0,
    seed,
    precision: mission.precision ?? world.precision ?? 0,
  };
}

/** A throw's identity, used to tell a new throw from a repeat. */
export function signature(flight) {
  const d = flight.design;
  return [d.style, d.wingspan, d.length, d.noseClips, d.elevator, d.motor, d.battery, flight.launch.speed, flight.launch.angle, flight.launch.height].join('/');
}

/** Numbers that appear in printed output, e.g. "It flew 21 feet" gives [21]. */
export function numbersIn(lines) {
  const out = [];
  for (const line of lines) {
    for (const m of String(line).matchAll(/-?\d+(?:\.\d+)?(?:e[-+]?\d+)?/gi)) out.push(Number(m[0]));
  }
  return out;
}

/**
 * Score one run.
 *   run:     { flights, stdout, vars, code }
 *   earlier: flights flown in this mission before this run
 *   guess:   number or null
 * Returns which goals and bonus stars this run meets.
 */
export function judge(mission, run, earlier, guess) {
  const flights = run.flights;
  const last = flights[flights.length - 1];
  const seen = new Set(earlier.map(signature));
  for (const f of flights.slice(0, -1)) seen.add(signature(f));
  const context = {
    run: { ...run, numbers: numbersIn(run.stdout) },
    session: { flights: [...earlier, ...flights] },
    guess: typeof guess === 'number' && !Number.isNaN(guess) ? guess : null,
    guessFresh: !!last && (mission.wobble ? true : !seen.has(signature(last))),
  };
  const goals = mission.goals.map((g) => !!g.test(context));
  const bonus = mission.bonus.map((b) => !!b.test(context));
  return { goals, bonus, complete: goals.every(Boolean), guessFresh: context.guessFresh };
}
