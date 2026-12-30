import assert from "node:assert/strict";
import { test } from "node:test";
import { LEVELS, levelsOf, seenOn, startsOf, unseen } from "./marks.ts";

test("a landmark has the levels it names, and one of a flock has no far model of its own", () => {
  assert.deepEqual(levelsOf({ mid: true }), ["close", "near", "mid", "far"]);
  assert.deepEqual(levelsOf({ levels: ["near", "far"] }), ["near", "far"]);
  assert.deepEqual(levelsOf({ levels: ["near", "far"], flock: "house" }), ["near"]);
});

test("each level starts where the one before it ends", () => {
  assert.deepEqual(
    startsOf(["close", "near", "mid", "far"]).map(({ from }) => from),
    [0, 131, 327, 1176],
  );
  assert.deepEqual(
    startsOf(["near", "far"]).map(({ from }) => from),
    [0, 260],
  );
});

test("a simpler model comes in where its fault is smaller than a pixel", () => {
  assert.equal(unseen(0.1), 131);
  assert.ok(unseen(0.2) > unseen(0.1));
});

test("a picture with half the lines changes level at half the distance, and the last level still reaches as far", () => {
  assert.deepEqual(
    seenOn(LEVELS, 881).map(([, to]) => to),
    LEVELS.map(([, to], k) => (k < LEVELS.length - 1 ? to / 2 : to)),
  );
  assert.deepEqual(seenOn(LEVELS, Number.POSITIVE_INFINITY), LEVELS);
});
