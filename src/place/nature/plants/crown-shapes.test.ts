import assert from "node:assert/strict";
import { test } from "node:test";
import { Vector3 } from "three";
import {
  type Crown,
  crownOf,
  flared,
  frameOf,
  hullAt,
  inside,
  joined,
  openness,
  type Spray,
  tipAt,
} from "./crown-shapes.ts";
import shape from "./shape.json" with { type: "json" };
import { details, table } from "./tree-forms.ts";

const row: Crown = {
    hull: [
      [0, 0.5],
      [0.5, 1],
      [1, 0],
    ],
    wide: 0.5,
    clear: 0.2,
    foot: 0.5,
    lie: { out: 0.55, up: 0.6, loose: 1, hang: 0.2 },
    stray: 1.04,
    towards: "middle",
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
    [spray(0, 1.9, 0), spray(5.1, 6, 0), spray(5.5, 6, 0), spray(3, 9.5, 0)].map((s) => inside(s, frame, row)),
    [false, true, false, false],
  );
});
test("a form that is bare under its skirt keeps the low sprays on the outside only", () => {
  const frame = frameOf([spray(0, 1, 0), spray(0, 10, 0)], row),
    under = { high: 0.4, out: 0.7 };
  assert.deepEqual(
    [spray(1, 3, 0), spray(2.8, 3, 0), spray(1, 5, 0)].map((s) => inside(s, frame, { ...row, under })),
    [false, true, true],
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
      const { at, index, ink } = crownOf(grown, frame, row, { level, seed: 7 });
      assert.equal(index.length / 6, row.cards[level][0]);
      assert.ok(ink.every((v) => v >= 0 && v <= 1));
      return Array.from({ length: at.length / 12 }, (_, k) => {
        const middle = [0, 1, 2].map((c) => [0, 1, 2, 3].reduce((sum, q) => sum + at[(k * 4 + q) * 3 + c], 0) / 4);
        return Math.hypot(middle[0], middle[2]);
      });
    };
  assert.ok(Math.max(...reach("light")) < Math.max(...reach("near")) - 0.5);
});
test("a crown with a tip ends in small cards that stand up, and the crown without one does not", () => {
  const frame = frameOf(grown, row),
    topOf = (tip: Crown["tip"]): number => {
      const { at } = crownOf(grown, frame, { ...row, tip }, { level: "light", seed: 7 }),
        cards = Array.from({ length: at.length / 12 }, (_, k) =>
          [0, 1, 2, 3].map((q) => at.slice((k * 4 + q) * 3, (k * 4 + q) * 3 + 3)),
        ),
        [high] = cards.sort((a, b) => Math.max(...b.map((p) => p[1])) - Math.max(...a.map((p) => p[1])));
      return Math.hypot(...[0, 2].map((c) => Math.max(...high.map((p) => p[c])) - Math.min(...high.map((p) => p[c]))));
    };
  assert.ok(topOf({ from: 0.7, size: 0.3 }) < topOf(undefined) * 0.6);
  assert.deepEqual(
    [frame.low, (frame.low + frame.high) / 2, frame.high].map((y) => tipAt(y, frame, { from: 0.5, size: 1 })),
    [0, 0, 1],
  );
  assert.equal(tipAt(frame.high, frame, undefined), 0);
});
test("an evergreen marks its cards, so that they stay on in winter", () => {
  const { ink } = crownOf(grown, frameOf(grown, row), row, { level: "near", seed: 7, evergreen: 1 });
  assert.ok(ink.every((v, k) => k % 3 !== 2 || (v > 1.01 && v <= 2.2)));
});
test("a twig that hangs in the air is dropped, and a limb that is held by another limb stays", () => {
  const limb = (x: number, y: number): number[] => [x, y, 0, x + 0.1, y, 0, x, y + 2, 0],
    at = [...limb(0, 0), ...limb(0.05, 1.9), ...limb(0, 9)];
  assert.deepEqual(joined(at, [0, 1, 2, 3, 4, 5, 6, 7, 8], 0.3), [0, 1, 2, 3, 4, 5]);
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
