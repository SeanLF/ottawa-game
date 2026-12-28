import assert from "node:assert/strict";
import { test } from "node:test";
import { dyed } from "../houses/sink.ts";
import { finishAt, FINISHES, finishIndices } from "./part.ts";

test("walls keep brick, while trim, boards, metal and stone keep their own finish", () => {
  assert.equal(finishAt(dyed("#aa6644", "brick")[3]), "brick");
  assert.equal(finishAt(dyed("#c9c2b0", "plaster")[3]), "paint");
  assert.equal(finishAt(dyed("#e8e4d8", "boards")[3]), "boards");
  assert.equal(finishAt(dyed("#4a4c58", "metal")[3]), "metal");
  assert.equal(finishAt(dyed("#b3b0a1", "stone")[3]), "ashlar");
  assert.equal(finishAt(dyed("#8a8a82", "block")[3]), "paint");
});
test("every look belongs to one finish, and paint is the fallback", () => {
  const seen = FINISHES.flatMap((f) => finishIndices(f));
  assert.equal(new Set(seen).size, seen.length);
  assert.ok(seen.length > 0);
  assert.equal(finishAt(0.999), "paint");
});
