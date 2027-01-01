import assert from "node:assert/strict";
import { test } from "node:test";
import { inFront } from "../inside/lanes.ts";
import { castTo, clearOf, inMonth, levelAt, monthsOf, pick, standing, under } from "./pieces.ts";
import type { Kind } from "../design/item-kind.ts";
import { standSpans } from "./parts.ts";

const chair: Kind = {
  name: "chair",
  city: 1,
  see: 100,
  near: 20,
  months: [5, 9],
  looks: [
    { share: 3, parts: [["cafe_chair", 1, 0]] },
    {
      parts: [
        ["cafe_chair", 1, 0],
        ["cafe_table", 0, 2],
      ],
    },
  ],
  tints: ["#ff0000", "#00ff00"],
  solid: [
    [0, 0, 0.3],
    [0, 1, 0.3],
  ],
};
const seeds = Array.from({ length: 400 }, (_, k) => k * 23);
test("things that stand from November to March stand in January and not in July", () => {
  const winter = monthsOf([11, 3]);
  assert.deepEqual(
    [1, 2, 3, 4, 7, 10, 11, 12].filter((m) => inMonth(winter, m)),
    [1, 2, 3, 11, 12],
  );
});
test("a look with three shares of four is picked three times out of four", () => {
  const first = Array.from({ length: 1000 }, (_, k) => pick(chair.looks, k / 1000)).filter(
    (l) => l === chair.looks[0],
  ).length;
  assert.equal(first, 750);
});
test("the side of a thing lies to the left of where it faces", () => {
  const [{ stands }] = [standing([chair], [[0, 10, 20, 0, 5]])];
  assert.deepEqual(
    stands.map((s) => [s.x, s.y]),
    [
      [10, 20],
      [10, 21],
    ],
  );
});
test("the same number gives the same thing, and different numbers give both looks and both colours", () => {
  const rows = seeds.map((s) => [0, 0, 0, 0, s] as [number, number, number, number, number]),
    one = standing([chair], rows).parts;
  assert.deepEqual(standing([chair], rows).parts, one);
  assert.equal(new Set(one.map((p) => p.shape)).size, 2);
  assert.equal(new Set(one.map((p) => p.tone.slice(0, 3).join())).size, 2);
});
test("a lamp throws its shadow from any distance, a bench only from nearby, and a cover never", () => {
  assert.deepEqual([castTo(5.4), castTo(0.9), castTo(0.05)], [Infinity, 60, 0]);
});
test("a thing far away is drawn simply, and one without a simple form keeps its far form", () => {
  assert.deepEqual(
    [levelAt(20, 40, true), levelAt(60, 40, true), levelAt(200, 40, true), levelAt(200, 40, false)],
    ["near", "far", "speck", "far"],
  );
});

test("a thing is low only when all its shapes at their largest are", () => {
  const top = (shape: string): number => ({ bench: 0.85, shade: 2.4 })[shape] ?? 9;
  assert.equal(under({ looks: [{ parts: [["bench"]] }] }, top), true);
  assert.equal(under({ looks: [{ parts: [["bench"]] }, { parts: [["bench"], ["shade"]] }] }, top), false);
  assert.equal(under({ looks: [{ parts: [["bench"]] }], size: [1, 1.6] }, top), false);
});

test("furniture collision matches the selected parts, scale and set height", () => {
  const item: Kind = { ...chair, looks: [{ parts: [["seat", 1, 0, 0.125]] }] },
    { parts, stands } = standing([item], [[0, 10, 20, 0, 5, 80, 2]]),
    spans = standSpans(
      parts,
      () => 70,
      () => ({ min: { y: -0.125 }, max: { y: 0.75 } }),
    );
  for (const stand of stands) {
    assert.ok(stand.foot);
    assert.deepEqual(spans.get(String(stand.foot)), { bottom: 80, top: 81.75 });
  }
});

const lamp: Kind = { ...chair, name: "lamp_town", solid: [[0, 0, 0.2]] };
test("the clear ground before a door keeps things out, and a lamp moves sideways with its body", () => {
  const door = { at: [0, 0] as [number, number], out: [0, 1] as [number, number], half: 2, run: 1 },
    full = { ...door, level: 0, street: 0, to: "" },
    rows: Parameters<typeof clearOf>[1] = [
      [0, 1, 3, 0, 1],
      [1, 0, 2, 0, 2],
      [0, 6, 2, 0, 3],
    ],
    kept = clearOf([chair, lamp], rows, [full]),
    round = (v: number): number => Math.round(v * 100) / 100;
  assert.deepEqual(
    kept.map(([kind, x, y]) => [kind, round(x), y]),
    [
      [1, 2.41, 2],
      [0, 6, 2],
    ],
  );
  const { parts, stands } = standing([chair, lamp], kept),
    moved = [2.41, 2] as const;
  assert.ok(parts.every((p) => p.foot && !inFront(full, ...p.foot)));
  assert.ok(stands.every((s) => s.foot && !inFront(full, ...s.foot)));
  assert.ok(parts.some((p) => p.foot && round(p.foot[0]) === moved[0] && p.foot[1] === moved[1]));
  assert.ok(stands.some((s) => s.foot && round(s.foot[0]) === moved[0] && s.foot[1] === moved[1]));
});
