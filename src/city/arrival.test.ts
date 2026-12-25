import assert from "node:assert/strict";
import { test } from "node:test";
import { eager, edge, LEAST, LONGEST, MOST, opens, order, paced, PATIENCE, REST, rests, ring, stuck } from "./arrival.ts";

test("a long frame halves the room and stops all work for the next frames", () => {
  let p = paced(eager, 33);
  assert.equal(p.room, MOST / 2);
  assert.equal(p.rest, REST);
  for (let k = 0; k < REST; k += 1) { assert.ok(p.rest > 0); p = paced(p, 16.7); }
  assert.equal(p.rest, 0);
});
test("the room never leaves its limits, whatever the frames do", () => {
  let p = eager;
  for (const frame of [...Array(20).fill(90), ...Array(200).fill(16)]) { p = paced(p, frame); assert.ok(p.room >= LEAST && p.room <= MOST); }
  assert.equal(p.room, MOST);
});
test("a machine that always needs 30 ms a frame still gets its city", () => {
  let p = eager, worked = 0;
  for (let k = 0; k < 300; k += 1) { p = paced(p, 30); if (!p.rest) worked += 1; }
  assert.ok(worked > 200, String(worked));
});
test("once the city is shown nothing stays hidden longer than the patience", () => {
  assert.equal(stuck(0, null, 60000), false);
  assert.equal(stuck(1000, 5000, 5000 + PATIENCE), false);
  assert.equal(stuck(1000, 5000, 5001 + PATIENCE), true);
});
test("the city opens when the far city and the sky are ready, or after the longest wait", () => {
  assert.equal(opens({ far: true, first: 0, age: 900 }), true);
  assert.equal(opens({ far: true, first: 2, age: 900 }), false);
  assert.equal(opens({ far: false, first: 0, age: 900 }), false);
  assert.equal(opens({ far: false, first: 3, age: LONGEST + 1 }), true);
});
test("what is in view comes before what is as far away behind", () => {
  assert.ok(order(100, 0, 0) < order(-100, 0, 0));
  assert.ok(order(-60, 0, 0) < order(400, 0, 0));
  assert.ok(order(50, 0, 0) < order(100, 0, 0));
});
test("the bubble has no holes: only the nearest ring with something missing may be released", () => {
  const cells = [[0, 0], [1, 1], [-1, 0], [2, 0], [3, -3]], rings = cells.map(([i, j]) => ring(i, j, 0, 0));
  assert.deepEqual(rings, [0, 1, 1, 2, 3]);
  assert.equal(edge(rings), 0);
  assert.equal(edge(rings.slice(1)), 1);
  assert.equal(edge([]), Number.POSITIVE_INFINITY);
});
test("work from far away waits for the end of a quick turn, also across north, but not for ever and not for a slow curve", () => {
  const turn = (speed: number, ms: number, from = 0) => { const calm = rests(), out: boolean[] = []; calm(0, from); for (let t = 16; t <= ms; t += 16) out.push(calm(t, (from + speed * t / 1000) % (Math.PI * 2))); return { calm, out }; };
  for (const from of [0, 6]) for (const speed of [1.57, -1.57, 6]) assert.ok(turn(speed, 2500, from).out.every((v) => !v));
  assert.ok(turn(0.2, 4000).out.every(Boolean));
  assert.equal(turn(1.57, 4000).out.at(-1), true);
  const { calm } = turn(1.57, 1000), end = 1.57;
  assert.equal(calm(1100, end), false);
  assert.equal(calm(1300, end), true);
});
