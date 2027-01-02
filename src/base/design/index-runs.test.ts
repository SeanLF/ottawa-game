import assert from "node:assert/strict";
import { test } from "node:test";
import { joined, runs } from "./index-runs.ts";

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

test("joined pieces stay in order, keep to the span and leave no two neighbours that still fit together", () => {
  const index = Uint32Array.from({ length: 30000 }, (_, k) => Math.floor(k / 3) + (k % 3)),
    list = runs(index, 300);
  for (const most of [1, 302, 1000, 2500, 1e6]) {
    const groups = joined(list, most),
      span = (all: typeof list) => Math.max(...all.map((r) => r.high)) - Math.min(...all.map((r) => r.low));
    assert.deepEqual(groups.flat(), list);
    for (const [k, group] of groups.entries()) {
      assert.ok(group.length === 1 || span(group) <= most);
      if (k) assert.ok(span([...groups[k - 1], group[0]]) > most);
    }
  }
  assert.deepEqual(joined([], 10), []);
});
