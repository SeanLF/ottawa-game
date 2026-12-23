import { readFileSync } from 'node:fs';
import { expect, test } from 'vitest';
import { freeOf, placesOf, ridersOf } from '../site/js/core/riders.js';

const { tram } = JSON.parse(readFileSync(new URL('../site/models/vehicles.json', import.meta.url), 'utf8'));
const places = placesOf(tram);

test('nobody shares a place, and there is always one left for you', () => {
  for (let seed = 0; seed < 600; seed++) {
    const riders = ridersOf(places, seed);
    const free = freeOf(places, riders);
    expect(new Set(riders.map(({ i, at }) => `${i} ${at}`)).size).toBe(riders.length);
    expect(free.filter((f) => riders.some((r) => r.i === f.i && r.at === f.at))).toEqual([]);
    for (const how of ['sit', 'hold']) expect(free.some((f) => f.how === how)).toBe(true);
  }
});

test('each tram has a driver at both ends and keeps its people', () => {
  expect(ridersOf(places, 7)).toEqual(ridersOf(places, 7));
  expect(ridersOf(places, 7).filter(({ how }) => how === 'drive')).toHaveLength(2);
});
