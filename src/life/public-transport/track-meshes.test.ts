import assert from "node:assert/strict";
import { test } from "node:test";
import { mouthHigh } from "./tunnel-mouths.ts";

test("a mouth under a deck stops below the deck and never rises above the road", () => {
  assert.equal(mouthHigh(5.5, { deck: 9, ground: 8 }), 5.5);
  assert.equal(mouthHigh(8, { deck: 9, ground: null }), 7.85);
  assert.equal(mouthHigh(5.5, { deck: 4, ground: 2 }), 2.85);
});
test("a mouth under ground stops below the ground, and in the open it keeps its height", () => {
  assert.equal(mouthHigh(5.5, { deck: null, ground: 3 }), 2.5);
  assert.equal(mouthHigh(5.5, { deck: null, ground: null }), 5.5);
});

import { open, rail, spot, TRAIN, TUNNEL } from "./timetable.ts";
import { inTube, railLimits, setTubePaths } from "./tunnel-mouths.ts";

test("the tunnel floor is the track bed and the walls stand at the side limits", () => {
  const book = open(
      {
        routes: ["1"],
        signs: [""],
        stops: [],
        paths: [{ at: [0, 0, 1000, 0], z: [3, 3], up: [], under: [0, 2] }],
        runs: [],
        trips: [],
      },
      TRAIN,
    ),
    path = book.path(0),
    centre = railLimits(path, 50, 0)!;
  assert.equal(centre.floor, rail(path, centre.s) - 0.17);
  assert.equal(centre.off, 0);
  assert.ok(Math.abs(centre.left - 2.2) < 1e-9 && Math.abs(centre.right - 2.2) < 1e-9);
  const side = railLimits(path, 50, 1.2)!;
  assert.ok(side.left < 1.1 && side.right > 3.3);
  assert.equal(railLimits(path, 50, 9), null);
  assert.equal(spot(path, centre.s).kind, TUNNEL);
  setTubePaths([path]);
  for (let x = -20; x <= 1020; x += 7)
    for (let y = -12; y <= 12; y += 1) {
      const whole = railLimits(path, x, y);
      assert.deepEqual(inTube(x, y), whole && spot(path, whole.s).kind === TUNNEL ? whole : null, `${x}, ${y}`);
    }
});
