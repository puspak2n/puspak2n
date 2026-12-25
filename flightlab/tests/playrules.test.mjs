// Star prices in the Playground.
import test from 'node:test';
import assert from 'node:assert/strict';
import { WORLDS } from '../js/missions.js';
import { playRules, totalStars } from '../js/playrules.js';

const save = (fill) => {
  const pilot = {};
  for (const w of WORLDS.filter((x) => !x.soon)) for (const m of w.missions) { const r = fill(w.key, m.id); if (r) pilot[m.id] = r; }
  return { pilot, cadet: {}, unlockAll: false };
};
const one = { done: true, bonus: [false, false] }, three = { done: true, bonus: [true, true] };

test('a new pilot gets the basics only', () => {
  const r = playRules(save((w) => (w === 'hallway' ? one : null)));
  assert.deepEqual(r.places.open, ['hallway']);
  assert.deepEqual(r.style.open, ['dart']);
  assert.equal(r.colors.open, true);            // 6 stars from the Hallway is past the 5-star price
  assert.equal(r.pull.max, 0);
  assert.equal(r.motor.max, 0);
  assert.match(r.style.locks.jet, /costs 20 stars\. You have 6/);
});

test('finishing a world opens the basic part; bonus stars open the strong one', () => {
  const basic = playRules(save((w) => one));
  assert.equal(totalStars(save(() => one)), 28);
  assert.equal(basic.pull.max, 8);
  assert.equal(basic.motor.max, 2);
  assert.equal(basic.battery.max, 3);
  assert.match(basic.motor.next.need, /Earn 12 stars in the Airfield.*You have 5/);
  assert.ok(basic.style.open.includes('jet') && !basic.style.open.includes('hybrid'));
  const full = playRules(save(() => three));
  assert.equal(full.pull.max, 12);
  assert.equal(full.motor.max, 5);
  assert.equal(full.battery.max, 6);
  assert.deepEqual(full.style.locks, {});
});
