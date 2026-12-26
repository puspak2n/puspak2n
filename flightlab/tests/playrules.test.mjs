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

test('a new pilot gets a starter launcher straight away', () => {
  const r = playRules(save((w) => (w === 'hallway' ? one : null)));
  assert.deepEqual(r.places.open, ['hallway']);
  assert.deepEqual(r.style.open, ['dart']);
  assert.equal(r.colors.open, true);
  assert.equal(r.pull.max, 7);
  assert.equal(r.motor.max, 0);
  assert.match(r.style.locks.jet, /costs 12 stars\. You have 6/);
});

test('each finished world adds power; bonus stars open the strongest parts', () => {
  const gym = playRules(save((w) => (w === 'hallway' || w === 'gym' ? one : null)));
  assert.equal(gym.motor.max, 1);
  assert.equal(gym.battery.max, 2);
  const basic = playRules(save(() => one));
  assert.equal(basic.pull.max, 10);
  assert.equal(basic.motor.max, 3);
  assert.equal(basic.battery.max, 4);
  assert.ok(basic.places.open.includes('football'));
  assert.deepEqual(basic.style.locks, {});
  const full = playRules(save(() => three));
  assert.equal(full.pull.max, 12);
  assert.equal(full.motor.max, 5);
  assert.equal(full.battery.max, 6);
});
