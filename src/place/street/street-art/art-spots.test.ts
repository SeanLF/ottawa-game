import assert from "node:assert/strict";
import { test } from "node:test";
import {
  APART,
  apart,
  boxOf,
  type Drawing,
  groupsIn,
  type Mark,
  NEAR,
  type Paving,
  RIM,
  type Sort,
  type Spot,
  spaced,
} from "./art-spots.ts";

const one = (sort: Sort, metres: [number, number], id: string): Drawing => ({ id, sort, metres, at: [0, 0, 1, 1] });
const drawings: Drawing[] = [
  one("game", [1, 4], "hopscotch"),
  ...Array.from({ length: 20 }, (_, k) => one("whole", k % 3 ? [1, 1] : [2, 1], `d${k}`)),
  one("half", [1, 1], "half-d1"),
  one("half", [2, 1], "half-d3"),
  one("scribble", [0.5, 0.5], "s1"),
  one("scribble", [0.5, 0.5], "s2"),
  one("scribble", [0.5, 0.5], "s3"),
  one("stick", [0.3, 0.2], "c1"),
  one("stick", [0.3, 0.2], "c2"),
];
const lane = (v: number) => 2.4 - Math.abs((((v % 64) + 64) % 64) - 32),
  city: Paving = { stone: (x, y) => Math.max(lane(x), lane(y)), free: () => true };
const spots: Spot[] = [
    ["playground", 300, 300, 12],
    ["school", 120, 420, 40],
    ["market", 460, 90, 10],
  ],
  blocks = [0, 1, 2, 3].flatMap((i) => [0, 1, 2, 3].map((j) => [i, j]));
const all = (places = spots, paving = city, round = 0): Mark[] =>
  spaced(blocks.flatMap(([i, j]) => groupsIn(i, j, 128, drawings, places, paving, round))).flatMap((g) => g.marks);
const sort = (m: Mark) => drawings[m.which].sort,
  drawn = (m: Mark) => ["game", "whole", "half"].includes(sort(m)),
  far = (a: { x: number; y: number }, b: { x: number; y: number }) => Math.hypot(a.x - b.x, a.y - b.y);
test("every drawing lies on the paving with all its corners, and none on another", () => {
  const marks = all(),
    boxes = marks.map((m) => boxOf(m, drawings));
  assert.ok(marks.length > 20, `${marks.length}`);
  for (const b of boxes)
    for (const [p, q] of [
      [-1, -1],
      [1, -1],
      [1, 1],
      [-1, 1],
    ])
      assert.ok(city.stone(b.x + b.c * p * b.w - b.s * q * b.h, b.y + b.s * p * b.w + b.c * q * b.h) > RIM);
  boxes.forEach((a, k) => {
    for (const b of boxes.slice(k + 1)) assert.ok(apart(a, b, 0));
  });
});
test("children draw together: never one drawing alone, never more than seven, then nothing for a while", () => {
  const marks = all().filter(drawn);
  for (const m of marks) {
    const near = marks.filter((o) => far(m, o) < 12).length;
    assert.ok(near >= 3 && near <= 7, `${near}`);
    assert.ok(!marks.some((o) => far(m, o) > 13 && far(m, o) < APART - 13));
  }
  assert.ok(new Set(marks.map((m) => m.size.toFixed(1))).size > 3);
});
test("beside the unfinished drawing lies the chalk", () => {
  const marks = all(),
    open = marks.filter((m) => sort(m) === "half"),
    sticks = marks.filter((m) => sort(m) === "stick");
  assert.ok(open.length > 2 && sticks.length >= open.length * 0.8);
  assert.ok(sticks.filter((s) => open.some((o) => far(s, o) < 1.8)).length >= sticks.length * 0.8);
});
test("hopscotch lies along the path at the playground and the school, not at the market", () => {
  const games = all().filter((m) => sort(m) === "game");
  for (const [kind, x, y, reach] of spots)
    assert.equal(
      games.some((g) => far(g, { x, y }) < reach + NEAR + 6),
      kind !== "market",
      kind,
    );
  for (const { x, y, turn } of games) {
    const down = lane(x) > lane(y) ? Math.abs(Math.cos(turn)) : Math.abs(Math.sin(turn));
    assert.ok(down > 0.95, `${down}`);
  }
});
test("a playground in the grass has its drawings on the nearest paving, and none when that is too far", () => {
  const path: Paving = { stone: (_, y) => 2.4 - Math.abs(y - 200), free: () => true },
    near = all([["playground", 260, 230, 10]], path).filter(drawn),
    away = all([["playground", 260, 260, 10]], path).filter((m) => sort(m) === "game");
  assert.ok(near.some((m) => far(m, { x: 260, y: 230 }) < 45));
  assert.equal(away.length, 0);
});
test("the same drawing does not come twice within forty metres, nor the same scribble in one group", () => {
  const loose = all().filter((m) => sort(m) === "scribble" || sort(m) === "stick");
  loose.forEach((a, k) => {
    for (const b of loose.slice(k + 1)) assert.ok(a.which !== b.which || far(a, b) > 12);
  });
  const marks = all().filter((m) => sort(m) === "whole");
  marks.forEach((a, k) => {
    for (const b of marks.slice(k + 1)) assert.ok(a.which !== b.which || far(a, b) > 40, drawings[a.which].id);
  });
});
test("the same place has the same drawings tomorrow, until rain has washed them off", () => {
  assert.deepEqual(all(), all());
  assert.notDeepEqual(all(), all(spots, city, 1));
});
test("nothing is drawn under a tree, a rail or a wall", () => {
  assert.equal(all(spots, { ...city, free: () => false }).length, 0);
});
