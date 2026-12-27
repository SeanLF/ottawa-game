import assert from "node:assert/strict";
import { test } from "node:test";
import { bent, lampsAmong, lines, paced, pairsOf, sag, type Spot } from "./street.ts";

test("a round corner starts and ends on the straight parts and never turns by more than twenty degrees at once", () => {
  const line = bent([
      [0, 0],
      [100, 0],
      [100, 100],
    ]),
    way = line.slice(1).map((b, k) => Math.atan2(b[1] - line[k][1], b[0] - line[k][0]));
  assert.deepEqual(
    [line[0], line.at(-1)],
    [
      [0, 0],
      [100, 100],
    ],
  );
  assert.ok(way.slice(1).every((a, k) => Math.abs(a - way[k]) < 0.35));
});
test("points are as far apart along a line as asked, also round its corners", () => {
  const at = paced(
    [
      [0, 0],
      [10, 0],
      [10, 10],
    ],
    4,
    2,
  );
  assert.deepEqual(
    at.map(({ x, y }) => [x, y]),
    [
      [2, 0],
      [6, 0],
      [10, 0],
      [10, 4],
      [10, 8],
    ],
  );
});
test("poles stand beside the road on both sides, and none in a crossing", () => {
  const road = (x: number, y: number) => ({ off: Math.min(Math.abs(y) - 6, Math.abs(x - 85) - 6) }),
    pairs = pairsOf(
      [
        [0, 0],
        [170, 0],
      ],
      road,
    );
  assert.equal(pairs[2], null);
  for (const p of pairs) if (p) for (const d of [p.left, p.right]) assert.ok(d > 6.5 && d < 7.6);
});
test("gas lamps are fewer than today's posts and keep their distance", () => {
  const posts = Array.from({ length: 40 }, (_, k): Spot => [k * 9, 3]),
    some = lampsAmong(posts, 38);
  assert.ok(some.length > 4 && some.length < 12);
  for (const a of some) for (const b of some) assert.ok(a === b || Math.hypot(a[0] - b[0], a[1] - b[1]) > 20);
});
test("a wire hangs lowest in its middle and not at all at its ends", () => {
  assert.deepEqual([sag(0, 0.5), sag(0.5, 0.5), sag(1, 0.5)], [0, 0.5, 0]);
});
test("in 1893 the horse trams have Sussex and Sparks to themselves, the electric ones four other lines", () => {
  assert.deepEqual(
    lines.map((l) => [l.name, l.by]),
    [
      ["Rideau and Albert", "electric"],
      ["Bank Street", "electric"],
      ["Elgin Street", "electric"],
      ["Dalhousie and St. Patrick", "electric"],
      ["Sussex, Sparks and Wellington", "horse"],
    ],
  );
});
