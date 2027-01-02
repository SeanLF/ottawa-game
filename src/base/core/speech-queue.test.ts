import assert from "node:assert/strict";
import test from "node:test";
import { EMPTY, joins, next, speaks } from "./speech-queue.ts";

test("two achievements at once are read one after the other, and of many only the last ones", () => {
  let line = joins(joins(EMPTY, "bike", 2), "thief", 2);
  assert.equal(next(line, 0), "bike");
  line = speaks(line, "bike", 9);
  assert.deepEqual([next(line, 5), next(line, 9)], [null, "thief"]);
  for (const id of ["a", "b", "c", "c"]) line = joins(line, id, 2);
  assert.deepEqual(line.waits, ["b", "c"]);
});
