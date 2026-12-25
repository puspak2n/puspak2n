// Pilot missions: the typed-Python track.
//
// Every mission lists what it teaches, the starter program, the goals (all
// needed for the first star) and two bonus stars. `solve` is a list of runs
// that earns everything; tests/missions.test.mjs flies them so a mission that
// cannot be finished never ships.

import { ringPass } from './physics.js';

const some = (c, test) => c.run.flights.some(test);
/** True when a flight in this run goes through the mission's ring. */
const throughRing = (ring) => (c) => c.run.flights.some((f) => ringPass(f, ring) !== null);
const near = (a, b, tol = 0.06) => Math.abs(a - b) <= tol;
const printed = (c, value, tol) => c.run.numbers.some((n) => near(n, value, tol));
const mean = (list) => list.reduce((s, n) => s + n, 0) / list.length;

/** True when the pilot guessed the last flight of this run within `tol` feet. */
const goodGuess = (tol) => (c) =>
  c.guess !== null && c.guessFresh && c.run.flights.length > 0 &&
  Math.abs(c.guess - c.run.flights[c.run.flights.length - 1].distance) <= tol;

export const WORLDS = [
  {
    key: 'hallway',
    name: 'Hallway',
    about: 'Learn to throw. Speed, angle, and your first Python.',
    arena: { scene: 'hallway', length: 32, ceiling: 8, launchHeight: 4 },
    unlocked: [],
    missions: [
      {
        id: 'h1',
        plane: 'dart',
        title: 'First flight',
        teaches: 'Run a program',
        brief: [
          'This is your flight computer. It runs Python, a real coding language.',
          'The code throws your paper dart. Press Fly and watch it go!',
        ],
        rings: [{ x: 10, y: 3, r: 1 }],
        starter: 'throw(speed=10, angle=0)\n',
        goals: [{ text: 'Fly the plane.', test: (c) => c.run.flights.length >= 1 }],
        bonus: [
          { text: 'Fly through the ring.', test: throughRing({ x: 10, y: 3, r: 1 }) },
          { text: 'Make the plane yours. Add a new first line: plane.style = "jet"', test: (c) => some(c, (f) => f.look && (f.look.style !== 'dart' || f.look.color !== 'white' || f.look.paper !== 'plain')) },
        ],
        hints: [
          'Press the orange Fly button.',
          'To reach the ring the plane needs more speed. Click on the 10, type a bigger number, and fly again.',
          'Styles: dart, jet, glider, shuttle. Paper: plain, lined, grid, like plane.paper = "lined". Colors: red, orange, yellow, green, blue, purple, pink, black.',
        ],
        debrief: 'You ran a Python program. throw( ) is a function: a command that does a job. The numbers inside the brackets tell it how to do the job.',
        solve: [{ code: 'plane.style = "jet"\nplane.paper = "lined"\nthrow(speed=16, angle=0)\n' }],
      },
      {
        id: 'h2',
        plane: 'record2022',
        title: 'Throw harder',
        teaches: 'Change a number',
        brief: [
          'speed is how fast you throw. speed=10 means the plane leaves your hand going 10 feet every second.',
          'Land at the 20 ft line or past it.',
        ],
        mark: { kind: 'line', from: 20 },
        starter: 'throw(speed=10, angle=0)\n',
        goals: [{ text: 'Land at 20 ft or more.', test: (c) => some(c, (f) => f.distance >= 20) }],
        bonus: [
          { text: 'Land at 25 ft or more.', test: (c) => some(c, (f) => f.distance >= 25) },
          { text: 'Throw so hard that the plane hits the ceiling. Yes, really!', test: (c) => some(c, (f) => f.outcome === 'hit:ceiling') },
        ],
        hints: [
          'A bigger speed number means a harder throw.',
          'Your arm can throw up to speed 30. Try numbers between 18 and 25.',
        ],
        debrief: 'A faster throw gives the plane more energy, so it flies farther. Too fast, and the dart zooms up into the ceiling.',
        solve: [{ code: 'throw(speed=25, angle=0)\n' }, { code: 'throw(speed=30, angle=0)\n' }],
      },
      {
        id: 'h3',
        plane: 'nakamura',
        title: 'Land on the mat',
        teaches: 'Predict, then test',
        brief: [
          'The blue mat goes from 14 ft to 17 ft. Land on it.',
          'Before you fly, type a number in the My guess box. How far will this throw go? Good pilots predict first.',
        ],
        mark: { kind: 'mat', from: 14, to: 17 },
        starter: 'throw(speed=8, angle=0)\n',
        goals: [{ text: 'Land on the mat (14 ft to 17 ft).', test: (c) => some(c, (f) => f.distance >= 14 && f.distance <= 17 && !f.landedOn) }],
        bonus: [
          { text: 'Guess within 2 ft, on a throw you have not flown before.', guess: true, test: goodGuess(2) },
          { text: 'Land on the mat using 4 flights or fewer.', test: (c) => c.session.flights.length <= 4 && some(c, (f) => f.distance >= 14 && f.distance <= 17) },
        ],
        hints: [
          'Speed 8 lands short. How many more feet do you need to reach 14?',
          'Look at the flight log. When speed goes up by 1, how much farther does the plane land?',
        ],
        debrief: 'Look at your flight log. Each time speed goes up by 1, the dart lands about 1 ft farther. A pattern like that is what lets you predict.',
        solve: [{ code: 'throw(speed=15, angle=0)\n', guess: 15 }],
      },
      {
        id: 'h4',
        plane: 'bulldog',
        title: 'Up and over',
        teaches: 'A second setting',
        brief: [
          'A stack of boxes is in the way, and it is taller than your hand.',
          'angle tilts your throw. angle=0 is flat. angle=20 points up. Get over the boxes and land at 12 ft or more.',
        ],
        mark: { kind: 'line', from: 12 },
        obstacles: [{ name: 'boxes', x: 8, y: 0, w: 2, h: 5.5 }],
        rings: [{ x: 12, y: 6, r: 1 }],
        starter: 'throw(speed=15, angle=0)\n',
        goals: [{ text: 'Clear the boxes and land at 12 ft or more.', test: (c) => some(c, (f) => f.distance >= 12 && !f.events.length) }],
        bonus: [
          { text: 'Fly through the ring on the way down.', test: throughRing({ x: 12, y: 6, r: 1 }) },
          { text: 'Guess within 2 ft, on a throw you have not flown before.', guess: true, test: goodGuess(2) },
        ],
        hints: [
          'You need both: enough speed to get there and enough angle to get over.',
          'Try speed 20 or more. Then raise the angle 5 at a time.',
          'Too steep and the plane hits the ceiling or stalls. Somewhere between 10 and 20 works.',
        ],
        debrief: 'Tilting the throw up trades speed for height. Too steep, and the plane runs out of speed, stalls, and drops.',
        solve: [{ code: 'throw(speed=22, angle=10)\n', guess: 22 }],
      },
      {
        id: 'h5',
        plane: 'harrier',
        title: 'Under the beam',
        teaches: 'Negative numbers',
        brief: [
          'A beam hangs from the ceiling at 14 ft. Hard throws zoom up and hit it.',
          'A negative angle points the throw down. angle=-10 means 10 degrees down. Land at 26 ft or more.',
        ],
        mark: { kind: 'line', from: 26 },
        obstacles: [{ name: 'beam', x: 14, y: 5.5, w: 1, h: 2.5 }],
        rings: [{ x: 18, y: 4.8, r: 1 }],
        starter: 'throw(speed=25, angle=0)\n',
        goals: [{ text: 'Land at 26 ft or more.', test: (c) => some(c, (f) => f.distance >= 26) }],
        bonus: [
          { text: 'Slip under the beam and through the ring.', test: throughRing({ x: 18, y: 4.8, r: 1 }) },
          { text: 'Guess within 2 ft, on a throw you have not flown before.', guess: true, test: goodGuess(2) },
        ],
        hints: [
          'The minus sign goes right before the number, like angle=-5.',
          'Aim a little lower each time until the plane slips under the beam.',
        ],
        debrief: 'The back edge of your dart is bent up a little. At high speed that pushes the nose up, so the plane climbs. Aiming down cancels the climb.',
        solve: [{ code: 'throw(speed=28, angle=-10)\n', guess: 28 }],
      },
      {
        id: 'h6',
        plane: 'suzanne',
        title: 'How much farther?',
        teaches: 'Variables and subtraction',
        brief: [
          'throw( ) gives back a number: how far the plane flew. You can keep that number in a variable. A variable is a name for a value.',
          'Here a keeps the first distance and b keeps the second. Change the last line so it prints how much farther the second throw went.',
        ],
        starter: 'a = throw(speed=10, angle=0)\nb = throw(speed=20, angle=0)\nprint(a)\n',
        goals: [{
          text: 'Throw two times and print the difference, b - a.',
          test: (c) => {
            const f = c.run.flights;
            if (f.length < 2) return false;
            const diff = Math.abs(f[f.length - 1].distance - f[0].distance);
            return diff > 0 && printed(c, diff, 0.001);
          },
        }],
        bonus: [
          {
            text: 'Pick two speeds that make the difference exactly 10 ft.',
            test: (c) => {
              const f = c.run.flights;
              return f.length >= 2 && Math.abs(f[f.length - 1].distance - f[0].distance) === 10 && printed(c, 10, 0.001);
            },
          },
          {
            text: 'Keep the answer in a variable named diff, then print(diff).',
            test: (c) => {
              const f = c.run.flights;
              return f.length >= 2 && typeof c.run.vars.diff === 'number' &&
                Math.abs(c.run.vars.diff) === Math.abs(f[f.length - 1].distance - f[0].distance) &&
                printed(c, c.run.vars.diff, 0.001);
            },
          },
        ],
        hints: [
          'The minus sign subtracts. print(b - a) does the math and shows the answer.',
          'To make a new variable, write its name, then =, then the value: diff = b - a',
        ],
        debrief: 'Variables let a program remember numbers and do math with them. Python did the subtraction for you, and it will never get it wrong.',
        solve: [{ code: 'a = throw(speed=11, angle=0)\nb = throw(speed=18, angle=0)\ndiff = b - a\nprint(diff)\n' }],
      },
    ],
  },
  {
    key: 'gym',
    name: 'Gym',
    about: 'Design the plane. Wingspan, length, area, and averages.',
    arena: { scene: 'gym', length: 70, ceiling: 22, launchHeight: 4 },
    unlocked: ['wingspan', 'length'],
    missions: [
      {
        id: 'g1',
        plane: 'whitewings',
        title: 'A plane of your own',
        teaches: 'Set the plane’s numbers',
        brief: [
          'Now you design the plane. plane.wingspan is how wide the wings are, in inches. plane.length is nose to tail.',
          'One sheet of paper is 8.5 inches wide and 11 inches long, so your plane cannot be bigger than that. Change the wingspan to 8 and fly.',
        ],
        starter: 'plane.wingspan = 4\nplane.length = 11\nthrow(speed=12, angle=0)\n',
        goals: [{ text: 'Fly a plane with wingspan 8.', test: (c) => some(c, (f) => f.design.wingspan === 8) }],
        bonus: [
          { text: 'Now try a skinny plane: wingspan 2. What happens?', test: (c) => some(c, (f) => f.design.wingspan === 2) },
          { text: 'Guess within 2 ft, on a throw you have not flown before.', guess: true, test: goodGuess(2) },
        ],
        hints: [
          'Change the 4 on the first line to 8.',
          'The drawing on the right shows your plane from above. Watch it change when you fly.',
        ],
        debrief: 'Wide wings push on more air, so the plane floats and can fly slowly. Skinny wings slice through the air, but they need a fast throw to stay up.',
        solve: [
          { code: 'plane.wingspan = 8\nplane.length = 11\nthrow(speed=12, angle=0)\n', guess: 17 },
          { code: 'plane.wingspan = 2\nplane.length = 11\nthrow(speed=12, angle=0)\n' },
        ],
      },
      {
        id: 'g2',
        plane: 'deserteagle',
        title: 'Wing area',
        teaches: 'Multiply and divide',
        brief: [
          'Area tells you how much wing there is. Your wing is a triangle, so its area is wingspan × length ÷ 2. In Python, × is * and ÷ is /.',
          'Gym rule today: the wing area must be exactly 24 square inches. Change the two numbers until the program prints 24.',
        ],
        starter: 'plane.wingspan = 4\nplane.length = 11\narea = plane.wingspan * plane.length / 2\nprint(area)\nthrow(speed=15, angle=0)\n',
        goals: [
          { text: 'Fly a plane with wing area 24.', test: (c) => some(c, (f) => f.area === 24) },
          { text: 'Print the area.', test: (c) => printed(c, 24, 0.001) },
        ],
        bonus: [
          { text: 'Land at 25 ft or more with an area-24 plane.', test: (c) => some(c, (f) => f.area === 24 && f.distance >= 25) },
          {
            text: 'Fly two different planes that both have area 24.',
            test: (c) => new Set(c.session.flights.filter((f) => f.area === 24).map((f) => f.design.wingspan + 'x' + f.design.length)).size >= 2,
          },
        ],
        hints: [
          'wingspan × length has to make 48, because 48 ÷ 2 = 24.',
          'Which two numbers multiply to 48? Remember: wingspan can be 2 to 8.5, and length can be 6 to 11.',
        ],
        debrief: '6 × 8 and 8 × 6 give the same area, but the two planes fly differently. Shape matters, not only size. And Python printed 24.0 because dividing can make parts of a number.',
        solve: [
          { code: 'plane.wingspan = 6\nplane.length = 8\narea = plane.wingspan * plane.length / 2\nprint(area)\nthrow(speed=15, angle=0)\n' },
          { code: 'plane.wingspan = 8\nplane.length = 6\narea = plane.wingspan * plane.length / 2\nprint(area)\nthrow(speed=20, angle=0)\n' },
        ],
      },
      {
        id: 'g3',
        plane: 'skyking',
        title: 'Float',
        teaches: 'Read the data',
        brief: [
          'Today the toss is gentle: speed 10 or less.',
          'Design a plane that stays in the air for 1.5 seconds or more. The time is in your flight log.',
        ],
        starter: 'plane.wingspan = 4\nplane.length = 11\nthrow(speed=10, angle=0)\n',
        goals: [{ text: 'Stay up 1.5 seconds or more with speed 10 or less.', test: (c) => some(c, (f) => f.launch.speed <= 10 && f.time >= 1.5) }],
        bonus: [
          { text: 'Stay up 2 seconds or more. Any speed.', test: (c) => some(c, (f) => f.time >= 2) },
          { text: 'Guess the distance within 2 ft, on a throw you have not flown before.', guess: true, test: goodGuess(2) },
        ],
        hints: [
          'Which planes floated the longest so far: wide ones or skinny ones?',
          'Use as much of the paper as you can. The biggest wingspan is 8.5 and the biggest length is 11.',
        ],
        debrief: 'Big wings spread the plane’s weight over more air. That lets it fly slowly without falling, so it stays up longer.',
        solve: [
          { code: 'plane.wingspan = 8.5\nplane.length = 11\nthrow(speed=10, angle=0)\n', guess: 15 },
          { code: 'plane.wingspan = 8.5\nplane.length = 11\nthrow(speed=18, angle=0)\n' },
        ],
      },
      {
        id: 'g4',
        plane: 'blackburn',
        title: 'A fair test',
        teaches: 'Averages',
        wobble: 1,
        brief: [
          'Real arms are not robots. In this mission every throw comes out a little different, even with the same numbers.',
          'So scientists test more than once and take the average: add up the results, then divide by how many there are.',
        ],
        starter: 'a = throw(speed=15, angle=0)\nb = throw(speed=15, angle=0)\n# Throw a third time. Then print the average of all three.\n',
        goals: [
          {
            text: 'Throw 3 times with the same speed and angle.',
            test: (c) => {
              const f = c.run.flights;
              return f.length === 3 && f.every((x) => x.launch.speed === f[0].launch.speed && x.launch.angle === f[0].launch.angle);
            },
          },
          { text: 'Print the average of the three distances.', test: (c) => c.run.flights.length === 3 && printed(c, mean(c.run.flights.map((f) => f.distance)), 0.06) },
        ],
        bonus: [
          {
            text: 'Keep it in a variable named average.',
            test: (c) => c.run.flights.length === 3 && typeof c.run.vars.average === 'number' && near(c.run.vars.average, mean(c.run.flights.map((f) => f.distance)), 0.06),
          },
          { text: 'Get an average of 22 ft or more.', test: (c) => c.run.flights.length === 3 && mean(c.run.flights.map((f) => f.distance)) >= 22 && printed(c, mean(c.run.flights.map((f) => f.distance)), 0.06) },
        ],
        hints: [
          'Add a line: c = throw(speed=15, angle=0)',
          'The average is (a + b + c) / 3. The brackets make Python add first, then divide.',
        ],
        debrief: 'One throw can be lucky or unlucky. The average of several throws is a fairer measure. Engineers test real planes the same way.',
        solve: [{ code: 'a = throw(speed=24, angle=0)\nb = throw(speed=24, angle=0)\nc = throw(speed=24, angle=0)\naverage = (a + b + c) / 3\nprint(average)\n' }],
      },
      {
        id: 'g5',
        plane: 'spaceshuttle',
        title: 'The long shot',
        teaches: 'Put it all together',
        launchHeight: 10,
        brief: [
          'Last test in the gym. You throw from the high platform, 10 ft up.',
          'Design a plane and a throw that lands at 45 ft or more.',
        ],
        mark: { kind: 'line', from: 45 },
        starter: 'plane.wingspan = 4\nplane.length = 11\nthrow(speed=15, angle=0)\n',
        goals: [{ text: 'Land at 45 ft or more.', test: (c) => some(c, (f) => f.distance >= 45) }],
        bonus: [
          { text: 'Land at 55 ft or more.', test: (c) => some(c, (f) => f.distance >= 55) },
          { text: 'Guess within 3 ft, on a throw you have not flown before.', guess: true, test: goodGuess(3) },
        ],
        hints: [
          'Change one thing at a time, so you can tell what helped.',
          'A wide wingspan with a short length glides a long way. Then add speed.',
        ],
        debrief: 'Starting higher gives the plane more room to glide. A plane that goes 4 ft forward for each 1 ft it drops has a glide ratio of 4. You will measure that in the Backyard.',
        solve: [{ code: 'plane.wingspan = 8\nplane.length = 6\nthrow(speed=25, angle=0)\n', guess: 59 }],
      },
    ],
  },
  { key: 'backyard', name: 'Backyard', about: 'Wind, balance, glide ratio, and loops that run experiments.', soon: true },
  { key: 'hills', name: 'Hills', about: 'Balsa gliders, rising air, if and functions.', soon: true },
  { key: 'airfield', name: 'Airfield', about: 'Powered planes and autopilot code.', soon: true },
  { key: 'helipad', name: 'Helipad', about: 'Helicopters and hover control.', soon: true },
];

export function findMission(id) {
  for (const world of WORLDS) {
    const index = (world.missions || []).findIndex((m) => m.id === id);
    if (index >= 0) return { world, mission: world.missions[index], index };
  }
  return null;
}

export function nextMission(id) {
  const all = WORLDS.flatMap((w) => w.missions || []);
  const i = all.findIndex((m) => m.id === id);
  return i >= 0 && i + 1 < all.length ? all[i + 1] : null;
}
