import assert from "node:assert/strict";
import { test } from "node:test";
import { exposure, finished, hears, leads, nextBird, objective, sees, trial } from "./rules.ts";

test("fries, feeding and both crossing the right door are required in order", () => {
  assert.equal(objective(false, false), 1);
  assert.equal(objective(true, false), 2);
  assert.equal(objective(true, true), 3);
  assert.equal(finished(2, true, true), false);
  assert.equal(finished(3, true, false), false);
  assert.equal(finished(3, true, true), true);
});

test("a goose eats, browses, bolts when rushed or jumped beside, and comes back for fries", () => {
  const eating = nextBird({ mood: "waiting", until: 0 }, 0, 1, 0, false, true, false);
  assert.equal(eating.mood, "eating");
  const following = nextBird(eating, eating.until, 1, 0, false, true, false);
  assert.equal(following.mood, "following");
  assert.equal(nextBird(following, 2, 1, 0, false, true, true).mood, "browsing");
  for (const [pace, jump] of [[trial.sprint, false], [0, true]] as const) {
    const fleeing = nextBird(following, 3, 1, pace, jump, true, false);
    assert.equal(fleeing.mood, "fleeing");
    assert.equal(nextBird(fleeing, 3.1, 1, 0, false, true, false), fleeing);
    assert.equal(nextBird(fleeing, fleeing.until, 1, 0, false, true, false).mood, "eating");
  }
});

test("a guard gets sure of him in the light, faster the closer he is, and beside the light only close by", () => {
  assert.ok(sees(10, 0, 0, 0, true, true) > 0 && sees(2, 0, 0, 0, true, true) > sees(10, 0, 0, 0, true, true));
  for (const [dx, dy, low, floor, clear] of [[10, 0, 1, true, true], [10, 4, 0, true, true], [4, 0, 0, false, true], [4, 0, 0, true, false], [-2, 0, 0, true, true]] as const) assert.equal(sees(dx, dy, 0, low, floor, clear), 0);
  assert.ok(sees(3, 3, 0, 0, true, true) > 0, "he passes close beside the light");
  assert.equal(sees(3, 3, 0, 1, true, true), 0, "low he gets by");
  let sure = 0;
  for (let t = 0; t < 1.2; t += 0.1) sure = exposure(sure, 0.1, sees(14.9, 0, 0, 0, true, true));
  assert.equal(sure, 1);
  assert.ok(exposure(0.5, 0.5, 0) < 0.5 && exposure(0.5, 0.5, 0) > 0, "he does not forget him at once");
});
test("guards hear him run and walk behind them, and not when he is low", () => {
  assert.deepEqual([hears(10, 9, 0, false, true), hears(10, 4, 0, false, true), hears(4, 4, 0, false, true), hears(4, 4, 1, false, true), hears(2, 0, 0, false, true), hears(4, 9, 0, false, false)], [true, false, true, false, false, false]);
});
test("the way to another floor leads to the escalator that makes it shortest", () => {
  const rises = [{ levels: [0, 1], low: [10, 0], high: [14, 0] }, { levels: [0, 1], low: [90, 0], high: [94, 0] }, { levels: [1, 2], low: [100, 0], high: [104, 0] }] as const;
  assert.deepEqual(leads({ x: 0, y: 0, level: 0 }, { x: 20, y: 5, level: 1 }, rises), { x: 10, y: 0, up: true });
  assert.deepEqual(leads({ x: 80, y: 0, level: 0 }, { x: 110, y: 0, level: 2 }, rises), { x: 90, y: 0, up: true });
  assert.deepEqual(leads({ x: 20, y: 0, level: 1 }, { x: 0, y: 0, level: 0 }, rises), { x: 14, y: 0, up: false });
  assert.deepEqual(leads({ x: 0, y: 0, level: 0 }, { x: 5, y: 5, level: 0 }, rises), { x: 5, y: 5, up: null });
});
