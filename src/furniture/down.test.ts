import assert from "node:assert/strict";
import { test } from "node:test";
import { absent, nearestOf, spanOf, takenOut, type Thing } from "./down.ts";
import { ALWAYS, grouped, PANEL, type Part } from "./parts.ts";

const part = (shape: string, x: number, y: number, more: Partial<Part> = {}): Part => ({
  shape,
  x,
  y,
  up: 0,
  turn: 0,
  long: 1,
  size: 1,
  tone: [1, 1, 1, 0],
  reach: 200,
  near: 40,
  city: 1,
  months: ALWAYS,
  ...more,
});
test("only what fell leaves its group, and it comes back as it was", () => {
  const sign = part("stop_sign", 10, 20),
    groups = grouped([sign, part("stop_sign", 30, 20), part("bin", 10, 20)], () => 70),
    was = groups.map((g) => [...g.places]),
    taken = takenOut([sign], groups);
  assert.equal(taken.length, 1);
  assert.equal(groups.flatMap((g, k) => [...g.places].filter((v, n) => v !== was[k][n])).length, 1);
  for (const t of taken) t.back();
  assert.deepEqual(
    groups.map((g) => [...g.places]),
    was,
  );
});
test("a fence has a gap where a part of it lies, and nowhere else", () => {
  const span = spanOf({ x: 0, y: 0, turn: 0, long: 1 }),
    fence: Thing = { name: "fence_board", x: 0, y: 0, cell: "0,0", spots: [], span, of: { city: 1, months: ALWAYS } },
    gone = absent();
  gone.add(fence);
  assert.deepEqual(
    [gone.fence(0, 0), gone.fence(PANEL * 0.4, 0), gone.fence(PANEL, 0), gone.fence(0, 1)],
    [true, true, false, false],
  );
  gone.drop(fence);
  assert.equal(gone.fence(0, 0), false);
});
test("a post that lies there stops nobody", () => {
  const spots = [{ x: 5.123, y: -7.456, r: 0.1 }],
    post: Thing = { name: "stop_sign", x: 5.123, y: -7.456, cell: "0,-1", spots, of: { city: 1, months: ALWAYS } },
    gone = absent();
  gone.add(post);
  assert.equal(gone.post(spots[0]), true);
  assert.equal(gone.post({ x: 6.2, y: -7.456 }), false);
  assert.equal(nearestOf(post, 0, 0), spots[0]);
});
