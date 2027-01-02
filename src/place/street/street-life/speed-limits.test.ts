import assert from "node:assert/strict";
import { test } from "node:test";
import { over, posted } from "./speed-limits.ts";

test("the sign shows the limit of the street in tens, and nothing off the road", () => {
  assert.deepEqual(
    [30, 40, 50, 60, 100].map((k) => posted(k / 3.6)),
    [30, 40, 50, 60, 100],
  );
  assert.equal(posted(45 / 3.6), 50, "no sign says 45");
  assert.equal(posted(null), 0);
});
test("it turns red one kilometre over the limit, never at the limit and never without a sign", () => {
  assert.deepEqual(
    [
      [50, 50],
      [51, 50],
      [120, 0],
    ].map(([kmh, sign]) => over(kmh, sign)),
    [false, true, false],
  );
});
