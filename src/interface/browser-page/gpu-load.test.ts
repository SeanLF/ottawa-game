import assert from "node:assert/strict";
import { test } from "node:test";
import { share } from "./gpu-load.ts";

test("a load is a share of the frame time, capped at all of it, or not told", () => {
  assert.equal(share(0, 16), 0);
  assert.equal(share(4, 16), 25);
  assert.equal(share(20, 16), 100);
  assert.equal(share(null, 16), null);
  assert.equal(share(4, 0), null);
});
