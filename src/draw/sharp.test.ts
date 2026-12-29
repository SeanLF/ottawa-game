import assert from "node:assert/strict";
import { test } from "node:test";
import { begin, desk, held, judge } from "./sharp.ts";

test("a phone draws finely and never blurs, and a tablet saves memory", () => {
  assert.deepEqual(held(393, 852, 3), { most: 2, low: 1.25 });
  assert.deepEqual(held(852, 393, 3), { most: 2, low: 1.25 });
  assert.deepEqual(held(820, 1180, 2), { most: 1.5, low: 1 });
  assert.deepEqual(held(360, 740, 1), { most: 1, low: 1 });
});
test("a smooth phone gets sharper and a slow one stops at its floor", () => {
  const { most, low } = held(393, 852, 3);
  let s = begin(most, low);
  for (let k = 0; k < 40; k += 1) s = judge(s, 60, 1, most, low);
  assert.equal(s.now, 2);
  for (let k = 0; k < 40; k += 1) s = judge(s, 25, 1, most, low);
  assert.equal(s.now, low);
});
test("a slow computer may draw at five eighths of a fine screen and no lower, and a huge window still may", () => {
  assert.deepEqual(desk(1296, 774, 2), { most: 2, low: 1.25 });
  assert.deepEqual(desk(1728, 1032, 2), { most: 2, low: 1.25 });
  assert.deepEqual(desk(1296, 774, 1), { most: 1, low: 1 });
  assert.equal(desk(2560, 1440, 2).low, 1);
});
