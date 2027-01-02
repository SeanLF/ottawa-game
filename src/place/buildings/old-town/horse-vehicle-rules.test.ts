import assert from "node:assert/strict";
import { test } from "node:test";
import { footed, hideAt, hitch, rules } from "./horse-vehicle-rules.ts";

test("snow puts runners under a carriage and thaw puts the wheels back", () => {
  for (const kind of [0, 1, 6, 7]) {
    assert.equal(footed(kind, 1) % 2, 1);
    assert.equal(footed(kind, 0) % 2, 0);
    assert.equal(footed(footed(kind, 1), 0), kind - (kind % 2));
  }
});
test("the horse turns first, the short way round, and never into the wheels", () => {
  let turn = 0;
  for (let t = 0; t < 3; t += 0.016) {
    turn = hitch(turn, 3.1, Math.cos(-3), Math.sin(-3), 0.016);
    assert.ok(turn >= 0 && turn <= rules.turns);
  }
  assert.ok(Math.abs(turn - (2 * Math.PI - 6.1)) < 0.01);
  for (let t = 0; t < 3; t += 0.016) turn = hitch(turn, 0, 0, -1, 0.016);
  assert.ok(Math.abs(turn + rules.turns) < 0.01);
});
test("every horse has a coat", () => {
  for (let k = 0; k <= 100; k += 1) assert.ok(rules.hides.includes(hideAt(k / 100)));
});
