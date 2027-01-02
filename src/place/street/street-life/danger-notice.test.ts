import assert from "node:assert/strict";
import { test } from "node:test";
import { gameOf } from "../../../base/core/world-state-schema.ts";
import games from "../../../play/games/games.json" with { type: "json" };
import { moodOf, seesDanger } from "./danger-notice.ts";

test("every game explicitly names a mood, and free roam is calm", () => {
  for (const id of Object.keys(games) as (keyof typeof games)[]) {
    assert.equal(gameOf(id).mood, games[id].mood);
    assert.ok(moodOf(gameOf(id).mood));
  }
  assert.equal(gameOf("none").mood, "calm");
});

test("in chaos impatient horns stop, and drivers skip the light only for visible nearby danger", () => {
  const chaos = moodOf("chaos"),
    here = { x: 0, y: 0 };
  assert.equal(chaos.impatientHorns, false);
  assert.equal(moodOf("calm").impatientHorns, true);
  for (let seed = 0; seed < 300; seed += 1) {
    const near = [{ x: chaos.notice * ((seed * 0.618) % 1), y: 0 }];
    assert.equal(
      seesDanger(here, near, chaos.notice, () => true),
      true,
    );
    assert.equal(
      seesDanger(here, near, chaos.notice, () => false),
      false,
    );
  }
  assert.equal(
    seesDanger(here, [{ x: chaos.notice, y: 0 }], chaos.notice, () => true),
    false,
  );
});
