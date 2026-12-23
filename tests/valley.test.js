import { gzipSync } from 'node:zlib';
import { describe, expect, it } from 'vitest';
import { BEDDING, bedAt, steeper } from '../site/js/core/cliffs.js';
import { currentOf } from '../site/js/core/current.js';
import { FALLS, shapeFall } from '../site/js/core/falls.js';
import { footprints } from '../site/js/core/footprints.js';
import { makeLand } from '../site/js/core/land.js';
import { FINER, KEEP, layRock, makeRock, pieceOf } from '../site/js/core/ledges.js';
import {
  alongLocks,
  chamberWater,
  coping,
  gateAt,
  inLocks,
  LOCKS,
  lockGround,
  lockPools,
  lockWater,
  STORE,
  towpath,
} from '../site/js/core/locks.js';
import { carve, makeRiver } from '../site/js/core/river.js';
import { reachBanks } from '../site/js/core/spans.js';
import { above, trim } from '../site/js/core/trim.js';
import { decodeValley, hangs, openRim, valleyOf } from '../site/js/core/valley.js';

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

describe('rim', () => {
  const bank = (rim) =>
    valleyOf(
      field({
        ...{ origin: [0, 0], side: 32 },
        tiles: [[0, 0]],
        height: (x, z) => Math.min(0, (rim - x - z * 0.4) * 0.7),
      }),
    );

  it('lies where the slope would cross the street, not at the nearest grid point', () => {
    for (const rim of [80, 81.3, 83.9]) {
      const valley = bank(rim);
      const open = openRim(valley, valley.heights);
      for (const z of range(15).map((k) => k * 5 + 20)) {
        const x = rim - z * 0.4;
        expect(open.heightAt(x - 0.4, z)).toBeGreaterThan(0);
        expect(open.heightAt(x + 0.4, z)).toBeLessThan(0);
      }
    }
  });

  it('cuts only what hangs over it', () => {
    const valley = bank(80);
    expect(hangs(valley, [[10, 20, 70, 20, 66, 30, 10, 30]])).toBe(false);
    expect(hangs(valley, [[10, 20, 90, 20, 90, 30, 10, 30]])).toBe(true);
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
  const hall = [-340, 60, -310, 60, -310, 78, -340, 78];
  const slope = valleyOf(
    field({
      ...{ origin: [-400, 0], side: 32 },
      tiles: [[0, 0]],
      height: (_, z) => Math.max(-24, Math.min(0, -(z - 40) * 0.9)),
      kind: () => 1,
    }),
  );
  const away = footprints([{ rings: [hall] }], 30);
  const rock = makeRock(slope, { shore: new Float32Array(slope.heights.length).fill(30) }, away);
  const cells = range(32 * 32)
    .map((k) => [0, k % 32, Math.floor(k / 32)])
    .filter(([, i, j]) => rock.near(i, j));
  const { stone, turf } = layRock(slope, rock, cells);
  const points = range(stone.position.length / 3).map((k) => stone.position.slice(k * 3, k * 3 + 3));

  it('stacks its beds without a gap', () => {
    for (const [i, bed] of BEDDING.entries()) {
      expect(bed.top).toBeGreaterThan(bed.low);
      if (i) expect(bed.low).toBe(BEDDING[i - 1].top);
      expect(bedAt(bed.top + 0.01)).toBe(bed.top);
    }
  });

  it('climbs from foot to rim and moves neither', () => {
    const all = range(221).map((i) => steeper(-22 + i / 10));
    expect([steeper(-24), steeper(0)]).toEqual([-24, 0]);
    for (const [i, h] of all.entries()) if (i) expect(h).toBeGreaterThanOrEqual(all[i - 1]);
  });

  it('keeps every stone three metres off a building', () => {
    expect(points.length).toBeGreaterThan(3000);
    expect(points.filter(([x, , z]) => away(x, z) < KEEP)).toEqual([]);
    expect(turf.some(({ corners: [p] }) => away(p.x, p.z) < KEEP)).toBe(true);
  });

  it('leaves no stone open in the air', () => {
    const name = ([x, y, z]) => [x, y, z].map((v) => v.toFixed(3)).join();
    const edges = new Set();
    for (let k = 0; k < points.length; k += 3)
      for (const [a, b] of [
        [0, 1],
        [1, 2],
        [2, 0],
      ])
        edges.add(`${name(points[k + a])} ${name(points[k + b])}`);
    const open = [...edges].filter((edge) => {
      const [a, b] = edge.split(' ');
      const [p, q] = [a, b].map((s) => s.split(',').map(Number));
      const level = Math.abs(p[1] - q[1]) < 0.002 && Math.hypot(p[0] - q[0], p[2] - q[2]) > 0.01;
      const above = [p, q].some(([x, y, z]) => y > slope.heightAt(x, z) + 0.01);
      return level && above && !edges.has(`${b} ${a}`);
    });
    expect(open).toEqual([]);
  });

  it('breaks in short pieces', () => {
    for (const lying of [true, false])
      for (const k of range(400)) {
        const [i, j] = [k % 20, Math.floor(k / 20)];
        const [x0, z0, x1, z1] = pieceOf(i, j, lying);
        expect(i >= x0 && i < x1 && j >= z0 && j < z1).toBe(true);
        expect(Math.max(x1 - x0, z1 - z0) * (STEP / FINER)).toBeLessThan(7);
        expect(pieceOf(x1 - 1, z1 - 1, lying)).toEqual([x0, z0, x1, z1]);
      }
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

  it('leave the Commissariat a level yard with three metres to spare on every side', () => {
    const commissariat = [99.8, -127.15, 117.03, -112.48, 109.36, -103.49, 92.11, -118.14];
    const away = footprints([{ rings: [commissariat] }], 10);
    for (let x = 85; x < 125; x++)
      for (let z = -135; z < -95; z++) {
        const { t, a } = alongLocks(x, z);
        if (away(x, z) < 3 && a < -LOCKS.terrace) expect(lockGround(t, a, -3)).toBe(STORE);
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
