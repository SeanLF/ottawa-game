import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import { fasciasOf, layoutOf, openings, pointOn, shopsOf, signature, USES, unitsOf } from '../site/js/core/facade.js';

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
    sin: make((i) => Math.sin(i)),
    cos: make((i) => Math.cos(i)),
    seed: make((i) => (i * 37) % 256),
    fabric: make(() => f),
    floors: make((i) => low + (i % (high - low + 1))),
    use: make((i) => i % USES.length),
    front: make((i) => (i % 5 ? 0 : [16, 32, 64, 112, 48, 80][(i / 5) % 6])),
  };
}

const cases = fabrics.map(({ id }, f) => ({ id, lots: street(f) }));
const layouts = (lots) => lots.x.map((_, i) => layoutOf(lots, i, fabrics));
const planned = cases.flatMap(({ lots }) => layouts({ ...lots, trade: lots.use }));
const all = [...cases.flatMap(({ lots }) => layouts(lots)), ...planned];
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

  it('units share out every front, each door inside its own unit', () => {
    for (const b of all)
      for (const [s, side] of b.sides.entries()) {
        if (side.face !== 'front') continue;
        const units = unitsOf(b, s).toSorted((p, q) => p.from - q.from);
        expect(units[0].from).toBeCloseTo(side.margin);
        expect(units.at(-1).to).toBeCloseTo(side.width - side.margin);
        for (const [i, { from, to, door }] of units.entries()) {
          if (i) expect(from).toBeCloseTo(units[i - 1].to);
          if (door >= 0) expect([door - b.door.width / 2 >= from, door + b.door.width / 2 <= to]).toEqual([true, true]);
        }
      }
  });

  it('two fronts that meet at a corner belong to the same shop there', () => {
    let corners = 0;
    for (const b of all)
      for (const [s, next] of [
        [0, 3],
        [3, 2],
        [2, 1],
        [1, 0],
      ]) {
        if (b.sides[s].face !== 'front' || b.sides[next].face !== 'front') continue;
        const rightmost = unitsOf(b, s).toSorted((p, q) => q.to - p.to)[0];
        const leftmost = unitsOf(b, next).toSorted((p, q) => p.from - q.from)[0];
        expect(rightmost.shop, `${b.use} side ${s} to ${next}`).toBe(leftmost.shop);
        corners++;
      }
    expect(corners).toBeGreaterThan(1000);
  });

  it('no shop is under 35 m² or deeper than 14 m, and only a one-shop-deep house is shallower than 8 m', () => {
    for (const b of all)
      for (const shop of shopsOf(b)) {
        expect(shop.area).toBeGreaterThanOrEqual(35);
        expect(shop.depth).toBeLessThanOrEqual(14);
        if (b.plan.rows > 1) expect(shop.depth).toBeGreaterThanOrEqual(8);
      }
  });

  it('every shop has one main door and every house has a way up', () => {
    for (const b of all) {
      const doors = b.sides.flatMap((_, s) => openings(b, s).filter(({ kind }) => kind === 'door'));
      if (['home', 'shop', 'food', 'late'].includes(b.use))
        expect(doors.filter(({ shop }) => shop === undefined).length + (b.floors === 1 ? 1 : 0)).toBeGreaterThan(0);
      for (const { shop } of shopsOf(b)) expect(doors.filter((d) => d.shop === shop).length, b.use).toBe(1);
    }
  });

  it('each fascia hangs on its own shop, and a point on a wall sits on that wall', () => {
    for (const { lots } of cases)
      for (const [i, b] of layouts(lots).entries())
        for (const { side, u, width, rank, y, height } of fasciasOf(b)) {
          expect(b.sides[side].face).toBe('front');
          expect(rank).toBeLessThan(Math.max(1, shopsOf(b).length));
          expect([u - width / 2 >= 0, u + width / 2 <= b.sides[side].width]).toEqual([true, true]);
          expect(y + height).toBeLessThan(b.ground);
          const p = pointOn(lots, i, b, side, u, 0.1);
          const [dx, dz] = [p.x - lots.x[i], p.z - lots.z[i]];
          expect(dx * p.nx + dz * p.nz).toBeCloseTo(b.sides[(side + 1) % 4].width / 2 + 0.1, 3);
        }
  });

  it('a planned house has one shop, never cut by the door to the flats when a room beside it has one', () => {
    let beside = 0;
    for (const b of planned) {
      const shops = shopsOf(b);
      expect(shops.length).toBeLessThanOrEqual(1);
      if (!shops.length || b.plan.front === 1) continue;
      expect(b.plan.flats).toBeNull();
      beside++;
    }
    expect(beside).toBeGreaterThan(50);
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
