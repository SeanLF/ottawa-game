import assert from "node:assert/strict";
import { test } from "node:test";
import { frighten, type Nerves, posture } from "./fright.ts";

const calm: Nerves = { scare: null, calm: {} },
  long = () => 2;
test("a fright that runs is not started again while the ride is near", () => {
  const first = frighten(calm, "startle", "walk", false, 10, long);
  assert.equal(first.scare?.since, 10);
  assert.equal(frighten(first, "startle", "walk", false, 11, long), first);
  assert.equal(frighten(first, "fist", "walk", false, 11.9, long), first);
});
test("the fist may follow the start at once, but nobody starts twice in a row", () => {
  const first = frighten(calm, "startle", "walk", false, 10, long);
  assert.equal(frighten(first, "startle", "walk", false, 12.1, long).scare, null);
  assert.equal(frighten(first, "fist", "walk", false, 12.1, long).scare?.act, "fist");
  const over = frighten(first, undefined, "walk", false, 12.1, long);
  assert.equal(frighten(over, "startle", "walk", false, 14, long).scare, null);
  assert.equal(frighten(over, "startle", "walk", false, 17, long).scare?.act, "startle");
});
test("whoever steps aside keeps the hands up until out of the way", () => {
  const first = frighten(calm, "startle", "walk", true, 10, long);
  assert.equal(posture(first.scare, "walk", true), "startle-walk");
  assert.equal(frighten(first, undefined, "walk", true, 13, long), first);
  assert.equal(frighten(first, undefined, "walk", false, 13, long).scare, null);
});
test("nobody lets go of a pram, an umbrella or a dog", () => {
  for (const shown of ["pram", "umbrella", "leash", "bag", "jog"])
    assert.equal(frighten(calm, "startle", shown, false, 1, long), calm);
});
