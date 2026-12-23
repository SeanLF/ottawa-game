import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import { layoutOf } from '../site/js/core/facade.js';
import { MOST_SHOPS, makeNames, namesFor, northOfRiver, roomsOf } from '../site/js/core/names.js';

const read = (path) => JSON.parse(readFileSync(new URL(`../site/plan/${path}.json`, import.meta.url)));
const fabrics = read('fabrics');
const trades = read('trades');
const places = [
  ['Bayview', -2490, 1990],
  ['Vanier', 2700, -1100],
  ['Wanaki', 2500, -900],
  ['Hull', -1100, -411],
];
const USES = ['home', 'shop', 'food', 'late', 'workshop', 'shared', 'lobby'];

function town(perCell, given) {
  const spots = [];
  const cells = [];
  for (const column of [12, 13, 14, 15, 16, 17, 18])
    for (const row of [9, 10, 11, 12]) {
      cells.push([column * 64 + row, spots.length, perCell]);
      for (let k = 0; k < perCell; k++)
        spots.push([-15500 + column * 1000 + ((k * 37) % 1000), -11000 + row * 1000 + ((k * 613) % 1000)]);
    }
  const each = (Type, value) => Type.from(spots, (_, i) => value(i));
  return {
    n: spots.length,
    x: each(Float32Array, (i) => spots[i][0]),
    z: each(Float32Array, (i) => spots[i][1]),
    l: each(Float32Array, (i) => 6 + (i % 20)),
    d: each(Float32Array, (i) => 9 + (i % 7)),
    sin: each(Float32Array, () => 0),
    cos: each(Float32Array, () => 1),
    floors: each(Uint8Array, (i) => 1 + (i % 5)),
    fabric: each(Uint8Array, (i) => i % fabrics.length),
    use: each(Uint8Array, (i) => USES.indexOf(given ? trades[i % trades.length].use : USES[i % USES.length])),
    front: each(Uint8Array, (i) => [0, 16, 32, 48][i % 4]),
    seed: each(Uint8Array, (i) => i % 251),
    block: each(Uint16Array, () => 0),
    cells,
    origin: [-15500, -11000],
    ...(given ? { trade: each(Uint8Array, (i) => (i % trades.length) + 1) } : {}),
  };
}

const crowded = town(1500, false);
const names = makeNames({ lots: crowded, fabrics, trades, places });
const signed = Array.from({ length: crowded.n }, (_, i) => names.at(i));

describe('names of businesses', () => {
  it('no two shops within 600 m share a name', () => {
    const where = new Map();
    for (const [i, rooms] of signed.entries())
      for (const { name, trade } of rooms) {
        if (trades[trade].id === 'empty') continue;
        for (const j of where.get(name) ?? [])
          expect(Math.hypot(crowded.x[i] - crowded.x[j], crowded.z[i] - crowded.z[j]), name).toBeGreaterThan(600);
        where.set(name, [...(where.get(name) ?? []), i]);
      }
    expect(where.size).toBeGreaterThan(5000);
  });

  it('a pool never deals the same words twice', () => {
    for (const trade of trades) {
      const words = namesFor(trade).flatMap(([en, fr]) => (en === fr ? [en] : [en, fr]));
      expect(new Set(words).size, trade.id).toBe(words.length);
    }
  });

  it('French comes first north of the river and in Vanier, English elsewhere', () => {
    expect([northOfRiver(-1100, -411), northOfRiver(0, 0), northOfRiver(1250, -1800)]).toEqual([true, false, false]);
    for (const [i, rooms] of signed.entries()) {
      const vanier = Math.hypot(crowded.x[i] - 2700, crowded.z[i] + 1100) < 850;
      for (const { french, name, trade } of rooms) {
        expect(french).toBe(vanier || northOfRiver(crowded.x[i], crowded.z[i]));
        if (trades[trade].id === 'empty') expect(name).toBe(french ? 'À louer' : 'For rent');
      }
    }
  });

  it('a stop gives its name to at most one shop of a trade, and Indigenous street names to none', () => {
    const all = signed.flat().map(({ name }) => name);
    const stopped = all.filter((name) => /Stop|l’arrêt/.test(name));
    expect(stopped.length).toBeGreaterThan(3);
    expect(new Set(stopped).size).toBe(stopped.length);
    expect(all.filter((name) => name.includes('Wanaki'))).toEqual([]);
  });

  it('a house uses the trade the plan gives it and never repeats a trade inside', () => {
    const lots = town(150, true);
    const planned = makeNames({ lots, fabrics, trades, places });
    let checked = 0;
    for (let i = 0; i < lots.n; i++) {
      const rooms = planned.at(i);
      const b = layoutOf(lots, i, fabrics);
      expect(rooms.length).toBe(roomsOf(b));
      if (!rooms.length) continue;
      expect(rooms.length).toBeLessThanOrEqual(MOST_SHOPS);
      expect(rooms[0].trade).toBe(lots.trade[i] - 1);
      expect(new Set(rooms.map(({ trade }) => trade)).size).toBe(rooms.length);
      checked++;
    }
    expect(checked).toBeGreaterThan(1000);
  });
});
