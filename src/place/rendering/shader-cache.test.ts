import assert from "node:assert/strict";
import { test } from "node:test";
import { keeping, returning } from "./shader-cache.ts";

test("a kept thing counts one more user, once, and its parts with it", () => {
  const keep = keeping(2),
    pipeline = { usedTimes: 1 },
    program = { usedTimes: 3 };
  keep(pipeline, program);
  keep(pipeline, program);
  assert.deepEqual([pipeline.usedTimes, program.usedTimes], [2, 4]);
});
test("past the limit nothing more is kept, so a last user still ends it", () => {
  const keep = keeping(1),
    late = { usedTimes: 1 };
  keep({ usedTimes: 1 });
  keep(late);
  assert.equal(late.usedTimes, 1);
});
test("a shader is kept only when it comes back, so what belongs to one visit is let go", () => {
  const keep = returning(8),
    once = { usedTimes: 1 },
    again = { usedTimes: 1 };
  keep("door of one visit", once);
  keep("door of one visit", once);
  keep("wall", { usedTimes: 1 });
  keep("wall", again);
  keep("wall", again);
  assert.deepEqual([once.usedTimes, again.usedTimes], [1, 2]);
});
