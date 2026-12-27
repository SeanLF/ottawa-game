import assert from "node:assert/strict";
import { test } from "node:test";
import { beforeFront, front, warmed } from "./wave.ts";

test("the front covers the height-adjusted reach in three seconds", () => {
  for (const [lift, reach] of [[-5, 600], [0, 600], [150, 2400], [1000, 5000]]) assert.equal(front(3, lift), reach);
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

test("warmup releases on completion, failure or the deadline", async () => {
  const pending = new Promise<void>(() => {});
  assert.equal(await warmed(Promise.resolve(), pending), "ready");
  assert.equal(await warmed(Promise.reject(new Error("compile failed")), pending), "failed");
  assert.equal(await warmed(pending, Promise.resolve()), "deadline");
});
