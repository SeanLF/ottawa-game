import assert from "node:assert/strict";
import { test } from "node:test";
import { stepped } from "./stick-repeat.ts";

const held = (lean: number, seconds: number, dt = 1 / 60): number => {
  let wait = 0,
    sum = 0;
  for (let t = 0; t < seconds; t += dt) {
    const [step, now] = stepped(wait, lean, dt);
    wait = now;
    sum += step;
  }
  return sum;
};
test("a short push is one step, a long one goes on, and a stick at rest does nothing", () => {
  assert.equal(held(1, 0.1), 1);
  assert.equal(held(-1, 0.1), -1);
  assert.ok(held(1, 1) >= 4);
  assert.equal(held(0.3, 1), 0);
});
