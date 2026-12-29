import assert from "node:assert/strict";
import { test } from "node:test";
import { chunksOf, visibleAt } from "./tube.ts";
import { open, TRAIN, TUNNEL, spot } from "./timetable.ts";

test("a tunnel is cut into short chunks so only the ones beside the camera are drawn", () => {
  const book = open(
      {
        routes: ["1"],
        signs: [""],
        stops: [],
        paths: [{ at: [0, 0, 10000, 0], z: [0, 0, 0], up: [], under: [1, 2] }],
        runs: [],
        trips: [],
      },
      TRAIN,
    ),
    path = book.path(0),
    chunks = chunksOf(path);
  assert.ok(chunks.length > 3);
  for (const [a, b] of chunks) {
    assert.ok(b - a <= 32 && b > a);
    assert.equal(spot(path, (a + b) / 2).kind, TUNNEL);
  }
  assert.equal(visibleAt(0, 0, 0, 0, 120), true);
  assert.equal(visibleAt(0, 0, 500, 0, 120), false);
});
