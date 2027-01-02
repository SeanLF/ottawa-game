import assert from "node:assert/strict";
import { test } from "node:test";
import { askAgain } from "./survey-throttle.ts";

const at = { x: 10, y: 20, look: 1, frame: 1 };

test("the survey asks again only after moving, turning or waiting six frames", () => {
  assert.equal(askAgain(at, { ...at }), false);
  assert.equal(askAgain(at, { ...at, frame: 6 }), false);
  assert.equal(askAgain(at, { ...at, frame: 7 }), true);
  assert.equal(askAgain(at, { ...at, x: 10.29 }), false);
  assert.equal(askAgain(at, { ...at, x: 10.31 }), true);
  assert.equal(askAgain(at, { ...at, y: 20.31 }), true);
  assert.equal(askAgain(at, { ...at, look: 1 + Math.PI / 180 - 1e-9 }), false);
  assert.equal(askAgain(at, { ...at, look: 1 + Math.PI / 180 + 1e-9 }), true);
  assert.equal(askAgain(at, { ...at, look: 1 - Math.PI / 180 - 1e-9 }), true);
  assert.equal(askAgain(at, { ...at, look: 1 + Math.PI * 4 }), false);
  assert.equal(askAgain(null, at), true);
});
