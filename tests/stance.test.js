import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import { Actor } from '../site/js/core/actor.js';
import { openPeople, poseTable } from '../site/js/core/people.js';
import { FROM_BACK, FROM_FRONT, keyAt, LEAP, stance } from '../site/js/core/stance.js';
import { dress } from '../site/js/core/wardrobe.js';
import { bodyOf } from '../site/js/render/limp.js';

const file = readFileSync(new URL('../site/models/people.bin', import.meta.url));
const { data, cast } = poseTable(openPeople(file.buffer.slice(file.byteOffset, file.byteOffset + file.length)));
const actor = new Actor(cast, dress(cast, 5, { who: 'adult' })).stand(0, 0, 0, 0);
const { bind } = bodyOf(cast[actor.look.who], data, actor);
const at = { x: 3, y: 0.3, z: -2, yaw: 0.8 };
const point = (p, i) => [p[i * 3], p[i * 3 + 1], p[i * 3 + 2]];
const long = (p, a, b) => Math.hypot(...point(p, a).map((v, k) => v - point(p, b)[k]));
const BONES = [
  [0, 11],
  [11, 13],
  [5, 7],
  [7, 9],
  [2, 3],
  [3, 4],
];

describe.each([
  ['getting up from the front', FROM_FRONT],
  ['getting up from the back', FROM_BACK],
  ['jumping from a stand', LEAP.still],
  ['jumping from a run', LEAP.run],
])('%s', (_, keys) => {
  const film = Array.from({ length: 41 }, (_, i) => stance(bind, keyAt(keys, i / 40), at));

  it('keeps every bone its length and the feet on or above the ground', () => {
    for (const p of film) {
      for (const [a, b] of BONES) expect(long(p, a, b) / long(bind, a, b)).toBeCloseTo(1, 2);
      for (const i of [13, 14, 15, 16]) expect(point(p, i)[1]).toBeGreaterThan(0.3);
    }
  });

  it('never jerks', () => {
    for (let f = 1; f < film.length; f++)
      for (let i = 0; i < 17; i++) {
        const [a, b] = [point(film[f - 1], i), point(film[f], i)];
        expect(Math.hypot(...a.map((v, k) => v - b[k]))).toBeLessThan(0.16);
      }
  });
});

it('ends a fall standing up, whichever way you lay', () => {
  for (const keys of [FROM_FRONT, FROM_BACK]) {
    const [down, up] = [0, 1].map((t) => stance(bind, keyAt(keys, t), at));
    expect(point(down, 4)[1] - 0.3).toBeLessThan(0.45);
    expect(point(up, 4)[1] - 0.3).toBeGreaterThan(point(bind, 4)[1] * 0.93);
  }
});
