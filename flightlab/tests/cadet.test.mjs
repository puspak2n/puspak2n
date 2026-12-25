// Every Cadet mission must be winnable with the tap controls it offers.
import test from 'node:test';
import assert from 'node:assert/strict';
import { CADET, flyCadet, advise } from '../js/cadet.js';

const SPEEDS = Array.from({ length: 22 }, (_, i) => i + 4);          // 4..25
const ANGLES = Array.from({ length: 11 }, (_, i) => -10 + i * 5);    // -10..40

for (const mission of CADET) {
  if (mission.kind === 'count') {
    test(`${mission.id} ${mission.title}: the count is small and never zero`, () => {
      const flight = flyCadet(mission, mission.speed, mission.angle);
      const jumps = Math.abs(mission.star - flight.distance);
      assert.ok(jumps >= 2 && jumps <= 9, `jumps ${jumps}`);
      assert.equal(flight.events.length, 0);
    });
    continue;
  }
  test(`${mission.id} ${mission.title}: can be won with its own controls`, () => {
    const speeds = mission.controls.includes('speed') ? SPEEDS : [mission.speed];
    const angles = mission.controls.includes('angle') ? ANGLES : [mission.angle];
    const wins = [];
    for (const s of speeds) for (const a of angles) if (mission.test(flyCadet(mission, s, a))) wins.push(`${s}/${a}`);
    assert.ok(wins.length >= 1, 'no winning throw');
    if (mission.controls.length) {
      const first = flyCadet(mission, mission.speed, mission.angle);
      assert.equal(mission.test(first), false, 'the starting numbers already win');
      assert.notEqual(advise(mission, first), 'Try again.', 'the first miss needs useful advice');
    }
  });
}

test('typing missions ask for a word the game knows, and start without it', () => {
  for (const m of CADET.filter((x) => x.word)) {
    assert.ok(['color', 'style'].includes(m.word.name), m.id);
    assert.notEqual(m.word.want, m.word.start, m.id);
  }
  assert.equal(CADET.filter((x) => x.typed).length, 6);
});
