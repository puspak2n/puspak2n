// Plane files: every mission has one, and the worked-out numbers are right.
import test from 'node:test';
import assert from 'node:assert/strict';
import { PLANES, FACTS, planeById, feetInches, sketch } from '../js/planes.js';
import { WORLDS } from '../js/missions.js';
import { CADET } from '../js/cadet.js';

test('every Pilot and Cadet mission is paired with a known plane', () => {
  for (const m of [...WORLDS.flatMap((w) => w.missions || []), ...CADET]) {
    assert.ok(planeById(m.plane), `${m.id} has no plane file`);
  }
});

test('every plane file can be collected from some mission', () => {
  const used = new Set([...WORLDS.flatMap((w) => w.missions || []), ...CADET].map((m) => m.plane));
  for (const plane of PLANES) assert.ok(used.has(plane.id), `${plane.id} is never shown`);
});

test('each file has a story a child can read in one go, and a sketch', () => {
  for (const plane of PLANES) {
    assert.ok(plane.story.length > 80 && plane.story.length < 420, `${plane.id}: ${plane.story.length} characters`);
    assert.ok(plane.short.length < 80, plane.id);
    assert.match(sketch(plane), /<svg[^>]*>.*plane-shape.*<\/svg>/s);
  }
});

test('feet and inches', () => {
  assert.equal(feetInches(234), '19 feet 6 inches');
  assert.equal(feetInches(120), '10 feet');
});

test('the worked-out facts match the records they come from', () => {
  // Suzanne beat 207 ft 4 in by 19 ft 6 in.
  assert.equal(feetInches(FACTS.suzanne - FACTS.beforeSuzanne), '19 feet 6 inches');
  assert.equal(planeById('suzanne').fact[1], '19 feet 6 inches');
  // 289 ft 9 in in about 6 seconds is about 48 ft every second.
  assert.equal(planeById('record2022').fact[1], 'about 48 feet every second');
  assert.equal(planeById('record2022').tag, '289 feet 9 inches');
  // Toda's 2009 flight beat Blackburn's 1998 record by 0.3 seconds.
  assert.equal(Math.round((FACTS.toda2009 - FACTS.blackburn1998) * 10) / 10, 0.3);
});

test('wind never exceeds what a paper plane can fly in (7, a limit set by one of the pilots)', () => {
  for (const m of WORLDS.flatMap((w) => w.missions || [])) assert.ok(Math.abs(m.wind || 0) <= 7, `${m.id} wind ${m.wind}`);
});
