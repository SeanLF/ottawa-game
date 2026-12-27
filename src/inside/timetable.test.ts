import assert from "node:assert/strict";
import { test } from "node:test";
import { nextOf } from "./timetable.ts";

const ROWS = [
    ["22:10", "a"],
    ["06:30", "b"],
    ["12:00", "c"],
  ].map(([time, to]) => ({ time, to, by: "1" })),
  told = (hour: number, many = 3) =>
    nextOf(ROWS, hour, many)
      .map((r) => r.to)
      .join("");
test("the board begins with what leaves next, and goes on with the morning after the last one", () => {
  assert.equal(told(7), "cab");
  assert.equal(told(22), "abc");
  assert.equal(told(23.5), "bca");
  assert.equal(told(7, 2), "ca");
});
test("what leaves this minute is still on it", () => {
  assert.equal(told(12)[0], "c");
  assert.equal(told(12.02)[0], "a");
});
