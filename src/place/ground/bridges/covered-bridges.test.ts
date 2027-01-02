import assert from "node:assert/strict";
import test from "node:test";
import row from "./covered-bridges.json" with { type: "json" };
import { covered, posts } from "./covered-bridges.ts";

const corners = [
    [0, 0, 70, 0],
    [30, 0, 70, 0],
    [30, 5, 70, 0],
    [0, 5, 70, 0],
  ],
  made = covered([[...corners, corners[0]]], { v: corners.flat(), t: [0, 1, 2, 0, 2, 3] }),
  heights = (list: number[]): number[] => list.filter((_, k) => k % 3 === 1);

test("posts stand evenly and inside both ends", () => {
  for (const long of [0.5, 3, 7.3, 30]) {
    const all = posts(long);
    assert.ok(all[0] >= 0 && (all.at(-1) ?? 0) <= long);
    all.slice(1).forEach((u, k) => {
      assert.ok(Math.abs(u - all[k] - (all[1] - all[0])) < 1e-9);
    });
  }
});
test("a covered bridge is mostly glass between a floor and a roof, with the light under the roof", () => {
  assert.equal(made.glass.length, 4 * 18);
  assert.ok(Math.min(...heights(made.frame)) >= 70 - row.tall - 1e-6);
  assert.ok(Math.max(...heights(made.frame)) <= 70 + row.over + 1e-6);
  assert.ok(Math.max(...heights(made.light)) < 70 - row.head);
});
test("thirty metres stay cheap and every number is real", () => {
  const all = [...made.glass, ...made.frame, ...made.light];
  assert.ok(all.every(Number.isFinite));
  assert.ok(all.length / 9 < 1500, `${all.length / 9}`);
});
