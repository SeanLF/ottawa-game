import assert from "node:assert/strict";
import { test } from "node:test";
import { resumes, swaps } from "./schedule-keeping.ts";
import { at, open, type Raw, stay } from "./timetable.ts";

const corner: Raw = {
  day: "2026-12-24",
  like: "2026-12-24",
  note: "",
  routes: ["11"],
  signs: ["Bayshore"],
  stops: [
    [0, 3, "A", "1"],
    [200, 3, "B", "2"],
    [203, 150, "C", "3"],
  ],
  paths: [{ at: [0, 0, 1000, 0, 900, 0, 70, 30, 30, 70, 0, 900, 0, 1000], up: [], under: [] }],
  runs: [[0, 0, 0, 0, 0, 1, 1500, 2, 2300]],
  trips: [[0, 0, 77, 30000, 45, 70]],
};
test("a bus that stood in an emergency keeps its lateness in view until it is out of sight or its trip is over", () => {
  assert.equal(swaps(0, 300, true, false, false), false);
  assert.equal(swaps(0, 300, true, true, false), true);
  assert.equal(swaps(0, 300, true, false, true), true);
  assert.equal(swaps(0, 300, false, false, false), true);
  assert.equal(swaps(0, 80, false, false, false), false);
});
test("a bus that stood at a stop leaves it with the doors shut and the time it lost", () => {
  const book = open(corner),
    [trip] = book.trips,
    path = book.path(0),
    dwell = stay(trip, 0),
    arrival = trip.times[0],
    now = arrival + dwell + 300,
    pace = resumes(now, arrival, dwell),
    leaving = at(trip, path, now - pace.late);
  assert.deepEqual(pace, { rate: 1, late: 300 });
  assert.deepEqual([leaving.s, leaving.door], [trip.dist[0], 0]);
  assert.ok(at(trip, path, now - pace.late + 0.5).v > 0);
});
