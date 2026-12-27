import assert from "node:assert/strict";
import { test } from "node:test";
import { runs } from "./pieces.ts";

test("a mesh cut in pieces keeps every triangle, and each piece brings the corners it needs", () => {
  const index = Uint32Array.from({ length: 3000 }, (_, k) => Math.floor(k / 3) + (k % 3)),
    cut = runs(index, 300);
  assert.equal(cut.length, 4);
  assert.deepEqual(
    cut.flatMap(({ from, to }) => [...index.subarray(from, to)]),
    [...index],
  );
  for (const { from, to, low, high } of cut) {
    assert.ok(index.subarray(from, to).every((at) => at >= low && at < high));
    assert.ok(high - low <= 302);
  }
});
