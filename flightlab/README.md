# Flight Lab

A paper-plane game that is played with real Python. The scene fills the screen:
a kid winds up and throws, the camera zooms in and follows the plane, there are
rings to fly through, boxes to clear and mats to land on, with sound, confetti
and stars. The code is the controller. Change a number, press Fly, and watch
what the plane does.

It is a game first. The learning rides on it:

- A protractor at the thrower's hand shows the throw angle as a tilt ("20° up")
  and updates while the number is being typed.
- A guess is a flag planted on the floor; after the landing a tape shows how far
  off it was.
- The floor is a tape measure, the wall has a height chart, and a live counter
  rides above the plane.

Every mission is paired with a **plane file**: a real, named paper plane with a
sketch, its story and one number (Suzanne, Sky King, the Nakamura Lock, the 2022
record dart and so on). The file opens before the mission and is collected in
the hangar when the mission is won.

The **Playground** is free flight with no goals: `place("hallway" | "gym" |
"backyard")`, `wind( )`, `height( )`, every plane setting and any throw. It
opens when the Hallway is finished, and each world finished after that opens
more of it.

Two modes share the same flight physics:

- **Pilot** (about age 8 and up, needs a keyboard): typed Python. 28 missions
  across five worlds: the Hallway (throws), the Gym (plane design), the
  Backyard (wind, nose weight, trim, glide ratio, loops and lists) and the
  Stadium (a rubber-band launcher on a football field, yards, `if`/`else`,
  writing functions) and the Airfield (a motor and battery: thrust, weight
  against range, battery math, `while` loops).
- **Cadet** (new readers): the real line of code is on screen, but the numbers
  are changed by tapping. 24 missions in four levels: tapping, harder tapping,
  typing numbers and words into the code, then a motor and battery on the
  football field. Short words and a read-aloud
  button throughout.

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
| `js/planes.js`, `js/cards.js` | The plane files (text, checked facts, sketches) and the cards and hangar that show them. |
| `js/stage3d.js`, `js/stage.js` | The 3D stage (three.js): the room, the kid, folded-paper plane models, rings, chase camera. `stage.js` falls back to the flat stage where 3D is not available. |
| `js/paperplane.js` | Plane styles (dart, jet, glider, shuttle) and paper (plain, lined, grid), shared by both stages. |
| `js/arena.js` | The flat (2D) stage: scenery, the animated thrower, the follow camera, rings, the angle guide, the guess flag, particles and confetti. |
| `js/sfx.js` | Sound effects made with the Web Audio API (no sound files). |
| `js/blueprint.js` | The plane from above on a one-inch grid. |
| `js/editor.js` | CodeMirror 6 set up for Python on a tablet (no autocorrect, no curly quotes). |
| `js/pilot.js`, `js/app.js`, `js/store.js`, `js/ui.js` | Screens, navigation and saving. |
| `vendor/` | MicroPython and CodeMirror (see `vendor/README.md`). |

### The plane

One sheet of letter paper (8.5 x 11 in, 4.5 g) folded into a delta wing.
`plane.wingspan` and `plane.length` are in inches; wing area is
wingspan x length / 2. `throw(speed, angle)` takes feet per second and degrees
and returns the distance in whole feet. `plane.style = "jet"`, `plane.paper = "lined"` and `plane.color = "red"` change how the plane looks. The style also changes how it flies: the jet is sleek and needs a hard throw, the glider floats, the shuttle sinks fast (see `STYLE_FLIGHT` in `js/physics.js`). `plane.nose_clips` and `plane.elevator`
exist in the model and are locked until the Backyard world is built.

## Tests

    node --test tests/*.test.mjs

- `physics.test.mjs`: the model behaves like a paper plane (stalls, ceiling
  hits, big wings fly slower, glide ratios in a realistic range).
- `missions.test.mjs`: flies every Pilot mission's reference solution through
  the real Python runner and checks it earns all three stars, and that the
  starter code alone does not finish the mission.
- `cadet.test.mjs`: every Cadet mission can be won with the controls it offers.
- `errors.test.mjs`: 28 broken programs each get the right line and message.
- `aim.test.mjs`: the angle guide reads speed and angle out of the code as typed.
- `planes.test.mjs`: every mission has a plane file, and the worked-out numbers
  (such as "beat the old record by 19 feet 6 inches") match the records.

## Where the plane facts come from

The plane files are written for children, so each figure was checked before it
went in. Records can be broken, so the text says when a record was set, not
that it still stands.

- 2022 distance record (289 ft 9 in, Dillon Ruble with Garrett Jensen and
  Nathaniel Erickson): [Guinness World Records Kids](https://kids.guinnessworldrecords.com/news/2023/1/his-paper-plane-flew-88-metres-732788),
  [General Aviation News](https://generalaviationnews.com/2023/03/21/paper-airplane-sets-world-record)
- Suzanne (226 ft 10 in, John Collins and Joe Ayoob, 2012; previous record
  207 ft 4 in): [Live Science](https://livescience.com/33741-record-paper-airplane-throw.html),
  [Smithsonian Magazine](https://www.smithsonianmag.com/smart-news/how-fold-world-record-setting-paper-airplane-180953417/)
- Sky King and the time-aloft records (27.9 s in 2009, 29.2 s in 2010, Takuo
  Toda): [Guinness World Records](https://www.guinnessworldrecords.jp/world-records/longest-time-flying-a-paper-aircraft),
  [TIME](https://content.time.com/time/specials/packages/article/0,28804,1934027_1934003_1933991,00.html)
- Ken Blackburn (27.6 s, Georgia Dome, 8 October 1998; 16.89 s in 1983):
  [NASA](https://www.nasa.gov/image-article/record-breaking-paper-airplane),
  [World Science Festival](https://www.worldsciencefestival.com/participants/ken-blackburn/)
- The Nakamura Lock: [Exploratorium](https://annex.exploratorium.edu/exploring/paper/airplanes.html),
  [CSIRO Double Helix](https://blog.doublehelix.csiro.au/nakamura-lock-plane)
- The Bulldog Dart and the Harrier: [The Art of Manliness](https://www.artofmanliness.com/skills/how-to/how-to-make-the-worlds-best-paper-airplanes)
- White Wings and the 1967 competition (Yasuaki Ninomiya):
  [Wikipedia](https://en.wikipedia.org/wiki/Yasuaki_Ninomiya),
  [Highlighting Japan](https://www.gov-online.go.jp/eng/publicity/book/hlj/html/202112/202112_11_en.html)
- Arturo's Desert Eagle (45 ft, about 800 lb, March 2012):
  [Popular Science](https://www.popsci.com/technology/article/2012-03/video-800-pounds-and-45-feet-long-largest-ever-paper-airplane-takes-flight/),
  [The Register](https://www.theregister.com/2012/03/26/desert_eagle/)
- The paper space shuttle (Mach 7 wind-tunnel test, 2008):
  [NBC News](https://www.nbcnews.com/news/amp/wbna23827045),
  [Smithsonian Air & Space](https://www.smithsonianmag.com/air-space-magazine/the-ultimate-paper-airplane-51433308/)

The sketches are simple top views drawn for the game, not folding guides.

## Adding a mission

Add an entry to a world in `js/missions.js` with `brief`, `starter`, `goals`,
two `bonus` items, `hints`, `debrief`, a `plane` (an id from `js/planes.js`) and
a `solve` list, then run the tests.

## Not built yet

Hills (gliders, `if`,
functions), Airfield (powered flight, autopilot code), Helipad, the design
search program, printable fold sheets with a real-flight log, and the AI
flight engineer.

It has been tested in desktop Chromium at iPad sizes. It has not yet been tried
on a real iPad.
