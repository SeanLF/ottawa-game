import assert from "node:assert/strict";
import { test } from "node:test";
import { shownAt } from "./shown.ts";

test("a laptop shows every pixel of its screen, however few the city is drawn with", () => {
  assert.equal(shownAt(1, 1296 * 774, 2, true), 2);
  assert.equal(shownAt(1.25, 1296 * 774, 2, true), 2);
  assert.equal(shownAt(1, 1296 * 774, 1, true), 1);
});
test("a very large window is held back, and a phone and a measuring run show what is drawn", () => {
  assert.ok(shownAt(1, 2560 * 1440, 2, true) < 1.2);
  assert.equal(shownAt(1.25, 393 * 852, 3, false), 1.25);
  assert.equal(shownAt(0.5, 1296 * 774, 2, true), 0.5);
});
