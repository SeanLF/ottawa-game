import assert from "node:assert/strict";
import { test } from "node:test";
import { finished, nextBird, objective, trial } from "./rules.ts";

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
  for (const [pace, jump] of [
    [trial.sprint, false],
    [0, true],
  ] as const) {
    const fleeing = nextBird(following, 3, 1, pace, jump, true, false);
    assert.equal(fleeing.mood, "fleeing");
    assert.equal(nextBird(fleeing, 3.1, 1, 0, false, true, false), fleeing);
    assert.equal(nextBird(fleeing, fleeing.until, 1, 0, false, true, false).mood, "eating");
  }
});
