import assert from "node:assert/strict";
import { test } from "node:test";
import list from "./building-uses.json" with { type: "json" };
import { shopAt, used } from "./building-uses.ts";
import { type Lot, type Room, type Site, sells, wallKind } from "./house-lots.ts";
import { rows } from "./house-schema.ts";
import { learn, teachersOf, wants } from "./style-inference.ts";
import { told } from "./taught-houses.ts";

const teachers = teachersOf(rows.parse(told)),
  lot = (more: Partial<Lot> = {}): Lot => ({ own: 1, kind: 0, top: 9, area: 90, at: [0, 0], ...more }),
  shopWall = (kind: number): boolean => kind !== 1 && kind < 5 && kind % 1 === 0;
const site = (more: Partial<Site>): Site => ({
  ...lot(more),
  seed: 21.3,
  rings: [
    {
      sides: (
        [
          [
            [0, 0],
            [24, 0],
          ],
          [
            [24, 0],
            [24, 12],
          ],
          [
            [24, 12],
            [0, 12],
          ],
          [
            [0, 12],
            [0, 0],
          ],
        ] as const
      ).map(([a, b]) => ({ a: [...a], b: [...b], foot: 0 })),
      base: 70,
      from: 0,
      top: more.top ?? 9,
    },
  ],
  shut: [[false, false, true, true]],
  street: [8, 9, null, null],
  ...more,
});
const every = [0, 1, 6].flatMap((kind) =>
    [5, 9, 12, 14, 22, 26, 30, 60].flatMap((top) => [60, 300, 500, 2000].map((area) => ({ kind, top, area }))),
  ),
  room = (from: number, to: number, signed: boolean): Room => ({ from, to, code: 32, signed });

test("a building without a known use never gets shop glass, whatever its height and ground", () => {
  for (const one of every) {
    assert.ok(!sells(lot(one), false) && wants(lot(one), false) !== "shop", JSON.stringify(one));
    for (const drawn of [0, 1, 2, 3, 4])
      assert.ok(!shopWall(wallKind(drawn, lot(one), false, false)), JSON.stringify(one));
    if (one.top < 45)
      for (const f of learn(site(one), teachers, [
        [room(0, 12, false), room(12, 24, false)],
        [room(0, 12, false)],
        [],
        [],
      ]).faces)
        assert.ok(
          f.ground.units.every((u) => u.kind !== "shop"),
          JSON.stringify(one),
        );
  }
});
test("a block of flats has its door in the long side at its own street, windows at the other street and, when it is high, all round", () => {
  for (const top of [16, 28]) {
    const { faces } = learn(
      site({ kind: 6, top, area: 288, shut: [[false, false, false, false]], street: [9, 5, null, null] }),
      teachers,
      [[], [], [], []],
    );
    assert.deepEqual(
      faces.map((f) => f.on),
      top > 18 ? [0, 1, 2, 3] : [0, 1],
    );
    assert.ok(faces.every((f) => f.ground.units.some((u) => u.kind === "window")));
    assert.deepEqual(
      faces.map((f) => f.ground.units.some((u) => u.kind === "door" || u.kind === "arch")),
      faces.map((_, k) => k === 0),
    );
  }
});
test("flats keep their shop and have windows and a door beside it", () => {
  const flats = { kind: 6, top: 14, area: 288 },
    [face, side] = learn(site(flats), teachers, [
      [room(0, 9, true), room(9, 24, false)],
      [room(0, 12, false)],
      [],
      [],
    ]).faces,
    kinds = face.ground.units.map((u) => u.kind);
  assert.equal(kinds[0], "shop");
  assert.deepEqual([...new Set(kinds.slice(1))], ["door", "window"]);
  assert.ok(Math.abs(face.ground.units.reduce((n, u) => n + u.wide * u.n, 0) - 24) < 1e-9);
  assert.ok(side.ground.units.every((u) => u.kind === "window"));
  assert.ok(shopWall(wallKind(0, lot(flats), true, true)) && !shopWall(wallKind(0, lot(flats), false, true)));
});
test("a shop on a building of unknown sort makes all of it a shop, and what is known to be public stays as it was", () => {
  for (const drawn of [0, 2, 3, 4]) {
    assert.equal(wallKind(drawn, lot(), false, true), drawn);
    assert.equal(wallKind(drawn, lot({ used: true }), false, false), drawn);
  }
  assert.equal(wallKind(5, lot({ kind: 5 }), false, false), 5);
  assert.equal(wants(lot({ used: true, area: 900 }), false), "shop");
});
test("the part behind the point never reaches the next kind, nor the half at which core.ts parts the walls that sink in Solarpunk", () => {
  for (const drawn of [0, 2, 3, 4])
    for (const some of [false, true]) {
      const n = wallKind(drawn, lot({ kind: 6 }), false, some);
      assert.equal(Math.floor(n + 0.5), drawn);
      assert.ok(n < 5);
    }
});
test("110 Stewart Street and the houses round it are homes, a shop on Montreal Road is none", () => {
  for (const own of [264549127, 255242738, 264549128, 264549129, 459471177, 481435618, 480204998])
    assert.ok(!used(own) && !(String(own) in list.shops), String(own));
  assert.ok(used(480205077));
});
test("a shop in a house of flats counts at its own wall alone", () => {
  const [own, [x, y]] = Object.entries(list.shops)[0] as unknown as [string, number[]];
  assert.ok(shopAt(Number(own), [x - 5, y, x + 5, y], 3, 7));
  assert.ok(
    !shopAt(Number(own), [x - 5, y, x + 5, y], 7, 10) &&
      !shopAt(Number(own), [x - 5, y + 9, x + 5, y + 9], 0, 10) &&
      !shopAt(1, [x - 5, y, x + 5, y], 0, 10),
  );
});
