// Flight Lab: screens and navigation.
// Routes are plain hash names: #home, #missions, #mission-h1, #cadet, #cadet-c1.

import { h, icons, starRow, prefersStill } from './ui.js';
import { load, persist, wipe, starsOf } from './store.js';
import { WORLDS } from './missions.js';
import { CADET, openCadet } from './cadet.js';
import { openMission } from './pilot.js';
import { Python } from './python.js';
import { createStage } from './stage.js';
import { simulate } from './physics.js';
import * as sfx from './sfx.js';
import { PLANES } from './planes.js';
import { cardNode, owned, ownedCount } from './cards.js';
import { playRules } from './playrules.js';

const root = document.getElementById('app');
const built = WORLDS.filter((w) => !w.soon);
const pilotMissions = built.flatMap((w) => w.missions);

const app = {
  save: null,
  engine: null,
  get python() { return this.engine || (this.engine = new Python()); },
  persist() { persist(this.save); },
  /** True when every mission in that world has been won. */
  worldDone(key) {
    if (this.save.unlockAll) return true;
    const world = WORLDS.find((w) => w.key === key);
    return !!world && !world.soon && world.missions.every((m) => (this.save.pilot[m.id] || {}).done);
  },
  pilotOpen(id) {
    if (id === 'play') return this.worldDone('hallway');
    if (this.save.unlockAll) return true;
    const i = pilotMissions.findIndex((m) => m.id === id);
    return i === 0 || (i > 0 && !!(this.save.pilot[pilotMissions[i - 1].id] || {}).done);
  },
  cadetOpen(id) {
    if (this.save.unlockAll) return true;
    const i = CADET.findIndex((m) => m.id === id);
    return i === 0 || (i > 0 && !!this.save.cadet[CADET[i - 1].id]);
  },
};

const pilotStars = () => pilotMissions.reduce((sum, m) => sum + starsOf(app.save, m.id).filter(Boolean).length, 0);
const cadetStars = () => CADET.filter((m) => app.save.cadet[m.id]).length;

let leave = () => {};

function route() {
  leave();
  leave = () => {};
  const name = (location.hash || '#home').slice(1);
  window.scrollTo(0, 0);
  if (name === 'unlock') {
    app.save.unlockAll = true;
    app.persist();
    location.replace('#home');
    return;
  }
  if (name === 'missions') leave = showMissions();
  else if (name === 'playground') leave = openMission(root, 'play', app);
  else if (name === 'hangar') leave = showHangar();
  else if (name.startsWith('mission-')) leave = openMission(root, name.slice(8), app);
  else if (name === 'cadet') leave = showCadetList();
  else if (name.startsWith('cadet-')) leave = openCadet(root, name.slice(6), app);
  else leave = showHome();
}

// ---- home ---------------------------------------------------------------

function showHome() {
  let alive = true;
  const canvas = h('canvas', { class: 'stage', 'aria-label': 'A kid throwing a paper plane down a hallway' });
  const demoCode = h('code', { class: 'demo-code' });
  const demoResult = h('span', { class: 'demo-result' });
  const eraseButton = h('button', { class: 'btn quiet', type: 'button' }, 'Erase all progress');
  const unlockButton = h('button', { class: 'btn quiet', type: 'button' }, app.save.unlockAll ? 'Lock missions again' : 'Unlock every mission');

  let armed = 0;
  eraseButton.addEventListener('click', () => {
    if (!armed) {
      eraseButton.textContent = 'Tap again to erase everything';
      armed = setTimeout(() => { armed = 0; eraseButton.textContent = 'Erase all progress'; }, 4000);
      return;
    }
    clearTimeout(armed);
    app.save = wipe();
    route();
  });
  unlockButton.addEventListener('click', () => {
    app.save.unlockAll = !app.save.unlockAll;
    app.persist();
    route();
  });

  const top = h('header', { class: 'home-top' },
    // Shown only when the page runs as a Claude artifact: its share and comment controls.
    h('claude-header', { class: 'platform-row' }),
    h('div', { class: 'brand' }, h('span', { class: 'brand-mark', html: icons.plane(46) }), h('h1', null, 'Flight Lab')),
    h('p', { class: 'tagline' }, 'Build a paper plane with real Python. Throw it. Beat the mission.'),
    h('p', { class: 'demo' }, demoCode, demoResult));
  const bottom = h('section', { class: 'home-bottom' },
    h('div', { class: 'modes' },
      h('a', { class: 'mode pilot', href: '#missions' },
        h('h2', null, 'Pilot'),
        h('p', null, 'Type Python to design the plane and throw it. Needs a keyboard. Ages 8 and up.'),
        h('span', { class: 'mode-foot' },
          h('span', { class: 'tally' }, h('span', { class: 'star on', html: icons.star(18) }), `${pilotStars()} of ${pilotMissions.length * 3}`),
          h('span', { class: 'mode-go' }, 'Play', h('span', { html: icons.next(18) })))),
      h('a', { class: 'mode cadet-mode', href: '#cadet' },
        h('h2', null, 'Cadet'),
        h('p', null, 'Tap the numbers, then fly. Short words and a read-aloud button. For new readers.'),
        h('span', { class: 'mode-foot' },
          h('span', { class: 'tally' }, h('span', { class: 'star on', html: icons.star(18) }), `${cadetStars()} of ${CADET.length}`),
          h('span', { class: 'mode-go' }, 'Play', h('span', { html: icons.next(18) }))))),
    h('a', { class: 'hangar-link', href: '#hangar' },
      h('span', { class: 'hangar-plane', html: icons.plane(20) }),
      `Hangar: ${ownedCount(app.save)} of ${PLANES.length} plane cards`, h('span', { html: icons.next(18) })),
    h('details', { class: 'grownups' },
      h('summary', null, 'For grown-ups'),
      h('div', { class: 'grownups-body' },
        h('p', null, 'Pilot mode teaches Python (functions, variables, arithmetic), measuring and predicting, area, averages and negative numbers, along with lift, drag, stall and glide. Cadet mode practises counting, bigger and smaller, and counting on.'),
        h('p', null, 'Every flight is worked out from gravity, lift and drag. Nothing is scripted, so new ideas can be tested.'),
        h('p', null, 'Progress is saved on this device only. There are no accounts and no ads, and nothing is sent anywhere.'),
        h('div', { class: 'grownups-actions' }, unlockButton, eraseButton))));
  const screen = h('main', { class: 'game home' }, h('div', { class: 'stage-box' }, canvas), top, bottom);
  root.replaceChildren(screen);

  const arena = createStage(canvas);
  arena.setScene({ scene: 'hallway', length: 32, ceiling: 8, launchHeight: 4, rings: [{ x: 12, y: 4.4, r: 1 }] });
  arena.follow = false; // the title and buttons sit over the scene, so keep the whole room in view
  arena.quiet = true;   // the demo flies silently
  const fit = () => {
    const tall = screen.getBoundingClientRect().height;
    arena.setInsets({ top: top.getBoundingClientRect().height, bottom: Math.min(bottom.getBoundingClientRect().height, tall * 0.5) });
  };
  const watcher = new ResizeObserver(fit);
  watcher.observe(top);
  watcher.observe(bottom);
  watcher.observe(screen);
  fit();

  const demos = [
    { speed: 20, angle: 5, look: { style: 'jet', paper: 'lined', color: 'white' } }, { speed: 14, angle: 0, look: { style: 'glider', paper: 'plain', color: 'red' } },
    { speed: 25, angle: -10, look: { style: 'shuttle', paper: 'plain', color: 'blue' } }, { speed: 18, angle: 45, look: { style: 'dart', paper: 'grid', color: 'white' } },
  ];
  const wait = (ms) => new Promise((r) => setTimeout(r, ms));
  (async () => {
    for (let i = 0; alive; i++) {
      const d = demos[i % demos.length];
      const flight = simulate({}, { speed: d.speed, angle: d.angle, height: 4 }, { length: 32, ceiling: 8 });
      flight.look = d.look;
      arena.set({ look: d.look });
      demoCode.textContent = `throw(speed=${d.speed}, angle=${d.angle})`;
      demoResult.textContent = '';
      arena.set({ aim: { speed: d.speed, angle: d.angle } });
      arena.beginRun();
      await arena.play(flight, { rate: 0.5 });
      if (!alive) return;
      demoResult.textContent = `${flight.distance} ft`;
      await wait(1700);
    }
  })();

  return () => { alive = false; watcher.disconnect(); arena.destroy(); };
}

// ---- pilot mission list -------------------------------------------------

function showMissions() {
  const sections = WORLDS.map((world, w) => {
    if (world.soon) {
      return h('section', { class: 'world soon' },
        h('div', { class: 'world-head' },
          h('span', { class: 'eyebrow' }, `World ${w + 1}`),
          h('h2', null, world.name),
          h('p', null, world.about)),
        h('p', { class: 'soon-note' }, 'Not built yet'));
    }
    return h('section', { class: 'world' },
      h('div', { class: 'world-head' },
        h('span', { class: 'eyebrow' }, `World ${w + 1}`),
        h('h2', null, world.name),
        h('p', null, world.about)),
      h('ol', { class: 'tiles' }, world.missions.map((m, i) => {
        const open = app.pilotOpen(m.id);
        const flags = starsOf(app.save, m.id);
        const inner = [
          h('span', { class: 'tile-no' }, i + 1),
          h('span', { class: 'tile-text' }, h('strong', null, m.title), h('span', null, m.teaches)),
          open ? starRow(flags, 18) : h('span', { class: 'tile-lock', html: icons.lock() }),
        ];
        return h('li', null, open
          ? h('a', { class: flags[0] ? 'tile done' : 'tile', href: `#mission-${m.id}` }, inner)
          : h('span', { class: 'tile locked', 'aria-label': `${m.title}, locked. Finish the mission before it first.` }, inner));
      })));
  });

  root.replaceChildren(h('main', { class: 'list' },
    h('header', { class: 'bar' },
      h('a', { class: 'btn back', href: '#home' }, h('span', { html: icons.back() }), 'Home'),
      h('div', { class: 'bar-title' }, h('span', { class: 'eyebrow' }, 'Pilot'), h('h1', null, 'Missions')),
      h('a', { class: 'btn quiet', href: '#hangar' }, `Hangar ${ownedCount(app.save)}/${PLANES.length}`),
      h('div', { class: 'bar-stars tally' }, h('span', { class: 'star on', html: icons.star(22) }), `${pilotStars()} of ${pilotMissions.length * 3}`)),
    h('div', { class: 'worlds' }, playgroundTile(), sections)));
  return () => {};
}

function playgroundTile() {
  const open = app.pilotOpen('play');
  const parts = [['hallway', 'Hallway'], ['gym', 'Gym'], ['backyard', 'Backyard']];
  const chips = parts.map(([key, name]) => h('span', { class: app.worldDone(key) ? 'chip on' : 'chip' },
    app.worldDone(key) ? name : h('span', { html: icons.lock(13) }), app.worldDone(key) ? null : ` ${name}`));
  const inner = [
    h('span', { class: 'tile-no', html: icons.plane(20) }),
    h('span', { class: 'tile-text' },
      h('strong', null, 'Playground: free flight'),
      h('span', null, open ? `Your own experiments. Worlds and stars open more parts: ${playRules(app.save).places.open.length} of 4 places, ${playRules(app.save).style.open.length} of 5 plane types.` : 'Finish the Hallway to open it.')),
    h('span', { class: 'chips' }, chips),
  ];
  return h('section', { class: 'world' }, open
    ? h('a', { class: 'tile playground', href: '#playground' }, inner)
    : h('span', { class: 'tile playground locked' }, inner));
}

// ---- the hangar: collected plane files ---------------------------------------

function showHangar() {
  root.replaceChildren(h('main', { class: 'list hangar' },
    h('header', { class: 'bar' },
      h('a', { class: 'btn back', href: '#home' }, h('span', { html: icons.back() }), 'Home'),
      h('div', { class: 'bar-title' }, h('span', { class: 'eyebrow' }, 'Real paper planes and their stories'), h('h1', null, 'The hangar')),
      h('div', { class: 'bar-stars tally' }, `${ownedCount(app.save)} of ${PLANES.length}`)),
    h('div', { class: 'hangar-grid' }, PLANES.map((plane) => cardNode(plane, { locked: !app.save.unlockAll && !owned(app.save, plane.id) }))),
    h('p', { class: 'hangar-note' }, 'The drawings are simple sketches from above, not folding guides.')));
  return () => {};
}

// ---- cadet mission list ---------------------------------------------------

function showCadetList() {
  root.replaceChildren(h('main', { class: 'list cadet-list' },
    h('header', { class: 'bar' },
      h('a', { class: 'btn back', href: '#home' }, h('span', { html: icons.back() }), 'Home'),
      h('div', { class: 'bar-title' }, h('span', { class: 'eyebrow' }, 'Cadet'), h('h1', null, 'Pick a flight')),
      h('div', { class: 'bar-stars tally' }, h('span', { class: 'star on', html: icons.star(22) }), `${cadetStars()} of ${CADET.length}`)),
    h('ol', { class: 'cadet-tiles' }, CADET.map((m, i) => {
      const open = app.cadetOpen(m.id);
      const done = !!app.save.cadet[m.id];
      const inner = [
        h('span', { class: 'tile-no' }, i + 1),
        h('strong', null, m.title),
        open ? h('span', { class: done ? 'star on' : 'star', html: icons.star(30) }) : h('span', { class: 'tile-lock', html: icons.lock(26) }),
      ];
      return h('li', null, open
        ? h('a', { class: done ? 'cadet-tile done' : 'cadet-tile', href: `#cadet-${m.id}` }, inner)
        : h('span', { class: 'cadet-tile locked', 'aria-label': `${m.title}, locked` }, inner));
    }))));
  return () => {};
}

// ---- start ----------------------------------------------------------------

function start(data) {
  app.save = load(data && data.save);
  sfx.setSound(app.save.sound !== false);
  window.addEventListener('hashchange', route);
  route();
}

// When this page runs as a Claude artifact, keep progress across a republish.
const hot = window.claude && window.claude.hot;
if (hot && hot.snapshot) hot.snapshot(() => ({ save: app.save }));
if (hot && hot.ready) hot.ready(start);
else start((hot && hot.data) || {});
