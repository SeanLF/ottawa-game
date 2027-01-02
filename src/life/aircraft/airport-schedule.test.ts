import assert from "node:assert/strict";
import { test } from "node:test";
import { wrap } from "../../base/core/angle-wrap.ts";
import { type Airport, pattern, SOLARPUNK, TODAY, visit } from "./airport-schedule.ts";

const way = { into: [1700, 0, 1700, 200, 900, 200, 900, 330], away: [900, 330, 900, 200, 60, 200, 60, 0] };
const port: Airport = {
  runways: [
    [0, 0, 3000, 0, 1700],
    [3000, 0, -3000, 0, 1300],
    [0, 0, 3000, 0, 1700],
    [3000, 0, -3000, 0, 1300],
  ],
  seats: Array.from({ length: 6 }, () => [900, 330, 1.2] as [number, number, number]),
  parked: [],
  ways: [0, 1, 2, 3].map((d) =>
    Array.from(
      { length: 6 },
      () =>
        (d % 2
          ? [
              [1700, 0, 1700, 200, 900, 200, 900, 330],
              [900, 330, 900, 200, 2940, 200, 2940, 0],
            ]
          : [way.into, way.away]) as [number[], number[]],
    ),
  ),
};
test("a plane never jumps and never turns on the spot faster than it can", () => {
  for (const dir of [0, 1])
    for (const sweep of [-1.4, 0, 1.4]) {
      let old = visit(port, dir, 0, sweep, 0);
      for (let t = 0.25; t < 3200; t += 0.25) {
        const p = visit(port, dir, 0, sweep, t);
        if (p && old) {
          const far = Math.hypot(p.x - old.x, p.y - old.y),
            turn = Math.abs(wrap(p.way - old.way));
          assert.ok(far <= Math.max(p.speed, old.speed) * 0.25 * 1.6 + 0.6, `${far} m at ${t}, direction ${dir}`);
          assert.ok(turn < 0.35, `${turn} at ${t}, direction ${dir}`);
          assert.ok(Math.abs((p.up ?? 0) - (old.up ?? 0)) < 4, `height at ${t}`);
        }
        old = p;
      }
      assert.equal(old, null);
    }
});
test("it lands, stands at its gate and takes off again", () => {
  assert.ok((visit(port, 0, 0, 0, 10)?.up ?? 0) > 1000);
  const parked = visit(port, 0, 0, 0, 1500);
  assert.equal(parked?.up, null);
  assert.equal(parked?.speed, 0);
  assert.ok(Math.hypot((parked?.x ?? 0) - 900, (parked?.y ?? 0) - 330) < 1);
  assert.ok(Math.abs((parked?.way ?? 0) - 1.2) < 0.01);
  assert.ok((visit(port, 0, 0, 0, 2500)?.up ?? 0) > 1000);
});
test("no two planes stand at one gate, and Solarpunk has far fewer in the air", () => {
  let today = 0,
    dream = 0;
  for (let t = 1.7e9; t < 1.7e9 + 86400; t += 97) {
    const all = pattern(port, t, TODAY),
      still = all.filter((p) => p.up === null && !p.speed);
    assert.equal(new Set(still.map((p) => p.id % 6)).size, still.length);
    today += all.filter((p) => p.up !== null).length;
    dream += pattern(port, t, SOLARPUNK).filter((p) => p.up !== null).length;
  }
  assert.ok(dream < today * 0.45, `${dream} of ${today}`);
});
test("a plane crosses high above the town every 20 minutes, but not in Solarpunk", () => {
  const high = (beat: typeof TODAY): number => {
    const seen = new Set<number>();
    for (let t = 1.7e9; t < 1.7e9 + 7200; t += 5)
      for (const p of pattern(port, t, beat)) if ((p.up ?? 0) > 8500) seen.add(p.id);
    return seen.size;
  };
  assert.ok(Math.abs(high(TODAY) - 6) <= 1);
  assert.equal(high(SOLARPUNK), 0);
});
