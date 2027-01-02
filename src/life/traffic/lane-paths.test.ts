import assert from "node:assert/strict";
import { test } from "node:test";
import { blank, join, long, onward, type Path, shorten, spot, track } from "./lane-paths.ts";

const road = {
  ends: [0, 1] as [number, number],
  lanes: [2, 1] as [number, number],
  at: [0, 0, 20, 0],
  wide: 4,
  bike: 0,
};
const path = (): Path => ({ at: [], up: [], far: [], pace: [] });

test("lanes keep right in both directions and trim from the right ends", () => {
  const trim = [2, 3];
  assert.deepEqual(track(road, true, 0, false, trim), [2, 0, 17, 0]);
  assert.deepEqual(track(road, true, 9, false, trim), [2, -4, 17, -4]);
  assert.deepEqual(track(road, false, 0, false, trim), [17, 4, 2, 4]);
  assert.deepEqual(track({ ...road, bike: 1 }, true, 1, false, trim), [2, -3.5, 17, -3.5]);
  assert.deepEqual(track({ ...road, bike: 1 }, true, 0, true, trim), [2, -5.5, 17, -5.5]);
  assert.deepEqual(track({ ...road, bike: 2 }, false, 0, true, trim), [17, 2, 2, 2]);
});

test("a path skips nearly coincident points and uses the lower of road and fleet pace", () => {
  const p = path();
  join(p, [0, 0, 0.04, 0, 12, 0], { up: false, pace: 8 }, { pace: 10 });
  join(p, [12.5, 0, 20, 0], { up: true, pace: 12 }, { pace: 9 });
  assert.deepEqual(p, { at: [0, 0, 12, 0, 20, 0], up: [0, 0, 1], far: [0, 12, 20], pace: [8, 8, 9] });
});

test("a sharp join inserts a slower approach before the next road", () => {
  const p = path();
  join(p, [0, 0, 12, 0], { up: false, pace: 8 }, {});
  join(p, [15, 0, 15, 10], { up: true, pace: 12 }, { pace: 10, turn: 4 });
  assert.deepEqual(p, {
    at: [0, 0, 12, 0, 14.25, 0, 15, 0, 15, 10],
    up: [0, 0, 1, 1, 1],
    far: [0, 12, 14.25, 15, 25],
    pace: [8, 8, 4, 10, 10],
  });
  assert.equal(long(p.at), 25);
  assert.equal(onward(p, 3, 8), true);
  assert.equal(onward(p, 3, 12), false);
});

test("sampling uses the segment's endpoint metadata and can write into a reused spot", () => {
  const p = path();
  join(p, [0, 0, 12, 0], { up: false, pace: 8 }, {});
  join(p, [12, 0, 12, 10], { up: true, pace: 12 }, {});
  const at = blank();
  assert.equal(spot(p, 17, 2, at), at);
  assert.deepEqual(at, { k: 2, x: 12, y: 5, dx: 0, dy: 1, up: true, pace: 12 });
  assert.deepEqual(spot(p, 12), { k: 1, x: 12, y: 0, dx: 1, dy: 0, up: false, pace: 8 });
  assert.equal(spot(p, 24).y, 12);
});

test("shortening removes the taper while keeping the required distance and aligned path arrays", () => {
  const p = path();
  join(p, [0, 0, 20, 0], { up: false, pace: 8 }, {});
  join(p, [20, 0, 20, 20], { up: true, pace: 12 }, {});
  shorten(p, 32);
  assert.deepEqual(p, { at: [0, 0, 20, 0, 20, 12], up: [0, 0, 1], far: [0, 20, 32], pace: [8, 8, 12] });
  shorten(p, 0);
  assert.deepEqual(p, { at: [0, 0, 18, 0], up: [0, 0], far: [0, 18], pace: [8, 8] });
});
