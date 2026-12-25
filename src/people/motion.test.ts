import assert from "node:assert/strict";
import { test } from "node:test";
import { actOf, lean, type Motion, pedal, pickOther, standing, start, steer, travel } from "./motion.ts";

const run = (m: Motion, seconds: number, step: (m: Motion) => Motion): Motion => { let now = m; for (let k = 0; k < seconds * 60; k += 1) now = step(now); return now; };
const near = (a: number, b: number, slack: number) => assert.ok(Math.abs(a - b) < slack, `${a} is not near ${b}`);

test("a wheel rolls as far as the road that passed", () => { near(run(start(0, 0), 10, (m) => travel(m, 0, 5, 0, 1 / 60)).roll, 50, 1e-6); });
test("one turn of the pedals drives one length of gear", () => {
  let turned = 0, was = 0;
  run(start(0, 0), 10, (m) => { const next = pedal(m, 5, 0, 5, 3.5, 1 / 60); turned += ((next.crank - was) + Math.PI * 2) % (Math.PI * 2); was = next.crank; return next; });
  near(turned / Math.PI / 2, 10, 1e-6);
});
test("in a left bend of 10 m the wheel turns left and a bike leans in as physics asks", () => {
  let face = 0;
  const m = run(start(0, 0), 3, (now) => { face += 4 / 60 / 10; return travel(now, face, 4, 0, 1 / 60); });
  near(steer(m, 1.1), Math.atan(0.11), 1e-3);
  near(lean(m, 4), Math.atan(16 / 10 / 9.81), 1e-3);
});
test("a heading that wraps round is no sharp bend", () => { near(run({ ...start(Math.PI - 0.001, 0) }, 1, (m) => travel(m, -Math.PI + 0.001, 5, 0, 1 / 60)).bend, 0, 0.01); });
test("legs rest while braking, then a foot goes down, and comes up before the pedals turn", () => {
  const rolling = pedal({ ...start(0, 0.2) }, 5, -2, 5, 3.5, 1 / 60);
  assert.equal(rolling.crank, start(0, 0.2).crank);
  const stood = run(rolling, 3, (m) => pedal(m, 0, -0.1, 5, 3.5, 1 / 60));
  assert.deepEqual([stood.crank, stood.down], [3.5, 1]);
  const off = pedal(stood, 1, 1, 5, 3.5, 1 / 60);
  assert.equal(off.crank, 3.5);
  assert.ok(off.down < 1);
  assert.ok(run(off, 1, (m) => pedal(m, 1, 1, 5, 3.5, 1 / 60)).crank !== 3.5);
});
test("the pose row follows the pedals and never leaves its table", () => {
  const rows = { ride: [100, 20], stop: [120, 7] } as const, of = (crank: number, down: number) => actOf({ ...start(0, 0), crank, down }, { ride: [...rows.ride], stop: [...rows.stop] });
  assert.deepEqual(of(Math.PI, 0), [100, 20, 0, 10]);
  assert.deepEqual(of(3.5, 1), [120, 7, 0, 6]);
  assert.ok(of(Math.PI * 2 - 1e-9, 0)[3] < 20);
});
test("nobody nearby is chosen again while somebody else is free", () => {
  const taken = new Set([0, 1, 3]);
  for (let k = 0; k < 10; k += 1) assert.ok(!taken.has(pickOther(5, taken, k / 10)));
  assert.equal(pickOther(2, new Set([0, 1]), 0.6), 1);
});
test("who stands on his ride waits when it waits, and two of them never move together", () => {
  const acts: Record<string, [number, number, number, number]> = { stand: [0, 10, 5, 0], scoots: [10, 48, 20, 0], "scoots-stop": [58, 30, 10, 0] };
  assert.deepEqual(standing(acts, "scoots", 3, 0), [10, 48, 20, 0]);
  assert.deepEqual(standing(acts, "scoots", 0.1, 0), [58, 30, 10, 0]);
  assert.notEqual(standing(acts, "scoots", 3, 1)[3], standing(acts, "scoots", 3, 2)[3]);
  assert.deepEqual(standing(acts, "boards", 3, 0), [0, 10, 5, 0]);
});
