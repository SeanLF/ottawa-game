import assert from "node:assert/strict";
import { test } from "node:test";
import { type Far, zooms } from "./camera-zoom.ts";

const NOTCH = 0.15,
  turn = (from: Far, out: number, times: number): Far =>
    Array.from({ length: times }).reduce<Far>((now) => zooms(now, out), from);
const behind: Far = { far: 1, owed: 0, eyes: false };
test("in a few notches he looks out of his own eyes, and one notch back he is seen from behind", () => {
  const inside = turn(behind, -NOTCH, 5);
  assert.equal(inside.eyes, true);
  const out = zooms(inside, NOTCH);
  assert.ok(!out.eyes && out.far < 1);
});
test("a slow finger on a trackpad gets there too, and the camera never goes past its ends", () => {
  assert.equal(turn(behind, -0.01, 100).eyes, true);
  assert.equal(turn({ ...behind, eyes: true }, 0.01, 30).eyes, false);
  const most = turn(behind, NOTCH, 50);
  assert.ok(most.far > 2 && most.far < 2.5);
  assert.ok(zooms(most, -NOTCH).far < most.far);
});
test("in his eyes more of the same changes nothing", () => {
  const inside = { ...behind, eyes: true };
  assert.deepEqual(turn(inside, -NOTCH, 20), inside);
});
