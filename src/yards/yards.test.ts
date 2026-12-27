import assert from "node:assert/strict";
import test from "node:test";
import { MARGIN, UNIT, WORDS } from "../far/pieces.ts";
import { beside, driveOf, gardenOf, type Home, lotsOf, outside, type Way } from "./garden.ts";
import { crownsIn, square, squareOf, thingsIn } from "./things.ts";

const file = (
  rows: [cell: number, x: number, y: number, kind: number, turn: number][],
  crowns: [number, number][] = [],
): ArrayBuffer => {
  const sorted = [...rows].sort((a, b) => a[0] - b[0]),
    raw = new ArrayBuffer(512 + sorted.length * 8 + 65536),
    counts = new Uint16Array(raw, 0, 256),
    at = new Uint16Array(raw, 512, sorted.length * 2),
    what = new Uint8Array(raw, 512 + sorted.length * 4, sorted.length * 4),
    green = new Uint8Array(raw, 512 + sorted.length * 8);
  sorted.forEach(([cell, x, y, kind, turn], k) => {
    counts[cell] += 1;
    at.set([x * 16, y * 16], k * 2);
    what.set([kind, turn, 7, 9], k * 4);
  });
  for (const [k, high] of crowns) green[k] = high;
  return raw;
};
test("a thing stands where the file says, also west and south of the middle of town", () => {
  const s = square(
      -3,
      1,
      file([
        [17, 130, 140, 1, 64],
        [0, 5, 6, 0, 0],
        [17, 200, 250, 0, 128],
      ]),
    ),
    [i, j] = [-3 * 16 + 1, 16 + 1];
  assert.deepEqual(squareOf(i, j), [-3, 1]);
  const here = thingsIn(s, ["maple", "bench"], i, j);
  assert.deepEqual(
    here.map((t) => [t.name, t.x, t.y]),
    [
      ["bench", -3 * 2048 + 130, 2048 + 140],
      ["maple", -3 * 2048 + 200, 2048 + 250],
    ],
  );
  assert.ok(Math.abs(here[0].turn - Math.PI / 2) < 1e-9);
  assert.equal(thingsIn(s, ["maple", "bench"], i + 1, j).length, 0);
});
test("a wood is thinned to what may stand in a cell, and every tree stays in its cell", () => {
  const all = Array.from({ length: 256 }, (_, k): [number, number] => [
      (16 + Math.floor(k / 16)) * 256 + 32 + (k % 16),
      90,
    ]),
    s = square(0, 0, file([], all)),
    some = crownsIn(s, 2, 1, 110);
  assert.equal(some.length, 110);
  assert.ok(some.every((t) => t.x >= 256 && t.x < 384 && t.y >= 128 && t.y < 256 && t.high > 8 && t.high < 10));
  assert.deepEqual(crownsIn(s, 2, 1, 110), some);
});
const home = (more: Partial<Home> = {}): Home => ({ x: 50, y: 50, long: 12, wide: 9, turn: 0, seed: 0.37, ...more });
test("houses and driveways come out of a piece as they went in", () => {
  const at = (v: number): number => (v + MARGIN) * UNIT,
    table = new Uint16Array(WORDS * 2),
    lines = Uint16Array.from([
      at(0),
      at(0),
      at(99),
      at(0),
      170,
      0,
      at(50),
      at(45),
      at(50),
      at(30),
      62,
      0,
      at(60),
      at(45),
      at(60),
      at(20),
      38,
      1,
    ]);
  table.set([at(50), at(50), 1200, 900, 0, 300, 450, 90, 3 | (1 << 8)]);
  table.set([at(80), at(50), 4000, 3000, 0, 900, 900, 0, 5 << 8], WORDS);
  const { homes, drives, ways } = lotsOf({ x: -MARGIN, y: -MARGIN, table, houses: 2, lines, streets: 1 }, 0, 0);
  assert.deepEqual(
    homes.map(({ x, y, long, wide }) => [x, y, long, wide]),
    [[50, 50, 12, 9]],
  );
  assert.equal(drives.length, 2);
  assert.deepEqual(
    ways.map((w) => [w.ax, w.ay, w.bx, w.by]),
    [
      [0, 0, 99, 0],
      [50, 45, 50, 30],
      [60, 45, 60, 20],
    ],
  );
  assert.ok(!beside(ways, 40, 3, 1.3) && beside(ways, 40, 12, 1.3) && !beside(ways, 51, 40, 0.7));
  assert.ok(Math.abs(drives[0].wide - 3.1) < 0.01 && drives[0].uy === -1);
});
test("a low house with a shop in it keeps its driveway", () => {
  const table = new Uint16Array(WORDS),
    at = (50 + MARGIN) * UNIT;
  table.set([at, at, 1200, 900, 0, 300, 300, 0, (4 | 16 | (3 << 5) | 128) << 8]);
  assert.equal(
    lotsOf({ x: -MARGIN, y: -MARGIN, table, houses: 1, lines: new Uint16Array(0), streets: 0 }, 0, 0).homes.length,
    1,
  );
});
test("a parked car stands on its driveway, clear of the wall and short of the street", () => {
  let cars = 0;
  for (let k = 0; k < 200; k += 1) {
    const h = home({ seed: k / 200, turn: (k % 7) * 0.4 }),
      ux = Math.cos(h.turn - Math.PI / 2),
      uy = Math.sin(h.turn - Math.PI / 2),
      x = h.x + ux * 4,
      y = h.y + uy * 4,
      long = 13,
      wide = k % 2 ? 5.4 : 3.1,
      drives = [
        { x, y, ux, uy, long, wide },
        { x: x + ux * long, y: y + uy * long, ux: -ux, uy: -uy, long, wide },
      ];
    assert.equal(driveOf(h, drives), drives[0]);
    for (const c of gardenOf({ homes: [h], drives, ways: [] }, () => true).cars) {
      cars += 1;
      const along = (c.x - x) * ux + (c.y - y) * uy,
        side = Math.abs((c.y - y) * ux - (c.x - x) * uy);
      for (const s of [-2.4, 2.4]) assert.ok(outside(h, c.x + Math.cos(c.face) * s, c.y + Math.sin(c.face) * s) > 0.4);
      assert.ok(along + 2.5 <= long + 0.01 && side <= wide / 2 - 0.7, `${along} ${side}`);
    }
  }
  assert.ok(cars > 120 && cars < 260, `${cars}`);
});
test("nothing grows on a driveway or street, in the doorway or inside a wall", () => {
  let real = 0;
  for (let k = 0; k < 100; k += 1) {
    const h = home({ seed: k / 100 }),
      drive = { x: 52.5, y: 46, ux: 0, uy: -1, long: 13, wide: 3.1 },
      ways: Way[] = [
        { ax: 52.5, ay: 46, bx: 52.5, by: 33, half: 1.55 },
        { ax: 0, ay: 29, bx: 100, by: 29, half: 4 },
        { ax: 0, ay: 64, bx: 100, by: 64, half: 4 },
      ],
      { bushes, seats, trees } = gardenOf({ homes: [h], drives: [drive], ways }, () => true);
    for (const t of trees) assert.ok(beside(ways, t.x, t.y, 1.2) && t.y > 33);
    real += trees.filter((t) => !t.dream).length;
    for (const b of bushes) {
      assert.ok(outside(h, b.x, b.y) > 0.3);
      assert.ok(Math.abs(b.x - drive.x) > drive.wide / 2 + 0.3);
    }
    for (const t of [...trees, ...seats])
      assert.ok(outside(h, t.x, t.y) > 1.5 && Math.abs(t.x - drive.x) > drive.wide / 2, `${t.x} ${t.y}`);
  }
  assert.ok(real > 40, `${real}`);
});
test("a short driveway keeps no car, and a house without one keeps its lawn", () => {
  assert.equal(
    gardenOf({ homes: [home()], drives: [{ x: 50, y: 46, ux: 0, uy: -1, long: 5.4, wide: 3.1 }], ways: [] }, () => true)
      .cars.length,
    0,
  );
  assert.deepEqual(
    gardenOf({ homes: [home()], drives: [], ways: [] }, () => true),
    { cars: [], bushes: [], seats: [], trees: [] },
  );
});
