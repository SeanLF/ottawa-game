import assert from "node:assert/strict";
import { test } from "node:test";
import { MOST, type Near, nigh, picked } from "./aboard.ts";

const none: ReadonlySet<number> = new Set();
const row = (count: number, mine = false): Near[] =>
  Array.from({ length: count }, (_, k) => ({ seed: k, far: count - k, mine, drives: false }));

test("at most one new person a frame is drawn in full, the nearest first", () => {
  const near = row(20);
  assert.equal(picked(near, none), 1);
  assert.equal(near[0].far, 1);
});

test("a full bus ends with the nearest in full and nobody lost", () => {
  let full = new Set<number>(),
    near = row(40);
  for (let k = 0; k < 60; k += 1) {
    near = row(40);
    full = new Set(near.slice(0, picked(near, full)).map((p) => p.seed));
  }
  assert.equal(full.size, MOST);
  assert.deepEqual(
    [...full].sort((a, b) => a - b),
    Array.from({ length: MOST }, (_, k) => 40 - MOST + k),
  );
  assert.equal(new Set(near.map((p) => p.seed)).size, 40);
});

test("two at nearly the same distance do not take turns", () => {
  const all = row(MOST + 1).map((p) => ({ ...p, far: p.seed === 0 ? 5.1 : p.seed === 1 ? 5 : 1 })),
    full = new Set(all.filter((p) => p.seed !== 1).map((p) => p.seed));
  const near = [...all];
  const count = picked(near, full);
  assert.ok(near.slice(0, count).some((p) => p.seed === 0));
  assert.ok(!near.slice(0, count).some((p) => p.seed === 1));
});

test("the driver of his own bus goes before passengers a little nearer, another driver does not", () => {
  const near = (mine: boolean): Near[] => [
    { seed: 1, far: 4, mine, drives: false },
    { seed: 2, far: 9, mine, drives: true },
  ];
  const his = near(true),
    other = near(false);
  picked(his, none);
  picked(other, none);
  assert.equal(his[0].seed, 2);
  assert.equal(other[0].seed, 1);
});

test("in his own vehicle he sees people in full from further away, and who is full stays so at the edge", () => {
  const at = (far: number, mine: boolean): Near => ({ seed: 7, far, mine, drives: false });
  assert.ok(nigh(at(13.9, false), none));
  assert.ok(!nigh(at(14.3, false), none));
  assert.ok(nigh(at(14.3, false), new Set([7])));
  assert.ok(nigh(at(13.9, true), none));
  assert.ok(!nigh(at(15, true), new Set([7])));
});
