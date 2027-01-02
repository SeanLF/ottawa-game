import assert from "node:assert/strict";
import { test } from "node:test";
import { high, type Way } from "./high-track.ts";

const span = (s: number): number => (s >= 100 && s < 150 ? 1 : 0);
test("a bus stays on a deck that goes on behind the span, as on Rideau Street in front of the Château", () => {
  const way: Way = { kind: span, over: (s) => (s < 90 || s > 172 ? null : s < 150 ? 9 : 9 - (s - 150) * 0.4) };
  assert.deepEqual(
    [80, 95, 120, 151, 165, 170, 175].map((s) => high(way, s)),
    [false, true, true, true, true, false, false],
  );
});
test("a way under a bridge stays under it", () => {
  assert.equal(high({ kind: () => 0, over: (s) => (s > 40 && s < 60 ? 6 : null) }, 50), false);
  assert.equal(high({ kind: span, over: (s) => ((s > 90 && s < 160) || (s > 200 && s < 220) ? 6 : null) }, 210), false);
});
