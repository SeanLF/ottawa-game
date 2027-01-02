import assert from "node:assert/strict";
import { test } from "node:test";
import { begin, weathered } from "./wash-away.ts";

const after = (parts: [rain: number, seconds: number][], fps = 60) =>
  parts.reduce((w, [rain, s]) => {
    for (let k = 0; k < s * fps; k += 1) w = weathered(w, rain, 1 / fps);
    return w;
  }, begin());
test("a shower takes the chalk away, drizzle only pales it", () => {
  assert.equal(after([[1, 40]]).washed, 1);
  const pale = after([[0.2, 20]]).washed;
  assert.ok(pale > 0.1 && pale < 0.5, `${pale}`);
});
test("once it is dry again there are new drawings, not the old ones", () => {
  assert.deepEqual(
    [
      after([
        [1, 60],
        [0, 5],
      ]).washed,
      after([
        [1, 60],
        [0, 5],
      ]).round,
    ],
    [1, 0],
  );
  const dry = after([
    [1, 60],
    [0, 90],
  ]);
  assert.deepEqual([dry.washed, dry.round], [0, 1]);
});
