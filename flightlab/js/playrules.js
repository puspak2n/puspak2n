// What the Playground offers right now. Finishing a world opens the basic
// version of its parts; bonus stars buy the better versions. So the way to a
// stronger motor in free flight is to go back and earn stars in the missions.

import { WORLDS } from './missions.js';

const built = WORLDS.filter((w) => !w.soon);
const starsOfMission = (save, id) => { const m = save.pilot[id] || {}; return (m.done ? 1 : 0) + ((m.bonus || []).filter(Boolean).length); };
export const starsIn = (save, key) => (built.find((w) => w.key === key) || { missions: [] }).missions.reduce((n, m) => n + starsOfMission(save, m.id), 0);
export const totalStars = (save) => built.reduce((n, w) => n + starsIn(save, w.key), 0);
const done = (save, key) => { const w = built.find((x) => x.key === key); return !!w && w.missions.every((m) => (save.pilot[m.id] || {}).done); };

// Each price is either a finished world or a number of stars.
export const PRICES = {
  places: { hallway: { world: 'hallway' }, gym: { world: 'gym' }, backyard: { world: 'backyard' }, football: { world: 'backyard' } },
  style: { dart: {}, glider: { world: 'gym' }, jet: { stars: 12 }, shuttle: { stars: 18 }, hybrid: { stars: 25 } },
  paper: { plain: {}, lined: { stars: 4 }, grid: { stars: 8 } },
  colors: { stars: 3 },
  // A starter launcher comes with the Playground itself, and a starter motor with the Gym.
  pull: [{ max: 7, world: 'hallway' }, { max: 10, world: 'stadium' }, { max: 12, worldStars: ['stadium', 10] }],
  motor: [{ max: 1, world: 'gym' }, { max: 2, world: 'backyard' }, { max: 3, world: 'airfield' }, { max: 5, worldStars: ['airfield', 8] }],
  battery: [{ max: 2, world: 'gym' }, { max: 3, world: 'backyard' }, { max: 4, world: 'airfield' }, { max: 6, worldStars: ['airfield', 8] }],
};
const NAMES = { hallway: 'Hallway', gym: 'Gym', backyard: 'Backyard', stadium: 'Stadium', airfield: 'Airfield' };

/** Is this price paid? If not, `need` says what is still to do, in words for the pilot. */
function paid(save, price) {
  if (save.unlockAll) return { ok: true };
  if (price.world && !done(save, price.world)) return { ok: false, need: `Finish the ${NAMES[price.world]} to open it.` };
  if (price.stars && totalStars(save) < price.stars) return { ok: false, need: `It costs ${price.stars} stars. You have ${totalStars(save)}.` };
  if (price.worldStars) {
    const [key, n] = price.worldStars, have = starsIn(save, key);
    if (have < n) return { ok: false, need: `Earn ${n} stars in the ${NAMES[key]} to open it. You have ${have}.` };
  }
  return { ok: true };
}

/** Everything the Playground allows for this save, with the reason for each lock. */
export function playRules(save) {
  const pick = (table) => {
    const open = [], locks = {};
    for (const [name, price] of Object.entries(table)) { const p = paid(save, price); if (p.ok) open.push(name); else locks[name] = p.need; }
    return { open, locks };
  };
  const tier = (steps) => {
    let max = 0, next = null;
    for (const step of steps) { const p = paid(save, step); if (p.ok) max = step.max; else if (!next) next = { max: step.max, need: p.need }; }
    return { max, next };
  };
  const colors = paid(save, PRICES.colors);
  return {
    stars: totalStars(save),
    places: pick(PRICES.places), style: pick(PRICES.style), paper: pick(PRICES.paper),
    colors: { open: colors.ok, need: colors.need },
    design: done(save, 'gym') || save.unlockAll, trim: done(save, 'backyard') || save.unlockAll,
    pull: tier(PRICES.pull), motor: tier(PRICES.motor), battery: tier(PRICES.battery),
  };
}
