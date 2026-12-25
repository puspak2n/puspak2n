// The coach must point at a change that really helps, using the pilot's own numbers.
import test from 'node:test';
import assert from 'node:assert/strict';
import { simulate } from '../js/physics.js';
import { coach } from '../js/coach.js';

const yard = { length: 120, ceiling: 60 };
const all = ['wingspan', 'length', 'nose_clips', 'elevator'];

test('a slow throw is told to add speed, with its own number', () => {
  const f = simulate({}, { speed: 10, angle: 0, height: 4 }, yard, { precision: 1 });
  const tip = coach(f, yard, { allowed: [] });
  assert.match(tip.text, /you have speed=10\. Try more, like speed=13/);
});

test('following the tip really goes farther', () => {
  const f = simulate({ elevator: 12 }, { speed: 30, angle: 0, height: 4 }, yard, { precision: 1 });
  const tip = coach(f, yard, { allowed: all });
  const m = /Try (?:more|less), like (speed|angle)=(-?[\d.]+)|Try (?:more|less), like plane\.(\w+) = (-?[\d.]+)/.exec(tip.text);
  assert.ok(m, tip.text);
  const design = { elevator: 12 }, launch = { speed: 30, angle: 0, height: 4 };
  if (m[1]) launch[m[1]] = Number(m[2]); else design[m[3] === 'nose_clips' ? 'noseClips' : m[3]] = Number(m[4]);
  assert.ok(simulate(design, launch, yard, { precision: 1 }).distance > f.distance + 0.4, tip.text);
});

test('locked settings are never suggested, and a launcher flight is coached in pull', () => {
  const f = simulate({}, { speed: 30, angle: 0, height: 4 }, yard, { precision: 1 });
  assert.doesNotMatch(coach(f, yard, { allowed: [] }).text, /plane\./);
  const g = simulate({}, { speed: 20, angle: 5, height: 4 }, yard, { precision: 1 });
  g.launch.pull = 4;
  const tip = coach(g, yard, { allowed: [], maxSpeed: 60 });
  assert.doesNotMatch(tip.text, /speed=/);
});
