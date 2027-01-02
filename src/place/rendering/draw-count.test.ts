import assert from "node:assert/strict";
import { test } from "node:test";
import { shownAt } from "./draw-count.ts";

test("a laptop shows every pixel of its screen, however few the city is drawn with", () => {
  assert.equal(shownAt(1, 1296 * 774, 2, true), 2);
  assert.equal(shownAt(1.25, 1296 * 774, 2, true), 2);
  assert.equal(shownAt(1, 1296 * 774, 1, true), 1);
});
test("a very large window is held back, and a measuring run shows what is drawn", () => {
  assert.ok(shownAt(1, 2560 * 1440, 2, true) < 1.2);
  assert.equal(shownAt(0.5, 1296 * 774, 2, true), 0.5);
  assert.equal(shownAt(0.5, 734 * 343, 3, false), 0.5);
});
test("a phone shows twice as many points each way as it draws, and a tablet no more than the phone's share of memory", () => {
  assert.equal(shownAt(1, 734 * 343, 3, false), 2);
  assert.equal(shownAt(1, 393 * 852, 3, false), 2);
  assert.ok(shownAt(1, 1024 * 1366, 2, false) < 1.01);
});
