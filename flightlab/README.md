# Flight Lab

A learning game about paper planes. Kids design a plane and throw it by writing
real Python, guess how far it will go, watch a physics-based flight, and use the
numbers to improve the next throw.

Two modes share the same flight physics:

- **Pilot** (about age 8 and up, needs a keyboard): typed Python. 11 missions
  across two worlds, the Hallway (throws) and the Gym (plane design).
- **Cadet** (new readers): the real line of code is on screen, but the numbers
  are changed by tapping. 7 missions with short words and a read-aloud button.

## Run it

It is a static site with no build step. Serve this folder and open it:

    cd flightlab
    python3 -m http.server 8000
    # then open http://localhost:8000/

It must be served over http(s); opening `index.html` straight from disk will
not load the Python engine.

To use it on an iPad, host the folder anywhere that serves static files (GitHub
Pages works), open the address in Safari, then Share > Add to Home Screen. It
then opens full screen like an app. Fonts load from Google Fonts, so the first
visit needs the internet.

Progress is saved in the browser on that device. Nothing is sent anywhere.
"For grown-ups" on the home screen can unlock every mission or erase progress.
Opening the address with `#unlock` on the end also unlocks everything.

## What it teaches

| | Hallway | Gym |
|---|---|---|
| Python | calling a function, arguments, variables, `print` | attributes, arithmetic, return values |
| Math | adding and subtracting feet, predicting, negative numbers | area of a triangle, multiplying, dividing, averages |
| Physics | speed and energy, launch angle, stall | wing area, slow and fast flight, glide |

Each mission has one goal and two bonus stars. Many bonus stars are for
guessing the distance within 2 ft **on a throw that has not been flown yet**,
so the guess has to come from the pattern in the flight log.

## How it works

| File | Job |
|---|---|
| `js/physics.js` | The flight model: a rigid body with lift, drag and pitching moment. Stalls, dives and zoom climbs come out of the equations. Pure functions, no DOM. |
| `js/pyrunner.js`, `js/pyworker.js`, `js/python.js` | Run the pilot's program in MicroPython (WebAssembly) inside a Web Worker. Each run gets a fresh interpreter; a loop that never ends is stopped after 6 seconds. |
| `js/errors.js` | Turns Python errors into plain words with the line number, and keeps the real Python message underneath. |
| `js/missions.js`, `js/judge.js` | Pilot missions and scoring. Every mission carries a reference solution. |
| `js/cadet.js` | Cadet missions and screen. |
| `js/arena.js`, `js/blueprint.js` | Canvas drawing: the room from the side, and the plane from above on a one-inch grid. |
| `js/editor.js` | CodeMirror 6 set up for Python on a tablet (no autocorrect, no curly quotes). |
| `js/pilot.js`, `js/app.js`, `js/store.js`, `js/ui.js` | Screens, navigation and saving. |
| `vendor/` | MicroPython and CodeMirror (see `vendor/README.md`). |

### The plane

One sheet of letter paper (8.5 x 11 in, 4.5 g) folded into a delta wing.
`plane.wingspan` and `plane.length` are in inches; wing area is
wingspan x length / 2. `throw(speed, angle)` takes feet per second and degrees
and returns the distance in whole feet. `plane.nose_clips` and `plane.elevator`
exist in the model and are locked until the Backyard world is built.

## Tests

    node --test tests/*.test.mjs

- `physics.test.mjs`: the model behaves like a paper plane (stalls, ceiling
  hits, big wings fly slower, glide ratios in a realistic range).
- `missions.test.mjs`: flies every Pilot mission's reference solution through
  the real Python runner and checks it earns all three stars, and that the
  starter code alone does not finish the mission.
- `cadet.test.mjs`: every Cadet mission can be won with the controls it offers.
- `errors.test.mjs`: 26 broken programs each get the right line and message.

## Adding a mission

Add an entry to a world in `js/missions.js` with `brief`, `starter`, `goals`,
two `bonus` items, `hints`, `debrief` and a `solve` list, then run the tests.

## Not built yet

Backyard (wind, balance, glide ratio, `for` loops), Hills (gliders, `if`,
functions), Airfield (powered flight, autopilot code), Helipad, the design
search program, printable fold sheets with a real-flight log, and the AI
flight engineer.

It has been tested in desktop Chromium at iPad sizes. It has not yet been tried
on a real iPad.
