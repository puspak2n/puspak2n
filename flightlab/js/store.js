// Progress lives on this device only: nothing is sent anywhere.

const KEY = 'flightlab-save-1';

const blank = () => ({ v: 1, pilot: {}, cadet: {}, unlockAll: false, sound: true, look: { color: 'white', style: 'dart', paper: 'plain' } });

function clean(data) {
  if (!data || typeof data !== 'object' || data.v !== 1) return blank();
  return {
    v: 1,
    pilot: data.pilot && typeof data.pilot === 'object' ? data.pilot : {},
    cadet: data.cadet && typeof data.cadet === 'object' ? data.cadet : {},
    unlockAll: !!data.unlockAll,
    sound: data.sound !== false,
    look: data.look && typeof data.look === 'object'
      ? { color: String(data.look.color || 'white'), style: String(data.look.style || 'dart'), paper: String(data.look.paper || 'plain') }
      : { color: 'white', style: 'dart', paper: 'plain' },
  };
}

export function load(fallback) {
  try {
    const text = window.localStorage.getItem(KEY);
    if (text) return clean(JSON.parse(text));
  } catch { /* storage is off or the save is damaged: start fresh */ }
  return clean(fallback);
}

export function persist(data) {
  try { window.localStorage.setItem(KEY, JSON.stringify(data)); } catch { /* play on without saving */ }
}

export function wipe() {
  try { window.localStorage.removeItem(KEY); } catch { /* nothing to remove */ }
  return blank();
}

/** Stars for one pilot mission as three true/false flags. */
export function starsOf(save, id) {
  const m = save.pilot[id] || {};
  const bonus = m.bonus || [];
  return [!!m.done, !!bonus[0], !!bonus[1]];
}
