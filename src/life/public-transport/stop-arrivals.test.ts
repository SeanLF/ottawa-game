import assert from "node:assert/strict";
import { test } from "node:test";
import { calls } from "./stop-arrivals.ts";
import type { Trip } from "./timetable.ts";

const trip = (id: number, stops: number[], times: number[]): Trip => ({ id, stops, times }) as unknown as Trip;

test("a stop lists its calls in the order of the clock, and not where a trip ends", () => {
  const late = trip(1, [7, 8, 9], [300, 400, 500]),
    early = trip(2, [8, 7, 9], [100, 200, 250]),
    at = calls([late, early]);
  assert.deepEqual(
    at(7).map((c) => [c.trip.id, c.k, c.time]),
    [
      [2, 1, 200],
      [1, 0, 300],
    ],
  );
  assert.deepEqual(at(9), []);
  assert.deepEqual(at(6), []);
  assert.equal(at(8), at(8));
});
