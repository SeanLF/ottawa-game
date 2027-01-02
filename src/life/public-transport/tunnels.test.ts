import assert from "node:assert/strict";
import { test } from "node:test";
import { open, rail, spot, TRAIN, TUNNEL } from "./timetable.ts";
import { sunk } from "./tunnel-cover.ts";
import { chunksOf, stretches, visibleAt } from "./tunnels.ts";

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

const lineUnder = (low: number[]) =>
  open(
    {
      routes: ["1"],
      signs: [""],
      stops: [],
      paths: [
        {
          at: low.flatMap((_, k) => [k ? 200 : 0, 0]),
          z: low.map((_, k) => (k ? 0 : 6000)),
          low: low.map((v, k) => (v - (k ? low[k - 1] : 0)) * 10),
          up: [],
          under: [1, low.length - 1],
        },
      ],
      runs: [],
      trips: [],
    },
    TRAIN,
  ).path(0);
test("no tunnel sticks out of the street above it, and none stands in an open cutting", () => {
  const street = [60, 60, 60, ...new Array(40).fill(63), 60, 60, 60],
    path = lineUnder(street),
    chunks = chunksOf(path);
  assert.ok(chunks.length > 10);
  assert.ok(chunks[0][0] > 50, "it starts at the portal, not in the cutting");
  const middle = path.far.findIndex((s) => s > 440);
  assert.ok(63 - rail(path, path.far[middle]) > 5.5);
  for (const [a, b] of chunks)
    for (const s of [a, b]) assert.ok(63 - rail(path, s) >= 4.2, `roof above the street at ${s}`);
});
test("the track sinks no steeper than its rule and stays put outside the tunnel", () => {
  const far = [0, 10, 20, 30, 40, 50, 60],
    z = [0, 0, 0, 0, 0, 0, 0],
    under = [false, true, true, true, true, true, false],
    out = sunk({ far, z, low: [0, 5, 5, 5, 5, 5, 0], under });
  assert.equal(out[0], 0);
  assert.equal(out[6], 0);
  for (let k = 1; k < far.length; k += 1) assert.ok(Math.abs(out[k] - out[k - 1]) <= 0.5 + 1e-9);
  assert.ok(out[3] < -0.9);
});
test("a canal over the middle of a tunnel pushes the track down instead of opening the roof", () => {
  const street = [60, ...new Array(20).fill(66), 58, 58, ...new Array(20).fill(66), 60];
  assert.equal(stretches(lineUnder(street)).length, 1);
});
