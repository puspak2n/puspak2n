// The Pilot mission screen: read the mission, write Python, fly, read the data.

import { h, icons, starRow, debounce } from './ui.js';
import { Arena } from './arena.js';
import { Blueprint } from './blueprint.js';
import { createEditor } from './editor.js';
import { explain } from './errors.js';
import { runConfig, judge } from './judge.js';
import { findMission, nextMission } from './missions.js';
import { starsOf } from './store.js';

const SAID = {
  glide: 'A smooth glide.',
  stall: 'It climbed, ran out of speed, and stalled.',
  dive: 'Too slow for its wings, so the nose dropped.',
  loop: 'It looped right over!',
  'hit:ceiling': 'Bonk! It hit the ceiling.',
  'hit:wall': 'It flew all the way to the far wall.',
  'hit:backwall': 'It flipped over and went backwards.',
  'hit:boxes': 'It hit the boxes.',
  'hit:beam': 'Bonk! It hit the beam.',
};
const NOTE = {
  glide: 'glide', stall: 'stall', dive: 'nose dive', loop: 'loop', 'hit:ceiling': 'hit ceiling',
  'hit:wall': 'far wall', 'hit:backwall': 'backwards', 'hit:boxes': 'hit boxes', 'hit:beam': 'hit beam',
};

export function openMission(root, id, app) {
  const found = findMission(id);
  if (!found || !app.pilotOpen(id)) { location.hash = '#missions'; return () => {}; }
  const { world, mission, index } = found;
  const designs = world.unlocked.includes('wingspan');
  const guessBonus = mission.bonus.findIndex((b) => b.guess);
  const record = () => (app.save.pilot[id] = app.save.pilot[id] || {});
  const session = { flights: [], hints: 0, running: false, alive: true, lastVerdict: null };

  // ---- build the screen ----------------------------------------------
  const starsBox = h('div', { class: 'bar-stars' });
  const canvas = h('canvas', { class: 'arena-canvas', 'aria-label': 'Side view of the room and the flight' });
  const caption = h('p', { class: 'caption', 'aria-live': 'polite' }, 'Your plane is ready.');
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
  // The briefing and the debrief are shown on a sheet laid over the arena.
  const sheet = h('div', { class: 'sheet', hidden: true });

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
  const guessBox = h('label', { class: 'guess', for: 'guess' }, h('span', null, 'My guess'), guessInput, h('span', null, 'ft'));
  const flyButton = h('button', { class: 'btn fly', type: 'button', id: 'fly', onclick: fly }, h('span', { html: icons.plane(22) }), h('span', { class: 'fly-word' }, 'Fly'));
  const computer = h('section', { class: 'computer' },
    h('div', { class: 'computer-head' },
      h('span', { class: 'computer-name' }, 'Flight computer'),
      h('span', { class: 'computer-lang' }, 'Python'),
      h('button', { class: 'btn ghost', type: 'button', onclick: startOver }, h('span', { html: icons.redo(16) }), 'Start over')),
    editorHost,
    consoleBox,
    h('div', { class: 'controls' }, guessBox, flyButton));

  const screen = h('main', { class: designs ? 'mission has-blueprint' : 'mission' },
    h('header', { class: 'bar' },
      h('a', { class: 'btn back', href: '#missions' }, h('span', { html: icons.back() }), 'Missions'),
      h('div', { class: 'bar-title' },
        h('span', { class: 'eyebrow' }, `${world.name} · mission ${index + 1} of ${world.missions.length} · ${mission.teaches}`),
        h('h1', null, mission.title)),
      starsBox),
    h('section', { class: 'stage' },
      h('div', { class: 'arena-box' }, canvas, sheet),
      designs ? h('div', { class: 'blueprint-box' }, h('div', { class: 'blueprint-canvas' }, blueprintCanvas), h('p', { class: 'blueprint-note' }, 'Top view. Each square is 1 inch.')) : null),
    caption,
    h('section', { class: 'desk' },
      computer,
      h('div', { class: 'side' }, goalsCard, logCard)));
  root.replaceChildren(screen);

  const arena = new Arena(canvas);
  arena.setScene({
    scene: world.arena.scene, length: world.arena.length, ceiling: world.arena.ceiling,
    launchHeight: mission.launchHeight ?? world.arena.launchHeight,
    mark: mission.mark || null, obstacles: mission.obstacles || [],
  });
  const blueprint = blueprintCanvas ? new Blueprint(blueprintCanvas) : null;
  const saveCode = debounce((code) => { record().code = code; app.persist(); }, 500);
  const editor = createEditor(editorHost, {
    doc: (app.save.pilot[id] && app.save.pilot[id].code) || mission.starter,
    onChange: saveCode,
    onRun: fly,
  });

  renderStars();
  renderGoals();
  renderLog();
  renderConsole([]);
  renderNext();
  if (!(app.save.pilot[id] && app.save.pilot[id].done)) showBrief();

  // ---- drawing the panels ---------------------------------------------

  function renderStars() {
    starsBox.replaceChildren(starRow(starsOf(app.save, id), 24));
  }

  function renderGoals() {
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

  function renderNext() {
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
      logBody.replaceChildren(h('tr', { class: 'empty' }, h('td', { colspan: designs ? '8' : '6' }, 'No flights yet. Press Fly.')));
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
    if (!rows.length) rows.push(h('div', { class: 'hush' }, 'What your program prints shows up here.'));
    consoleBox.replaceChildren(...rows);
    consoleBox.scrollTop = consoleBox.scrollHeight;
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
        h('button', { class: 'btn primary', type: 'button', onclick: () => { closeSheet(); editor.focus(); } }, 'Got it'))));
    sheet.hidden = false;
  }

  function showDebrief() {
    const next = nextMission(id);
    const flags = starsOf(app.save, id);
    const more = flags.filter(Boolean).length < 3;
    sheet.className = 'sheet done';
    sheet.replaceChildren(h('div', { class: 'sheet-body' },
      h('h2', null, 'Mission complete! ', starRow(flags, 24)),
      h('p', null, mission.debrief),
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
    if (blueprint) blueprint.update({ wingspan: 4, length: 11 });
    renderLog();
    renderConsole([]);
    renderGoals();
    caption.textContent = 'Fresh start. Your plane is ready.';
    editor.focus();
  }

  // ---- flying ----------------------------------------------------------

  async function fly() {
    if (session.running) { arena.skip(); return; }
    session.running = true;
    closeSheet();
    flyButton.classList.add('busy');
    flyButton.querySelector('.fly-word').textContent = 'Flying';
    editor.markError(null);
    renderConsole([]);

    const code = editor.getCode();
    const typed = guessInput.value.trim();
    const guess = typed === '' ? null : Number(typed);
    const events = [];
    const outcome = await app.python.run(code, runConfig(world, mission, Math.floor(Math.random() * 1e9)), (e) => events.push(e));
    if (!session.alive) return;

    const run = { flights: [], stdout: [], vars: outcome.vars || {}, code };
    const earlier = session.flights.slice();
    const count = events.filter((e) => e.type === 'flight').length;
    const rate = count <= 1 ? 0.6 : count === 2 ? 0.9 : 1.5;
    for (const event of events) {
      if (event.type === 'stdout') {
        run.stdout.push(event.text);
        renderConsole(run.stdout);
        continue;
      }
      const flight = event.result;
      run.flights.push(flight);
      if (blueprint) blueprint.update(flight.design);
      caption.textContent = `Flight ${earlier.length + run.flights.length} is in the air…`;
      await arena.play(flight, rate);
      if (!session.alive) return;
      session.flights.push(flight);
      renderLog();
      caption.textContent = describe(flight, earlier.length + run.flights.length);
    }

    if (!outcome.ok) {
      const problem = outcome.error.type === 'LoadError'
        ? { line: null, text: 'The flight computer could not start. Check the internet connection, then reload the page.', raw: outcome.error.message }
        : explain(outcome.error, code);
      renderConsole(run.stdout, problem);
      editor.markError(problem.line);
      if (!run.flights.length) caption.textContent = 'The program stopped before the plane flew. Read the note under your code.';
    } else {
      const verdict = judge(mission, run, earlier, guess);
      session.lastVerdict = verdict;
      applyVerdict(verdict, run, guess);
    }
    guessInput.value = '';
    session.running = false;
    flyButton.classList.remove('busy');
    flyButton.querySelector('.fly-word').textContent = 'Fly';
  }

  function describe(flight, number) {
    return `Flight ${number}: ${flight.distance} ft in ${flight.time.toFixed(1)} seconds. ${SAID[flight.outcome] || ''}`;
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
    if (last && guess !== null && !Number.isNaN(guess)) {
      const off = Math.abs(guess - last.distance);
      let note = off === 0 ? ` You guessed ${guess} ft. Exactly right!` : ` You guessed ${guess} ft. Off by ${Math.round(off * 10) / 10}.`;
      if (guessBonus >= 0 && !verdict.guessFresh) note += ' You have flown this exact throw before, so this guess does not count for the star. Try new numbers.';
      caption.textContent += note;
    } else if (!run.flights.length) {
      caption.textContent = 'The program ran, but it did not throw the plane. Use throw( ) to fly.';
    }

    renderGoals();
    renderStars();
    renderNext();
    if (after > before) starsBox.classList.remove('pop'), void starsBox.offsetWidth, starsBox.classList.add('pop');
    if (!wasDone && rec.done) showDebrief();
  }

  return () => {
    session.alive = false;
    arena.destroy();
    if (blueprint) blueprint.destroy();
    editor.destroy();
  };
}
