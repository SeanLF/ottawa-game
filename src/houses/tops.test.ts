import assert from "node:assert/strict";
import { test } from "node:test";
import { heightIn } from "../design/field.ts";
import { type Frame, flat, rect, sink } from "./sink.ts";
import { topsOf } from "./tops.ts";

const BASE = 70,
  tone = [0.5, 0.5, 0.5, 0] as unknown as Parameters<typeof flat>[3],
  f: Frame = { ax: 100, ay: 50, dx: 1, dy: 0, base: BASE, long: 10, top: 9 };
/** A house of 10 by 8 m whose roof rises from 6 to 9 m, with its front wall and a sill as narrow as a hand. */
const house = () => {
  const s = sink();
  rect(s, f, 0, 10, 0, 6, 0, tone);
  flat(
    s,
    f,
    [
      [0, 6, 0],
      [10, 6, 0],
      [10, 9, -4],
      [0, 9, -4],
    ],
    tone,
    true,
  );
  flat(
    s,
    f,
    [
      [10, 6, -8],
      [0, 6, -8],
      [0, 9, -4],
      [10, 9, -4],
    ],
    tone,
    true,
  );
  flat(
    s,
    f,
    [
      [2, 3, 0.15],
      [4, 3, 0.15],
      [4, 3, 0],
      [2, 3, 0],
    ],
    tone,
  );
  return { sink: s, home: [105, 54, BASE] as const };
};
test("the roof carries him where it is drawn: low at the eaves and high at the ridge, and nothing beside the house", () => {
  const all = topsOf([house()]),
    at = (x: number, y: number): number | null => {
      const z = heightIn(all, x, y);
      return z === null ? null : Math.round((z - BASE) * 100) / 100;
    };
  const side = at(105, 54) === null ? -1 : 1,
    across = [0.02, 2, 4, 6, 7.98].map((d) => at(105, 50 + side * d));
  assert.deepEqual(across, [6.02, 7.5, 9, 7.5, 6.02]);
  assert.deepEqual(
    [at(105, 50 - side * 2), at(105, 50 + side * 8.5), at(111, 50 + side * 4), at(99, 50 + side * 4)],
    [null, null, null, null],
  );
});
test("a sill is too narrow to stand on", () => {
  const all = topsOf([house()]);
  assert.ok(all.triangles.length === 4 * 9);
});
