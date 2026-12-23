import { describe, expect, it } from 'vitest';
import { rng } from '../site/js/core/geom.js';
import { box, gap, makeSpace, round } from '../site/js/core/space.js';

describe('what is occupied', () => {
  it('says whether a person fits, beside a tree and beside a turned house', () => {
    const space = makeSpace();
    space.add(round(3, 0, 0.3, 5));
    space.add(box(20, 0, Math.PI / 4, 10, 4, 9));
    expect(space.occupied(3.5, 0, 0.3)).toBe(true);
    expect(space.occupied(3.7, 0, 0.3)).toBe(false);
    expect(space.occupied(20 + 3, -3, 0.3)).toBe(true);
    expect(space.occupied(20 + 3, 3, 0.3)).toBe(false);
  });

  it('lets you walk under an umbrella and not through the table below it', () => {
    const space = makeSpace();
    space.claim([box(0, 0, 0, 2.4, 0.8, 1), round(0, 0, 1.45, 2.8, 2.15)]);
    expect(space.occupied(0, 1.2, 0.3)).toBe(false);
    expect(space.occupied(0, 0.5, 0.3)).toBe(true);
  });

  it('knows how high a wall stands when the ground lies 24 m lower', () => {
    const space = makeSpace(8, () => -24);
    space.add(box(0, 10, 0, 6, 1, 3));
    expect(space.cast(0, -22.5, 0, 0, 0, 1, 20, 0.2).wall).toBeLessThan(10);
    expect(space.cast(0, 1.5, 0, 0, 0, 1, 20, 0.2).wall).toBe(20);
    expect(space.occupied(0, 10, 0.3)).toBe(true);
  });

  it('never lets two placed things overlap, whatever their shape and turn', () => {
    const space = makeSpace();
    const R = rng(11);
    const taken = [];
    for (let i = 0; i < 900; i++) {
      const [x, z, yaw] = [R() * 60, R() * 60, R() * 6.28];
      const kind = R();
      const thing =
        kind < 0.4 ? round(x, z, 0.3 + R(), 3) : box(x, z, yaw, 0.6 + R() * 5, 0.5 + R() * 2, kind < 0.8 ? 1 : 3);
      if (space.claim([thing], 0.1)) taken.push(thing);
    }
    expect(taken.length).toBeGreaterThan(100);
    const inside = (t, x, z) => gap(t, x, z) < 0;
    let both = 0;
    for (let x = 0; x < 60; x += 0.12)
      for (let z = 0; z < 60; z += 0.12) if (taken.filter((t) => inside(t, x, z)).length > 1) both++;
    expect(both).toBe(0);
  });
});
