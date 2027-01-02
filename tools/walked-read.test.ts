import assert from "node:assert/strict";
import { test } from "node:test";
import { owners, pace } from "./walked-read.ts";

test("calls of one frame are added up, and the slow end is the mean of the slowest twentieth", () => {
  const calls = Array.from({ length: 40 }, (_, k): [number, number] => [k * 10, 4]);
  assert.deepEqual(pace([...calls, [390, 36]]), { frame: 10, frameSlow: 10, script: 4.9, scriptSlow: 22 });
  assert.equal(pace([...calls, [430, 4]]).frameSlow, 25);
});
test("an owner's still things are the ones that neither moved nor changed", () => {
  const one = { owner: "roof", drawn: true, moved: false, changed: false };
  assert.deepEqual(
    owners([{ ...one, owner: "car", drawn: false }, one, { ...one, moved: true }, { ...one, changed: true }]),
    [
      { owner: "roof", all: 3, drawn: 3, still: 1 },
      { owner: "car", all: 1, drawn: 0, still: 1 },
    ],
  );
});
