import assert from "node:assert/strict";
import { test } from "node:test";
import { mixTint, readTint } from "./light-tints.ts";
import places from "./places.json" with { type: "json" };

test("two edge colours mix by their place along the loop, clamped to it", () => {
  const from: [number, number, number] = [0, 0.5, 1],
    to: [number, number, number] = [1, 0.5, 0];
  assert.deepEqual(mixTint(from, to, 0), from);
  assert.deepEqual(mixTint(from, to, 1), to);
  assert.deepEqual(mixTint(from, to, 0.5), [0.5, 0.5, 0.5]);
  assert.deepEqual(mixTint(from, to, -1), from);
  assert.deepEqual(mixTint(from, to, 2), to);
});
test("a glow row names two hex colours and a positive reach", () => {
  const glowing = places.filter((row) => "glow" in row) as { glow: { from: string; to: string; reach: number } }[];
  assert.ok(glowing.length > 0);
  for (const { glow } of glowing) {
    assert.match(glow.from, /^#[0-9a-f]{6}$/i);
    assert.match(glow.to, /^#[0-9a-f]{6}$/i);
    assert.ok(glow.reach > 0 && glow.reach <= 12);
    assert.deepEqual(readTint("#000000"), [0, 0, 0]);
    assert.deepEqual(readTint("#ffffff"), [1, 1, 1]);
  }
});
