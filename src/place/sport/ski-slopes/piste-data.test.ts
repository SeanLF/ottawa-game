import assert from "node:assert/strict";
import { test } from "node:test";
import { covered, finer, near, pieces, sideways, unpacked } from "./piste-data.ts";

const [one] = unpacked([[3, 100, 0, 60, 0, 60, 0, 0, 60]]);
test("a trail unpacks from tenths and steps", () => {
  assert.deepEqual(one.at, [
    [10, 0],
    [16, 0],
    [22, 0],
    [22, 6],
  ]);
  assert.deepEqual([one.classic, one.skating, unpacked([[1, 0, 0, 10, 0]])[0].skating], [true, true, false]);
});
test("only what lies within reach is drawn, and a gap makes two pieces", () => {
  const [loop] = unpacked([[1, 0, 0, 60, 0, 600, 0, 600, 0, -1200, 30, -60, 0]]);
  assert.equal(pieces(loop, 0, 0, 20).length, 2);
  assert.ok(near(loop, -15, 0, 20) && !near(loop, -50, 0, 20));
});
test("a finer run goes the same way and leaves no long gap", () => {
  const run = finer(
    [
      [0, 0],
      [6, 0],
      [6, 5],
    ],
    2,
  );
  assert.deepEqual([run.length, run[0], run[3], run[run.length - 1]], [7, [0, 0], [6, 0], [6, 5]]);
  run.forEach(([x, y], k) => {
    if (k) assert.ok(Math.hypot(x - run[k - 1][0], y - run[k - 1][1]) <= 2 + 1e-9);
  });
});
test("a ribbon has no gap in it and no edge outside it, whatever its direction, west and south of the middle too", () => {
  for (let turn = -3.1; turn < 3.2; turn += 0.17) {
    const on = covered(1.9),
      c = Math.cos(turn),
      s = Math.sin(turn);
    for (let k = 0; k < 20; k += 1) on.add([c * k * 2, s * k * 2], [c * (k + 1) * 2, s * (k + 1) * 2]);
    for (let u = 0; u <= 40; u += 0.23)
      for (let v = -2.45; v <= 2.45; v += 0.19)
        if (Math.abs(Math.abs(v) - 1.9) > 0.01)
          assert.equal(on.has(c * u - s * v, s * u + c * v), Math.abs(v) < 1.9, `${turn} ${u} ${v}`);
    on.clear();
    assert.equal(on.has(c, s), false);
  }
});
test("left of a trail to the east is north", () =>
  assert.deepEqual(
    sideways([
      [0, 0],
      [6, 0],
    ])[0].map((v) => v + 0),
    [0, 1],
  ));
