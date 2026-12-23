import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import { layoutOf, openings, signature, USES, unitsOf } from '../site/js/core/facade.js';

const fabrics = JSON.parse(readFileSync(new URL('../site/plan/fabrics.json', import.meta.url), 'utf8'));
const LOTS = 200;

function street(f) {
  const [low, high] = fabrics[f].floors;
  const make = (value) => Array.from({ length: LOTS }, (_, i) => value(i));
  return {
    x: make((i) => (i % 20) * 11.5),
    z: make((i) => Math.floor(i / 20) * 40.5),
    l: make((i) => 5 + ((i * 7) % 27) / 2),
    d: make((i) => 7 + ((i * 5) % 13)),
    seed: make((i) => (i * 37) % 256),
    fabric: make(() => f),
    floors: make((i) => low + (i % (high - low + 1))),
    use: make((i) => i % USES.length),
    front: make((i) => (i % 5 ? 0 : [16, 32, 64, 112][(i / 5) % 4])),
  };
}

const cases = fabrics.map(({ id }, f) => ({ id, lots: street(f) }));
const layouts = (lots) => lots.x.map((_, i) => layoutOf(lots, i, fabrics));
const clear = (a, b) =>
  Math.abs(a.u - b.u) >= (a.width + b.width) / 2 - 1e-6 || a.y + a.height <= b.y + 1e-6 || b.y + b.height <= a.y + 1e-6;

describe('building layout', () => {
  it.each(cases)('$id: at least 190 of 200 neighbours look different', ({ lots }) => {
    expect(new Set(layouts(lots).map(signature)).size).toBeGreaterThanOrEqual(190);
  });

  it.each(cases)('$id: the same lot is the same building on every visit', ({ lots }) => {
    expect(layouts(lots)).toEqual(layouts(lots));
  });

  it.each(cases)('$id: every opening fits its wall and overlaps no other', ({ lots }) => {
    const faults = [];
    for (const [i, b] of layouts(lots).entries())
      for (const [s, side] of b.sides.entries()) {
        const holes = openings(b, s);
        for (const [k, o] of holes.entries()) {
          const top = b.eaves + (o.kind === 'attic' ? b.roof.rise : 0);
          const fits =
            Math.min(o.width, o.height) > 0.2 &&
            o.u - o.width / 2 >= -1e-6 &&
            o.u + o.width / 2 <= side.width + 1e-6 &&
            o.y >= 0 &&
            o.y + o.height <= top;
          const inShop = (p) => o.kind === 'door' && p.kind === 'shopfront';
          const hit = holes.slice(0, k).find((p) => !inShop(p) && !clear(o, p));
          if (!fits || hit) faults.push({ lot: i, use: b.use, side: s, opening: o, hit });
        }
      }
    expect(faults).toEqual([]);
  });

  it.each(cases)('$id: a party wall has no openings and a front has a way in', ({ lots }) => {
    for (const b of layouts(lots)) {
      for (const [s, side] of b.sides.entries()) if (side.face === 'party') expect(openings(b, s)).toEqual([]);
      const ways = openings(b, 0).filter(({ kind }) => ['door', 'gate', 'portal'].includes(kind));
      expect(ways.length > 0, b.use).toBe(b.use !== 'blank');
    }
  });

  it('units share out the whole front, each with its own door inside', () => {
    for (const { lots } of cases)
      for (const b of layouts(lots)) {
        const [front] = b.sides;
        const units = unitsOf(front);
        expect(units[0].from).toBeCloseTo(front.margin);
        expect(units.at(-1).to).toBeCloseTo(front.width - front.margin);
        for (const { from, to, door } of units)
          if (door >= 0) expect([door - b.door.width / 2 >= from, door + b.door.width / 2 <= to]).toEqual([true, true]);
      }
  });

  it('every bent-timber fabric puts at least one rib group on its front', () => {
    for (const [f, { frame }] of fabrics.entries())
      if (frame)
        for (const b of layouts(cases[f].lots)) {
          expect(b.ribs.kind).toBe(frame.ribs);
          expect(b.ribs.bays).toBeGreaterThanOrEqual(1);
          expect(b.ribs.bays).toBeLessThanOrEqual(b.sides[0].bays);
        }
  });
});
