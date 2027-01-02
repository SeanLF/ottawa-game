import assert from "node:assert/strict";
import { test } from "node:test";
import { bendy, follows, hinge, jointInk, jointLimit, rearOf } from "./articulation.ts";

test("the tail stays on the joint and trails a turn", () => {
  const from = { x: 0, y: 0, face: 0 },
    to = { x: 0.4, y: 0.01, face: 0.05 };
  const angle = follows(from, to, 0),
    rear = rearOf(to, angle);
  assert.ok(angle < 0);
  assert.ok(Math.abs(rear.x - to.x - hinge * Math.cos(to.face)) < 1e-12);
  assert.ok(Math.abs(bendy.front - hinge - rear.rear - bendy.long) < 0.01);
});
test("forward travel straightens the joint and reversing cannot jackknife", () => {
  const from = { x: 0, y: 0, face: 0 },
    forward = { ...from, x: 0.4 },
    back = { ...from, x: -0.4 };
  assert.ok(follows(from, forward, 0.5) < 0.5);
  assert.ok(follows(from, back, 0.5) > 0.5);
  assert.equal(follows(from, back, jointLimit(2)), jointLimit(2));
  assert.ok(jointInk(0.5, true) > jointInk(0.5));
});
