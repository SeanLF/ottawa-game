import { gzipSync } from 'node:zlib';
import { describe, expect, it } from 'vitest';
import { broken, LEDGES, ledgeOver, steeper } from '../site/js/core/cliffs.js';
import { currentOf } from '../site/js/core/current.js';
import { FALLS, shapeFall } from '../site/js/core/falls.js';
import { makeLand } from '../site/js/core/land.js';
import {
  chamberWater,
  coping,
  gateAt,
  inLocks,
  LOCKS,
  lockGround,
  lockPools,
  lockWater,
  towpath,
} from '../site/js/core/locks.js';
import { carve, makeRiver } from '../site/js/core/river.js';
import { reachBanks } from '../site/js/core/spans.js';
import { above, trim } from '../site/js/core/trim.js';
import { decodeValley, valleyOf } from '../site/js/core/valley.js';

const SIDE = 4;
const STEP = 5;
const NAMES = ['none', 'cliff', 'quay', 'beach', 'meadow', 'forest'];
const range = (n) => Array.from({ length: n }, (_, i) => i);
const pack = (bytes) => gzipSync(bytes).toString('base64');

function field({ origin = [0, 0], side = SIDE, tiles, height, kind = () => 0 }) {
  const row = side + 1;
  const points = tiles.flatMap(([column, line]) =>
    range(row * row).map((k) => [
      origin[0] + (column * side + (k % row)) * STEP,
      origin[1] + (line * side + Math.floor(k / row)) * STEP,
    ]),
  );
  return {
    ...{ origin, side, step: STEP, names: NAMES },
    tiles: Uint16Array.from(tiles.flat()),
    heights: Float32Array.from(points, ([x, z]) => height(x, z)),
    kinds: Uint8Array.from(points, ([x, z]) => kind(x, z)),
  };
}

function encode({ origin, step, side, names, tiles, heights, kinds }) {
  const cm = Array.from(heights, (h) => Math.round(h * 100));
  const steps = cm.map((h, i) => (h - (i ? cm[i - 1] : 0)) & 65535);
  return {
    ...{ origin, step, side, names, n: tiles.length / 2 },
    tiles: pack(Buffer.from(tiles.buffer)),
    heights: pack(Buffer.from([...steps.map((s) => s & 255), ...steps.map((s) => s >> 8)])),
    kinds: pack(Buffer.from(kinds)),
  };
}

const hilly = {
  origin: [-20, 40],
  tiles: [
    [0, 0],
    [1, 0],
  ],
  height: (x, z) => -Math.round(((x + 21) * 13 + z * 7) % 2850) / 100,
  kind: (x) => (x < 0 ? 1 : 5),
};

describe('valley file', () => {
  it('gives back every height and kind that went in', async () => {
    const made = field(hilly);
    const valley = await decodeValley(encode(made));
    expect(Array.from(valley.heights, (h) => Math.round(h * 100))).toEqual(
      Array.from(made.heights, (h) => Math.round(h * 100)),
    );
    expect([valley.kindAt(-15, 45), valley.kindAt(15, 45)]).toEqual(['cliff', 'forest']);
  });

  it('has no step where two tiles meet and is flat street outside them', async () => {
    const valley = await decodeValley(encode(field(hilly)));
    for (const z of [41, 47.5, 52, 59])
      expect(Math.abs(valley.heightAt(-1e-4, z) - valley.heightAt(1e-4, z))).toBeLessThan(0.01);
    expect([valley.heightAt(-21, 45), valley.heightAt(500, 45), valley.heightAt(0, 90)]).toEqual([0, 0, 0]);
  });
});

describe('lawns at the rim', () => {
  const valley = valleyOf(
    field({
      tiles: [
        [0, 0],
        [1, 0],
        [0, 1],
        [1, 1],
      ],
      height: (x) => (x > 20 ? -4 : 0),
    }),
  );
  const area = (ring) =>
    Math.abs(
      range(ring.length / 2).reduce((sum, i) => {
        const [a, b] = [i * 2, ((i + 1) * 2) % ring.length];
        return sum + ring[a] * ring[b + 1] - ring[b] * ring[a + 1];
      }, 0) / 2,
    );

  it('are cut where the ground begins to fall', () => {
    const pieces = trim(valley, [[3, 3, 38, 3, 38, 33, 3, 33]]);
    expect(pieces.reduce((sum, [ring]) => sum + area(ring), 0)).toBeCloseTo(17 * 30, 6);
  });

  it('keep their holes', () => {
    const pieces = trim(valley, [
      [3, 3, 38, 3, 38, 33, 3, 33],
      [8, 8, 8, 18, 18, 18, 18, 8],
    ]);
    const solid = pieces.reduce(
      (sum, [ring, ...holes]) => sum + area(ring) - holes.reduce((s, h) => s + area(h), 0),
      0,
    );
    expect(solid).toBeCloseTo(17 * 30 - 100, 6);
  });

  it('stay one piece on flat streets', () => {
    const lawn = [[2, 2, 14, 2, 14, 14, 2, 14]];
    expect(trim(valley, lawn)).toEqual([lawn]);
  });

  it('streams end where the ground begins to fall', () => {
    expect(above(valley, [5, 5, 10, 5, 15, 5, 30, 5, 35, 5])).toEqual([[5, 5, 10, 5, 15, 5]]);
    expect(above(valley, [5, 5, 30, 5, 10, 9, 5, 9])).toEqual([[10, 9, 5, 9]]);
    expect(above(valley, [30, 5, 35, 5])).toEqual([]);
  });
});

describe('footbridges', () => {
  const river = { heightAt: (x) => (x > 20 && x < 80 ? -14 : 0) };

  it('are carried on until both ends stand on the street', () => {
    const [x0, z0, x1, z1, kind] = reachBanks(river, [35, 4, 65, 4, 2]);
    expect([x0 <= 20, x1 >= 80, z0, z1, kind]).toEqual([true, true, 4, 4, 2]);
    expect([x0 > 14, x1 < 86]).toEqual([true, true]);
  });

  it('stay as they are where the ground is level', () => {
    expect(reachBanks(river, [2, 4, 12, 4, 0])).toEqual([2, 4, 12, 4, 0]);
  });

  it('are left out when no bank is near', () => {
    expect(reachBanks({ heightAt: () => -14 }, [35, 4, 65, 4, 2])).toBeNull();
  });
});

describe('cliff', () => {
  it('stacks its beds without a gap', () => {
    for (const [i, bed] of LEDGES.entries()) {
      expect(bed.edge).toBeGreaterThan(bed.low);
      expect(bed.edge).toBeLessThan(bed.top);
      if (i) expect(bed.low).toBe(LEDGES[i - 1].top);
    }
  });

  it('climbs from foot to rim and moves neither', () => {
    const steps = range(221).map((i) => -22 + i / 10);
    const all = steps.map(steeper);
    expect([steeper(-24), steeper(0)]).toEqual([-24, 0]);
    for (const [i, h] of all.entries()) if (i) expect(h).toBeGreaterThanOrEqual(all[i - 1]);
    for (const h of [-24, -22, 0]) expect(broken(-300, 50, h)).toBeCloseTo(h, 6);
    for (const h of steps) expect(ledgeOver(h)).toBeGreaterThanOrEqual(ledgeOver(h - 0.1) - 0.1);
  });
});

describe('locks', () => {
  const chambers = range(LOCKS.count);

  it('step down from the canal to the river, water always below the coping', () => {
    for (const k of chambers) {
      expect(chamberWater(k)).toBeLessThan(coping(k) - 0.4);
      expect(chamberWater(k)).toBeLessThan(chamberWater(k - 1));
      expect(chamberWater(k)).toBeGreaterThanOrEqual(chamberWater(LOCKS.count));
    }
    expect(chamberWater(-1)).toBe(-1.2);
    expect(chamberWater(LOCKS.count)).toBe(-24);
  });

  it('hold water above their floor, and none on the towpath', () => {
    for (const k of range(LOCKS.count + 1)) {
      const t = gateAt(k) + 12;
      expect(lockWater(...inLocks(t, 0))).toBeGreaterThan(lockGround(t, 0, -5));
      expect(lockWater(...inLocks(t, 8))).toBeUndefined();
    }
    expect(lockPools()).toHaveLength(LOCKS.count + 2);
  });

  it('have stairs that reach the ledge by the river in steps a person can climb', () => {
    const line = range(330).map(towpath);
    expect(line[0]).toBeGreaterThan(-1);
    expect(line.at(-1)).toBeCloseTo(-22.2, 6);
    for (const [i, y] of line.entries()) {
      if (!i) continue;
      expect(y).toBeLessThanOrEqual(line[i - 1]);
      expect(line[i - 1] - y).toBeLessThan(0.6);
    }
  });

  it('run into the natural bank on both sides', () => {
    for (const t of [30, 120, 200, 300]) expect(lockGround(t, 26, -3)).toBeCloseTo(-3, 6);
  });
});

describe('river', () => {
  const south = [-700, 200, -300, 200, -300, 900, -700, 900];
  const river = makeRiver({ water: [[south]], levels: [-24] });
  const bed = valleyOf(
    field({
      ...{ origin: [-2000, 200], side: 32 },
      tiles: range(9).flatMap((i) => range(4).map((j) => [i, j])),
      height: (x) => (x > -700 && x < -300 ? -28.5 : -10),
    }),
  );
  const land = makeLand(valleyOf({ ...bed, heights: carve(bed, river) }), river);

  it('covers its bed everywhere, falls included', () => {
    const faults = [];
    let wet = 0;
    for (let x = -1950; x < -560; x += 7)
      for (let z = 205; z < 830; z += 7) {
        const top = land.waterAt(x, z);
        if (top === undefined) continue;
        wet++;
        if (top <= land.bedAt(x, z)) faults.push([x, z]);
      }
    expect(wet).toBeGreaterThan(1000);
    expect(faults).toEqual([]);
  });

  it.each(FALLS.map((fall) => [fall.top, fall.foot, fall]))(
    'falls from %d to %d and never rises',
    (top, foot, fall) => {
      for (const bend of shapeFall(fall).bends) {
        expect(bend[0].y).toBeCloseTo(top, 0);
        expect(bend.at(-1).y).toBeCloseTo(foot, 0);
        for (const [i, { y }] of bend.entries()) if (i) expect(y).toBeLessThanOrEqual(bend[i - 1].y + 1e-6);
      }
    },
  );

  it('flows away from the falls and stays between its banks', () => {
    const channel = [-500, -1900, -300, -1900, -300, 900, -500, 900];
    const lip = range(11).map((i) => ({ x: -500 + i * 20, z: 880, nx: 0, nz: -1, s: i * 20 }));
    const drop = lip.map(() => [
      { d: 0, y: -17 },
      { d: 10, y: -24 },
    ]);
    const straight = {
      sheets: [{ level: -24, rings: [channel], box: [-500, -1900, -300, 900] }],
      falls: [{ lip, bends: drop }],
    };
    const { points } = currentOf(straight);
    const at = (x, z) => points.find((p) => p.x === x && p.z === z);
    for (let z = -1500; z < 700; z += 100) {
      expect(at(-400, z).along).toBeGreaterThan(at(-400, z + 100).along);
      expect(at(-340, z).across - at(-460, z).across).toBeCloseTo(120, -1);
    }
  });
});
