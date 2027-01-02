import assert from "node:assert/strict";
import { test } from "node:test";
import { begin, desk, held, initial, judge } from "./resolution-steps.ts";

test("a phone draws finely and never blurs, and a tablet saves memory", () => {
  assert.deepEqual(held(393, 852, 3), { most: 1, low: 1 });
  assert.deepEqual(held(852, 393, 3), { most: 1, low: 1 });
  assert.deepEqual(held(852, 336, 3), { most: 1, low: 1 });
  assert.deepEqual(held(393, 659, 3), { most: 1, low: 1 });
  assert.deepEqual(held(820, 1180, 2), { most: 1.5, low: 1 });
  assert.deepEqual(held(1180, 820, 2), { most: 1.5, low: 1 });
  assert.deepEqual(held(360, 740, 1), { most: 1, low: 1 });
});
test("after a crash a phone stays at its floor and does not climb", () => {
  assert.deepEqual(initial(852, 336, 3, true, true), { most: 1, low: 1 });
  assert.deepEqual(initial(393, 659, 3, true, true), { most: 1, low: 1 });
  const { most, low } = initial(852, 336, 3, true, true);
  let s = begin(most, low);
  for (let k = 0; k < 40; k += 1) s = judge(s, 60, 1, most, low);
  assert.equal(s.now, 1);
});
test("a phone never climbs above one, because each step makes every full-screen picture larger", () => {
  const { most, low } = held(393, 852, 3);
  let s = begin(most, low);
  for (let k = 0; k < 40; k += 1) s = judge(s, 60, 1, most, low);
  assert.equal(s.now, 1);
});
test("a smooth screen gets sharper and a slow one stops at its floor", () => {
  const { most, low } = desk(1296, 774, 2);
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
