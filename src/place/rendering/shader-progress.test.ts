import assert from "node:assert/strict";
import { test } from "node:test";
import plan from "./shader-progress.json" with { type: "json" };
import { shadersOf } from "./shader-progress.ts";

test("while the first picture is still being looked through, the count is the expected one and never full", () => {
  assert.deepEqual(shadersOf({ asked: 10, done: 4, earlier: 0 }, false), {
    name: "shaders",
    all: plan.expected,
    done: 4,
    growing: true,
  });
  const more = shadersOf({ asked: 500, done: 500, earlier: 0 }, false);
  assert.ok(more.done < more.all);
});
test("once looked through, only what was really asked for counts", () => {
  const { all, done } = shadersOf({ asked: 90, done: 90, earlier: 0 }, true);
  assert.equal(all, 90);
  assert.equal(done, 90);
});
test("a later loading screen counts only the shaders asked for since the city was last open", () => {
  const { all, done } = shadersOf({ asked: 140, done: 135, earlier: 130 }, true);
  assert.deepEqual([done, all], [5, 10]);
});
