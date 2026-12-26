// The Pilot mission screen. The game scene fills the whole screen; the code
// deck sits along the bottom and slides away while the plane is in the air.

import { h, icons, starRow, debounce } from './ui.js';
import { createStage } from './stage.js';
import { Blueprint } from './blueprint.js';
import { createEditor } from './editor.js';
import { explain } from './errors.js';
import { runConfig, judge } from './judge.js';
import { findMission, nextMission, PLACES, readSetup } from './missions.js';
import { starsOf } from './store.js';
import * as sfx from './sfx.js';
import { planeById } from './planes.js';
import { coach, missionScore } from './coach.js';
import { playRules } from './playrules.js';
import { cardNode } from './cards.js';

const SAID = {
  glide: 'A smooth glide!',
  stall: 'It climbed, ran out of speed, and stalled.',
  dive: 'Too slow for its wings, so the nose dropped.',
  loop: 'It looped right over!',
  'hit:ceiling': 'Bonk! It hit the ceiling.',
  'hit:wall': 'All the way to the far wall!',
  'hit:backwall': 'It flipped over and went backwards.',
  'hit:boxes': 'Bonk! It hit the boxes.',
  'hit:beam': 'Bonk! It hit the beam.',
};
const NOTE = {
  glide: 'glide', stall: 'stall', dive: 'nose dive', loop: 'loop', 'hit:ceiling': 'hit ceiling',
  'hit:wall': 'far wall', 'hit:backwall': 'backwards', 'hit:boxes': 'hit boxes', 'hit:beam': 'hit beam',
};

/**
 * Reads the throw's speed and angle out of the code as written, so the aim
 * guide can show them before the plane flies. Returns null when the numbers
 * cannot be read without running the program.
 */
export function readAim(code) {
  const text = code.replace(/#.*$/gm, '');
  const calls = [...text.matchAll(/(?:throw|launch)\s*\(([^()]*)\)/g)];
  const lastCall = calls.length ? calls[calls.length - 1][0] : '';
  const perUnit = lastCall.startsWith('launch') ? 5 : 1;   // the launcher gives 5 ft/s for each inch of pull
  if (!calls.length) return null;
  const value = (word) => {
    if (/^-?\d+(\.\d+)?$/.test(word)) return Number(word);
    if (!/^[A-Za-z_]\w*$/.test(word)) return null;
    const sets = [...text.matchAll(new RegExp(`^\\s*${word}\\s*=\\s*(-?\\d+(?:\\.\\d+)?)\\s*$`, 'gm'))];
    return sets.length ? Number(sets[sets.length - 1][1]) : null;
  };
  let speed = 10, angle = 0;
  calls[calls.length - 1][1].split(',').map((a) => a.trim()).filter(Boolean).forEach((arg, i) => {
    const named = /^(speed|pull|angle)\s*=\s*(.+)$/.exec(arg);
    const v = value(named ? named[2].trim() : arg);
    if (named ? named[1] !== 'angle' : i === 0) speed = v === null ? null : v * perUnit; else if (named || i === 1) angle = v;
  });
  if (angle === null || speed === null) return null;
  return perUnit === 5 ? { speed, angle, pull: speed / 5 } : { speed, angle };
}

export function openMission(root, id, app) {
  const found = findMission(id);
  if (!found || !app.pilotOpen(id)) { location.hash = '#missions'; return () => {}; }
  const { mission, index } = found;
  let world = found.world;
  const sandbox = !!mission.sandbox;
  // The Playground opens up as worlds are finished.
  const rules = playRules(app.save);
  const openPlaces = rules.places.open;
  let setup = null;
  const sandboxWorld = (code) => {
    setup = readSetup(code);
    if (!openPlaces.includes(setup.place)) setup.place = 'hallway';
    if (!['backyard', 'football'].includes(setup.place) || !(Math.abs(setup.wind) <= 7)) setup.wind = 0;
    if (!(setup.height >= 4 && setup.height <= 12)) setup.height = 4;   // height( ) is open from the start
    const spot = PLACES[setup.place];
    return {
      ...found.world,
      arena: { scene: spot.scene, length: spot.length, ceiling: spot.ceiling, launchHeight: setup.height },
      unlocked: [...(rules.design ? ['wingspan', 'length'] : []), ...(rules.trim ? ['nose_clips', 'elevator'] : []), ...(rules.motor.max ? ['motor', 'battery'] : [])],
    };
  };
  const savedCode = (app.save.pilot[id] && app.save.pilot[id].code) || mission.starter;
  if (sandbox) world = sandboxWorld(savedCode);
  const windNow = () => (sandbox ? -setup.wind : (mission.wind || 0)); // wind(5) means 5 against you
  const designs = world.unlocked.includes('wingspan');
  const guessBonus = mission.bonus.findIndex((b) => b.guess);
  const record = () => (app.save.pilot[id] = app.save.pilot[id] || {});
  const session = { flights: [], hints: 0, running: false, alive: true, lastVerdict: null };
  const plane = planeById(mission.plane);

  // ---- build the screen ----------------------------------------------
  const canvas = h('canvas', { class: 'stage', 'aria-label': 'The room, the thrower and the flight' });
  const starsBox = h('div', { class: 'hud-stars' });
  const soundButton = h('button', { class: 'hud-btn', type: 'button', 'aria-label': 'Sound on or off', onclick: toggleSound });
  const banner = h('div', { class: 'banner', 'aria-live': 'polite', hidden: true });
  const blueprintCanvas = designs ? h('canvas', { 'aria-label': 'Top view of your plane on a one-inch grid' }) : null;

  const goalList = h('ul', { class: 'goals' });
  const hintList = h('ol', { class: 'hints' });
  const hintButton = h('button', { class: 'btn quiet', type: 'button', onclick: showHint }, h('span', { html: icons.bulb() }), 'Hint');
  const briefButton = h('button', { class: 'btn quiet', type: 'button', onclick: showBrief }, 'Mission');
  const nextButton = h('a', { class: 'btn next', hidden: true });
  const goalsCard = h('section', { class: 'card goals-card' },
    h('div', { class: 'card-head' }, h('h2', null, 'Goals'), briefButton, hintButton, nextButton),
    h('div', { class: 'goals-scroll' }, goalList, hintList));
  const goalsScroll = goalsCard.querySelector('.goals-scroll');

  const logBody = h('tbody');
  const logCard = h('section', { class: 'card log-card' },
    h('h2', null, 'Flight log'),
    h('div', { class: 'log-scroll' },
      h('table', { class: 'log' },
        h('thead', null, h('tr', null,
          h('th', null, '#'), h('th', null, 'speed'), h('th', null, 'angle'),
          designs ? [h('th', null, 'span'), h('th', null, 'length')] : null,
          h('th', null, 'feet'), h('th', null, 'secs'), h('th', { class: 'wide' }, 'what happened'))),
        logBody)));

  const editorHost = h('div', { class: 'editor', id: 'editor' });
  const consoleBox = h('div', { class: 'console', 'aria-live': 'polite' });
  const guessInput = h('input', {
    id: 'guess', class: 'guess-input', type: 'text', inputmode: 'decimal', autocomplete: 'off',
    placeholder: '?', maxlength: '5', 'aria-label': 'My guess in feet',
  });
  const guessBox = h('label', { class: 'guess', for: 'guess' },
    h('span', { class: 'guess-title' }, 'My guess'),
    h('span', { class: 'guess-row' }, guessInput, h('span', null, 'ft')),
    h('span', { class: 'guess-tip' }, 'or tap the floor'));
  const flyButton = h('button', { class: 'fly-round', type: 'button', id: 'fly', onclick: fly },
    h('span', { html: icons.plane(30) }), h('span', { class: 'fly-word' }, 'Fly'));
  const computer = h('section', { class: 'computer' },
    h('div', { class: 'computer-head' },
      h('span', { class: 'computer-name' }, 'Flight computer'),
      h('span', { class: 'computer-lang' }, 'Python'),
      h('button', { class: 'btn ghost', type: 'button', onclick: startOver }, h('span', { html: icons.redo(16) }), 'Start over')),
    editorHost,
    consoleBox);
  const deck = h('section', { class: 'deck' },
    computer,
    h('div', { class: 'launch' }, flyButton, guessBox),
    h('div', { class: 'side' }, h('div', { class: 'side-cards' }, goalsCard, logCard)));
  const blueprintBox = blueprintCanvas ? h('div', { class: 'blueprint-box' }, h('div', { class: 'blueprint-canvas' }, blueprintCanvas)) : null;
  const sheet = h('div', { class: 'sheet', hidden: true });
  const sheetLayer = h('div', { class: 'sheet-layer' }, sheet);
  const hud = h('header', { class: 'hud' },
    h('a', { class: 'hud-btn', href: '#missions', 'aria-label': 'Back to missions' }, h('span', { html: icons.back(22) })),
    h('div', { class: 'hud-title' },
      h('span', { class: 'eyebrow' }, `${world.name} ${index + 1} of ${world.missions.length} · ${mission.teaches}`),
      h('h1', null, mission.title)),
    starsBox, soundButton);

  const screen = h('main', { class: `game${designs ? ' has-blueprint' : ''}${sandbox ? ' sandbox' : ''}` },
    h('div', { class: 'stage-box' }, canvas), hud, blueprintBox, banner, deck, sheetLayer);
  root.replaceChildren(screen);

  const arena = createStage(canvas);
  const sceneNow = () => ({
    scene: world.arena.scene, length: world.arena.length, ceiling: world.arena.ceiling,
    launchHeight: mission.launchHeight ?? world.arena.launchHeight,
    mark: mission.mark || null, obstacles: mission.obstacles || [], rings: mission.rings || [],
    guessable: true, look: app.save.look, wind: windNow(),
  });
  arena.setScene(sceneNow());
  let sceneKey = sandbox ? JSON.stringify(setup) : '';
  /** In the Playground the place, wind and height come from the code, so rebuild when they change. */
  const refreshPlace = (code) => {
    if (!sandbox || session.running) return;
    world = sandboxWorld(code);
    const key = JSON.stringify(setup);
    if (key === sceneKey) return;
    sceneKey = key;
    arena.setScene(sceneNow());
    arena.set({ aim: readAim(code) });
    renderLog();
  };
  arena.onGuess = (ft) => { guessInput.value = String(ft); };
  guessInput.addEventListener('input', () => {
    const n = Number(guessInput.value.trim());
    arena.set({ guess: guessInput.value.trim() === '' || Number.isNaN(n) ? null : n });
  });

  // Tell the stage how much room the panels cover, so the whole room fits between them.
  const fit = () => {
    const tall = screen.getBoundingClientRect().height;
    const top = hud.getBoundingClientRect().height;
    const bottom = Math.min(deck.getBoundingClientRect().height, tall * 0.62);
    arena.setInsets({ top, bottom });
    sheetLayer.style.top = `${top}px`;
    sheetLayer.style.bottom = `${bottom}px`;
  };
  const watcher = new ResizeObserver(fit);
  watcher.observe(deck);
  watcher.observe(screen);
  fit();

  const blueprint = blueprintCanvas ? new Blueprint(blueprintCanvas) : null;
  const saveCode = debounce((code) => { record().code = code; app.persist(); }, 500);
  const editor = createEditor(editorHost, {
    doc: (app.save.pilot[id] && app.save.pilot[id].code) || mission.starter,
    onChange: (code) => { saveCode(code); refreshPlace(code); arena.set({ aim: readAim(code) }); },
    onRun: fly,
  });
  arena.set({ aim: readAim(editor.getCode()) });

  renderStars();
  renderGoals();
  renderLog();
  renderConsole([]);
  renderNext();
  renderSound();
  if (sandbox) { if (!(app.save.pilot[id] && app.save.pilot[id].code)) showBrief(); }
  else if (!(app.save.pilot[id] && app.save.pilot[id].done)) { if (plane) showPlane(); else showBrief(); }

  // ---- drawing the panels ---------------------------------------------

  function renderStars() {
    starsBox.replaceChildren(starRow(starsOf(app.save, id), 26));
  }

  function renderSound() {
    soundButton.replaceChildren(h('span', { class: sfx.soundOn() ? '' : 'muted', html: icons.sound(22) }));
    soundButton.classList.toggle('off', !sfx.soundOn());
  }

  function toggleSound() {
    app.save.sound = !sfx.soundOn();
    sfx.setSound(app.save.sound);
    app.persist();
    renderSound();
    sfx.tick();
  }

  function renderGoals() {
    if (sandbox) { renderSheet(); return; }
    const rec = app.save.pilot[id] || {};
    const verdict = session.lastVerdict;
    const rows = [];
    mission.goals.forEach((goal, i) => {
      const met = !!rec.done || !!(verdict && verdict.goals[i]);
      rows.push(h('li', { class: met ? 'goal met' : 'goal' }, h('span', { class: 'mark', html: met ? icons.check(16) : '' }), h('span', null, goal.text)));
    });
    mission.bonus.forEach((bonus, i) => {
      const met = !!(rec.bonus && rec.bonus[i]);
      rows.push(h('li', { class: met ? 'bonus met' : 'bonus' }, h('span', { class: 'mark', html: icons.star(16) }), h('span', null, bonus.text)));
    });
    goalList.replaceChildren(...rows);
    guessBox.classList.toggle('wanted', guessBonus >= 0 && !(rec.bonus && rec.bonus[guessBonus]));
  }

  /** The Playground's list of everything that can be changed, and what is still locked. */
  function renderSheet() {
    goalsCard.querySelector('h2').textContent = 'What you can change';
    hintButton.hidden = true;
    const list = (group, all) => all.filter((x) => group.open.includes(x)).join(', ');
    const firstLock = (group) => Object.entries(group.locks)[0];
    const row = (code, note, lock) => [code, note, lock];
    const rows = [
      row('place("hallway")', `open: ${list(rules.places, ['hallway', 'gym', 'backyard', 'football'])}`),
      row('plane.style = "dart"', `open: ${list(rules.style, ['dart', 'glider', 'jet', 'shuttle', 'hybrid'])}`),
      row('plane.paper = "plain"', `open: ${list(rules.paper, ['plain', 'lined', 'grid'])}`),
      rules.colors.open ? row('plane.color = "red"', 'white, red, orange, yellow, green, blue, purple, pink, black') : row('plane.color = "red"', null, `Colors: ${rules.colors.need}`),
      row('throw(speed=20, angle=5)', 'speed 1 to 30, angle -45 to 80'),
      row('height(10)', 'throw from 4 to 12 feet up'),
      rules.design ? row('plane.wingspan = 6', '2 to 8.5 inches; plane.length is 6 to 11') : row('plane.wingspan = 6', null, 'Wingspan and length: finish the Gym.'),
      rules.trim ? row('plane.nose_clips = 1', '0 to 5 clips; plane.elevator is -10 to 20; wind(5) is 0 to 7 outdoors') : row('plane.nose_clips = 1', null, 'Nose clips, elevator and wind: finish the Backyard.'),
      rules.pull.max ? row(`launch(pull=${rules.pull.max}, angle=10)`, `launcher: pull 1 to ${rules.pull.max} inches`) : row('launch(pull=8, angle=10)', null, `Launcher: ${rules.pull.next.need}`),
      rules.motor.max ? row('plane.motor = 2', `power 0 to ${rules.motor.max}; plane.battery is 1 to ${rules.battery.max} cells`) : row('plane.motor = 2', null, `Motor and battery: ${rules.motor.next.need}`),
    ];
    // What to earn next, so free flight always points back at the missions.
    const wants = [
      ...['places', 'style', 'paper'].map((k) => firstLock(rules[k])).filter(Boolean).map(([name, need]) => `${name}: ${need}`),
      rules.pull.max && rules.pull.next ? `launcher pull ${rules.pull.next.max}: ${rules.pull.next.need}` : null,
      rules.motor.max && rules.motor.next ? `motor power ${rules.motor.next.max} and ${rules.battery.next.max} cells: ${rules.motor.next.need}` : null,
    ].filter(Boolean).slice(0, 3);
    goalList.replaceChildren(
      h('li', { class: 'sheet-stars' }, h('span', { class: 'star on', html: icons.star(16) }), `You have ${rules.stars} stars. Stars from missions open more parts here.`),
      ...rows.map(([code, note, lock]) => h('li', { class: lock ? 'sheet-row locked' : 'sheet-row' }, h('code', null, code), h('span', null, lock || note))),
      wants.length ? h('li', { class: 'sheet-next' }, h('strong', null, 'Next to earn: '), wants.join(' · ')) : null);
  }

  function renderNext() {
    if (sandbox) { nextButton.hidden = true; return; }
    const rec = app.save.pilot[id] || {};
    goalsCard.classList.toggle('done', !!rec.done);
    if (!rec.done) { nextButton.hidden = true; return; }
    const next = nextMission(id);
    nextButton.hidden = false;
    if (next) {
      const sameWorld = findMission(next.id).world === world;
      nextButton.href = `#mission-${next.id}`;
      nextButton.replaceChildren(sameWorld ? 'Next mission' : `Next: the ${findMission(next.id).world.name}`, h('span', { html: icons.next() }));
    } else {
      nextButton.href = '#missions';
      nextButton.replaceChildren('All missions', h('span', { html: icons.next() }));
    }
  }

  function renderLog() {
    if (!session.flights.length) {
      logBody.replaceChildren(h('tr', { class: 'empty' }, h('td', { colspan: designs ? '8' : '6' }, 'No flights yet.')));
      return;
    }
    const rows = session.flights.map((f, i) => h('tr', { class: i === session.flights.length - 1 ? 'newest' : null },
      h('td', null, i + 1), h('td', null, f.launch.speed), h('td', null, f.launch.angle),
      designs ? [h('td', null, f.design.wingspan), h('td', null, f.design.length)] : null,
      h('td', { class: 'num' }, f.distance), h('td', null, f.time.toFixed(1)),
      h('td', { class: 'wide' }, NOTE[f.outcome] || f.outcome)));
    logBody.replaceChildren(...rows.reverse());
  }

  function renderConsole(lines, problem) {
    const rows = lines.map((line) => h('div', { class: 'out' }, line || '\u00a0'));
    if (problem) {
      rows.push(h('div', { class: 'oops' },
        h('strong', null, 'Oops. '), problem.text,
        problem.raw ? h('small', null, 'Python said: ', problem.raw) : null));
    }
    consoleBox.replaceChildren(...rows);
    consoleBox.hidden = rows.length === 0;
    consoleBox.scrollTop = consoleBox.scrollHeight;
  }

  function showBanner(big, small) {
    banner.replaceChildren(h('strong', null, big), small ? h('span', null, small) : null);
    banner.hidden = false;
    banner.classList.remove('pop'); void banner.offsetWidth; banner.classList.add('pop');
  }

  function showHint() {
    if (session.hints >= mission.hints.length) return;
    hintList.append(h('li', null, mission.hints[session.hints]));
    session.hints += 1;
    if (session.hints >= mission.hints.length) hintButton.disabled = true;
    goalsScroll.scrollTop = goalsScroll.scrollHeight;
  }

  function closeSheet() {
    sheet.hidden = true;
    sheet.replaceChildren();
  }

  function showBrief() {
    sheet.className = 'sheet';
    sheet.replaceChildren(h('div', { class: 'sheet-body' },
      h('h2', null, 'Your mission'),
      mission.brief.map((p) => h('p', null, p)),
      h('div', { class: 'sheet-actions' },
        h('button', { class: 'btn primary', type: 'button', onclick: () => { closeSheet(); editor.focus(); } }, 'Let’s go'),
        plane ? h('button', { class: 'btn', type: 'button', onclick: showPlane }, 'Plane file') : null)));
    sheet.hidden = false;
  }

  /** The real plane this mission is paired with, and its story. */
  function showPlane() {
    sheet.className = 'sheet plane-sheet';
    sheet.replaceChildren(h('div', { class: 'sheet-body' },
      cardNode(plane),
      h('div', { class: 'sheet-actions' },
        h('button', { class: 'btn primary', type: 'button', onclick: showBrief }, 'Your mission', h('span', { html: icons.next() })))));
    sheet.hidden = false;
  }

  function showDebrief() {
    const next = nextMission(id);
    const flags = starsOf(app.save, id);
    const more = flags.filter(Boolean).length < 3;
    sheet.className = 'sheet done';
    sheet.replaceChildren(h('div', { class: 'sheet-body' },
      h('h2', null, 'Mission complete! ', starRow(flags, 28)),
      h('p', null, mission.debrief),
      plane ? h('p', { class: 'collected' }, `Plane card collected: ${plane.name}.`) : null,
      next ? null : h('p', null, 'That is every mission built so far. More worlds are on the way.'),
      h('div', { class: 'sheet-actions' },
        h('a', { class: 'btn next', href: nextButton.getAttribute('href') }, nextButton.textContent, h('span', { html: icons.next() })),
        h('button', { class: 'btn', type: 'button', onclick: closeSheet }, more ? 'Keep flying for more stars' : 'Keep flying'))));
    sheet.hidden = false;
  }

  function startOver() {
    if (session.running) return;
    editor.setCode(mission.starter);
    session.flights = [];
    session.lastVerdict = null;
    arena.clearFlights();
    arena.set({ guess: null });
    guessInput.value = '';
    banner.hidden = true;
    if (blueprint) blueprint.update({ wingspan: 4, length: 11 });
    renderLog();
    renderConsole([]);
    renderGoals();
    editor.focus();
  }

  // ---- flying ----------------------------------------------------------

  async function fly() {
    if (session.running) { arena.skip(); return; }
    session.running = true;
    sfx.wake();
    closeSheet();
    banner.hidden = true;
    editor.markError(null);
    renderConsole([]);

    const code = editor.getCode();
    const typed = guessInput.value.trim();
    const guess = typed === '' || Number.isNaN(Number(typed)) ? null : Number(typed);
    arena.set({ guess });
    arena.beginRun();

    const events = [];
    if (sandbox) { world = sandboxWorld(code); sceneKey = ''; }
    const config = runConfig(world, { ...mission, wind: windNow() }, Math.floor(Math.random() * 1e9), app.save.look);
    if (sandbox) {
      config.sandbox = { all: Object.keys(PLACES), open: openPlaces, place: setup.place };
      // Star prices: locked looks, and how far the launcher, motor and battery go for now.
      config.lookLocks = { style: rules.style.locks, paper: rules.paper.locks, color: rules.colors.open ? {} : Object.fromEntries(config.looks.color.filter((c) => c !== 'white').map((c) => [c, rules.colors.need])) };
      config.launcher = rules.pull.max > 0;
      config.pullMax = rules.pull.max;
      config.pullNeed = rules.pull.next ? rules.pull.next.need : '';
      for (const part of ['motor', 'battery']) {
        if (rules[part].max && rules[part].next) { config.settings[part].max = rules[part].max; config.settings[part].tooHigh = rules[part].next.need; }
      }
      // A look earned in a mission but not yet bought here falls back to the plain one.
      for (const [name, table] of [['style', rules.style.locks], ['paper', rules.paper.locks], ['color', config.lookLocks.color]]) {
        if (table[config.look[name]]) config.look[name] = name === 'style' ? 'dart' : name === 'paper' ? 'plain' : 'white';
      }
    }
    const outcome = await app.python.run(code, config, (e) => events.push(e));
    if (!session.alive) return;

    const run = { flights: [], stdout: [], vars: outcome.vars || {}, code };
    const earlier = session.flights.slice();
    const total = events.filter((e) => e.type === 'flight').length;
    const rate = total <= 1 ? 0.5 : total === 2 ? 0.7 : 1.1;
    if (total) screen.classList.add('flying'); // the deck slides away: full-screen flight
    for (const event of events) {
      if (event.type === 'stdout') { run.stdout.push(event.text); continue; }
      const flight = event.result;
      run.flights.push(flight);
      if (blueprint) blueprint.update(flight.design);
      await arena.play(flight, { rate, more: run.flights.length < total });
      if (!session.alive) return;
      session.flights.push(flight);
    }
    screen.classList.remove('flying');
    renderLog();
    const flown = run.flights[run.flights.length - 1];
    if (flown && flown.look) { app.save.look = flown.look; app.persist(); }

    const last = run.flights[run.flights.length - 1];
    if (!outcome.ok) {
      const problem = outcome.error.type === 'LoadError'
        ? { line: null, text: 'The flight computer could not start. Check the internet connection, then reload the page.', raw: outcome.error.message }
        : explain(outcome.error, code);
      renderConsole(run.stdout, problem);
      editor.markError(problem.line);
      sfx.oops();
      arena.shrug();
      if (last) showBanner(`${last.distance} ft`, SAID[last.outcome] || '');
    } else {
      renderConsole(run.stdout);
      if (sandbox) {
        const flown = run.flights[run.flights.length - 1];
        if (flown) {
          showBanner(`${flown.distance} ft`, `${SAID[flown.outcome] || ''} Top height ${flown.maxHeight} ft, ${flown.time.toFixed(1)} s in the air.`);
          // The coach tests small changes in the simulator and points at the one that helps most.
          const tip = coach(flown, config.arena, { allowed: world.unlocked, maxSpeed: config.launcher ? 60 : 30, precision: config.precision, code });
          if (tip) consoleBox.append(h('div', { class: 'coach' }, tip.text));
          consoleBox.hidden = false;
        } else showBanner('No throw', 'Use throw( ) or launch( ) to fly the plane.');
      } else {
        const verdict = judge(mission, run, earlier, guess);
        session.lastVerdict = verdict;
        applyVerdict(verdict, run, guess);
        // Not there yet? The coach tests small changes and points at the one that helps most.
        const flown = run.flights[run.flights.length - 1];
        if (flown && !verdict.complete && mission.coach !== false) {
          const tip = coach(flown, config.arena, {
            allowed: world.unlocked, maxSpeed: config.launcher ? 60 : 30, precision: config.precision,
            keep: mission.keep || [], score: missionScore(mission), code, quietAtTop: true,
          });
          if (tip) {
            // In a mission the coach waits to be asked, so the pilot gets to think first.
            const ask = h('button', { class: 'btn coach-ask', type: 'button' }, 'Ask the coach');
            ask.addEventListener('click', () => ask.replaceWith(h('div', { class: 'coach' }, tip.text)));
            consoleBox.append(ask);
            consoleBox.hidden = false;
          }
        }
      }
    }
    guessInput.value = '';
    session.running = false;
  }

  function applyVerdict(verdict, run, guess) {
    const rec = record();
    const before = starsOf(app.save, id).filter(Boolean).length;
    const wasDone = !!rec.done;
    if (verdict.complete) rec.done = true;
    rec.bonus = [0, 1].map((i) => !!(rec.bonus && rec.bonus[i]) || verdict.bonus[i]);
    app.persist();
    const after = starsOf(app.save, id).filter(Boolean).length;

    const last = run.flights[run.flights.length - 1];
    if (last) {
      let note = `${SAID[last.outcome] || ''} Top height ${last.maxHeight} ft, ${last.time.toFixed(1)} s in the air.${last.burn ? ` Motor ran ${Math.min(last.burn, last.time).toFixed(1)} s.` : ''}`;
      if (guess !== null) {
        const off = Math.round(Math.abs(guess - last.distance) * 10) / 10;
        note += off === 0 ? ` You guessed it exactly!` : ` You guessed ${guess}. Off by ${off}.`;
        if (guessBonus >= 0 && !verdict.guessFresh) note += ' You have flown this exact throw before, so the guess does not count. Try new numbers.';
      }
      showBanner(`${last.distance} ft`, note);
    } else {
      showBanner('No throw', 'The program ran, but it did not throw the plane. Use throw( ) to fly.');
    }

    renderGoals();
    renderStars();
    renderNext();
    if (after > before) { starsBox.classList.remove('pop'); void starsBox.offsetWidth; starsBox.classList.add('pop'); }
    if (!wasDone && rec.done) {
      arena.celebrate();
      sfx.win();
      showDebrief();
    } else if (after > before) {
      arena.celebrate();
      sfx.star();
    } else if (!rec.done && last) {
      arena.shrug();
    }
  }

  return () => {
    session.alive = false;
    watcher.disconnect();
    arena.destroy();
    if (blueprint) blueprint.destroy();
    editor.destroy();
  };
}
