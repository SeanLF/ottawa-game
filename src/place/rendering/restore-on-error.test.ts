import assert from "node:assert/strict";
import { test } from "node:test";
import { whole } from "./restore-on-error.ts";

test("a picture that fails halfway leaves the renderer as it was, and the failure is still told", () => {
  const r: { target: string | null; depth: number } = { target: null, depth: -1 };
  let undone = 0;
  assert.throws(
    () =>
      whole(
        r,
        () => {
          r.target = "hidden";
          r.depth += 1;
          throw new Error("slip");
        },
        () => {
          undone += 1;
        },
      ),
    /slip/,
  );
  assert.deepEqual([r, undone], [{ target: null, depth: -1 }, 1]);
});
test("a picture that works keeps what it changed", () => {
  const r = { drawn: 0 };
  whole(r, () => {
    r.drawn += 1;
  });
  assert.equal(r.drawn, 1);
});
