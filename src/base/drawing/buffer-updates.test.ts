import assert from "node:assert/strict";
import { test } from "node:test";
import { BufferAttribute } from "three";
import { sendRows } from "./buffer-updates.ts";

test("only the rows in use are sent, also when fewer are in use than a moment ago", () => {
  const a = new BufferAttribute(new Float32Array(160), 4);
  for (const n of [1, 2, 3]) sendRows(a, n);
  assert.deepEqual(a.updateRanges, [{ start: 0, count: 12 }]);
  assert.equal(a.version, 3);
  a.clearUpdateRanges();
  sendRows(a, 1);
  assert.deepEqual(a.updateRanges, [{ start: 0, count: 4 }]);
});
