// Cadet mode: for new readers. The real line of Python is on screen, but the
// numbers are changed by tapping. Words are short, and a speaker button
// reads them aloud. The scene fills the screen, as in Pilot mode.

import { h, icons, speak, feet } from './ui.js';
import { createStage } from './stage.js';
import { simulate, ringPass } from './physics.js';
import * as sfx from './sfx.js';
import { planeById } from './planes.js';
import { cardNode } from './cards.js';

const ROOM = { scene: 'hallway', length: 26, ceiling: 8, launchHeight: 4, cadet: true };
const FIELD = { scene: 'field', length: 600, ceiling: 1000, launchHeight: 4, cadet: false };
const STEP = { speed: { min: 4, max: 25, by: 1 }, angle: { min: -10, max: 40, by: 5 }, motor: { min: 0, max: 5, by: 1 }, battery: { min: 1, max: 6, by: 1 } };

const onMat = (m) => (f) => f.distance >= m.from && f.distance <= m.to && !f.events.length;

export const CADET = [
  {
    id: 'c1', plane: 'dart', title: 'Fly!', say: 'Tap FLY. Watch the plane go.',
    speed: 10, angle: 0, controls: [], test: () => true,
  },
  {
    id: 'c2', plane: 'record2022', title: 'Go far', say: 'Make speed a bigger number. Land past the flag.',
    speed: 8, angle: 0, controls: ['speed'], mark: { kind: 'line', from: 15 }, test: (f) => f.distance >= 15,
  },
  {
    id: 'c8', plane: 'nakamura', title: 'Through the ring', say: 'Fly the plane through the ring. Make speed bigger.',
    speed: 8, angle: 0, controls: ['speed'], rings: [{ x: 8, y: 2.9, r: 1 }],
    test: (f) => ringPass(f, { x: 8, y: 2.9, r: 1 }) !== null,
  },
  {
    id: 'c3', plane: 'bulldog', title: 'Land on the mat', say: 'Land on the blue mat. Make speed a smaller number.',
    speed: 18, angle: 0, controls: ['speed'], mark: { kind: 'mat', from: 10, to: 12 }, test: onMat({ from: 10, to: 12 }),
  },
  {
    id: 'c4', plane: 'suzanne', title: 'Count the jumps', kind: 'count', say: 'Tap FLY. Then count the jumps to the star.',
    speed: 10, angle: 0, controls: [], star: 14, ask: 'How many more feet to the star?',
  },
  {
    id: 'c5', plane: 'deserteagle', title: 'Up and over', say: 'Boxes! Make angle bigger. The plane will go up and over.',
    speed: 20, angle: 0, controls: ['speed', 'angle'], mark: { kind: 'line', from: 12 },
    obstacles: [{ name: 'boxes', x: 7, y: 0, w: 1.5, h: 5 }], test: (f) => f.distance >= 12 && !f.events.length,
  },
  {
    id: 'c6', plane: 'skyking', title: 'Count back', kind: 'count', say: 'Tap FLY. The plane goes past the star. Count the jumps back.',
    speed: 20, angle: 0, controls: [], star: 18, ask: 'How many feet past the star?',
  },
  {
    id: 'c7', plane: 'spaceshuttle', title: 'Just right', say: 'Land on the little mat. Not too far. Not too short.',
    speed: 10, angle: 0, controls: ['speed', 'angle'], mark: { kind: 'mat', from: 20, to: 21 }, test: onMat({ from: 20, to: 21 }),
  },
  // Level 2: two settings at once, tighter targets, bigger numbers.
  {
    id: 'c9', plane: 'harrier', title: 'Ring up high', say: 'The ring is up high. Use speed and angle to fly through it.',
    speed: 10, angle: 0, controls: ['speed', 'angle'], rings: [{ x: 12, y: 6, r: 1 }],
    test: (f) => ringPass(f, { x: 12, y: 6, r: 1 }) !== null,
  },
  {
    id: 'c10', plane: 'eagle', title: 'Under the beam', say: 'A beam is in the way. Make angle less than zero to aim down. Land past the flag.',
    speed: 25, angle: 0, controls: ['speed', 'angle'], mark: { kind: 'line', from: 25 },
    obstacles: [{ name: 'beam', x: 14, y: 5.5, w: 1, h: 2.5 }], test: (f) => f.distance >= 25 && !f.events.length,
  },
  {
    id: 'c11', plane: 'whitewings', title: 'Ring, then mat', say: 'Go through the ring. Then land on the mat.',
    speed: 8, angle: 0, controls: ['speed', 'angle'], rings: [{ x: 8, y: 2.9, r: 1 }], mark: { kind: 'mat', from: 14, to: 17 },
    test: (f) => ringPass(f, { x: 8, y: 2.9, r: 1 }) !== null && f.distance >= 14 && f.distance <= 17 && !f.events.length,
  },
  {
    id: 'c12', plane: 'wright', title: 'Big count', kind: 'count', say: 'Tap FLY. Then count the jumps back to the star.',
    speed: 22, angle: 0, controls: [], star: 15, ask: 'How many feet past the star?',
  },
  {
    id: 'c13', plane: 'orbiter', title: 'Over and through', say: 'Go over the boxes and through the ring.',
    speed: 15, angle: 0, controls: ['speed', 'angle'], rings: [{ x: 12, y: 6, r: 1 }],
    obstacles: [{ name: 'boxes', x: 7, y: 0, w: 1.5, h: 5 }],
    test: (f) => ringPass(f, { x: 12, y: 6, r: 1 }) !== null && !f.events.length,
  },
  {
    id: 'c14', plane: 'blackbird', title: 'The far mat', say: 'The mat is far away and small. Land on it.',
    speed: 10, angle: 0, controls: ['speed', 'angle'], mark: { kind: 'mat', from: 24, to: 25 }, test: onMat({ from: 24, to: 25 }),
  },
  // Level 3: typing. The numbers, and then whole words, are typed into the code.
  {
    id: 'c15', plane: 'catapult', typed: true, title: 'Type the speed', say: 'Now you type. Tap the yellow box. Type a speed. Land on the mat.',
    speed: 8, angle: 0, controls: ['speed'], mark: { kind: 'mat', from: 14, to: 17 }, test: onMat({ from: 14, to: 17 }),
  },
  {
    id: 'c16', plane: 'x1', typed: true, title: 'Type two numbers', say: 'Type a speed and an angle. Fly through the ring.',
    speed: 10, angle: 0, controls: ['speed', 'angle'], rings: [{ x: 12, y: 6, r: 1 }],
    test: (f) => ringPass(f, { x: 12, y: 6, r: 1 }) !== null,
  },
  {
    id: 'c17', plane: 'concorde', typed: true, title: 'A red plane', say: 'Type the word red to paint the plane. Then land past the flag.',
    speed: 10, angle: 0, controls: ['speed'], word: { name: 'color', want: 'red', start: 'white' },
    mark: { kind: 'line', from: 15 }, test: (f) => f.distance >= 15,
  },
  {
    id: 'c18', plane: 'x15', typed: true, title: 'Minus ten', say: 'A beam is in the way. Type an angle less than zero, like -5. Land past the flag.',
    speed: 25, angle: 0, controls: ['speed', 'angle'], mark: { kind: 'line', from: 25 },
    obstacles: [{ name: 'beam', x: 14, y: 5.5, w: 1, h: 2.5 }], test: (f) => f.distance >= 25 && !f.events.length,
  },
  {
    id: 'c19', plane: 'voyager', typed: true, title: 'A jet', say: 'Type the word jet to change the plane. Then fly it through the ring.',
    speed: 8, angle: 0, controls: ['speed'], word: { name: 'style', want: 'jet', start: 'dart' },
    rings: [{ x: 8, y: 2.9, r: 1 }], test: (f) => ringPass(f, { x: 8, y: 2.9, r: 1 }) !== null,
  },
  {
    id: 'c20', plane: 'albatross', typed: true, title: 'Blue plane, far mat', say: 'Make the plane blue. Then land on the far mat.',
    speed: 10, angle: 0, controls: ['speed', 'angle'], word: { name: 'color', want: 'blue', start: 'white' },
    mark: { kind: 'mat', from: 20, to: 22 }, test: onMat({ from: 20, to: 22 }),
  },
  // Level 4: a motor and a battery, out on the football field.
  {
    id: 'c21', plane: 'bleriot', room: 'field', title: 'A motor!', say: 'This plane has a motor. Make motor bigger. Land past the flag.',
    speed: 20, angle: 5, motor: 0, battery: 2, controls: ['motor'], mark: { kind: 'line', from: 100 }, test: (f) => f.distance >= 100,
  },
  {
    id: 'c22', plane: 'ingenuity', room: 'field', title: 'Not too much', say: 'Too much power makes it loop! Find the motor number that lands on the mat.',
    speed: 20, angle: 5, motor: 5, battery: 2, controls: ['motor'], mark: { kind: 'mat', from: 110, to: 130 }, test: onMat({ from: 110, to: 130 }),
  },
  {
    id: 'c23', plane: 'solar', room: 'field', title: 'More battery', say: 'A battery has cells. More cells fly longer. But too many are too heavy! Land past the flag.',
    speed: 20, angle: 5, motor: 2, battery: 1, controls: ['battery'], mark: { kind: 'line', from: 200 }, test: (f) => f.distance >= 200,
  },
  {
    id: 'c24', plane: 'a380', room: 'field', title: 'Far, far away', say: 'Use motor and battery. Land past the far flag.',
    speed: 20, angle: 5, motor: 1, battery: 1, controls: ['motor', 'battery'], mark: { kind: 'line', from: 270 }, test: (f) => f.distance >= 270,
  },
];

const WORDS = {
  color: ['white', 'red', 'orange', 'yellow', 'green', 'blue', 'purple', 'pink', 'black'],
  style: ['dart', 'jet', 'glider', 'shuttle', 'hybrid'],
};

const LOOKS = [
  { style: 'dart', paper: 'plain', color: 'white' }, { style: 'jet', paper: 'lined', color: 'white' },
  { style: 'jet', paper: 'plain', color: 'red' }, { style: 'glider', paper: 'grid', color: 'white' },
  { style: 'shuttle', paper: 'plain', color: 'blue' }, { style: 'jet', paper: 'plain', color: 'black' },
  { style: 'glider', paper: 'plain', color: 'yellow' }, { style: 'hybrid', paper: 'plain', color: 'orange' }, { style: 'dart', paper: 'lined', color: 'green' },
];

export function flyCadet(mission, speed, angle, power = {}) {
  const room = mission.room === 'field' ? FIELD : ROOM;
  return simulate({ motor: power.motor ?? mission.motor ?? 0, battery: power.battery ?? mission.battery ?? 1 },
    { speed, angle, height: room.launchHeight },
    { length: room.length, ceiling: room.ceiling, obstacles: mission.obstacles || [] }, { precision: 0 });
}

/** Short, plain words about what to try next. */
export function advise(mission, flight) {
  if (mission.controls.includes('motor') || mission.controls.includes('battery')) {
    const m = mission.mark, d = flight.design;
    if (flight.outcome === 'loop' || flight.outcome === 'stall') return 'Too much power! It went up and fell. Make motor smaller.';
    if (m && m.kind === 'mat' && flight.distance > m.to) return 'Too far. Make motor smaller.';
    if (mission.controls.includes('battery') && d.battery >= 5 && d.motor <= 2) return 'Too heavy! Take a cell out.';
    if (mission.controls.includes('battery') && d.motor >= 2) return 'Not far enough. Try more cells.';
    return 'Not far enough. Make motor bigger.';
  }
  if (flight.outcome === 'hit:boxes') return 'Bonk! It hit the boxes. Make angle bigger.';
  if (flight.outcome === 'hit:ceiling') return 'Bonk! It hit the top. Make angle smaller.';
  if (flight.outcome === 'hit:wall') return 'It hit the wall! Make speed smaller.';
  if (mission.rings && ringPass(flight, mission.rings[0]) === null) {
    const ring = mission.rings[0];
    const at = flight.path.find((p) => p.x >= ring.x);
    const both = mission.controls.includes('angle');
    if (!at || at.y < ring.y) return both ? 'Too low for the ring. Make speed or angle bigger.' : 'Too low. Make speed bigger.';
    return both ? 'Too high for the ring. Make speed or angle smaller.' : 'Too high. Make speed smaller.';
  }
  const m = mission.mark;
  if (m && flight.distance < m.from) return 'Too short. Make speed bigger.';
  if (m && m.kind === 'mat' && flight.distance > m.to) return 'Too far. Make speed smaller.';
  return 'Try again.';
}

export function openCadet(root, id, app) {
  const index = CADET.findIndex((m) => m.id === id);
  if (index < 0 || !app.cadetOpen(id)) { location.hash = '#cadet'; return () => {}; }
  const mission = CADET[index];
  const state = { speed: mission.speed, angle: mission.angle, busy: false, alive: true, word: mission.word ? mission.word.start : '', motor: mission.motor ?? 0, battery: mission.battery ?? 1 };
  const powered = mission.controls.includes('motor') || mission.controls.includes('battery');
  // A typing mission starts with the plain plane, so the typed word is what changes it.
  const baseLook = () => (mission.word ? { style: 'dart', paper: 'plain', color: 'white' } : app.save.look);

  const canvas = h('canvas', { class: 'stage', 'aria-label': 'The hallway, the thrower and the plane' });
  const sayText = h('p', { class: 'say' }, mission.say);
  const resultText = h('p', { class: 'cadet-result', 'aria-live': 'polite' });
  const choices = h('div', { class: 'choices' });
  const codeLine = h('div', { class: 'cadet-code', 'aria-label': 'The code that throws the plane' });
  const flyButton = h('button', { class: 'fly-round big', type: 'button', onclick: fly }, h('span', { html: icons.plane(34) }), h('span', { class: 'fly-word' }, 'Fly'));
  const nextButton = h('a', { class: 'btn next huge', hidden: true });
  const starBox = h('div', { class: 'hud-stars' });
  const soundButton = h('button', { class: 'hud-btn', type: 'button', 'aria-label': 'Sound on or off', onclick: toggleSound });
  const hud = h('header', { class: 'hud' },
    h('a', { class: 'hud-btn', href: '#cadet', 'aria-label': 'Back' }, h('span', { html: icons.back(22) })),
    h('div', { class: 'hud-title' },
      h('span', { class: 'eyebrow' }, `Cadet ${index + 1} of ${CADET.length}`),
      h('h1', null, mission.title)),
    starBox,
    h('button', { class: 'hud-btn wide', type: 'button', 'aria-label': 'Change my plane', onclick: nextLook }, h('span', { html: icons.plane(22) }), 'Plane'),
    soundButton);
  const deck = h('section', { class: 'deck cadet-deck' },
    h('div', { class: 'cadet-words' },
      h('button', { class: 'btn sound', type: 'button', 'aria-label': 'Read it to me', onclick: () => speak(`${sayText.textContent} ${resultText.textContent}`) }, h('span', { html: icons.sound(28) })),
      h('div', null, sayText, resultText, choices)),
    h('div', { class: 'cadet-row' }, codeLine, flyButton, nextButton));
  const sheet = h('div', { class: 'sheet plane-sheet', hidden: true });
  const sheetLayer = h('div', { class: 'sheet-layer' }, sheet);
  const screen = h('main', { class: 'game cadet' }, h('div', { class: 'stage-box' }, canvas), hud, deck, sheetLayer);
  root.replaceChildren(screen);

  const arena = createStage(canvas);
  arena.setScene({
    ...(mission.room === 'field' ? FIELD : ROOM), mark: mission.mark || null, obstacles: mission.obstacles || [], rings: mission.rings || [],
    star: mission.star ? { at: mission.star } : null, look: baseLook(),
  });
  const fit = () => {
    const tall = screen.getBoundingClientRect().height;
    const top = hud.getBoundingClientRect().height, bottom = Math.min(deck.getBoundingClientRect().height, tall * 0.6);
    arena.setInsets({ top, bottom });
    sheetLayer.style.top = `${top}px`;
    sheetLayer.style.bottom = `${bottom}px`;
  };
  const watcher = new ResizeObserver(fit);
  watcher.observe(deck);
  watcher.observe(screen);
  fit();

  renderCode();
  renderStar();
  renderNext();
  renderSound();

  function nextLook() {
    if (state.busy) return;
    const now = LOOKS.findIndex((l) => app.save.look && l.style === app.save.look.style && l.paper === app.save.look.paper && l.color === app.save.look.color);
    app.save.look = LOOKS[(now + 1) % LOOKS.length];
    app.persist();
    arena.clearFlights();
    arena.set({ look: app.save.look });
  }

  function renderSound() {
    soundButton.replaceChildren(h('span', { html: icons.sound(22) }));
    soundButton.classList.toggle('off', !sfx.soundOn());
  }

  function toggleSound() {
    app.save.sound = !sfx.soundOn();
    sfx.setSound(app.save.sound);
    app.persist();
    renderSound();
    sfx.tick();
  }

  function renderStar() {
    starBox.replaceChildren(h('span', { class: app.save.cadet[id] ? 'star on big' : 'star big', html: icons.star(34) }));
  }

  function renderNext() {
    if (!app.save.cadet[id]) { nextButton.hidden = true; return; }
    const next = CADET[index + 1];
    nextButton.hidden = false;
    nextButton.href = next ? `#cadet-${next.id}` : '#cadet';
    nextButton.replaceChildren(next ? 'Next' : 'All done', h('span', { html: icons.next(28) }));
  }

  /** A box in the code to type a number into (level 3). */
  function typeBox(name) {
    const box = h('input', {
      class: 'type-in', type: 'text', inputmode: name === 'angle' ? 'text' : 'numeric', maxlength: '3', value: String(state[name]),
      autocomplete: 'off', autocapitalize: 'off', spellcheck: 'false', 'aria-label': `Type the ${name}`,
    });
    box.addEventListener('input', () => {
      const n = Number(box.value.trim());
      state[name] = box.value.trim() === '' || Number.isNaN(n) ? null : n;
      if (state.speed !== null && state.angle !== null) arena.set({ aim: { speed: state.speed, angle: state.angle } });
    });
    return h('span', { class: 'arg live' }, `${name}=`, box);
  }

  /** A box to type a word into, already inside its quote marks. */
  function wordBox() {
    const box = h('input', {
      class: 'type-in word', type: 'text', maxlength: '8', value: state.word,
      autocomplete: 'off', autocapitalize: 'off', autocorrect: 'off', spellcheck: 'false', 'aria-label': `Type the ${mission.word.name}`,
    });
    box.addEventListener('input', () => {
      state.word = box.value.trim().toLowerCase();
      if (WORDS[mission.word.name].includes(state.word)) arena.set({ look: { ...baseLook(), [mission.word.name]: state.word } });
    });
    return h('div', { class: 'code-line' }, 'plane.', h('span', { class: 'prop' }, mission.word.name), ' = "', box, '"');
  }

  /** Says what is wrong with what was typed, in words a new reader can follow. Empty when it is fine. */
  function typingProblem() {
    for (const name of mission.controls) {
      const rule = STEP[name], v = state[name];
      if (v === null) return `Type a number for ${name}.`;
      if (!Number.isInteger(v)) return `Use a whole number for ${name}.`;
      if (v > rule.max) return `${name} is too big. The most is ${rule.max}.`;
      if (v < rule.min) return `${name} is too small. The least is ${rule.min}.`;
    }
    if (mission.word && !WORDS[mission.word.name].includes(state.word)) {
      return state.word === '' ? `Type a ${mission.word.name} in the box.` : `I do not know the ${mission.word.name} ${state.word}. Check the letters.`;
    }
    return '';
  }

  function stepper(name) {
    if (mission.typed && mission.controls.includes(name)) return typeBox(name);
    const rule = STEP[name];
    const value = h('span', { class: 'num' }, state[name]);
    if (!mission.controls.includes(name)) return h('span', { class: 'arg' }, `${name}=`, value);
    const change = (dir) => () => {
      if (state.busy) return;
      sfx.wake();
      sfx.tick();
      state[name] = Math.max(rule.min, Math.min(rule.max, state[name] + dir * rule.by));
      renderCode();
    };
    return h('span', { class: 'arg live' },
      `${name}=`,
      h('button', { class: 'step', type: 'button', 'aria-label': `${name} smaller`, onclick: change(-1), disabled: state[name] <= rule.min }, h('span', { html: icons.minus() })),
      value,
      h('button', { class: 'step', type: 'button', 'aria-label': `${name} bigger`, onclick: change(1), disabled: state[name] >= rule.max }, h('span', { html: icons.plus() })));
  }

  function renderCode() {
    arena.set({ aim: { speed: state.speed, angle: state.angle } });
    const throwLine = [h('span', { class: 'fn' }, 'throw'), '(', stepper('speed'), ', ', stepper('angle'), ')'];
    if (mission.word) {
      codeLine.classList.add('two-lines');
      codeLine.replaceChildren(wordBox(), h('div', { class: 'code-line' }, throwLine));
    } else if (powered) {
      codeLine.classList.add('two-lines');
      arena.set({ design: { wingspan: 4, length: 11, motor: state.motor, battery: state.battery } });
      codeLine.replaceChildren(
        h('div', { class: 'code-line' }, 'plane.', stepper('motor')),
        h('div', { class: 'code-line' }, 'plane.', stepper('battery')),
        h('div', { class: 'code-line' }, throwLine));
    } else codeLine.replaceChildren(...throwLine);
  }

  function win(words) {
    app.save.cadet[id] = true;
    app.persist();
    resultText.textContent = words;
    resultText.className = 'cadet-result good';
    renderStar();
    renderNext();
    starBox.classList.remove('pop'); void starBox.offsetWidth; starBox.classList.add('pop');
    arena.celebrate();
    sfx.win();
    speak(words);
    showCard();
  }

  /** After a win, the mission's plane file pops up as a card to collect. */
  function showCard() {
    const plane = planeById(mission.plane);
    if (!plane) return;
    setTimeout(() => {
      if (!state.alive) return;
      sheet.replaceChildren(h('div', { class: 'sheet-body' },
        cardNode(plane, { short: true }),
        h('div', { class: 'sheet-actions' },
          h('button', { class: 'btn sound', type: 'button', 'aria-label': 'Read it to me', onclick: () => speak(`${plane.name}. ${plane.short}`) }, h('span', { html: icons.sound(26) })),
          h('button', { class: 'btn primary', type: 'button', onclick: () => { sheet.hidden = true; } }, 'Got it'))));
      sheet.hidden = false;
    }, 1300);
  }

  function askCount(flight) {
    const answer = Math.abs(mission.star - flight.distance);
    arena.set({ hops: { from: flight.distance, to: mission.star } });
    sayText.textContent = mission.ask;
    resultText.textContent = '';
    resultText.className = 'cadet-result';
    const low = Math.max(1, answer - 2);
    const options = [low, low + 1, low + 2, low + 3];
    choices.replaceChildren(...options.map((n) => h('button', {
      class: 'btn choice', type: 'button',
      onclick: (e) => {
        sfx.wake();
        if (n === answer) {
          const sum = mission.star > flight.distance
            ? `${flight.distance} + ${answer} = ${mission.star}`
            : `${flight.distance} − ${answer} = ${mission.star}`;
          choices.replaceChildren(h('span', { class: 'sum' }, sum));
          win(`Yes! ${feet(answer)}.`);
        } else {
          sfx.oops();
          e.currentTarget.classList.add('wrong');
          e.currentTarget.disabled = true;
          resultText.textContent = 'Count the orange jumps again.';
        }
      },
    }, n)));
    speak(mission.ask);
  }

  async function fly() {
    if (state.busy) { arena.skip(); return; }
    if (mission.typed) {
      const problem = typingProblem();
      if (problem) { resultText.textContent = problem; resultText.className = 'cadet-result'; speak(problem); return; }
      if (document.activeElement && document.activeElement.blur) document.activeElement.blur();   // put the keyboard away to watch the flight
    }
    state.busy = true;
    sfx.wake();
    sheet.hidden = true;
    choices.replaceChildren();
    arena.set({ hops: null });
    resultText.textContent = '';
    resultText.className = 'cadet-result';
    arena.beginRun();
    screen.classList.add('flying');
    const flight = flyCadet(mission, state.speed, state.angle, { motor: state.motor, battery: state.battery });
    flight.look = mission.word ? { ...baseLook(), [mission.word.name]: state.word } : app.save.look;
    await arena.play(flight, { rate: 0.45 });
    if (!state.alive) return;
    screen.classList.remove('flying');
    state.busy = false;
    if (mission.kind === 'count') { askCount(flight); return; }
    if (mission.word && state.word !== mission.word.want && mission.test(flight)) {
      arena.shrug();
      resultText.textContent = `Good flight! But the mission asks for ${mission.word.want}. Type ${mission.word.want} in the top box.`;
      return;
    }
    if (mission.test(flight)) {
      win(`You did it! The plane went ${feet(flight.distance)}.`);
    } else {
      arena.shrug();
      resultText.textContent = `The plane went ${feet(flight.distance)}. ${advise(mission, flight)}`;
    }
  }

  return () => {
    state.alive = false;
    watcher.disconnect();
    arena.destroy();
    try { window.speechSynthesis && window.speechSynthesis.cancel(); } catch { /* no voice */ }
  };
}
