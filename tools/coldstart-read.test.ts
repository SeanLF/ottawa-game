import assert from "node:assert/strict";
import { test } from "node:test";
import { type Cold, readCold, stillFor, wrongCold } from "./coldstart-read.ts";

const most = { stall: 1000, gap: 1000, still: 5000, dark: 12 },
  steady = Array.from({ length: 100 }, (_, i) => 10_000 + i * 50),
  good: Cold = {
    open: 10_000,
    made: [
      { at: 1000, kind: "async", key: "a" },
      { at: 2000, kind: "async", key: "a" },
      { at: 3000, kind: "sync", key: "b" },
      { at: 11_000, kind: "async", key: "c" },
    ],
    beats: [[4000, 3000]],
    drawn: steady,
    looks: [{ brightest: 200 }],
    shares: [
      [1000, 0.1],
      [4000, 0.5],
      [8000, 1],
    ],
    shown: [0, 2, 3],
  };
test("a good start is counted by kind, before and after opening, and nothing is wrong", () => {
  const read = readCold(good, 15_000, most.dark);
  assert.deepEqual(read.before, { async: 2, sync: 1 });
  assert.deepEqual(read.after, { async: 1, sync: 0 });
  assert.deepEqual([read.twice, read.unseen, read.stall, read.still], [1, 1, 0, 4000]);
  assert.deepEqual(wrongCold(read, most), []);
});
test("a stall that began before opening counts from the moment of opening", () => {
  assert.equal(readCold({ ...good, beats: [[9500, 2500]] }, 15_000, most.dark).stall, 2000);
});
test("a page that stops drawing, stands still or goes black is named", () => {
  const read = readCold(
    { ...good, beats: [[10_500, 4000]], drawn: [10_100], looks: [{ brightest: 0 }], shares: [[1000, 0.99]] },
    15_000,
    most.dark,
  );
  assert.equal(wrongCold(read, most).length, 4);
});
test("a share that never grows is still from the first shader to the end", () => {
  assert.equal(stillFor([[500, 0.9]], 1000, 9000), 8000);
});
