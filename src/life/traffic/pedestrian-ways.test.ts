import assert from "node:assert/strict";
import { test } from "node:test";
import { walkways } from "./pedestrian-ways.ts";

const raw = [
  [1, 10, 11, 0, 0, 0, 3, 4],
  [2, 11, 12, 0, 100, 0, 100, 10],
];

test("a way is made when it is first asked for, and stays the same one", () => {
  const { wayAt, walked } = walkways(raw, 64);
  assert.equal(walked.size, 0);
  assert.deepEqual(wayAt(0), {
    kind: 1,
    ends: [10, 11],
    at: [0, 0, 3, 4],
    far: [0, 5],
    long: 5,
    fits: null,
    done: -1e9,
  });
  assert.equal(wayAt(0), wayAt(0));
  assert.equal(walked.size, 1);
});

test("junctions and cells know their ways before any way is made", () => {
  const { meets, near } = walkways(raw, 64);
  assert.deepEqual(meets.get(11), [0, 1]);
  assert.deepEqual([...(near.get("1,0") ?? [])], [1]);
});
