import assert from "node:assert/strict";
import { test } from "node:test";
import { keep, type Pace } from "../../../life/public-transport/schedule-keeping.ts";
import { closes } from "../../ground/roads/road-closures.ts";
import { eases, hailed, NODS } from "./greetings.ts";

const car = { x: 0, y: 0, z: 70, dx: 1, dy: 0, front: 4, rear: -4 },
  him = (x: number, y: number, look: number) => ({ x, y, z: 70.2, look });
test("a car stops for somebody who stands beside its way and looks at it", () => {
  assert.equal(hailed(him(30, -8, Math.PI), car, 0, 14), 30);
  assert.equal(hailed(him(0, -8, Math.PI / 2), car, -2.6, 14), 2.6);
  assert.equal(hailed(him(0, 8, -Math.PI / 2), car, 0, 14), 0);
  assert.equal(hailed(him(4, -3, Math.atan2(3, -7)), car, 0, 14, undefined, 0.95), 4);
});
test("nothing stops for somebody at the side of a highway, and under its bridge a bus does", () => {
  closes([[12, -100, 0, 70, 100, 0, 70]]);
  assert.equal(hailed(him(30, -8, Math.PI), car, 0, 14), null);
  closes([[12, -100, 0, 76, 100, 0, 76]]);
  assert.equal(hailed(him(30, -8, Math.PI), car, 0, 14), 30);
  closes([]);
});
test("a driver who has seen him stops although he looks on down the street, but not when he turns his back", () => {
  assert.deepEqual(
    [undefined, NODS].map((sees) => hailed(him(3, -13, Math.PI), car, 0, 14, undefined, sees)),
    [null, 3],
  );
  assert.equal(hailed(him(3, -13, -Math.PI / 2), car, 0, 14, undefined, NODS), null);
});
test("it goes on when he looks away, stands on the rails, too far off, behind it, on the side without doors or is busy", () => {
  assert.deepEqual(
    [him(30, -8, 0), him(20, 0, Math.PI), him(30, -20, 2.5), him(-9, -5, 0.5), him(70, -5, Math.PI), null].map((h) =>
      hailed(h, car, 0, 14),
    ),
    [null, null, null, null, null, null],
  );
  assert.equal(hailed(him(10, 5, Math.PI), car, 0, 14, -1), null);
  assert.equal(hailed({ ...him(30, -8, Math.PI), z: 64 }, car, 0, 14), null);
});
test("it comes to a stand near him, also when he looks up late", () => {
  for (const [v, from, late] of [
    [5.6, 30, 0],
    [5.6, 4, 9],
    [3.2, 0, 5],
    [11, 40, 0],
    [11, 5, 26],
  ]) {
    let left = from,
      pace: Pace = { late: 0, rate: 1 },
      t = 0;
    for (; t < 20 && v * pace.rate > 0.01; t += 1 / 60) {
      pace = keep(pace, v, 1 / 60, { gap: eases(v * pace.rate, left) });
      left -= (v * pace.rate) / 60;
    }
    assert.ok(t < 12 && left > -late - 0.5, `${v} m/s from ${from} m: ${left} m left after ${t} s`);
  }
});
