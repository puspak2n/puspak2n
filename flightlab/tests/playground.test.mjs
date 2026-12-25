// The Playground: place, wind and height from code, and the locks.
import test from 'node:test';
import assert from 'node:assert/strict';
import { PLAYGROUND, PLACES, readSetup } from '../js/missions.js';
import { runConfig } from '../js/judge.js';
import { createRunner } from '../js/pyrunner.js';
import { explain } from '../js/errors.js';

const world = (place, unlocked, height = 4) => ({ ...PLAYGROUND, arena: { scene: PLACES[place].scene, length: PLACES[place].length, ceiling: PLACES[place].ceiling, launchHeight: height }, unlocked });
async function fly(code, open, place = 'hallway', wind = 0) {
  const run = await createRunner();
  const cfg = runConfig(world(place, open.includes('backyard') ? ['wingspan', 'length', 'nose_clips', 'elevator'] : []), { wind: -wind });
  cfg.sandbox = { all: Object.keys(PLACES), open, place };
  const flights = [];
  const outcome = run(code, cfg, (e) => { if (e.type === 'flight') flights.push(e.result); });
  return { outcome, flights, told: outcome.ok ? null : explain(outcome.error, code).text };
}

test('reads the setup out of the code', () => {
  assert.deepEqual(readSetup('place("gym")\nheight(10)\nthrow(20, 5)'), { place: 'gym', wind: 0, height: 10 });
  assert.deepEqual(readSetup('place("backyard")\nwind(5)\n# wind(7)\n'), { place: 'backyard', wind: 5, height: 4 });
  assert.deepEqual(readSetup('throw(20, 5)'), { place: 'hallway', wind: 0, height: 4 });
});

test('the starter program flies', async () => {
  const r = await fly(PLAYGROUND.missions[0].starter, ['hallway']);
  assert.equal(r.outcome.ok, true, r.told);
  assert.equal(r.flights.length, 1);
});

test('everything unlocked: backyard with wind really slows the plane', async () => {
  const all = ['hallway', 'gym', 'backyard'];
  const calm = await fly('place("backyard")\nthrow(20, 0)', all, 'backyard', 0);
  const windy = await fly('place("backyard")\nwind(5)\nthrow(20, 0)', all, 'backyard', 5);
  assert.equal(windy.outcome.ok, true, windy.told);
  assert.ok(windy.flights[0].distance < calm.flights[0].distance);
});

test('locks and limits explain themselves', async () => {
  assert.match((await fly('place("gym")', ['hallway'])).told, /gym part of the Playground is still locked.*Finish the Gym/);
  assert.match((await fly('place("moon")', ['hallway'])).told, /no place called moon/);
  assert.match((await fly('place("hallway")\nwind(3)', ['hallway', 'gym', 'backyard'])).told, /no wind indoors/);
  assert.match((await fly('place("backyard")\nwind(9)', ['hallway', 'gym', 'backyard'], 'backyard')).told, /wind = 9 is too big.*stronger than 7/);
  assert.match((await fly('plane.wingspan = 6', ['hallway'])).told, /still locked/);
});
