// Flight Lab: screens and navigation.
// Routes are plain hash names: #home, #missions, #mission-h1, #cadet, #cadet-c1.

import { h, icons, starRow, prefersStill } from './ui.js';
import { load, persist, wipe, starsOf } from './store.js';
import { WORLDS } from './missions.js';
import { CADET, openCadet } from './cadet.js';
import { openMission } from './pilot.js';
import { Python } from './python.js';
import { Arena } from './arena.js';
import { simulate } from './physics.js';

const root = document.getElementById('app');
const built = WORLDS.filter((w) => !w.soon);
const pilotMissions = built.flatMap((w) => w.missions);

const app = {
  save: null,
  engine: null,
  get python() { return this.engine || (this.engine = new Python()); },
  persist() { persist(this.save); },
  pilotOpen(id) {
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
  else if (name.startsWith('mission-')) leave = openMission(root, name.slice(8), app);
  else if (name === 'cadet') leave = showCadetList();
  else if (name.startsWith('cadet-')) leave = openCadet(root, name.slice(6), app);
  else leave = showHome();
}

// ---- home ---------------------------------------------------------------

function showHome() {
  let alive = true;
  const canvas = h('canvas', { class: 'arena-canvas', 'aria-label': 'A paper plane flying down a hallway' });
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

  root.replaceChildren(h('main', { class: 'home' },
    // Shown only when the page runs as a Claude artifact: its share and comment controls.
    h('claude-header', { class: 'platform-row' }),
    h('header', { class: 'home-head' },
      h('div', { class: 'brand' }, h('span', { class: 'brand-mark', html: icons.plane(44) }), h('h1', null, 'Flight Lab')),
      h('p', { class: 'tagline' }, 'Build paper planes with real Python. Guess, fly, measure, rebuild.')),
    h('section', { class: 'hero' },
      h('div', { class: 'arena-box' }, canvas),
      h('p', { class: 'demo' }, demoCode, demoResult)),
    h('section', { class: 'modes' },
      h('a', { class: 'mode pilot', href: '#missions' },
        h('h2', null, 'Pilot'),
        h('p', null, 'Type Python to design the plane and throw it. Needs a keyboard. Ages 8 and up.'),
        h('span', { class: 'mode-foot' },
          h('span', { class: 'tally' }, h('span', { class: 'star on', html: icons.star(18) }), `${pilotStars()} of ${pilotMissions.length * 3}`),
          h('span', { class: 'mode-go' }, 'Open missions', h('span', { html: icons.next(18) })))),
      h('a', { class: 'mode cadet-mode', href: '#cadet' },
        h('h2', null, 'Cadet'),
        h('p', null, 'Tap the numbers, then fly. Short words and a read-aloud button. For new readers.'),
        h('span', { class: 'mode-foot' },
          h('span', { class: 'tally' }, h('span', { class: 'star on', html: icons.star(18) }), `${cadetStars()} of ${CADET.length}`),
          h('span', { class: 'mode-go' }, 'Start flying', h('span', { html: icons.next(18) }))))),
    h('details', { class: 'grownups' },
      h('summary', null, 'For grown-ups'),
      h('div', { class: 'grownups-body' },
        h('p', null, 'Pilot mode teaches Python (functions, variables, arithmetic), measuring and predicting, area, averages and negative numbers, along with lift, drag, stall and glide. Cadet mode practises counting, bigger and smaller, and counting on.'),
        h('p', null, 'Every flight is worked out from gravity, lift and drag. Nothing is scripted, so new ideas can be tested.'),
        h('p', null, 'Progress is saved on this device only. There are no accounts and no ads, and nothing is sent anywhere.'),
        h('div', { class: 'grownups-actions' }, unlockButton, eraseButton)))));

  const arena = new Arena(canvas);
  arena.setScene({ scene: 'hallway', length: 32, ceiling: 8, launchHeight: 4 });
  const demos = [{ speed: 20, angle: 5 }, { speed: 14, angle: 0 }, { speed: 25, angle: -10 }, { speed: 18, angle: 45 }];
  const wait = (ms) => new Promise((r) => setTimeout(r, ms));
  (async () => {
    for (let i = 0; alive; i++) {
      const d = demos[i % demos.length];
      const flight = simulate({}, { ...d, height: 4 }, { length: 32, ceiling: 8 });
      demoCode.textContent = `throw(speed=${d.speed}, angle=${d.angle})`;
      demoResult.textContent = '';
      await arena.play(flight, 0.6);
      if (!alive) return;
      demoResult.textContent = `${flight.distance} ft`;
      if (prefersStill()) return;
      await wait(1800);
    }
  })();

  return () => { alive = false; arena.destroy(); };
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
      h('div', { class: 'bar-stars tally' }, h('span', { class: 'star on', html: icons.star(22) }), `${pilotStars()} of ${pilotMissions.length * 3}`)),
    h('div', { class: 'worlds' }, sections)));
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
  window.addEventListener('hashchange', route);
  route();
}

// When this page runs as a Claude artifact, keep progress across a republish.
const hot = window.claude && window.claude.hot;
if (hot && hot.snapshot) hot.snapshot(() => ({ save: app.save }));
if (hot && hot.ready) hot.ready(start);
else start((hot && hot.data) || {});
