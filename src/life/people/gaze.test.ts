import assert from "node:assert/strict";
import { test } from "node:test";
import { gaze, MOST, packedLook, sight } from "./gaze.ts";

const seeds = Array.from({ length: 400 }, (_, k) => k * 7 + 1),
  share = (hit: (seed: number) => boolean) => seeds.filter(hit).length / seeds.length;
test("some look at you when you pass in front, nobody looks at you from behind or far away", () => {
  const you = { far: 3, turn: 0.8 };
  assert.ok(Math.abs(share((s) => gaze(5, s, you, null) === 0.8) - 0.4) < 0.08);
  assert.equal(
    share((s) => gaze(5, s, { far: 3, turn: 2.6 }, null) === MOST),
    0,
  );
  assert.equal(
    share((s) => gaze(5, s, { far: 9, turn: 0.8 }, null) === 0.8),
    0,
  );
});
test("two who walk together look at each other now and then", () => {
  const seen = share((s) => gaze(12, s, null, { far: 0.7, turn: -1.5 }) === -0.95);
  assert.ok(seen > 0.35 && seen < 0.55);
});
test("most people look where they go", () => {
  assert.ok(share((s) => gaze(3, s, null, null) === 0) > 0.7);
});
test("no neck turns further than a neck can", () => {
  for (const s of seeds)
    for (const turn of [-1.49, 1.49]) assert.ok(Math.abs(gaze(2, s, { far: 1, turn }, { far: 1, turn })) <= MOST);
});
test("left is positive", () => {
  assert.ok(sight({ x: 0, y: 0, face: 0 }, { x: 1, y: 1 }).turn > 0);
});
test("the pieces somebody wears survive the packing", () => {
  for (const pieces of [0, 15, 79])
    for (const look of [-9, 0, 9]) assert.equal(Math.floor(packedLook(pieces, look)), pieces);
});
