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
  {
    id: 'wright',
    name: 'The Wright Flyer',
    tag: 'The first powered flight',
    story: 'On December 17, 1903, at Kitty Hawk in North Carolina, Orville Wright flew this plane for 12 seconds and 120 feet. It was the first powered, controlled airplane flight. He and his brother Wilbur chose Kitty Hawk for its steady wind, and they took off straight into it. Their longest flight that day lasted 59 seconds.',
    fact: ['First flight', '120 feet in 12 seconds'],
    short: 'This is the Wright Flyer. It was the first airplane to fly.',
  },
  {
    id: 'spirit',
    name: 'Spirit of St. Louis',
    tag: 'New York to Paris, alone',
    story: 'In May 1927 Charles Lindbergh flew this plane from New York to Paris without stopping. It took about 33 and a half hours and he was alone the whole way. A huge fuel tank sat in front of him, right at the balance point, so the plane stayed balanced as the fuel burned. He could not see straight ahead.',
    fact: ['Time in the air', 'about 33.5 hours'],
    short: 'This plane flew across the ocean with one pilot.',
  },
  {
    id: 'eagle',
    name: 'F-15 Eagle',
    tag: 'Twin tails, twice the speed of sound',
    story: 'The F-15 is a fighter jet with two engines and two tall tail fins, and it first flew in 1972. It can fly faster than twice the speed of sound. Its whole tail planes tilt to point the nose up and down, doing the job the bent back edge does on your paper plane.',
    fact: ['Top speed', 'more than Mach 2'],
    short: 'This jet has two tails. It is very, very fast.',
  },
  {
    id: 'orbiter',
    name: 'The Space Shuttle',
    tag: 'A glider from space',
    story: 'The Space Shuttle came home from space with its engines off. It was a glider, and a steep one: about 4 and a half feet forward for each foot it dropped. That is close to your paper plane. The pilots had one chance to land, with no way to go around.',
    fact: ['Glide ratio', 'about 4.5'],
    short: 'The Space Shuttle lands with no engines. It glides.',
  },
  {
    id: 'blackbird',
    name: 'SR-71 Blackbird',
    tag: 'More than three times the speed of sound',
    story: 'The SR-71 Blackbird flew faster than three times the speed of sound, more than 2,000 miles an hour, and higher than 80,000 feet. At that speed the air heated its skin so much that the whole plane grew several inches longer in flight. Engineers tested shapes like it again and again before one worked.',
    fact: ['Top speed', 'more than Mach 3'],
    short: 'The Blackbird is one of the fastest jets ever made.',
  },
  {
    id: 'sailplane',
    name: 'The Sailplane',
    tag: 'Flies for hours with no engine',
    story: 'A sailplane is a glider with long, thin wings. The best ones glide more than 50 feet forward for each foot they drop, which is over ten times better than a paper plane. Pilots circle in rising warm air to climb, and can stay up for hours and cross hundreds of miles.',
    fact: ['Glide ratio', 'more than 50'],
    short: 'A sailplane has long wings. It flies with no engine.',
  },
  {
    id: 'catapult', art: 'eagle',
    name: 'The carrier catapult',
    tag: 'Zero to flying in two seconds',
    story: 'An aircraft carrier deck is far too short for a jet to take off by itself. So a catapult built into the deck grabs the nose wheel and hurls the jet forward. In about two seconds and about 300 feet, the jet goes from standing still to more than 150 miles an hour.',
    fact: ['Launch run', 'about 300 feet'],
    short: 'A catapult throws a jet off a ship.',
  },
  {
    id: 'x1', art: 'record2022',
    name: 'Bell X-1',
    tag: 'First through the sound barrier',
    story: 'On October 14, 1947, Chuck Yeager flew the rocket-powered Bell X-1 faster than sound. Nobody had done it before, and some people thought a plane would break apart. The X-1 was shaped like a bullet, and its whole tail plane could tilt to keep it trimmed at that speed.',
    fact: ['Speed', 'just over Mach 1'],
    short: 'The X-1 was the first plane to fly faster than sound.',
  },
  {
    id: 'concorde', art: 'spaceshuttle',
    name: 'Concorde',
    tag: 'Passengers at twice the speed of sound',
    story: 'Concorde was an airliner that cruised at about twice the speed of sound, around 1,350 miles an hour. It carried passengers from 1976 to 2003 and crossed the Atlantic from London to New York in about three and a half hours, less than half the usual time.',
    fact: ['Cruise speed', 'about Mach 2'],
    short: 'Concorde carried people faster than sound.',
  },
  {
    id: 'x15', art: 'blackbird',
    name: 'North American X-15',
    tag: 'A rocket plane to the edge of space',
    story: 'The X-15 was a rocket plane carried up under the wing of a B-52 bomber and dropped. In 1967 it reached Mach 6.7, more than 4,500 miles an hour, which is still the record for a plane with a pilot and wings. Some flights went so high that the pilots earned astronaut wings.',
    fact: ['Top speed', 'Mach 6.7'],
    short: 'The X-15 was a rocket plane. It flew to the edge of space.',
  },
  {
    id: 'voyager', art: 'sailplane',
    name: 'Rutan Voyager',
    tag: 'Around the world on one tank',
    story: 'In December 1986, Dick Rutan and Jeana Yeager flew Voyager all the way around the world without stopping and without refuelling. It took 9 days. The plane was mostly fuel tank: at takeoff the fuel weighed far more than the plane itself, and the long wings bent upward under the load.',
    fact: ['Flight time', '9 days, non-stop'],
    short: 'Voyager flew around the world without stopping.',
  },
  {
    id: 'albatross', art: 'sailplane',
    name: 'Gossamer Albatross',
    tag: 'Powered by pedalling',
    story: 'In June 1979, Bryan Allen pedalled the Gossamer Albatross across the English Channel, about 22 miles, in just under three hours. There was no engine. His legs turned the propeller. The plane was made of thin plastic and carbon tubes and weighed less than he did.',
    fact: ['Engine', 'one cyclist'],
    short: 'A man pedalled this plane across the sea.',
  },
  {
    id: 'bleriot', art: 'spirit',
    name: 'Blériot XI',
    tag: 'First across the Channel',
    story: 'On July 25, 1909, Louis Blériot flew this small plane from France to England across the English Channel, about 22 miles, in about 37 minutes. Its engine had only about 25 horsepower and tended to overheat. He had no compass, and for part of the way he could not see land at all.',
    fact: ['Engine', 'about 25 horsepower'],
    short: 'This little plane flew across the sea in 1909.',
  },
  {
    id: 'solar', art: 'sailplane',
    name: 'Solar Impulse 2',
    tag: 'Around the world on sunlight',
    story: 'Solar Impulse 2 flew around the world in 2015 and 2016 without a drop of fuel. Solar cells on its huge wings ran the motors by day and filled the batteries, and the batteries kept it flying all night. Its wings were wider than a jumbo jet’s, but it weighed about as much as a car.',
    fact: ['Fuel used', 'none'],
    short: 'This plane flies on sunlight.',
  },
  {
    id: 'a380', art: 'spirit',
    name: 'Airbus A380',
    tag: 'The biggest airliner',
    story: 'The A380 is the largest passenger airliner ever built, with two full decks. Fully loaded it can weigh more than a million pounds, and it still flies, because its wings are huge and its four engines are powerful. Before every flight the crew work out the weight and where it sits, then trim the plane to match.',
    fact: ['Loaded weight', 'more than 1,000,000 pounds'],
    short: 'This is the biggest airliner. It has two floors.',
  },
  {
    id: 'ingenuity', art: 'wright',
    name: 'Ingenuity',
    tag: 'The first flight on another planet',
    story: 'On April 19, 2021, a small helicopter named Ingenuity lifted off from the surface of Mars and hovered for 39 seconds. It was the first powered flight on another planet. Nobody could steer it from Earth, because radio signals take minutes to get there. Its own computer flew it, checking and correcting many times a second.',
    fact: ['First flight', '39 seconds, on Mars'],
    short: 'This little helicopter flew on Mars.',
  },
  {
    id: 'vega', art: 'spirit',
    name: 'Lockheed Vega',
    tag: 'Amelia Earhart, alone across the Atlantic',
    story: 'In May 1932 Amelia Earhart flew a red Lockheed Vega alone across the Atlantic Ocean, from Newfoundland to Northern Ireland, in about 15 hours. She was the first woman to do it. She flew through storms and ice, with a leaking fuel gauge and flames coming from a cracked exhaust pipe.',
    fact: ['Time in the air', 'about 15 hours'],
    short: 'Amelia Earhart flew this red plane across the ocean.',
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
  wright: `<rect x="6" y="34" width="88" height="14" rx="2" ${SHAPE}/><rect x="6" y="56" width="88" height="14" rx="2" ${SHAPE}/><rect x="34" y="12" width="32" height="8" rx="2" ${SHAPE}/><rect x="42" y="96" width="16" height="12" rx="2" ${SHAPE}/><path d="M44 20V34M56 20V34M46 70V96M54 70V96" stroke="#FFFFFF" stroke-width="2"/>`,
  spirit: `<rect x="45" y="14" width="10" height="92" rx="5" ${SHAPE}/><rect x="4" y="34" width="92" height="15" rx="3" ${SHAPE}/><rect x="32" y="96" width="36" height="9" rx="3" ${SHAPE}/><circle cx="50" cy="12" r="5" ${SHADE}/>`,
  eagle: `<path d="M50 4L56 34L66 44L94 78V90L62 84L64 100L76 108V114H24V108L36 100L38 84L6 90V78L34 44L44 34Z" ${SHAPE}/><path d="M42 70V112M58 70V112" ${FOLD}/><ellipse cx="50" cy="26" rx="3" ry="8" ${SHADE}/>`,
  orbiter: `<path d="M50 6C58 10 60 22 60 42L90 96V108H10V96L40 42C40 22 42 10 50 6Z" ${SHAPE}/><rect x="42" y="104" width="16" height="8" ${SHADE}/><path d="M50 30V104" ${FOLD}/>`,
  blackbird: `<path d="M50 2L55 44L92 92V100L60 96L58 116H42L40 96L8 100V92L45 44Z" fill="#2B3345" stroke="#FFFFFF" stroke-width="2" stroke-linejoin="round"/><ellipse cx="28" cy="84" rx="5" ry="18" fill="#4A5568" stroke="#FFFFFF" stroke-width="1.5"/><ellipse cx="72" cy="84" rx="5" ry="18" fill="#4A5568" stroke="#FFFFFF" stroke-width="1.5"/>`,
  sailplane: `<rect x="47" y="10" width="6" height="100" rx="3" ${SHAPE}/><polygon points="2,44 47,38 53,38 98,44 98,49 53,50 47,50 2,49" ${SHAPE}/><polygon points="34,102 47,99 53,99 66,102 66,106 34,106" ${SHAPE}/>`,
};

/** An SVG sketch of a plane from above, on blueprint paper. */
export function sketch(plane) {
  let grid = '';
  for (let x = 10; x < 100; x += 10) grid += `M${x} 0V120`;
  for (let y = 10; y < 120; y += 10) grid += `M0 ${y}H100`;
  return `<svg viewBox="0 0 100 120" role="img" aria-label="Sketch of ${plane.name} from above">` +
    `<rect width="100" height="120" fill="#1D4E9E"/><path d="${grid}" stroke="rgba(255,255,255,0.16)" stroke-width="0.6" fill="none"/>` +
    `<g class="plane-shape">${ART[plane.art || plane.id] || ART.dart}</g></svg>`;
}
