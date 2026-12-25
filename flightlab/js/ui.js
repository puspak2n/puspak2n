// Small DOM helpers and the icon set.

/** h('div', { class: 'x', onclick: fn }, child, 'text') */
export function h(tag, attrs, ...children) {
  const node = document.createElement(tag);
  for (const [key, value] of Object.entries(attrs || {})) {
    if (value === false || value === null || value === undefined) continue;
    if (key.startsWith('on')) node.addEventListener(key.slice(2), value);
    else if (key === 'html') node.innerHTML = value;
    else node.setAttribute(key, value === true ? '' : value);
  }
  for (const child of children.flat()) {
    if (child === null || child === undefined || child === false) continue;
    node.append(child.nodeType ? child : document.createTextNode(String(child)));
  }
  return node;
}

const svg = (body, size = 20, box = 24) =>
  `<svg width="${size}" height="${size}" viewBox="0 0 ${box} ${box}" aria-hidden="true" focusable="false">${body}</svg>`;

export const icons = {
  star: (size = 20) => svg('<path d="M12 2.6l2.9 6 6.5.9-4.7 4.6 1.1 6.5L12 17.5l-5.8 3.1 1.1-6.5L2.6 9.5l6.5-.9z" fill="currentColor" stroke="currentColor" stroke-width="1.6" stroke-linejoin="round"/>', size),
  plane: (size = 20) => svg('<path d="M2.5 11.2L21.5 3l-5.2 18-4.1-7.3z" fill="currentColor"/><path d="M21.5 3L9.3 12.4l.4 6 2.5-4.7" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linejoin="round"/>', size),
  back: (size = 20) => svg('<path d="M14.5 5l-7 7 7 7" fill="none" stroke="currentColor" stroke-width="2.6" stroke-linecap="round" stroke-linejoin="round"/>', size),
  next: (size = 20) => svg('<path d="M9.5 5l7 7-7 7" fill="none" stroke="currentColor" stroke-width="2.6" stroke-linecap="round" stroke-linejoin="round"/>', size),
  sound: (size = 22) => svg('<path d="M4 9.5h3.5L12 5.5v13l-4.5-4H4z" fill="currentColor"/><path d="M15.5 8.5a5 5 0 010 7M18 6a8.5 8.5 0 010 12" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round"/>', size),
  lock: (size = 18) => svg('<rect x="5" y="10.5" width="14" height="10" rx="2" fill="currentColor"/><path d="M8 10.5V8a4 4 0 018 0v2.5" fill="none" stroke="currentColor" stroke-width="2.2"/>', size),
  check: (size = 18) => svg('<path d="M4.5 12.5l5 5 10-11" fill="none" stroke="currentColor" stroke-width="3" stroke-linecap="round" stroke-linejoin="round"/>', size),
  bulb: (size = 18) => svg('<path d="M12 3a6.5 6.5 0 00-3.6 11.9c.6.5 1 1.2 1.1 2.1h5c.1-.9.5-1.6 1.1-2.1A6.5 6.5 0 0012 3z" fill="currentColor"/><path d="M9.8 20h4.4" stroke="currentColor" stroke-width="2" stroke-linecap="round"/>', size),
  redo: (size = 18) => svg('<path d="M5 12a7 7 0 107-7H7" fill="none" stroke="currentColor" stroke-width="2.3" stroke-linecap="round"/><path d="M10 2L6.5 5 10 8" fill="none" stroke="currentColor" stroke-width="2.3" stroke-linecap="round" stroke-linejoin="round"/>', size),
  minus: (size = 26) => svg('<path d="M5 12h14" stroke="currentColor" stroke-width="3.4" stroke-linecap="round"/>', size),
  plus: (size = 26) => svg('<path d="M5 12h14M12 5v14" stroke="currentColor" stroke-width="3.4" stroke-linecap="round"/>', size),
};

/** A row of stars; the first `earned` are filled. */
export function starRow(flags, size = 20) {
  return h('span', { class: 'stars', role: 'img', 'aria-label': `${flags.filter(Boolean).length} of ${flags.length} stars` },
    flags.map((on) => h('span', { class: on ? 'star on' : 'star', html: icons.star(size) })));
}

export function debounce(fn, ms) {
  let timer = 0;
  return (...args) => { clearTimeout(timer); timer = setTimeout(() => fn(...args), ms); };
}

/** Read text aloud with the device's own voice. Quietly does nothing if it cannot. */
export function speak(text) {
  try {
    const synth = window.speechSynthesis;
    if (!synth) return;
    synth.cancel();
    const said = new SpeechSynthesisUtterance(text);
    said.rate = 0.85;
    said.lang = 'en-US';
    synth.speak(said);
  } catch { /* no voice on this device */ }
}

export const prefersStill = () =>
  !!(window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches);

/** "1 foot" / "5 feet" */
export const feet = (n) => `${n} ${n === 1 ? 'foot' : 'feet'}`;
