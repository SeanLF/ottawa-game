import assert from "node:assert/strict";
import { test } from "node:test";
import { smallOf } from "./small-textures.ts";

test("a phone gets the packed small scan only when the spare small file exists", () => {
  const known = new Set(["brick-c", "brick-n"]);
  assert.equal(smallOf("brick-c", true, known), "./scans/small/brick-c.ktx2");
  assert.equal(smallOf("brick-c", false, known), "./scans/brick-c.webp");
  assert.equal(smallOf("sky-noon", true, known), "./scans/sky-noon.webp");
  assert.equal(smallOf("brick-s", true, known), "./scans/brick-s.webp");
});
