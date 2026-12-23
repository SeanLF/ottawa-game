import { gzipSync } from 'node:zlib';
import { describe, expect, it } from 'vitest';
import { greenBanks } from '../site/js/core/banks.js';
import { BEDDING, bedAt, steeper } from '../site/js/core/cliffs.js';
import { FALLS, shapeFall } from '../site/js/core/falls.js';
import { poolOf } from '../site/js/core/foam.js';
import { footprints } from '../site/js/core/footprints.js';
import { inPolygons } from '../site/js/core/geom.js';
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
import { lengthOf, pastWalls, QUAY, rowOfTrees, stepsOf, wallsOf } from '../site/js/core/quay.js';
import { carve, makeRiver } from '../site/js/core/river.js';
import { reachBanks } from '../site/js/core/spans.js';
import { above, trim } from '../site/js/core/trim.js';
import { decodeValley, hangs, openRim, valleyOf } from '../site/js/core/valley.js';
import { meetWater, outlinesOf, shoresOf } from '../site/js/core/waterline.js';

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

describe('waterline', () => {
  const LEVEL = -24;
  const bank = (x, z) => x + z * 0.4;
  const inRiver = (x, z) => bank(x, z) > 60 && bank(x, z) < 130;
  const land = (kind) =>
    valleyOf(
      field({
        ...{ side: 32, tiles: [[0, 0]], kind: () => NAMES.indexOf(kind) },
        height: (x, z) => LEVEL + (inRiver(x, z) ? -4.5 : 1.5),
      }),
    );
  const sheet = (ring, level = LEVEL) => ({ rings: [ring], level, box: [-100, -100, 300, 300] });
  const river = { sheets: [sheet([60, 0, 130, 0, 66, 160, -4, 160])], falls: [] };
  const shoresIn = (valley, of = river) => shoresOf(valley, of, outlinesOf(of));
  const met = (valley) => valleyOf({ ...valley, heights: meetWater(valley, shoresIn(valley)) });

  it('runs along the plan of the river, not along the grid', () => {
    const { heightAt } = met(land('quay'));
    for (let z = 40; z < 120; z += 0.7)
      for (const [edge, out] of [
        [60, -1],
        [130, 1],
      ]) {
        const x = edge - z * 0.4;
        expect(Math.abs(heightAt(x, z) - LEVEL)).toBeLessThan(0.05);
        expect(heightAt(x + out * 0.4, z)).toBeGreaterThan(LEVEL);
        expect(heightAt(x - out * 0.4, z)).toBeLessThan(LEVEL);
      }
  });

  it('wanders by a few steps where the bank is wild', () => {
    const wild = shoresIn(land('forest')).shore;
    const built = shoresIn(land('quay')).shore;
    const moved = Array.from(wild, (d, at) => Math.abs(d - built[at]));
    expect(Math.max(...moved)).toBeGreaterThan(0.5);
    expect(Math.max(...moved)).toBeLessThan(2);
  });

  it('has the water on its left, so the water can reach under the bank', () => {
    const [{ parts }] = outlinesOf(river);
    for (const { line } of parts)
      for (let i = 0; i + 3 < line.length; i += 2) {
        const [dx, dz] = [line[i + 2] - line[i], line[i + 3] - line[i + 1]];
        const l = Math.hypot(dx, dz);
        const beside = (d) => [
          (line[i] + line[i + 2]) / 2 + (dz / l) * d,
          (line[i + 1] + line[i + 3]) / 2 - (dx / l) * d,
        ];
        expect(inPolygons([river.sheets[0].rings], ...beside(12))).toBe(true);
        expect(inPolygons([river.sheets[0].rings], ...beside(-12))).toBe(false);
      }
  });

  it('is not drawn where one sheet of water runs into the next', () => {
    const halves = [
      sheet([60, 0, 130, 0, 98, 80, 28, 80]),
      sheet([28, 80, 98, 80, 66, 160, -4, 160], [LEVEL, LEVEL - 3, 63, 80, 31, 160]),
    ];
    const valley = land('quay');
    const { shore, level } = shoresIn(valley, { sheets: halves, falls: [] });
    const across = (x, z) => valleyOf({ ...valley, heights: shore }).heightAt(x, z);
    expect(across(65, 80)).toBeLessThan(-25);
    expect(level.every((y) => Number.isNaN(y) || (y <= LEVEL && y >= LEVEL - 3))).toBe(true);
  });

  it('leaves the land away from the river as it was', () => {
    const valley = land('forest');
    const { heights } = met(valley);
    const { shore } = shoresIn(valley);
    shore.forEach((d, at) => {
      if (d > 12) expect(heights[at]).toBeCloseTo(valley.heights[at], 1);
    });
  });
});

describe('banks', () => {
  const at = (x, z, kind) => {
    const valley = valleyOf(
      field({ origin: [x, z], tiles: [[0, 0]], height: () => -9, kind: () => NAMES.indexOf(kind) }),
    );
    return NAMES[greenBanks(valley)[0]];
  };

  it('show rock only at Parliament, Nepean Point, Rideau Falls and Rockcliffe', () => {
    for (const [x, z] of [
      [-200, -200],
      [60, -600],
      [200, -1700],
      [2400, -3800],
    ])
      expect(at(x, z, 'cliff')).toBe('cliff');
    for (const [x, z] of [
      [-640, -900],
      [500, -2700],
      [-120, -1300],
    ])
      expect(at(x, z, 'cliff')).toBe('forest');
  });

  it('are a park shore, not a cliff, across from Parliament', () => {
    expect(at(-620, -220, 'cliff')).toBe('quay');
  });

  it('are sand only at Britannia and Westboro', () => {
    expect(at(-7600, 6100, 'beach')).toBe('beach');
    expect(at(-4700, 2700, 'beach')).toBe('beach');
    expect(at(1700, 3700, 'beach')).toBe('meadow');
  });
});

describe('park shore', () => {
  const LEVEL = -24;
  const ring = [60, 0, 130, 0, 66, 310, -4, 310];
  const river = { sheets: [{ rings: [ring], level: LEVEL, box: [-100, -100, 300, 400] }], falls: [] };
  const edgeAt = (z) => 60 - (z * 64) / 310;
  const valley = valleyOf(
    field({
      ...{
        side: 32,
        tiles: [
          [0, 0],
          [0, 1],
        ],
      },
      height: (x, z) => LEVEL + (inPolygons([[ring]], x, z) ? -4.5 : 1.7),
      kind: (_x, z) => NAMES.indexOf(z < 200 ? 'quay' : 'forest'),
    }),
  );
  const outlines = outlinesOf(river);
  const walls = wallsOf(valley, outlines);
  const shores = shoresOf(valley, river, outlines, walls);
  const met = { ...valley, heights: meetWater(valley, shores) };

  it('has a wall where the land is a quay, and none beside a wood', () => {
    expect(walls.length).toBe(2);
    for (const { line } of walls) {
      expect(lengthOf(line)).toBeGreaterThan(150);
      for (let i = 1; i < line.length; i += 2) expect(line[i]).toBeLessThan(206);
    }
  });

  it('is a level lawn above the water right up to the wall', () => {
    const { heightAt } = valleyOf({ ...met, heights: pastWalls(met, shores) });
    for (let z = 40; z < 170; z += 3.1)
      for (const off of [0.3, 2, 4.8]) expect(heightAt(edgeAt(z) - off * 1.02, z)).toBeCloseTo(LEVEL + QUAY.high, 2);
  });

  it('still has a bed below the water in front of the wall', () => {
    for (let z = 40; z < 170; z += 3.1) expect(valleyOf(met).heightAt(edgeAt(z) + 9, z)).toBeLessThan(LEVEL - 1);
  });

  it('keeps its trees off the path and its steps at the wall', () => {
    const chance = (k, salt) => (Math.sin(k * 12.9 + salt * 78.2) + 1) / 2;
    const trees = rowOfTrees(walls, chance);
    expect(trees.length).toBeGreaterThan(20);
    const off = ([x, z]) => Math.min(Math.abs(x - edgeAt(z)), Math.abs(x - edgeAt(z) - 70)) * 0.98;
    for (const tree of trees.filter(([, z]) => z > 30 && z < 170)) {
      expect(inPolygons([[ring]], ...tree)).toBe(false);
      expect(off(tree)).toBeGreaterThan(9.5);
    }
    const steps = stepsOf(walls);
    expect(steps.length).toBeGreaterThan(1);
    for (const { x, z } of steps) expect(off([x, z])).toBeLessThan(0.3);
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

  it('foams at the foot of a fall and is calm again within a hundred metres', () => {
    for (const fall of FALLS.map(shapeFall)) {
      const { foamAt } = poolOf(fall);
      const middle = Math.floor(fall.lip.length / 2);
      const { x, z, nx, nz } = fall.lip[middle];
      const foot = fall.bends[middle].at(-2).d;
      expect(foamAt(x + nx * foot, z + nz * foot)).toBeGreaterThan(0.95);
      const [left, top, right, bottom] = fall.box;
      expect(foamAt(right + 100, bottom + 100) + foamAt(left - 100, top - 100)).toBe(0);
    }
  });
});
