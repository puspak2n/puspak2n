// Flies every mission's reference solution through the real Python runner.
import test from 'node:test';
import assert from 'node:assert/strict';
import { WORLDS } from '../js/missions.js';
import { runConfig, judge } from '../js/judge.js';
import { createRunner } from '../js/pyrunner.js';

async function fly(world, mission, code, seed) {
  const run = await createRunner();
  const flights = [], stdout = [];
  const outcome = run(code, runConfig(world, mission, seed), (e) => {
    if (e.type === 'flight') flights.push(e.result); else stdout.push(e.text);
  });
  return { outcome, run: { flights, stdout, vars: outcome.vars || {}, code } };
}

for (const world of WORLDS.filter((w) => !w.soon)) {
  for (const mission of world.missions) {
    test(`${mission.id} ${mission.title}: the starter runs but does not finish the mission`, async () => {
      const { outcome, run } = await fly(world, mission, mission.starter, 11);
      if (mission.brokenStarter) { assert.equal(outcome.ok, false, 'this starter is meant to fail'); return; }
      assert.equal(outcome.ok, true, JSON.stringify(outcome.error));
      const verdict = judge(mission, run, [], null);
      if (mission.id !== 'h1') assert.equal(verdict.complete, false);
    });

    test(`${mission.id} ${mission.title}: the reference solution earns all three stars`, async () => {
      for (const seed of [1, 2, 3, 4, 5, 6, 7, 8]) {
        const earlier = [];
        const bonus = mission.bonus.map(() => false);
        let complete = false;
        for (const step of mission.solve) {
          const { outcome, run } = await fly(world, mission, step.code, seed);
          assert.equal(outcome.ok, true, JSON.stringify(outcome.error));
          const verdict = judge(mission, run, earlier, step.guess ?? null);
          complete = complete || verdict.complete;
          verdict.bonus.forEach((b, i) => { bonus[i] = bonus[i] || b; });
          earlier.push(...run.flights);
        }
        const flown = earlier.map((f) => `${f.distance}ft/${f.time}s/${f.outcome}`).join(', ');
        assert.equal(complete, true, `goals not met (seed ${seed}): ${flown}`);
        assert.deepEqual(bonus, [true, true], `bonus not met (seed ${seed}): ${flown}`);
        if (!mission.wobble) break;
      }
    });
  }
}
