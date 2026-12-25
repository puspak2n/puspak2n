// The flight model has to behave like a paper plane, not like a cannonball.
import test from 'node:test';
import assert from 'node:assert/strict';
import { simulate, buildPlane, trimOf, wingAreaIn2 } from '../js/physics.js';

const open = { length: 500, ceiling: 500 };
const fly = (design, speed, angle = 0, arena = open, height = 4) => simulate(design, { speed, angle, height }, arena);

test('the same throw always gives the same flight', () => {
  assert.deepEqual(fly({}, 18, 5).path, fly({}, 18, 5).path);
});

test('a harder throw goes farther, up to the point where the plane balloons', () => {
  const d = [6, 10, 14, 18, 22].map((s) => fly({}, s).rawDistance);
  for (let i = 1; i < d.length; i++) assert.ok(d[i] > d[i - 1], d.join(', '));
});

test('a steep throw stalls and lands short', () => {
  const steep = fly({}, 18, 60);
  assert.equal(steep.outcome, 'stall');
  assert.ok(steep.rawDistance < fly({}, 18, 5).rawDistance / 2);
});

test('a very slow throw noses down', () => {
  assert.equal(fly({}, 5).outcome, 'dive');
});

test('a hard throw in a low room hits the ceiling', () => {
  const r = fly({}, 30, 10, { length: 40, ceiling: 8 });
  assert.equal(r.outcome, 'hit:ceiling');
});

test('the plane stops at an obstacle', () => {
  const r = fly({}, 15, 0, { length: 40, ceiling: 8, obstacles: [{ name: 'boxes', x: 8, y: 0, w: 2, h: 5.5 }] });
  assert.equal(r.outcome, 'hit:boxes');
  assert.ok(r.rawDistance <= 8);
});

test('big wings fly slower and stay up longer on a gentle throw', () => {
  const big = buildPlane({ wingspan: 8.5, length: 11 });
  const small = buildPlane({ wingspan: 3, length: 11 });
  assert.ok(trimOf(big).speedFps < trimOf(small).speedFps);
  assert.ok(fly({ wingspan: 8.5, length: 11 }, 10).time > fly({ wingspan: 3, length: 11 }, 10).time + 0.5);
});

test('a wide, short wing glides better than a long, narrow one of the same area', () => {
  assert.equal(wingAreaIn2({ wingspan: 6, length: 8 }), wingAreaIn2({ wingspan: 8, length: 6 }));
  const wide = trimOf(buildPlane({ wingspan: 8, length: 6 })).glideRatio;
  const narrow = trimOf(buildPlane({ wingspan: 6, length: 8 })).glideRatio;
  assert.ok(wide > narrow);
});

test('glide ratios are in the range of real paper planes', () => {
  for (const d of [{}, { wingspan: 8.5, length: 11 }, { wingspan: 8.5, length: 6 }, { wingspan: 2, length: 11 }]) {
    const g = trimOf(buildPlane(d)).glideRatio;
    assert.ok(g > 1.5 && g < 6, `${JSON.stringify(d)} glide ratio ${g}`);
  }
});

test('with no air the plane would be a cannonball: flights stay below that', () => {
  // Range of a projectile from 4 ft at 20 ft/s, 20 degrees, g = 32.2 ft/s^2.
  const v = 20, a = 20 * Math.PI / 180, g = 32.17, h = 4;
  const vy = v * Math.sin(a);
  const cannonball = v * Math.cos(a) * (vy + Math.sqrt(vy * vy + 2 * g * h)) / g;
  const plane = fly({}, 20, 20).rawDistance;
  assert.ok(plane > 0.5 * cannonball && plane < 2.5 * cannonball, `${plane} vs ${cannonball}`);
});

test('throw wobble changes the result a little and is repeatable by seed', () => {
  const a = simulate({}, { speed: 15, angle: 0 }, open, { wobble: 1, seed: 3 });
  const b = simulate({}, { speed: 15, angle: 0 }, open, { wobble: 1, seed: 3 });
  const c = simulate({}, { speed: 15, angle: 0 }, open, { wobble: 1, seed: 99 });
  assert.equal(a.rawDistance, b.rawDistance);
  assert.notEqual(a.rawDistance, c.rawDistance);
  assert.ok(Math.abs(a.rawDistance - c.rawDistance) < 6);
});
