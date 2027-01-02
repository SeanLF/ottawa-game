import assert from "node:assert/strict";
import { test } from "node:test";
import { apart, enters, planted, pushed } from "./obstacles.ts";

test("a post keeps a body at its own edge plus the space it needs", () => {
  const posts = [
    { x: 0, y: 0, r: 1 },
    { x: 10, y: 0, r: 0.5 },
  ];
  assert.equal(planted(posts, 1.3, 0), true);
  assert.equal(planted(posts, 1.4, 0), false);
  assert.equal(planted(posts, 10.8, 0), true);
  assert.equal(planted(posts, 10.9, 0), false);
  assert.equal(planted([], 0, 0), false);
});
test("a moving post pushes whoever stands in its way", () => {
  const p = { x: 0, y: 0 };
  assert.equal(pushed(p, [{ x: 2, y: 0, r: 1, moving: true }]), true);
  assert.equal(pushed(p, [{ x: 2.2, y: 0, r: 1, moving: true }]), false);
  assert.equal(pushed(p, [{ x: 2, y: 0, r: 1 }]), false);
  assert.equal(pushed(p, []), false);
});
test("a walker enters a post only when passing its edge and getting closer to it", () => {
  const p = { x: 0, y: 0 };
  assert.equal(enters(p, 1, 0, [{ x: 2, y: 0, r: 1 }]), true);
  assert.equal(enters(p, 1, 0, [{ x: 2.2, y: 0, r: 1 }]), false);
  assert.equal(enters(p, 1, 0, [{ x: -2, y: 0, r: 1 }]), false);
  assert.equal(enters({ x: 1.1, y: 0 }, 1, 0, [{ x: 1.2, y: 0, r: 1 }]), false);
  assert.equal(enters(p, 1, 0, []), false);
});
test("two bodies too close push apart, and bodies at the edge or apart do not", () => {
  const near = (got: [number, number], want: [number, number]) =>
    assert.ok(Math.abs(got[0] - want[0]) < 1e-12 && Math.abs(got[1] - want[1]) < 1e-12, `${got}`);
  near(apart(0.5, 0, 1, 2), [1, 0.5]);
  near(apart(0.3, 0.4, 1, 2), [0.2, 1.1]);
  near(apart(1, 0, 1, 2), [0, 0]);
  near(apart(0.005, 0, 1, 2), [0, 0]);
});
