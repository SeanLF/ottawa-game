import assert from "node:assert/strict";
import { test } from "node:test";
import { gait, type Name, pace } from "./gait.ts";

const acts: Record<Name, number[]> = { walk: [0, 26, 24, 1.4], run: [26, 23, 30, 3.1], stand: [49, 142, 8, 0], look: [191, 72, 8, 0], ride: [263, 142, 8, 0] };
const go = (g: ReturnType<typeof gait>, speed: number, seconds: number, fps = 60, riding = false) => { for (let k = 0; k < seconds * fps; k += 1) pace(g, acts, speed, riding, false, 1 / fps); return g; };
test("the feet keep up with the ground at walking speed, at any frame rate", () => {
  const g = gait();
  go(g, 1.4, 1);
  const a = g.at.walk;
  go(g, 1.4, 0.5);
  assert.ok(Math.abs(((g.at.walk - a + 26) % 26) - 12) < 0.5);
  assert.ok(Math.abs(go(gait(), 1.4, 1, 30).at.walk - go(gait(), 1.4, 1, 120).at.walk) < 0.01);
});
test("walk goes over into run with the same foot in front", () => {
  const g = go(gait(), 1.4, 0.8), k = g.at.walk / 26;
  pace(g, acts, 5, false, false, 1e-6);
  assert.equal(g.now, "run");
  assert.ok(Math.abs(g.at.run / 23 - k) < 0.01);
});
test("a speed around the limit does not flicker between two motions", () => {
  const g = go(gait(), 2.6, 1);
  let turns = 0, was = g.now;
  for (let k = 0; k < 120; k += 1) { pace(g, acts, 2.75 + (k % 2 ? 0.2 : -0.2), false, false, 1 / 60); if (g.now !== was) { turns += 1; was = g.now; } }
  assert.ok(turns <= 1);
});
test("standing still you look around after a while and then stand again", () => {
  const g = go(gait(), 0, 9.5);
  assert.equal(g.now, "look");
  assert.equal(go(g, 0, 9.2).now, "stand");
  assert.equal(go(g, 0, 0.1, 60, true).now, "ride");
});
