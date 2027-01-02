import assert from "node:assert/strict";
import { test } from "node:test";
import { edgeOn, LEAST_EDGE, linesOf } from "../../../base/drawing/screen-size-limits.ts";
import { LEVELS, levelsOf, seenOn, startsOf, unseen, WITHOUT } from "./landmark-marks.ts";

const PLAIN_EDGE = 1.119;
const MIDDLE_EDGE = { close: 0.202, near: 0.364, mid: 0.521, far: 1.337 };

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

test("no landmark level is still drawn where its middle edge is under half a pixel and a simpler one exists", () => {
  for (const [inner, share] of [
    [343, 0.75],
    [343, 1],
    [659, 1],
  ]) {
    const lines = linesOf(inner, share, true);
    for (const [level, to] of seenOn(LEVELS, lines).slice(0, -1))
      assert.ok(
        edgeOn(MIDDLE_EDGE[level], to, lines) >= LEAST_EDGE,
        `${level} ${to} m ${edgeOn(MIDDLE_EDGE[level], to, lines)}`,
      );
  }
});

test("a building without a middle level keeps its near one as far as before, because its far one is a plain box", () => {
  for (const lines of [257, 343, 659]) assert.equal(Math.round(seenOn(WITHOUT, lines)[1][1]), 116);
  assert.deepEqual(seenOn(WITHOUT, Number.POSITIVE_INFINITY), WITHOUT);
  assert.ok(edgeOn(PLAIN_EDGE, 116, 257) >= LEAST_EDGE);
});

test("a building whose far model is crude keeps the distances it had, and the others do not", () => {
  const ends = (file: string): number => Math.round(seenOn(LEVELS, 257, file)[2][1]);
  assert.deepEqual([ends("chateau-laurier"), ends("east-block")], [524, 172]);
});

test("the lines of the screen would keep the middle level until its edges are a quarter of a pixel", () => {
  const SCREEN = 786,
    [, to] = seenOn(LEVELS, SCREEN)[2];
  assert.ok(edgeOn(MIDDLE_EDGE.mid, to, linesOf(343, 1, true)) < LEAST_EDGE);
});
