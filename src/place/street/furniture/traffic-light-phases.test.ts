import assert from "node:assert/strict";
import { afterEach, test } from "node:test";
import rules from "../../../life/traffic/traffic.json" with { type: "json" };
import { lamp, round, side, sign, turns } from "./traffic-light-phases.ts";

const usual = { ...rules.lights },
  crossings = [0, 7, 130];
const times = () => Array.from({ length: Math.round(round() * 4) }, (_, k) => k / 4);
const tuned = [
  usual,
  { ...usual, main: 60, cross: 9 },
  { ...usual, clear: 1 },
  { ...usual, main: 5, cross: 5, clear: 20 },
];
afterEach(() => {
  Object.assign(rules.lights, usual);
});

test("two streets that cross never have green or amber together, also after the numbers are tuned", () => {
  for (const now of tuned) {
    Object.assign(rules.lights, now);
    for (const c of crossings)
      for (const t of times())
        assert.ok(lamp(c, 0, t) === "red" || lamp(c, 1, t) === "red", `${JSON.stringify(now)} crossing ${c} at ${t}`);
  }
});
test("nobody is shown the walking man while the street they cross has green or amber", () => {
  for (const now of tuned) {
    Object.assign(rules.lights, now);
    for (const c of crossings)
      for (const t of times())
        for (const way of [0, 1] as const) if (sign(c, way, t) !== "wait") assert.equal(lamp(c, way ? 0 : 1, t), "red");
  }
});
test("tuning the green while the page is open reaches the lamps as well as the cars", () => {
  const long = () => times().filter((t) => lamp(0, 0, t) === "green").length / 4;
  assert.equal(long(), usual.main);
  rules.lights.main = 40;
  assert.equal(long(), 40);
  assert.equal(turns.value[0], 40);
});
test("each street gets a turn in every round, and green ends in amber", () => {
  for (const way of [0, 1] as const) {
    const seen = times().map((t) => lamp(3, way, t));
    assert.deepEqual([...new Set(seen)].sort(), ["amber", "green", "red"]);
    seen.forEach((now, k) => {
      if (now !== "green" && seen[(k + seen.length - 1) % seen.length] === "green") assert.equal(now, "amber");
    });
  }
});
test("a street has the same lamp in both of its directions", () => {
  assert.equal(side(0.4, Math.cos(0.4), Math.sin(0.4)), side(0.4, -Math.cos(0.4), -Math.sin(0.4)));
  assert.notEqual(side(0.4, Math.cos(0.4), Math.sin(0.4)), side(0.4, -Math.sin(0.4), Math.cos(0.4)));
});
