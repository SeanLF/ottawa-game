import assert from "node:assert/strict";
import { test } from "node:test";
import { loop } from "./drive-belt.ts";

const two = loop([
    [0, 0, 1],
    [10, 0, 1],
  ]),
  wedge = loop([
    [-1, 0.2, 0.2],
    [0.4, 0.35, 0.12],
    [0.1, 0.1, 0.1],
  ]);
test("a belt round two equal wheels is twice their distance and one round", () =>
  assert.ok(Math.abs(two.length - (20 + 2 * Math.PI)) < 1e-9));
test("the belt has no gap anywhere, also where a run meets a wheel, and it closes", () => {
  for (const one of [two, wedge])
    for (let s = 0, was = one.at(0); s <= one.length; s += 0.01) {
      const p = one.at(s);
      assert.ok(Math.hypot(p.x - was.x, p.y - was.y) < 0.0101, `${s}`);
      was = p;
    }
});
test("above it runs ahead and below it lies still on the ground, so it goes back there", () => {
  const top = two.at(Math.PI + 5),
    low = two.at(Math.PI * 2 + 10 + 5);
  assert.ok(Math.abs(top.y - 1) < 1e-9 && Math.cos(top.turn) > 0.99);
  assert.ok(Math.abs(low.y + 1) < 1e-9 && Math.cos(low.turn) < -0.99);
});
