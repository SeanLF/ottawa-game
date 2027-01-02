import assert from "node:assert/strict";
import { test } from "node:test";
import type { Square } from "./map-data-schema.ts";
import { packed, squares } from "./map-tiles.ts";

const square: Square = {
    shapes: [
      [2, 1, [10, 20, 30, 0, 0, 40], [15, 25, 5, 5]],
      [1, 0, [0, 0, 100, 100]],
    ],
    names: [[3, "Bank Street", [5, 5, 10, -5]]],
  },
  settles = () => new Promise((ok) => setImmediate(ok));
test("lines are read back as they were written", () => {
  const p = packed(square, { x: 1, y: 2 });
  assert.deepEqual([...p.points], [10, 20, 40, 20, 40, 60, 15, 25, 20, 30, 0, 0, 100, 100]);
  assert.deepEqual([...p.rings], [0, 6, 10, 14]);
  assert.deepEqual([...p.shapes], [2, 1, 0, 2, 1, 0, 2, 3]);
  assert.deepEqual([...p.boxes], [10, 20, 40, 60, 0, 0, 100, 100]);
  assert.deepEqual(p.names[0].box, [5, 0, 15, 5]);
});
test("squares far behind are let go, and those in sight stay", async () => {
  const s = squares(
    () => {},
    async () => square,
  );
  for (let k = 0; k < 20; k += 1) {
    s.want([`${k}_0`, `${k + 1}_0`]);
    await settles();
  }
  assert.equal(s.want(["19_0", "20_0"]).here.length, 2);
  assert.ok(s.bytes() <= 6 * packed(square, { x: 0, y: 0 }).bytes);
});
test("a square that does not come does not hold up the opening, and is asked for again later", async () => {
  let now = 0,
    asked = 0;
  const s = squares(
    () => {},
    async () => {
      asked += 1;
      if (asked === 1) throw new Error("no network");
      return square;
    },
    () => now,
  );
  assert.equal(s.want(["1_1"]).settled, false);
  await settles();
  assert.equal(s.want(["1_1"]).settled, true);
  assert.equal(asked, 1);
  now = 6000;
  s.want(["1_1"]);
  await settles();
  assert.equal(s.want(["1_1"]).here.length, 1);
});
test("what comes after the end is thrown away", async () => {
  let came = 0;
  const s = squares(
    () => {
      came += 1;
    },
    async () => square,
  );
  s.want(["1_1"]);
  s.end();
  await settles();
  assert.equal(came, 0);
  assert.equal(s.bytes(), 0);
});
