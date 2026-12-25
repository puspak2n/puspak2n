// Plane files: real paper planes and the stories behind them. One is shown
// at the start of each mission and collected when the mission is won.
//
// Every number here was checked against a published source (see README.md,
// "Where the plane facts come from"). Figures that are worked out from other
// figures are computed below, so the arithmetic cannot drift from the facts.

const inches = (ft, inch = 0) => ft * 12 + inch;
/** 234 -> "19 feet 6 inches" */
export const feetInches = (total) => {
  const ft = Math.floor(total / 12), inch = total % 12;
  return inch ? `${ft} feet ${inch} inches` : `${ft} feet`;
};

export const FACTS = {
  record2022: inches(289, 9),      // Dillon Ruble, Crown Point, Indiana, December 2022
  record2022Seconds: 6,            // "roughly six seconds" in the air
  suzanne: inches(226, 10),        // Joe Ayoob, 26 February 2012
  beforeSuzanne: inches(207, 4),   // Stephen Kreiger, 2003
  toda2009: 27.9,                  // seconds
  toda2010: 29.2,                  // seconds, 19 December 2010
  blackburn1998: 27.6,             // seconds, 8 October 1998
  blackburn1983: 16.89,            // seconds
};

const suzanneMargin = feetInches(FACTS.suzanne - FACTS.beforeSuzanne);
const recordSpeed = Math.round(FACTS.record2022 / 12 / FACTS.record2022Seconds);

export const PLANES = [
  {
    id: 'dart',
    name: 'The Classic Dart',
    tag: 'Fast and straight',
    story: 'This is the plane almost everybody folds first. Its long, narrow wings slice through the air, so it flies fast and straight. Nobody knows who folded the first one. People have been making paper gliders for a very long time.',
    fact: ['Needs', 'a hard throw'],
    short: 'This is the Dart. It is fast and flies straight.',
  },
  {
    id: 'record2022',
    name: 'The Record Dart',
    tag: feetInches(FACTS.record2022),
    story: `In December 2022, Dillon Ruble threw this plane ${feetInches(FACTS.record2022)} in Crown Point, Indiana. That set a world record for distance. He built it with Garrett Jensen and Nathaniel Erickson, and they shaped it like the fastest hypersonic aircraft. It was in the air for about ${FACTS.record2022Seconds} seconds.`,
    fact: ['Average speed', `about ${recordSpeed} feet every second`],
    short: 'This plane flew 289 feet. That set a world record.',
  },
  {
    id: 'nakamura',
    name: 'The Nakamura Lock',
    tag: 'Smooth and steady',
    story: 'Named after Eiji Nakamura, a Japanese origami artist. It starts like a dart. Then one extra fold tucks the flaps under a little triangle. That is the lock, and it holds the plane tight while it flies.',
    fact: ['Known for', 'long, easy glides'],
    short: 'This is the Nakamura Lock. A little fold locks it tight.',
  },
  {
    id: 'bulldog',
    name: 'The Bulldog Dart',
    tag: 'The snub nose',
    story: 'A short dart with its point folded back, so the nose is flat and stubby like a bulldog’s. The folded nose is heavy and tough. It flies best with a gentle throw. Throw it too hard and the heavy nose pulls it down.',
    fact: ['Best throw', 'soft and level'],
    short: 'This is the Bulldog Dart. It has a flat nose.',
  },
  {
    id: 'harrier',
    name: 'The Harrier',
    tag: 'Pointed wings',
    story: 'The Harrier starts with the same folds as the Bulldog Dart, then gets sharp, pointed wings. A triangle of folded paper underneath keeps it steady, so it holds a straight, level line.',
    fact: ['Known for', 'staying steady'],
    short: 'This is the Harrier. It has pointy wings.',
  },
  {
    id: 'suzanne',
    name: 'Suzanne',
    tag: feetInches(FACTS.suzanne),
    story: `John Collins, the Paper Airplane Guy, designed Suzanne and named it after his wife. On February 26, 2012, quarterback Joe Ayoob threw it ${feetInches(FACTS.suzanne)} inside a hangar in California. The record before that was ${feetInches(FACTS.beforeSuzanne)}.`,
    fact: ['Beat the old record by', suzanneMargin],
    short: 'This is Suzanne. It flew 226 feet.',
  },
  {
    id: 'whitewings',
    name: 'White Wings',
    tag: 'Cut, glue and glide',
    story: 'Dr. Yasuaki Ninomiya of Japan did not fold his gliders. He cut the parts from stiff paper and glued them together: wings, a body and a tail, like a real glider. He won the grand prize at the first International Paper Airplane Competition in 1967. About 11,000 planes were entered.',
    fact: ['Looks like', 'a real glider'],
    short: 'White Wings are cut and glued. They look like real gliders.',
  },
  {
    id: 'deserteagle',
    name: 'Arturo’s Desert Eagle',
    tag: '45 feet long',
    story: 'One of the biggest paper airplanes ever built: 45 feet long, 24 feet across the wings, and about 800 pounds. It was copied from a plane folded by Arturo Valdenegro, who was 12 and had won a contest at the Pima Air & Space Museum in Arizona. In March 2012 a helicopter lifted it high over the desert and let it go.',
    fact: ['Top speed', 'about 98 miles an hour'],
    short: 'This paper plane is as long as a school bus. A helicopter lifted it.',
  },
  {
    id: 'skyking',
    name: 'Sky King',
    tag: `${FACTS.toda2010} seconds in the air`,
    story: `Takuo Toda of Japan folds Sky King from one sheet of paper, with no cuts and no glue. In 2009 it stayed in the air for ${FACTS.toda2009} seconds and took the world record for time aloft. In December 2010 Toda pushed the record to ${FACTS.toda2010} seconds. He leads the Japan Origami Airplane Association.`,
    fact: ['Record', `${FACTS.toda2010} seconds`],
    short: 'Sky King can float for a long, long time.',
  },
  {
    id: 'blackburn',
    name: 'The Blackburn Glider',
    tag: 'Thrown straight up',
    story: `Ken Blackburn is an aeronautical engineer who set the time-aloft record four times. He threw a wide, square glider almost straight up, as high as he could, so it had a long way to float down. On October 8, 1998, in the Georgia Dome in Atlanta, it stayed up for ${FACTS.blackburn1998} seconds.`,
    fact: ['His first record, in 1983', `${FACTS.blackburn1983} seconds`],
    short: 'This glider is thrown up high. Then it floats down.',
  },
  {
    id: 'spaceshuttle',
    name: 'The Paper Space Shuttle',
    tag: 'Tested at Mach 7',
    story: 'In 2008, Takuo Toda and Professor Shinji Suzuki put a small paper plane shaped like a space shuttle in a wind tunnel at the University of Tokyo. The air blew at Mach 7, seven times the speed of sound, and the plane survived the heat. They hoped to launch paper planes from the International Space Station one day.',
    fact: ['Speed tested', 'Mach 7'],
    short: 'This paper plane is shaped like a space shuttle.',
  },
];

export const planeById = (id) => PLANES.find((p) => p.id === id) || null;

// Simple top-view sketches, nose up. They show the idea of each plane's
// shape; they are not folding guides.
const SHAPE = 'fill="#FFFFFF" stroke="#FFFFFF" stroke-width="2" stroke-linejoin="round"';
const FOLD = 'fill="none" stroke="#1D4E9E" stroke-width="1.4" stroke-dasharray="4 3" stroke-linecap="round"';
const SHADE = 'fill="#C7D3E4"';
const ART = {
  dart: `<polygon points="50,6 73,114 27,114" ${SHAPE}/><path d="M50 6V114M50 6L39 114M50 6L61 114" ${FOLD}/>`,
  record2022: `<polygon points="50,4 62,106 70,116 30,116 38,106" ${SHAPE}/><path d="M50 4V116M44 60L38 106M56 60L62 106" ${FOLD}/>`,
  nakamura: `<polygon points="50,10 86,58 86,112 14,112 14,58" ${SHAPE}/><polygon points="50,44 60,60 40,60" ${SHADE}/><path d="M50 10V112M14 58H86" ${FOLD}/>`,
  bulldog: `<polygon points="38,24 62,24 90,108 10,108" ${SHAPE}/><polygon points="38,24 62,24 66,38 34,38" ${SHADE}/><path d="M50 24V108" ${FOLD}/>`,
  harrier: `<polygon points="43,16 57,16 94,106 62,92 50,112 38,92 6,106" ${SHAPE}/><polygon points="43,16 57,16 62,34 38,34" ${SHADE}/><path d="M50 16V112" ${FOLD}/>`,
  suzanne: `<polygon points="41,10 59,10 88,56 88,106 12,106 12,56" ${SHAPE}/><polygon points="41,10 59,10 66,26 34,26" ${SHADE}/><path d="M50 10V106M20 58V106M80 58V106" ${FOLD}/>`,
  whitewings: `<rect x="46" y="6" width="8" height="108" rx="4" ${SHAPE}/><polygon points="4,50 46,42 54,42 96,50 96,58 54,60 46,60 4,58" ${SHAPE}/><polygon points="30,102 46,98 54,98 70,102 70,108 30,108" ${SHAPE}/><path d="M50 10V110" ${FOLD}/>`,
  deserteagle: `<polygon points="44,6 76,112 12,112" ${SHAPE}/><path d="M44 6V112" ${FOLD}/><circle cx="90" cy="100" r="2.6" fill="#FFD24A"/><path d="M90 103V110M87 105H93M90 110L88 114M90 110L92 114" stroke="#FFD24A" stroke-width="1.4" fill="none" stroke-linecap="round"/>`,
  skyking: `<polygon points="50,16 92,50 92,98 8,98 8,50" ${SHAPE}/><polygon points="50,16 66,29 34,29" ${SHADE}/><path d="M50 16V98M16 56V98M84 56V98" ${FOLD}/>`,
  blackburn: `<polygon points="20,22 80,22 92,104 8,104" ${SHAPE}/><polygon points="20,22 80,22 82,38 18,38" ${SHADE}/><path d="M50 22V104" ${FOLD}/>`,
  spaceshuttle: `<path d="M50 6C58 10 60 22 60 42L90 96V108H10V96L40 42C40 22 42 10 50 6Z" ${SHAPE}/><path d="M50 6V108M40 42L44 108M60 42L56 108" ${FOLD}/>`,
};

/** An SVG sketch of a plane from above, on blueprint paper. */
export function sketch(plane) {
  let grid = '';
  for (let x = 10; x < 100; x += 10) grid += `M${x} 0V120`;
  for (let y = 10; y < 120; y += 10) grid += `M0 ${y}H100`;
  return `<svg viewBox="0 0 100 120" role="img" aria-label="Sketch of ${plane.name} from above">` +
    `<rect width="100" height="120" fill="#1D4E9E"/><path d="${grid}" stroke="rgba(255,255,255,0.16)" stroke-width="0.6" fill="none"/>` +
    `<g class="plane-shape">${ART[plane.id] || ART.dart}</g></svg>`;
}
