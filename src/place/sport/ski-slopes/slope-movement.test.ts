import assert from "node:assert/strict";
import { test } from "node:test";
import { longOf, onward, placeOn, type Run, rolls } from "./slope-movement.ts";

const net = [
  {
    at: [
      [0, 0],
      [10, 0],
      [20, 0],
    ] as [number, number][],
  },
  {
    at: [
      [20, 30],
      [20, 1],
    ] as [number, number][],
  },
];
test("a skier keeps to the right hand track of the way that the trail was drawn", () => {
  assert.equal(longOf(net[0]), 20);
  assert.deepEqual(placeOn(net, { trail: 0, s: 12, forth: true }, 1), { x: 12, y: -1, face: 0 });
  assert.ok(Math.abs(Math.abs(placeOn(net, { trail: 0, s: 12, forth: false }).face) - Math.PI) < 1e-9);
});
test("at the end of a trail the next one is taken, whichever way it was drawn", () => {
  const run = onward(net, { trail: 0, s: 19, forth: true }, 3, 0.4);
  assert.deepEqual([run.trail, run.forth, run.s], [1, false, 27]);
  assert.deepEqual(placeOn(net, run).y, 3);
});
test("where nothing goes on the skier turns round, and nobody ever leaves the trails", () => {
  let run: Run = { trail: 0, s: 1, forth: false };
  run = onward(net, run, 3, 0);
  assert.deepEqual(run, { trail: 0, s: 2, forth: true });
  for (let k = 0; k < 400; k += 1) {
    run = onward(net, run, 0.7, (k * 0.37) % 1);
    assert.ok(run.s >= 0 && run.s <= longOf(net[run.trail]));
  }
});
test("people roll by day from May to October when the paths are dry", () => {
  const fine = { month: 7, hour: 14, snow: 0, rain: 0 };
  assert.deepEqual(
    [
      {},
      { month: 5 },
      { month: 10 },
      { month: 4 },
      { month: 11 },
      { hour: 23 },
      { hour: 6 },
      { rain: 0.6 },
      { snow: 0.1 },
    ].map((more) => rolls({ ...fine, ...more })),
    [true, true, true, false, false, false, false, false, false],
  );
});
