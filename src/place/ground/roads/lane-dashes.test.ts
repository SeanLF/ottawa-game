import assert from "node:assert/strict";
import { test } from "node:test";
import { painted } from "./lane-dashes.ts";

test("a road over the deck has its dashes", () => {
  assert.equal(
    painted([
      [0, 0, 9],
      [3, 0, 9],
      [6, 0, 9],
    ]),
    true,
  );
});
test("the last two metres into the street have none, although they come in two steps", () => {
  assert.equal(
    painted([
      [166, 459, 72],
      [166.5, 460, 72],
      [167, 461, 72],
    ]),
    false,
  );
});
