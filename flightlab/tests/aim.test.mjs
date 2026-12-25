// The aim guide reads the throw out of the code before it runs.
import test from 'node:test';
import assert from 'node:assert/strict';

// pilot.js imports browser-only modules, so pull the one pure function out of its source.
import { readFileSync } from 'node:fs';
const source = readFileSync(new URL('../js/pilot.js', import.meta.url), 'utf8');
const body = source.slice(source.indexOf('export function readAim'), source.indexOf('export function openMission'));
const readAim = new Function(`${body.replace('export function', 'return function')}`)();

test('keyword numbers', () => assert.deepEqual(readAim('throw(speed=22, angle=10)\n'), { speed: 22, angle: 10 }));
test('negative angle', () => assert.deepEqual(readAim('throw(speed=28, angle=-10)'), { speed: 28, angle: -10 }));
test('positional numbers', () => assert.deepEqual(readAim('throw(15, 5)'), { speed: 15, angle: 5 }));
test('angle left out means flat', () => assert.deepEqual(readAim('throw(speed=12)'), { speed: 12, angle: 0 }));
test('variables set earlier', () => assert.deepEqual(readAim('speed = 18\nangle = 20\nthrow(speed, angle)'), { speed: 18, angle: 20 }));
test('the last throw wins', () => assert.deepEqual(readAim('a = throw(speed=10, angle=0)\nb = throw(speed=20, angle=5)\n'), { speed: 20, angle: 5 }));
test('a comment is ignored', () => assert.deepEqual(readAim('# throw(speed=1, angle=80)\nthrow(speed=9, angle=0)'), { speed: 9, angle: 0 }));
test('no throw, or maths it cannot read, gives no guide', () => {
  assert.equal(readAim('print(5)'), null);
  assert.equal(readAim('throw(speed=10, angle=x * 2)'), null);
});
