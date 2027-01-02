import assert from "node:assert/strict";
import { test } from "node:test";
import { type Slide, sliding } from "./drifting.ts";

const car = { kind: "car", drift: 0.23, speed: 10 };
const stopped = { ...car, drift: 0.22 };
const run = (samples: Parameters<typeof sliding>[1][]) => {
  let state: Slide | null = null;
  return samples.flatMap((p) => {
    const { next, done } = sliding(state, p, 0.5);
    state = next;
    return done ? [done] : [];
  });
};

test("a continuous slide pays once when it ends", () => {
  assert.deepEqual(run([car, car, car, car, stopped, stopped]), [{ kind: "car", much: 15 }]);
  assert.deepEqual(run([car, car, car, car]), []);
  assert.deepEqual(run([car, car, car, stopped]), []);
  assert.deepEqual(run([{ ...car, speed: 12 }, { ...car, speed: 12 }, { ...car, speed: 12 }, stopped]), []);
});

test("low speed invalidates the slide and leaving the vehicle cancels it", () => {
  assert.deepEqual(run([car, car, car, car, { ...car, speed: 6 }, car, car, car, stopped]), []);
  assert.deepEqual(run([car, car, car, car, null, stopped]), []);
  assert.deepEqual(run([car, car, car, car, { ...stopped, kind: "bus" }]), []);
  assert.deepEqual(run([car, car, car, car, stopped, car, car, car, car, stopped]), [
    { kind: "car", much: 15 },
    { kind: "car", much: 15 },
  ]);
});
