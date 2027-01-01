import assert from "node:assert/strict";
import { test } from "node:test";
import { Vector3 } from "three";
import { type Crown, crownOf, flared, frameOf, hullAt, inside, openness, type Spray } from "./crowns.ts";
import shape from "./shape.json" with { type: "json" };
import { details, table } from "./stand.ts";

const row: Crown = {
    hull: [
      [0, 0.5],
      [0.5, 1],
      [1, 0],
    ],
    wide: 0.5,
    clear: 0.2,
    foot: 0.5,
    hang: 0.2,
    cards: { near: [40, 0.1], light: [10, 0.3] },
  },
  spray = (x: number, y: number, z: number): Spray => ({ at: new Vector3(x, y, z), along: new Vector3(0, 1, 0) }),
  grown = Array.from({ length: 200 }, (_, k) =>
    spray(Math.cos(k * 2.4) * (k % 7) * 0.5, 2 + (k / 199) * 8, Math.sin(k * 2.4) * (k % 7) * 0.5),
  );

test("the outline of a crown is read between its rows, and holds its ends", () => {
  assert.deepEqual(
    [-1, 0, 0.25, 0.5, 0.75, 1, 2].map((t) => hullAt(row.hull, t)),
    [0.5, 0.5, 0.75, 1, 0.5, 0, 0],
  );
});
test("a spray under the crown or out of its outline is left out", () => {
  const frame = frameOf([spray(0, 1, 0), spray(0, 10, 0)], row);
  assert.deepEqual([frame.low, frame.high], [2, 10]);
  assert.deepEqual(
    [spray(0, 1.9, 0), spray(5.1, 6, 0), spray(5.5, 6, 0), spray(3, 9.5, 0)].map((s) => inside(s, frame)),
    [false, true, false, false],
  );
});
test("a leaf on the outside sees more of the sky than one in the middle", () => {
  const all = [-3, -2, -1, 0, 1, 2, 3].flatMap((x) =>
      [-3, -2, -1, 0, 1, 2, 3].flatMap((y) => [-3, -2, -1, 0, 1, 2, 3].map((z) => new Vector3(x, y, z))),
    ),
    open = openness(all, 20),
    of = (x: number, y: number, z: number): number => open[all.findIndex((p) => p.equals(new Vector3(x, y, z)))];
  assert.ok(of(0, 3, 0) > of(0, 0, 0));
  assert.ok(of(0, 3, 0) > of(0, -3, 0));
});
test("a crown keeps the cards that its row allows, and large cards stand further in so that it does not grow", () => {
  const frame = frameOf(grown, row),
    reach = (level: string): number[] => {
      const { at, index, ink } = crownOf(grown, frame, row, level, 7);
      assert.equal(index.length / 6, row.cards[level][0]);
      assert.ok(ink.every((v) => v >= 0 && v <= 1));
      return Array.from({ length: at.length / 12 }, (_, k) => {
        const middle = [0, 1, 2].map((c) => [0, 1, 2, 3].reduce((sum, q) => sum + at[(k * 4 + q) * 3 + c], 0) / 4);
        return Math.hypot(middle[0], middle[2]);
      });
    };
  assert.ok(Math.max(...reach("light")) < Math.max(...reach("near")) - 0.5);
});
test("a trunk is wider at the ground, and a branch stays as it is", () => {
  assert.ok(flared(new Vector3(1, 0, 0), 40, 1, 0.5, 3).x > 1.2);
  assert.ok(Math.abs(flared(new Vector3(1, 10, 0), 40, 1, 0.5, 3).x - 1) < 0.01);
  assert.equal(flared(new Vector3(9, 0, 0), 40, 1, 0.5, 3).x, 9);
});
test("every grown form has a seed for each variant and cards for each distance", () => {
  for (const [form, { seeds, cards }] of Object.entries(shape)) {
    assert.equal(seeds.length, table.variants.length, form);
    assert.deepEqual(Object.keys(cards), details, form);
  }
});
