// Cadet mode: for new readers. The real line of Python is on screen, but the
// numbers are changed by tapping. Words are short, and a speaker button
// reads them aloud.

import { h, icons, speak, feet } from './ui.js';
import { Arena } from './arena.js';
import { simulate } from './physics.js';

const ROOM = { scene: 'hallway', length: 26, ceiling: 8, launchHeight: 4, cadet: true };
const STEP = { speed: { min: 4, max: 25, by: 1 }, angle: { min: -10, max: 40, by: 5 } };

const onMat = (m) => (f) => f.distance >= m.from && f.distance <= m.to && !f.events.length;

export const CADET = [
  {
    id: 'c1', title: 'Fly!', say: 'Tap FLY. Watch the plane go.',
    speed: 10, angle: 0, controls: [], test: () => true,
  },
  {
    id: 'c2', title: 'Go far', say: 'Make speed a bigger number. Land past the flag.',
    speed: 8, angle: 0, controls: ['speed'], mark: { kind: 'line', from: 15 }, test: (f) => f.distance >= 15,
  },
  {
    id: 'c3', title: 'Land on the mat', say: 'Land on the blue mat. Make speed a smaller number.',
    speed: 18, angle: 0, controls: ['speed'], mark: { kind: 'mat', from: 10, to: 12 }, test: onMat({ from: 10, to: 12 }),
  },
  {
    id: 'c4', title: 'Count the jumps', kind: 'count', say: 'Tap FLY. Then count the jumps to the star.',
    speed: 10, angle: 0, controls: [], star: 14, ask: 'How many more feet to the star?',
  },
  {
    id: 'c5', title: 'Up and over', say: 'Boxes! Make angle bigger. The plane will go up and over.',
    speed: 20, angle: 0, controls: ['speed', 'angle'], mark: { kind: 'line', from: 12 },
    obstacles: [{ name: 'boxes', x: 7, y: 0, w: 1.5, h: 5 }], test: (f) => f.distance >= 12 && !f.events.length,
  },
  {
    id: 'c6', title: 'Count back', kind: 'count', say: 'Tap FLY. The plane goes past the star. Count the jumps back.',
    speed: 20, angle: 0, controls: [], star: 18, ask: 'How many feet past the star?',
  },
  {
    id: 'c7', title: 'Just right', say: 'Land on the little mat. Not too far. Not too short.',
    speed: 10, angle: 0, controls: ['speed', 'angle'], mark: { kind: 'mat', from: 20, to: 21 }, test: onMat({ from: 20, to: 21 }),
  },
];

export function flyCadet(mission, speed, angle) {
  return simulate({}, { speed, angle, height: ROOM.launchHeight },
    { length: ROOM.length, ceiling: ROOM.ceiling, obstacles: mission.obstacles || [] }, { precision: 0 });
}

/** Short, plain words about what to try next. */
export function advise(mission, flight) {
  if (flight.outcome === 'hit:boxes') return 'Bonk! It hit the boxes. Make angle bigger.';
  if (flight.outcome === 'hit:ceiling') return 'Bonk! It hit the top. Make angle smaller.';
  if (flight.outcome === 'hit:wall') return 'It hit the wall! Make speed smaller.';
  const m = mission.mark;
  if (m && flight.distance < m.from) return 'Too short. Make speed bigger.';
  if (m && m.kind === 'mat' && flight.distance > m.to) return 'Too far. Make speed smaller.';
  return 'Try again.';
}

export function openCadet(root, id, app) {
  const index = CADET.findIndex((m) => m.id === id);
  if (index < 0 || !app.cadetOpen(id)) { location.hash = '#cadet'; return () => {}; }
  const mission = CADET[index];
  const state = { speed: mission.speed, angle: mission.angle, busy: false, alive: true, landed: null };

  const canvas = h('canvas', { class: 'arena-canvas', 'aria-label': 'The hallway and the plane' });
  const sayText = h('p', { class: 'say' }, mission.say);
  const resultText = h('p', { class: 'cadet-result', 'aria-live': 'polite' });
  const choices = h('div', { class: 'choices' });
  const codeLine = h('div', { class: 'cadet-code', 'aria-label': 'The code that throws the plane' });
  const flyButton = h('button', { class: 'btn fly huge', type: 'button', onclick: fly }, h('span', { html: icons.plane(30) }), 'FLY');
  const nextButton = h('a', { class: 'btn next huge', hidden: true });
  const starBox = h('div', { class: 'bar-stars' });

  root.replaceChildren(h('main', { class: 'cadet' },
    h('header', { class: 'bar' },
      h('a', { class: 'btn back', href: '#cadet' }, h('span', { html: icons.back() }), 'Back'),
      h('div', { class: 'bar-title' },
        h('span', { class: 'eyebrow' }, `Cadet · ${index + 1} of ${CADET.length}`),
        h('h1', null, mission.title)),
      starBox),
    h('section', { class: 'stage' }, h('div', { class: 'arena-box' }, canvas)),
    h('section', { class: 'cadet-panel' },
      h('div', { class: 'cadet-words' },
        h('button', { class: 'btn sound', type: 'button', 'aria-label': 'Read it to me', onclick: () => speak(`${sayText.textContent} ${resultText.textContent}`) }, h('span', { html: icons.sound(28) })),
        h('div', null, sayText, resultText, choices)),
      h('div', { class: 'cadet-row' }, codeLine, h('div', { class: 'cadet-go' }, flyButton, nextButton)))));

  const arena = new Arena(canvas);
  arena.setScene({ ...ROOM, mark: mission.mark || null, obstacles: mission.obstacles || [], star: mission.star ? { at: mission.star } : null });
  renderCode();
  renderStar();
  renderNext();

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

  function stepper(name) {
    const rule = STEP[name];
    const value = h('span', { class: 'num' }, state[name]);
    if (!mission.controls.includes(name)) return h('span', { class: 'arg' }, `${name}=`, value);
    const change = (dir) => () => {
      if (state.busy) return;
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
    codeLine.replaceChildren(h('span', { class: 'fn' }, 'throw'), '(', stepper('speed'), ', ', stepper('angle'), ')');
  }

  function win(words) {
    app.save.cadet[id] = true;
    app.persist();
    resultText.textContent = words;
    resultText.className = 'cadet-result good';
    renderStar();
    renderNext();
    starBox.classList.remove('pop'); void starBox.offsetWidth; starBox.classList.add('pop');
    speak(words);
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
        if (n === answer) {
          const sum = mission.star > flight.distance
            ? `${flight.distance} + ${answer} = ${mission.star}`
            : `${flight.distance} − ${answer} = ${mission.star}`;
          choices.replaceChildren(h('span', { class: 'sum' }, sum));
          win(`Yes! ${feet(answer)}.`);
        } else {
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
    state.busy = true;
    flyButton.classList.add('busy');
    choices.replaceChildren();
    arena.set({ hops: null });
    resultText.textContent = '';
    resultText.className = 'cadet-result';
    const flight = flyCadet(mission, state.speed, state.angle);
    await arena.play(flight, 0.5);
    if (!state.alive) return;
    state.busy = false;
    flyButton.classList.remove('busy');
    if (mission.kind === 'count') { askCount(flight); return; }
    if (mission.test(flight)) {
      win(`You did it! The plane went ${feet(flight.distance)}.`);
    } else {
      resultText.textContent = `The plane went ${feet(flight.distance)}. ${advise(mission, flight)}`;
    }
  }

  return () => {
    state.alive = false;
    arena.destroy();
    try { window.speechSynthesis && window.speechSynthesis.cancel(); } catch { /* no voice */ }
  };
}
