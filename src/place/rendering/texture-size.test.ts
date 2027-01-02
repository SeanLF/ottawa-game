import assert from "node:assert/strict";
import { test } from "node:test";
import { fits } from "./texture-size.ts";

test("a surface scan shrinks to the size of a phone, a wide sky and a small picture stay", () => {
  assert.equal(fits(1024, 1024, 512), 512);
  assert.equal(fits(3072, 792, 512), 3072);
  assert.equal(fits(256, 256, 512), 256);
  assert.equal(fits(1024, 1024, Infinity), 1024);
});
