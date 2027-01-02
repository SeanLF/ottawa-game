import assert from "node:assert/strict";
import { test } from "node:test";
import fr from "../../interface/app/fr.json" with { type: "json" };
import { meetings } from "./costumes.ts";
import { longEnough, looking, metBefore, since, visible } from "./meeting-rules.ts";

test("only a nearby person in the picture, with no wall between, counts", () => {
  assert.ok(visible(25, 0, 0, 0, 0, 0));
  assert.ok(!visible(25, 1, 0, 0, 0, 0));
  assert.ok(!visible(1, 0, 0, 1.1, 0, 0));
  assert.ok(!visible(1, 0, 0, 0, -2, 0));
  assert.ok(!visible(1, 0, 0, 0, 0, 2));
});
test("a glimpse, a different person or a gap cannot finish a meeting", () => {
  const one = {},
    two = {};
  assert.equal(since(one, one, 0, 0.75, 1), 0);
  assert.equal(since(one, two, 0, 0.75, 1), 1);
  assert.equal(since(one, one, 0, 0.25, 1), 1);
  assert.equal(since(null, one, 0, 0.75, 1), 1);
});
test("old saves keep every formerly free costume and an empty new save stays empty", () => {
  assert.deepEqual(
    metBefore(undefined, true),
    meetings.map((m) => m.id),
  );
  assert.deepEqual(metBefore(undefined, false), []);
  assert.deepEqual(metBefore([], true), []);
  assert.deepEqual(metBefore(["guard"], true), ["guard"]);
  for (const m of meetings) assert.ok(m.where in fr && m.says in fr);
});
test("loading and fast rides interrupt the second in view", () => {
  assert.equal(looking(false, 0), false);
  assert.equal(looking(true, 12), false);
  assert.equal(looking(true, 1), true);
  assert.equal(longEnough(2, 2.99), false);
  assert.equal(longEnough(2, 3), true);
});
