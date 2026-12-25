// Plane-file cards as page elements, and who has collected which.

import { h } from './ui.js';
import { PLANES, sketch } from './planes.js';
import { WORLDS } from './missions.js';
import { CADET } from './cadet.js';

const pilotMissions = WORLDS.flatMap((w) => w.missions || []);

/** A card is collected once any mission that features it has been won. */
export function owned(save, id) {
  return pilotMissions.some((m) => m.plane === id && (save.pilot[m.id] || {}).done) ||
    CADET.some((m) => m.plane === id && save.cadet[m.id]);
}

export const ownedCount = (save) => PLANES.filter((p) => owned(save, p.id)).length;

/** The mission to win for a card (Pilot first, then Cadet). */
export function whereToWin(id) {
  const pilot = pilotMissions.find((m) => m.plane === id);
  if (pilot) return pilot.title;
  const cadet = CADET.find((m) => m.plane === id);
  return cadet ? cadet.title : null;
}

/**
 * The card itself. `short` shows the one-line version for new readers;
 * `locked` shows a mystery card.
 */
export function cardNode(plane, { short = false, locked = false } = {}) {
  const number = `Plane file ${PLANES.indexOf(plane) + 1} of ${PLANES.length}`;
  if (locked) {
    return h('article', { class: 'plane-card locked' },
      h('div', { class: 'plane-art', html: sketch(plane) }),
      h('div', { class: 'plane-text' },
        h('span', { class: 'eyebrow' }, number),
        h('h2', null, 'Mystery plane'),
        h('p', null, `Win “${whereToWin(plane.id)}” to collect it.`)));
  }
  return h('article', { class: short ? 'plane-card short' : 'plane-card' },
    h('div', { class: 'plane-art', html: sketch(plane) }),
    h('div', { class: 'plane-text' },
      h('span', { class: 'eyebrow' }, number),
      h('h2', null, plane.name),
      h('p', { class: 'plane-tag' }, plane.tag),
      h('p', { class: 'plane-story' }, short ? plane.short : plane.story),
      short ? null : h('p', { class: 'plane-fact' }, h('span', null, `${plane.fact[0]}: `), h('strong', null, plane.fact[1]))));
}
