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
          'Styles: dart, jet, glider, shuttle. Each one really flies differently. The jet is sleek and fast and needs a hard throw. The glider floats on a soft throw. The shuttle is steady but sinks fast.',
          'Paper: plain, lined, grid, like plane.paper = "lined". Colors: red, orange, yellow, green, blue, purple, pink, black.',
        ],
        debrief: 'You ran a Python program. throw( ) is a function: a command that does a job. The numbers inside the brackets tell it how to do the job.',
        solve: [{ code: 'plane.paper = "lined"\nplane.color = "blue"\nthrow(speed=16, angle=0)\n' }],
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
        coach: false,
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
        coach: false,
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
        coach: false,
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
        coach: 'time',
        keep: ['speed'],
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
        coach: false,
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
          'An average is the middle amount if you share things out evenly. Example: throws of 10, 12 and 14 feet. Add them: 10 + 12 + 14 = 36. There are 3 throws, so divide by 3: 36 / 3 = 12. The average is 12.',
          'In Python: average = (a + b + c) / 3. The brackets make Python add first, then divide. Then print(average).',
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
  {
    key: 'backyard',
    name: 'Backyard',
    about: 'Outdoors, like a real test pilot. Wind, nose weight, trim, glide ratio, and loops that run experiments.',
    arena: { scene: 'yard', length: 120, ceiling: 60, launchHeight: 4 },
    unlocked: ['wingspan', 'length', 'nose_clips', 'elevator'],
    precision: 1,
    missions: [
      {
        id: 'b1',
        plane: 'wright',
        title: 'Into the wind',
        teaches: 'Decimals and wind',
        wind: -5,
        brief: [
          'You are outside now, and the laser measure reads tenths of a foot, like 15.7.',
          'A wind of 5 feet per second is blowing at you. That is a headwind, and it slows the plane over the ground. Land at 16.5 ft or more.',
        ],
        mark: { kind: 'line', from: 16.5 },
        starter: 'throw(speed=20, angle=0)\n',
        goals: [{ text: 'Land at 16.5 ft or more, into the wind.', test: (c) => some(c, (f) => f.distance >= 16.5) }],
        bonus: [
          { text: 'Guess within 1 ft, on a throw you have not flown before.', guess: true, test: goodGuess(1) },
          { text: 'Now try a big wing (wingspan 8 or more) into the wind. Better or worse?', test: (c) => some(c, (f) => f.design.wingspan >= 8) },
        ],
        hints: ['The wind takes away speed over the ground. Throw harder to push through it.', 'Big wings catch more wind. Watch what happens to them.'],
        debrief: 'A plane flies through the air, and the air itself is moving. Into a headwind it covers less ground. Big, slow wings lose the most, which is why your dart did better than the wide plane.',
        solve: [{ code: 'throw(speed=25, angle=0)\n', guess: 17 }, { code: 'plane.wingspan = 8.5\nthrow(speed=25, angle=0)\n' }],
      },
      {
        id: 'b2',
        keep: ['speed', 'angle'],
        plane: 'spirit',
        title: 'Nose weight',
        teaches: 'Balance',
        brief: [
          'A hard throw aimed up makes your dart climb, slow down, and stall. Real pilots fix that with balance.',
          'plane.nose_clips puts paper clips on the nose. Each clip weighs 1 gram. Keep the throw at speed 30 and angle 10, and land at 31 ft or more.',
        ],
        mark: { kind: 'line', from: 31 },
        starter: 'plane.nose_clips = 0\nthrow(speed=30, angle=10)\n',
        goals: [{ text: 'With speed 30 and angle 10, land at 31 ft or more.', test: (c) => some(c, (f) => f.launch.speed === 30 && f.launch.angle === 10 && f.distance >= 31) }],
        bonus: [
          { text: 'Find the number of clips that flies farthest: 31.7 ft or more.', test: (c) => some(c, (f) => f.launch.speed === 30 && f.launch.angle === 10 && f.distance >= 31.7) },
          { text: 'Guess within 2 ft, on a throw you have not flown before.', guess: true, test: goodGuess(2) },
        ],
        hints: ['Try 1 clip, then 2, then 3. Write down what each one does.', 'More is not always better. Extra weight needs extra lift.'],
        debrief: 'Weight on the nose moves the balance point forward, so the nose stops rearing up and the plane does not stall. Too much weight and it sinks. Every real aircraft is loaded to keep its balance point in the right place.',
        solve: [{ code: 'plane.nose_clips = 2\nthrow(speed=30, angle=10)\n', guess: 31 }],
      },
      {
        id: 'b3',
        keep: ['speed', 'angle'],
        plane: 'eagle',
        title: 'Trim',
        teaches: 'One change at a time',
        brief: [
          'plane.elevator is how far the back edge of the wings is bent up, in degrees. It starts at 5. Bent up more, the nose rises more.',
          'Keep the throw at speed 30 and angle 0. Change only the elevator, and land at 28 ft or more.',
        ],
        mark: { kind: 'line', from: 28 },
        starter: 'plane.elevator = 5\nthrow(speed=30, angle=0)\n',
        goals: [{ text: 'With speed 30 and angle 0, land at 28 ft or more.', test: (c) => some(c, (f) => f.launch.speed === 30 && f.launch.angle === 0 && f.distance >= 28) }],
        bonus: [
          { text: 'Bend it up so far that the plane loops the loop.', test: (c) => some(c, (f) => f.outcome === 'loop') },
          { text: 'Guess within 2 ft, on a throw you have not flown before.', guess: true, test: goodGuess(2) },
        ],
        hints: ['A fast throw already has plenty of lift. Does it need more nose-up, or less?', 'Try small numbers like 2 or 3. Then try a big one like 15 and watch.'],
        debrief: 'Fast planes need less up-elevator and slow planes need more. Setting it for the speed you fly is called trimming. Pilots trim on every flight.',
        solve: [{ code: 'plane.elevator = 2\nthrow(speed=30, angle=0)\n', guess: 28 }, { code: 'plane.elevator = 15\nthrow(speed=30, angle=0)\n' }],
      },
      {
        id: 'b4',
        coach: false,
        plane: 'orbiter',
        title: 'Glide ratio',
        teaches: 'Division',
        launchHeight: 12,
        brief: [
          'You are on the tree house, 12 ft up. Glide ratio tells you how good a glider is: distance flown ÷ height dropped.',
          'Throw the plane, then print its glide ratio: d / 12.',
        ],
        starter: 'plane.wingspan = 4\nplane.length = 11\nd = throw(speed=12, angle=0)\nprint(d)\n',
        goals: [{ text: 'Print the glide ratio, d / 12.', test: (c) => c.run.flights.length > 0 && printed(c, c.run.flights[c.run.flights.length - 1].distance / 12, 0.02) }],
        bonus: [
          { text: 'Design a plane with a glide ratio of 4 or more.', test: (c) => c.run.flights.length > 0 && c.run.flights[c.run.flights.length - 1].distance / 12 >= 4 && printed(c, c.run.flights[c.run.flights.length - 1].distance / 12, 0.02) },
          { text: 'Keep it in a variable named glide_ratio.', test: (c) => c.run.flights.length > 0 && typeof c.run.vars.glide_ratio === 'number' && near(c.run.vars.glide_ratio, c.run.flights[c.run.flights.length - 1].distance / 12, 0.02) },
        ],
        hints: ['Example: a plane dropped from 10 ft that lands 30 ft away has a glide ratio of 30 / 10 = 3.', 'Change the last line to print(d / 12).', 'Wide, short wings glide best. Keep the throw gentle so it glides instead of zooming.'],
        debrief: 'A glide ratio of 4 means 4 feet forward for every foot down. Your paper plane gets about 3 to 4. An airliner gets about 17, and the best sailplanes get more than 50.',
        solve: [{ code: 'plane.wingspan = 8\nplane.length = 6\nd = throw(speed=14, angle=0)\nglide_ratio = d / 12\nprint(glide_ratio)\n' }],
      },
      {
        id: 'b5',
        coach: false,
        plane: 'blackbird',
        title: 'Let the computer test',
        teaches: 'Loops and lists',
        brief: [
          'What speed flies farthest? Do not guess, and do not ask anyone. Test it. A for loop runs the same lines again and again with a new number each time.',
          'This loop throws at speed 10, 15 and 20. Change it so it tests at least 5 different speeds.',
        ],
        starter: 'for speed in range(10, 21, 5):\n    d = throw(speed, 0)\n    print(speed, d)\n',
        goals: [{ text: 'Use a for loop to throw at 5 or more different speeds.', test: (c) => /\bfor\b/.test(c.run.code) && new Set(c.run.flights.map((f) => f.launch.speed)).size >= 5 }],
        bonus: [
          { text: 'Keep every distance in a list named results.', test: (c) => Array.isArray(c.run.vars.results) && c.run.vars.results.length >= 5 },
          { text: 'After the loop, print the best distance: print(max(results)).', test: (c) => c.run.flights.length >= 5 && printed(c, Math.max(...c.run.flights.map((f) => f.distance)), 0.001) && Array.isArray(c.run.vars.results) },
        ],
        hints: ['range(10, 31, 5) counts 10, 15, 20, 25, 30. The last number in range is left out.', 'Before the loop: results = []. Inside it: results.append(d).'],
        debrief: 'You just ran an experiment the way engineers do: change one thing, measure, and let the data answer. A loop can test angles, wingspans or clips the same way.',
        solve: [{ code: 'results = []\nfor speed in range(10, 31, 5):\n    d = throw(speed, 0)\n    results.append(d)\n    print(speed, d)\nprint(max(results))\n' }],
      },
      {
        id: 'b6',
        plane: 'sailplane',
        title: 'Test pilot',
        teaches: 'Put it all together',
        brief: [
          'No wind, flat ground, everything unlocked: wingspan, length, nose_clips, elevator, speed and angle.',
          'Design the farthest-flying plane you can. Land at 36 ft or more. Use loops to hunt for the best numbers.',
        ],
        mark: { kind: 'line', from: 36 },
        starter: 'plane.wingspan = 4\nplane.length = 11\nplane.nose_clips = 0\nplane.elevator = 5\nthrow(speed=30, angle=0)\n',
        goals: [{ text: 'Land at 36 ft or more.', test: (c) => some(c, (f) => f.distance >= 36) }],
        bonus: [
          { text: 'Land at 40 ft or more.', test: (c) => some(c, (f) => f.distance >= 40) },
          { text: 'Guess within 2 ft, on a throw you have not flown before.', guess: true, test: goodGuess(2) },
        ],
        hints: ['Change one thing at a time and keep what helps.', 'A short plane is light on its feet. Try a shorter length with one clip, then trim the elevator.'],
        debrief: 'There is no single best plane, only the best plane for a job. You found one for distance by testing, which is exactly how real aircraft are designed.',
        solve: [{ code: 'plane.wingspan = 4\nplane.length = 6\nplane.nose_clips = 1\nplane.elevator = 8\nthrow(speed=30, angle=0)\n', guess: 40 }],
      },
    ],
  },
  {
    key: 'stadium',
    name: 'Stadium',
    about: 'A real football field and a rubber-band launcher. Stored energy, yards, if and else, and your own functions.',
    arena: { scene: 'field', length: 360, ceiling: 90, launchHeight: 4 },
    unlocked: ['wingspan', 'length', 'nose_clips', 'elevator'],
    precision: 1,
    launcher: true,
    missions: [
      {
        id: 's1',
        plane: 'catapult',
        title: 'The launcher',
        teaches: 'Stored energy',
        brief: [
          'Your arm tops out at speed 30. A rubber band can do better. launch(pull, angle) stretches the band back by pull inches, and each inch gives 5 feet per second.',
          'A stretched band stores energy. Let go, and the energy goes into the plane. Find the pull that lands at 26 ft or more.',
        ],
        mark: { kind: 'line', from: 26 },
        starter: 'launch(pull=4, angle=5)\n',
        goals: [{ text: 'Land at 26 ft or more.', test: (c) => some(c, (f) => f.distance >= 26) }],
        bonus: [
          { text: 'Print the launch speed first: pull times 5.', test: (c) => c.run.flights.length > 0 && printed(c, c.run.flights[0].launch.speed, 0.001) },
          { text: 'Guess within 2 ft, on a launch you have not flown before.', guess: true, test: goodGuess(2) },
        ],
        hints: ['Try pull=5, then 6, then 7. Watch what happens when it gets too fast.', 'Make a variable: pull = 6. Then print(pull * 5), then launch(pull, 5).'],
        debrief: 'More pull is more speed, but not always more distance. Past pull 6 your dart zoomed up and stalled. Speed is only useful if the plane is set up to use it.',
        solve: [{ code: 'pull = 6\nprint(pull * 5)\nlaunch(pull, 5)\n', guess: 26 }],
      },
      {
        id: 's2',
        keep: ['speed', 'angle'],
        plane: 'x1',
        title: 'Built for speed',
        teaches: 'Trim again, faster',
        brief: [
          'At full pull your dart leaves at 60 feet per second and loops. The plane is fine. Its trim is wrong for that speed.',
          'Keep launch(pull=12, angle=5). Change only plane.elevator, and land at 45 ft or more.',
        ],
        mark: { kind: 'line', from: 45 },
        starter: 'plane.elevator = 5\nlaunch(pull=12, angle=5)\n',
        goals: [{ text: 'At full pull, land at 45 ft or more.', test: (c) => some(c, (f) => f.launch.speed === 60 && f.distance >= 45) }],
        bonus: [
          { text: 'Find the best elevator: 51 ft or more.', test: (c) => some(c, (f) => f.launch.speed === 60 && f.distance >= 51) },
          { text: 'Guess within 3 ft, on a launch you have not flown before.', guess: true, test: goodGuess(3) },
        ],
        hints: ['A fast plane makes plenty of lift by itself. It needs less up-bend, not more.', 'Try 3, then 2, then 1. Zero is too little: it dives.'],
        debrief: 'The faster a plane flies, the less nose-up trim it needs. Jets that fly at many speeds have tail planes that move in flight to stay trimmed.',
        solve: [{ code: 'plane.elevator = 1\nlaunch(pull=12, angle=5)\n', guess: 51 }],
      },
      {
        id: 's3',
        coach: false,
        plane: 'concorde',
        title: 'Yards',
        teaches: 'Changing units',
        brief: [
          'A football field is measured in yards. One yard is 3 feet, so feet divided by 3 gives yards.',
          'The program prints the distance in feet. Change it to print the distance in yards.',
        ],
        starter: 'plane.elevator = 2\nd = launch(pull=10, angle=5)\nprint(d)\n',
        goals: [{ text: 'Print the distance in yards: d / 3.', test: (c) => c.run.flights.length > 0 && printed(c, c.run.flights[c.run.flights.length - 1].distance / 3, 0.02) }],
        bonus: [
          { text: 'Keep it in a variable named yards.', test: (c) => c.run.flights.length > 0 && typeof c.run.vars.yards === 'number' && near(c.run.vars.yards, c.run.flights[c.run.flights.length - 1].distance / 3, 0.02) },
          { text: 'Fly 15 yards or more, and print it.', test: (c) => c.run.flights.length > 0 && c.run.flights[c.run.flights.length - 1].distance >= 45 && printed(c, c.run.flights[c.run.flights.length - 1].distance / 3, 0.02) },
        ],
        hints: ['Example: 30 feet is 30 / 3 = 10 yards.', 'Write yards = d / 3 on a new line, then print(yards).'],
        debrief: 'Feet and yards measure the same distance with different-sized steps. Pilots switch units all the time: feet for height, miles for distance, knots for speed.',
        solve: [{ code: 'plane.elevator = 2\nd = launch(pull=10, angle=5)\nyards = d / 3\nprint(yards)\n' }],
      },
      {
        id: 's4',
        coach: false,
        plane: 'x15',
        title: 'Short or far?',
        teaches: 'if and else',
        brief: [
          'A program can decide things. if checks a question. When the answer is yes it runs the lines pushed in under it. else runs when the answer is no.',
          'This program prints "far" for a launch of 40 ft or more. Add an else so it prints "short" for the rest.',
        ],
        starter: 'plane.elevator = 2\nd = launch(pull=6, angle=5)\nif d >= 40:\n    print("far")\n',
        goals: [{
          text: 'Use if and else to print "far" at 40 ft or more, and "short" below that.',
          test: (c) => {
            const f = c.run.flights[c.run.flights.length - 1];
            if (!f || !/\bif\b/.test(c.run.code) || !/\belse\b/.test(c.run.code)) return false;
            const said = c.run.stdout.join(' ');
            return f.distance >= 40 ? /far|record/.test(said) && !/short/.test(said) : /short/.test(said) && !/far|record/.test(said);
          },
        }],
        bonus: [
          { text: 'Change the launch so the program prints "far".', test: (c) => some(c, (f) => f.distance >= 40) && /far|record/.test(c.run.stdout.join(' ')) && /\belse\b/.test(c.run.code) },
          { text: 'Add a third answer with elif: print "record" at 49 ft or more. Then earn it.', test: (c) => /\belif\b/.test(c.run.code) && some(c, (f) => f.distance >= 49) && /record/.test(c.run.stdout.join(' ')) },
        ],
        hints: ['else: goes at the left edge, lined up with if. The line under it is pushed in 4 spaces.', 'elif means "else, if". It goes between if and else: if d >= 49, then elif d >= 40, then else.'],
        debrief: 'if, elif and else let one program handle many cases. Every autopilot is built from questions like these: is the nose too high? Too low? Just right?',
        solve: [{ code: 'plane.elevator = 2\nd = launch(pull=12, angle=5)\nif d >= 49:\n    print("record")\nelif d >= 40:\n    print("far")\nelse:\n    print("short")\n' }],
      },
      {
        id: 's5',
        coach: false,
        plane: 'voyager',
        title: 'Your own function',
        teaches: 'def and return',
        brief: [
          'You have used functions like launch( ). Now write your own. def gives a name to some lines of code. return hands back the answer.',
          'test(pull) launches once and prints what happened. Call it with 3 or more different pulls.',
        ],
        starter: 'plane.elevator = 2\n\ndef test(pull):\n    d = launch(pull, 5)\n    print(pull, d)\n    return d\n\ntest(4)\n',
        goals: [{ text: 'Keep the def, and test 3 or more different pulls.', test: (c) => /\bdef\b/.test(c.run.code) && new Set(c.run.flights.map((f) => f.launch.speed)).size >= 3 }],
        bonus: [
          { text: 'Call your function from a for loop, with 5 or more pulls.', test: (c) => /\bdef\b/.test(c.run.code) && /\bfor\b/.test(c.run.code) && new Set(c.run.flights.map((f) => f.launch.speed)).size >= 5 },
          { text: 'Print the best distance of them all.', test: (c) => c.run.flights.length >= 3 && /\bdef\b/.test(c.run.code) && printed(c, Math.max(...c.run.flights.map((f) => f.distance)), 0.001) },
        ],
        hints: ['Add more lines like test(6) and test(8) at the left edge, under the function.', 'results = [] then, in a loop: results.append(test(pull)). After the loop: print(max(results)).'],
        debrief: 'A function is a tool you build once and use again and again. Real flight software is thousands of small functions, each doing one job.',
        solve: [{ code: 'plane.elevator = 2\n\ndef test(pull):\n    d = launch(pull, 5)\n    print(pull, d)\n    return d\n\nresults = []\nfor pull in range(4, 13, 2):\n    results.append(test(pull))\nprint(max(results))\n' }],
      },
      {
        id: 's6',
        plane: 'albatross',
        title: 'Go long',
        teaches: 'Put it all together',
        brief: [
          'Everything is unlocked: style, wingspan, length, nose_clips, elevator, pull and angle.',
          'Land at 70 ft or more. Paper has a limit, and nobody has reached the far end zone with it. How close can you get?',
        ],
        mark: { kind: 'line', from: 70 },
        starter: 'plane.style = "dart"\nplane.wingspan = 4\nplane.length = 11\nplane.nose_clips = 0\nplane.elevator = 2\nlaunch(pull=12, angle=5)\n',
        goals: [{ text: 'Land at 70 ft or more.', test: (c) => some(c, (f) => f.distance >= 70) }],
        bonus: [
          { text: 'Land at 100 ft or more.', test: (c) => some(c, (f) => f.distance >= 100) },
          { text: 'Guess within 3 ft, on a launch you have not flown before.', guess: true, test: goodGuess(3) },
        ],
        hints: ['The jet is built for speed: less wing and less drag. Try plane.style = "jet".', 'Small and heavy at the nose flies far when it is fast. Try a short length, a narrow wingspan and 2 clips.'],
        debrief: 'About 109 ft is as far as paper goes here, a third of the field. To reach the far end zone you need something stiffer and stronger than paper. That is the next thing to build.',
        solve: [{ code: 'plane.style = "jet"\nplane.wingspan = 3\nplane.length = 6\nplane.nose_clips = 2\nplane.elevator = 5\nlaunch(pull=12, angle=10)\n', guess: 108 }],
      },
    ],
  },
  {
    key: 'airfield',
    name: 'Airfield',
    about: 'A motor and a battery. Thrust, weight against range, battery math, and while loops.',
    arena: { scene: 'field', length: 360, ceiling: 90, launchHeight: 4 },
    unlocked: ['wingspan', 'length', 'nose_clips', 'elevator', 'motor', 'battery'],
    precision: 1,
    missions: [
      {
        id: 'a1',
        plane: 'bleriot',
        title: 'Thrust',
        teaches: 'A push that lasts',
        brief: [
          'A glider only comes down. A motor changes that. plane.motor sets the power of a tiny electric fan on the nose, from 0 (off) to 5.',
          'The push from a motor is called thrust. Find the power that lands at 100 ft or more.',
        ],
        mark: { kind: 'line', from: 100 },
        starter: 'plane.motor = 0\nplane.battery = 2\nthrow(speed=20, angle=5)\n',
        goals: [{ text: 'Land at 100 ft or more.', test: (c) => some(c, (f) => f.distance >= 100) }],
        bonus: [
          { text: 'Find the best power: 120 ft or more.', test: (c) => some(c, (f) => f.distance >= 120) },
          { text: 'Turn it up until the plane loops or stalls.', test: (c) => some(c, (f) => f.design.motor >= 1 && (f.outcome === 'loop' || f.outcome === 'stall')) },
        ],
        hints: ['Try plane.motor = 1, then 2, then 3. More is not always better.', 'With too much power the nose rears up, the plane stalls, and the thrust is wasted pointing at the sky.'],
        debrief: 'Thrust has to match the wing. Enough, and the plane climbs and cruises. Too much, and it points its nose up and stalls. Real planes are designed around that balance.',
        solve: [{ code: 'plane.motor = 2\nplane.battery = 2\nthrow(speed=20, angle=5)\n' }, { code: 'plane.motor = 5\nplane.battery = 2\nthrow(speed=20, angle=5)\n' }],
      },
      {
        id: 'a2',
        coach: false,
        plane: 'solar',
        title: 'Battery math',
        teaches: 'Multiply, then divide',
        brief: [
          'plane.battery is how many cells the plane carries. One cell runs the motor at power 1 for 4 seconds. More power drains it faster.',
          'So the motor runs for battery × 4 ÷ motor seconds. Work that out in the code and print it before you throw.',
        ],
        starter: 'plane.style = "hybrid"\nplane.motor = 2\nplane.battery = 2\nruntime = 0\nprint(runtime)\nthrow(speed=20, angle=5)\n',
        goals: [{ text: 'Print how long the motor will run: battery × 4 ÷ motor.', test: (c) => c.run.flights.length > 0 && c.run.flights[0].burn > 0 && printed(c, c.run.flights[0].burn, 0.05) }],
        bonus: [
          { text: 'Use the plane’s own numbers: plane.battery * 4 / plane.motor, kept in runtime.', test: (c) => c.run.flights.length > 0 && typeof c.run.vars.runtime === 'number' && near(c.run.vars.runtime, c.run.flights[0].burn, 0.05) && /plane\.battery\s*\*/.test(c.run.code) },
          { text: 'Run the motor for 6 seconds or more and land at 180 ft or more.', test: (c) => some(c, (f) => f.burn >= 6 && f.distance >= 180) && printed(c, c.run.flights[0].burn, 0.05) },
        ],
        hints: ['Example: 3 cells at power 2. 3 × 4 = 12, and 12 ÷ 2 = 6 seconds.', 'Change the line to runtime = plane.battery * 4 / plane.motor. Then the answer updates by itself when you change the plane.'],
        debrief: 'Energy in the battery is shared out over time. Double the power and it lasts half as long. Every electric plane and car is planned with this sum.',
        solve: [{ code: 'plane.style = "hybrid"\nplane.motor = 2\nplane.battery = 3\nruntime = plane.battery * 4 / plane.motor\nprint(runtime)\nthrow(speed=20, angle=5)\n' }],
      },
      {
        id: 'a3',
        plane: 'a380',
        title: 'Too heavy',
        teaches: 'Weight against range',
        brief: [
          'More cells run the motor longer. But every cell is weight, and this plane now has 5. Watch what happens.',
          'Do not take cells out. Fix the plane so it carries 5 or more cells and lands at 250 ft or more.',
        ],
        mark: { kind: 'line', from: 250 },
        keep: ['battery', 'speed', 'angle'],
        starter: 'plane.style = "hybrid"\nplane.motor = 2\nplane.battery = 5\nplane.elevator = 5\nthrow(speed=20, angle=5)\n',
        goals: [{ text: 'Carry 5 or more cells and land at 250 ft or more.', test: (c) => some(c, (f) => f.design.battery >= 5 && f.distance >= 250) }],
        bonus: [
          { text: 'Carry all 6 cells and land at 300 ft or more.', test: (c) => some(c, (f) => f.design.battery >= 6 && f.distance >= 300) },
          { text: 'Guess within 10 ft, on a throw you have not flown before.', guess: true, test: goodGuess(10) },
        ],
        hints: ['The heavy nose is dragging it down. Which setting lifts the nose?', 'Bend the elevator up more, or give it more wing to carry the weight.'],
        debrief: 'A heavier plane needs more lift: more nose-up trim, more wing, or more speed. Airliners are trimmed again for every flight, depending on how much they carry.',
        solve: [{ code: 'plane.style = "hybrid"\nplane.motor = 2\nplane.battery = 6\nplane.elevator = 8\nthrow(speed=20, angle=5)\n', guess: 340 }],
      },
      {
        id: 'a4',
        coach: false,
        brokenStarter: true,   // the starter loop never ends; fixing it is the mission
        plane: 'ingenuity',
        title: 'Keep going until',
        teaches: 'while loops',
        maxThrows: 7,
        brief: [
          'A for loop runs a set number of times. A while loop keeps going as long as its question is true.',
          'This loop should add a cell each time until the plane flies 250 ft. But it never ends. Find what is missing.',
        ],
        starter: 'plane.style = "hybrid"\nplane.motor = 3\ncells = 1\nd = 0\nwhile d < 250:\n    plane.battery = cells\n    d = throw(speed=20, angle=5)\n    print(cells, d)\n',
        goals: [{ text: 'Fix the while loop so it stops by itself at 250 ft or more.', test: (c) => /\bwhile\b/.test(c.run.code) && c.run.flights.length >= 2 && c.run.flights[c.run.flights.length - 1].distance >= 250 }],
        bonus: [
          { text: 'Count the throws in a variable named throws.', test: (c) => /\bwhile\b/.test(c.run.code) && c.run.vars.throws === c.run.flights.length && c.run.flights.length >= 2 },
          { text: 'Change the question so it keeps going to 300 ft.', test: (c) => /\bwhile\b/.test(c.run.code) && c.run.flights.length >= 2 && c.run.flights[c.run.flights.length - 1].distance >= 300 },
        ],
        hints: ['Inside the loop cells is always 1, so the plane never changes and d never reaches 250.', 'Add a last line inside the loop, pushed in 4 spaces: cells = cells + 1'],
        debrief: 'A while loop needs something inside it to change, or it runs forever. Autopilots are while loops: while the plane is flying, check and correct, again and again.',
        solve: [{ code: 'plane.style = "hybrid"\nplane.motor = 3\ncells = 1\nd = 0\nthrows = 0\nwhile d < 300:\n    plane.battery = cells\n    d = throw(speed=20, angle=5)\n    throws = throws + 1\n    print(cells, d)\n    cells = cells + 1\n' }],
      },
      {
        id: 'a5',
        plane: 'vega',
        title: 'The far end zone',
        teaches: 'Put it all together',
        brief: [
          'Paper alone stopped at about 109 ft. The far end zone starts at 330 ft.',
          'With a motor and a battery it can be done. Land in the far end zone.',
        ],
        mark: { kind: 'line', from: 330 },
        starter: 'plane.style = "hybrid"\nplane.motor = 2\nplane.battery = 3\nplane.elevator = 5\nthrow(speed=20, angle=5)\n',
        goals: [{ text: 'Land at 330 ft or more: the far end zone.', test: (c) => some(c, (f) => f.distance >= 330) }],
        bonus: [
          { text: 'Touch down inside the end zone without hitting the far wall.', test: (c) => some(c, (f) => f.distance >= 330 && f.distance < 360 && !f.events.length) },
          { text: 'Guess within 10 ft, on a throw you have not flown before.', guess: true, test: goodGuess(10) },
        ],
        hints: ['More cells fly longer. Then fix what the extra weight does to the nose.', 'Six cells at power 2 run for 12 seconds. Trim the elevator up until it carries them.'],
        debrief: 'You crossed a football field with a sheet of paper, a fan and six cells. The whole way there was trading weight for range. The next craft will need to steer.',
        solve: [{ code: 'plane.style = "hybrid"\nplane.motor = 2\nplane.battery = 6\nplane.elevator = 8\nthrow(speed=20, angle=5)\n', guess: 346 }],
      },
    ],
  },
  { key: 'workshop', name: 'Workshop', about: 'Cardboard gliders: stiffer and stronger than paper, but heavier.', soon: true },
  { key: 'tower', name: 'Control tower', about: 'Code that flies the plane: autopilot, landings and crosswind.', soon: true },
  { key: 'launchpad', name: 'Launch pad', about: 'Rockets, orbits, and on toward a starship.', soon: true },
];

/** Free flight. Each world that is finished opens more of it. */
export const PLACES = {
  hallway: { scene: 'hallway', length: 32, ceiling: 8, needs: 'hallway' },
  gym: { scene: 'gym', length: 70, ceiling: 22, needs: 'gym' },
  backyard: { scene: 'yard', length: 120, ceiling: 60, needs: 'backyard' },
  // A real football field: 100 yards between the goal lines, plus two 10-yard end zones.
  football: { scene: 'field', length: 360, ceiling: 90, needs: 'backyard' },
};
export const PLAYGROUND = {
  key: 'playground',
  name: 'Playground',
  sandbox: true,
  precision: 1,
  missions: [{
    id: 'play',
    sandbox: true,
    title: 'Free flight',
    teaches: 'Your own experiments',
    brief: [
      'This is your playground. No goals and no stars. Build any plane, pick the place, and fly it your way.',
      'The list on the right shows everything you can change. Finishing a world opens more of it.',
    ],
    starter: 'place("hallway")\nplane.style = "dart"\nplane.paper = "plain"\nplane.color = "white"\nthrow(speed=20, angle=5)\n',
    goals: [], bonus: [], hints: [],
  }],
};

/** Reads place( ), wind( ) and height( ) out of playground code, so the scene can change as it is typed. */
export function readSetup(code) {
  const text = code.replace(/#.*$/gm, '');
  const last = (re) => { const all = [...text.matchAll(re)]; return all.length ? all[all.length - 1][1] : null; };
  const place = last(/\bplace\s*\(\s*["'](\w+)["']\s*\)/g);
  const wind = last(/\bwind\s*\(\s*(-?\d+(?:\.\d+)?)\s*\)/g);
  const height = last(/\bheight\s*\(\s*(\d+(?:\.\d+)?)\s*\)/g);
  return { place: place ? place.toLowerCase() : 'hallway', wind: wind === null ? 0 : Number(wind), height: height === null ? 4 : Number(height) };
}

export function findMission(id) {
  if (id === 'play') return { world: PLAYGROUND, mission: PLAYGROUND.missions[0], index: 0 };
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
