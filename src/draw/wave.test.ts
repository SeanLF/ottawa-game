import assert from "node:assert/strict";
import { test } from "node:test";
import { beforeFront, blend, dreamAt, dreamed, dreamless, drifted, edgeSide, end, front, mayStart } from "./wave.ts";

test("the front covers the height-adjusted reach in three seconds", () => {
  for (const [lift, reach] of [
    [-5, 600],
    [0, 600],
    [150, 2400],
    [1000, 5000],
  ])
    assert.equal(front(3, lift), reach);
});

test("the front starts gently and accelerates until it runs out", () => {
  assert.equal(front(0, 150), 0);
  assert.ok(front(0.2, 150) < 15);
  for (const t of [0.2, 1, 2, 2.9, 3, 4]) {
    const r = front(t, 150);
    assert.ok(front(t + 0.1, 150) - r >= r - front(t - 0.1, 150) - 1e-8);
  }
  assert.equal(front(1000, 150), 100000);
});

test("a positioned reader changes sides at the front, and an unplaced reader waits", () => {
  const edge = { x: 10, y: 20, z: 30, w: -1 };
  assert.equal(beforeFront(edge, 39, 20), false);
  assert.equal(beforeFront(edge, 41, 20), true);
  assert.equal(beforeFront(edge), true);
  assert.equal(beforeFront({ ...edge, w: 0 }), false);
});

test("the dream edge is the front reach, smooth over the blend, and the other way when leaving", () => {
  const edge = { x: 10, y: 20, z: 100, w: 1 };
  assert.equal(dreamAt(edge, 110, 20), 0);
  assert.equal(dreamAt({ ...edge, w: 0 }, 110, 20), 1);
  assert.equal(dreamAt(edge, 10 + 100 - blend, 20), 1);
  assert.equal(dreamAt({ ...edge, w: 0 }, 10 + 100 - blend, 20), 0);
  assert.equal(dreamAt(edge, 10 + 100 + blend, 20), 0);
  assert.equal(dreamAt({ ...edge, w: 0 }, 10 + 100 + blend, 20), 1);
  assert.equal(dreamAt(edge, 10 + 100 - blend / 2, 20), 0.5);
  assert.equal(dreamAt({ ...edge, w: 0 }, 10 + 100 - blend / 2, 20), 0.5);
  assert.ok(dreamAt(edge, 10 + 100 - blend / 2 - 0.25, 20) > 0.5);
  assert.ok(dreamAt(edge, 10 + 100 - blend / 2 + 0.25, 20) < 0.5);
  assert.ok(dreamAt({ ...edge, w: 0 }, 10 + 100 - blend / 2 - 0.25, 20) < 0.5);
  assert.ok(dreamAt({ ...edge, w: 0 }, 10 + 100 - blend / 2 + 0.25, 20) > 0.5);
});

test("a place is dreamed on the near side of the edge when entering and far side when leaving", () => {
  const edge = { x: 10, y: 20, z: 100, w: 1 },
    leaving = { ...edge, w: 0 },
    mid = 100 - blend / 2;
  assert.equal(dreamed(edge, 10 + mid - 0.25, 20), true);
  assert.equal(dreamed(edge, 10 + mid + 0.25, 20), false);
  assert.equal(dreamed(leaving, 10 + mid - 0.25, 20), false);
  assert.equal(dreamed(leaving, 10 + mid + 0.25, 20), true);
  assert.equal(dreamed(edge, 10 + mid, 20), false);
  assert.equal(dreamed(leaving, 10 + mid, 20), false);
  assert.equal(dreamed(edge, 10 + 100 - blend, 20), true);
  assert.equal(dreamed(leaving, 10 + 100 - blend, 20), false);
  assert.equal(dreamed(edge, 110, 20), false);
  assert.equal(dreamed(leaving, 110, 20), true);
  assert.equal(dreamed(edge, 10 + 100 + blend, 20), false);
  assert.equal(dreamed(leaving, 10 + 100 + blend, 20), true);
});

test("a pending front releases when its destination is ready or its deadline expires", () => {
  assert.equal(mayStart(false, 1499, 1500), false);
  assert.equal(mayStart(true, 100, 1500), true);
  assert.equal(mayStart(false, 1500, 1500), true);
});

test("the dream is nowhere only while its front has not left and it is not on its way back", () => {
  assert.equal(dreamless({ z: 0, w: 1 }), true);
  assert.equal(dreamless({ z: 5, w: 1 }), false);
  assert.equal(dreamless({ z: 0, w: 0 }), false);
});

test("a wave that has run out stops showing an edge, and one past sight or at rest runs the other way", () => {
  assert.equal(edgeSide(end, end, false, 100), 0);
  assert.equal(edgeSide(50, end, false, 100), 1);
  assert.equal(edgeSide(150, end, false, 100), -1);
  assert.equal(edgeSide(50, end, true, 100), -1);
});

test("a wave left behind keeps widening, faster as it grows, until it is laid", () => {
  assert.equal(drifted(100, 1, true), 180);
  assert.equal(drifted(100, 1, false), 100);
  assert.equal(drifted(2e5, 1, true), 2e5);
});
