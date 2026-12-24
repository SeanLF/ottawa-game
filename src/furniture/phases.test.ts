import assert from "node:assert/strict";
import { test } from "node:test";
import { lamp, round, side, sign } from "./phases.ts";

const times = Array.from({ length: Math.round(round * 4) }, (_, k) => k / 4);
test("two streets that cross never have green or amber at the same time", () => {
  for (const c of [0, 7, 130]) for (const t of times) assert.ok(lamp(c, 0, t) === "red" || lamp(c, 1, t) === "red", `crossing ${c} at ${t}`);
});
test("nobody is shown the walking man while the street they cross has green or amber", () => {
  for (const c of [0, 7, 130]) for (const t of times) for (const way of [0, 1] as const) if (sign(c, way, t) !== "wait") assert.equal(lamp(c, way ? 0 : 1, t), "red");
});
test("each street gets a turn in every round, and green ends in amber", () => {
  for (const way of [0, 1] as const) {
    const seen = times.map((t) => lamp(3, way, t));
    assert.deepEqual([...new Set(seen)].sort(), ["amber", "green", "red"]);
    seen.forEach((now, k) => { if (now !== "green" && seen[(k + seen.length - 1) % seen.length] === "green") assert.equal(now, "amber"); });
  }
});
test("a street has the same lamp in both of its directions", () => {
  assert.equal(side(0.4, Math.cos(0.4), Math.sin(0.4)), side(0.4, -Math.cos(0.4), -Math.sin(0.4)));
  assert.notEqual(side(0.4, Math.cos(0.4), Math.sin(0.4)), side(0.4, -Math.sin(0.4), Math.cos(0.4)));
});
