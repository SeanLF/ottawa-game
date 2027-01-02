import assert from "node:assert/strict";
import { test } from "node:test";
import type { Side, Spot } from "./footprint-sides.ts";
import { type Lot, learns, lotsOf, type Room, type Site, standing } from "./house-lots.ts";
import { row, rows } from "./house-schema.ts";
import { elders, frontsOf, learn, parted, sameStreet, stacked, teachersOf } from "./style-inference.ts";
import { told } from "./taught-houses.ts";

const list = rows.parse(told),
  teachers = teachersOf(list),
  corners = (x: number, y: number, w: number, d: number): Spot[] => [
    [x, y],
    [x + w, y],
    [x + w, y + d],
    [x, y + d],
  ];
const sidesOf = (at: Spot[]): Side[] => at.map((a, k) => ({ a, b: at[(k + 1) % at.length], foot: 0 }));
const site = (more: Partial<Site> = {}, top = 9): Site => ({
  own: 7,
  kind: 1,
  top,
  area: 80,
  at: [-300, -600],
  seed: 21.3,
  rings: [{ sides: sidesOf(corners(-300, -600, 8, 10)), base: 70, from: 0, top }],
  shut: [[false, true, false, true]],
  street: [8, null, null, null],
  ...more,
});
const lot = (more: Partial<Lot> = {}): Lot => ({ own: 1, kind: 1, top: 9, area: 90, at: [0, 0], ...more });

test("a shed, a church and a tower keep their plain walls, a house gets its front wherever it stands", () => {
  assert.ok(learns(lot()) && learns(lot({ at: [-92, -2929] })));
  for (const more of [{ area: 20 }, { kind: 5 }, { top: 60 }, { top: 3 }])
    assert.ok(!learns(lot(more)), JSON.stringify(more));
});
test("the height and the ground of a house come from its walls", () => {
  const wall = (a: Spot, b: Spot) => [...a, ...b, 0, 9, 70, 0],
    at = corners(10, 20, 8, 10),
    [l] = lotsOf([44], new Float32Array(at.flatMap((a, k) => wall(a, at[(k + 1) % 4]))), { 44: 6 });
  assert.deepEqual([l.own, l.kind, l.top, l.area, l.at], [44, 6, 9, 80, [14, 25]]);
});
test("a place belongs to the house whose walls go around it, to the centimetre", () => {
  const at = corners(10, 20, 8, 10),
    there = standing(new Float32Array(at.flatMap((a, k) => [...a, ...at[(k + 1) % 4], 0, 9, 70, 3])));
  assert.deepEqual([there(17.9, 25, -1), there(18.1, 25, -1), there(17.9, 25, 3)], [true, false, false]);
});
test("two sides of one street are the same street, the next street and the cross street are not", () => {
  const here = [0, 0, 10, 0];
  assert.ok(sameStreet(here, [80, 25, 70, 25]));
  assert.ok(!sameStreet(here, [0, 90, 10, 90]));
  assert.ok(!sameStreet(here, [30, 0, 30, 10]));
});
test("a house looks up to the houses of its own street and height first", () => {
  const line = [-300, -600, -292, -600],
    [first] = elders(teachers, "home", 3, line);
  assert.equal(first.class, "home");
  assert.ok(Math.abs(first.storeys - 3) < 2);
});
test("a quarter far from every photograph has more than one kind of house, and one street keeps to a few", () => {
  const first = (x: number, y: number) => elders(teachers, "home", 2, [x, y, x + 8, y])[0].row.own,
    quarter = new Set(Array.from({ length: 40 }, (_, k) => first(3000 + (k % 8) * 100, -2900 + (k >> 3) * 100)));
  assert.ok(quarter.size > 3, `${quarter.size}`);
  assert.equal(first(3010, -2900), first(3020, -2900));
});
test("a house shows its front to the nearest street, a corner shop to both", () => {
  const sides = sidesOf(corners(0, 0, 10, 10)),
    none = [false, false, false, false];
  assert.deepEqual(frontsOf(sides, none, [9, 6, null, null], "home"), [1]);
  assert.deepEqual(frontsOf(sides, none, [9, 6, null, null], "shop"), [1, 0]);
  assert.equal(frontsOf(sides, [true, true, true, true], [null, null, null, null], "home").length, 1);
});
test("a house in two parts, one on the other, has its storeys in the part above the ground floor", () => {
  const sides = sidesOf(corners(-300, -600, 8, 10)),
    rings = [
      { sides, base: 70, from: 0, top: 3 },
      { sides, base: 70, from: 3, top: 11 },
    ],
    whole = learn(site({ rings, shut: [[false, true, false, true], []] }, 11), teachers, [[], [], [], []]),
    [low, high] = rings.map((ring) => parted(whole, ring, rings).faces[0].floors.length);
  assert.deepEqual([low, high > 1], [0, true]);
  assert.equal(parted(whole, rings[0], rings.slice(0, 1)), whole);
});
test("storeys repeat their middle and keep the first and the last", () => {
  const [{ face }] = teachers,
    floor = (w: number, n = 1) => ({ ...face.floors[0], w, n }),
    of = (n: number) => stacked([floor(0.1), floor(0.2), floor(0.3)], n).map((f) => f.w);
  assert.deepEqual(
    [of(0), of(1), of(2), of(3), of(5)],
    [[], [0.1], [0.1, 0.3], [0.1, 0.2, 0.3], [0.1, 0.2, 0.2, 0.2, 0.3]],
  );
});
test("a taught house is a valid row, with storeys a person can stand in and only its own fronts", () => {
  for (let k = 0; k < 400; k += 1) {
    const top = 5 + (k % 40) * 0.55,
      s = site({ own: 1000 + k, seed: (k * 7.31) % 97, kind: k % 3 ? 1 : 6, area: k % 5 ? 80 : 900 }, top),
      r = row.parse(learn(s, teachers, [[], [], [], []])),
      [face] = r.faces,
      free = top - face.ground.tall - face.top - r.roof.tall;
    assert.equal(r.own, s.own);
    if (face.floors.length)
      assert.ok(
        free / face.floors.length > 2 && free / face.floors.length < 5,
        `${top} m has ${face.floors.length} storeys of ${free / face.floors.length} m`,
      );
    assert.deepEqual(
      r.pictures.map((p) => p.on),
      s.kind === 6 && top > 18 ? [0, 2] : [0],
    );
    assert.ok(!face.ground.units.some((u) => u.kind === "shop"), "a shop nobody mapped");
  }
});
test("the signs of the city data give the shops, one window for each", () => {
  const rooms: Room[] = [
      { from: 0, to: 5, code: 16, signed: true },
      { from: 5, to: 8, code: 4, signed: false },
    ],
    r = learn(site({ kind: 0 }), teachers, [rooms, [], [], []]);
  assert.deepEqual(
    r.faces[0].ground.units.map((u) => [u.kind, u.wide]),
    [
      ["shop", 5],
      ["shop", 3],
    ],
  );
  assert.equal(r.faces[0].ground.units[1].awning, undefined);
});
