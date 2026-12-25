// Each broken program must come back with the right line and a helpful message.
import test from 'node:test';
import assert from 'node:assert/strict';
import { WORLDS } from '../js/missions.js';
import { runConfig } from '../js/judge.js';
import { createRunner } from '../js/pyrunner.js';
import { explain } from '../js/errors.js';

const gym = WORLDS.find((w) => w.key === 'gym');
const cases = [
  ['print(wingspam)\nwingspan = 4', 1, /does not know the word wingspam.*Did you mean wingspan/],
  ['x = 5\nprnt(x)', 2, /Did you mean print/],
  ['Throw(speed=10, angle=0)', 1, /Did you mean throw/],
  ['print(hello)', 1, /put quotes around it/],
  ['throw(sped=10, angle=0)', 1, /no setting called sped.*Did you mean speed/],
  ['throw(speed=10 angle=0)', 1, /missing a comma/],
  ['throw(speed=10, angle=0', 1, /opens a \( but never closes it/],
  ['x = 3\nprint((x + 4)\nthrow(speed=10, angle=0)', 2, /opens a \(/],
  ['print("hi)', 1, /never ends it/],
  ['if 3 > 2\n    print(1)', 1, /needs a colon/],
  ['for i in range(3):\nprint(i)', 2, /must be pushed in/],
  ['x = 1\n    print(x)', 2, /extra spaces/],
  ['For i in range(3):\n    print(i)', 1, /lowercase.*for instead of For/],
  ['x = 4\nif x = 4:\n    print(x)', 2, /two equals signs/],
  ['print("flew " + 5)', 1, /cannot use \+ with text and a number/],
  ['print(10 / 0)', 1, /divide by zero/],
  ['plane.wingspam = 6', 1, /no setting called wingspam.*Did you mean wingspan/],
  ['plane.wingspan = 20', 1, /too big.*8\.5 inches wide/],
  ['plane.length = 3', 1, /too small/],
  ['plane.nose_clips = 2', 1, /still locked/],
  ['plane.color = "rde"', 1, /no color called rde.*Did you mean red/],
  ['plane.color = 5', 1, /needs quotes/],
  ['plane.style = "jte"', 1, /no style called jte.*Did you mean jet/],
  ['plane.paper = "wood"', 1, /no paper called wood.*plain, lined, grid/],
  ['plane.wingspan = "wide"', 1, /needs a number.*the text "wide"/],
  ['a = throw(speed=10, angle=0)\nthrow(speed=50, angle=0)', 2, /speed = 50 is too big.*30 feet per second/],
  ['throw(10, 0, 5)', 1, /takes 2 values, but you gave it 3/],
  ['x = 5\nx(3)', 2, /not a function/],
  ['for i in range(20):\n    throw(speed=10, angle=0)', 2, /up to 12 times/],
  ['n = input("speed?")', 1, /does not work in Flight Lab/],
];

for (const [code, line, pattern] of cases) {
  test(`explains: ${JSON.stringify(code).slice(0, 60)}`, async () => {
    const run = await createRunner();
    const outcome = run(code, runConfig(gym, gym.missions[0]), () => {});
    assert.equal(outcome.ok, false);
    const told = explain(outcome.error, code);
    assert.equal(told.line, line, told.text + ' / ' + outcome.error.raw);
    assert.match(told.text, pattern);
  });
}

test('a correct program has no error', async () => {
  const run = await createRunner();
  const outcome = run('plane.wingspan = 6\nprint(throw(speed=12, angle=0))', runConfig(gym, gym.missions[0]), () => {});
  assert.equal(outcome.ok, true);
});
