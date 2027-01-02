import assert from "node:assert/strict";
import { test } from "node:test";
import { settling, shore, sinks } from "./shore.ts";

const river = (x: number) => Math.abs(x) < 100;
test("you come out on the bank you are closest to, a step in from the edge", () => {
  const [x] = shore(60, 0, river, () => true) ?? [0];
  assert.ok(x > 101 && x < 112, `${x.toFixed(1)}`);
  const [west] = shore(-60, 0, river, () => true) ?? [0];
  assert.ok(west < -101 && west > -112);
});
test("a bank with a building on it is passed over, and open sea gives no bank", () => {
  const [x] = shore(60, 0, river, (a) => a < 0) ?? [0];
  assert.ok(x < -101);
  assert.equal(
    shore(
      0,
      0,
      () => true,
      () => true,
    ),
    null,
  );
});
for (const fps of [30, 60, 120])
  test(`coming down on water slows to nothing just above it at ${fps} frames a second`, () => {
    let lift = 30,
      near = 0,
      low = 99;
    for (let t = 0; t < 8; t += 1 / fps) {
      const next = settling(lift, 1.2, 10 + lift * 0.5, 1 / fps);
      if (next < 2.2) near = Math.max(near, (lift - next) * fps);
      lift = next;
      low = Math.min(low, lift);
    }
    assert.ok(low >= 1.2 && lift < 1.25, `${low} ${lift}`);
    assert.ok(near < 3.8, `${near.toFixed(1)} m/s in the last metre`);
    assert.ok(settling(0, 1.2, 0, 1) > 1.1);
  });
test("whoever lets go a metre up comes down to the street, and higher up he stays in the air", () => {
  let lift = 1;
  for (let k = 0; k < 60; k += 1) lift = sinks(lift, 0, false, 1 / 60);
  assert.equal(lift, 0);
  assert.deepEqual([sinks(40, 0, false, 0.1), sinks(1, 0, true, 0.1), sinks(6.5, 6.3, false, 1)], [40, 1, 6.3]);
});
