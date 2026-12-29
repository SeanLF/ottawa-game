import assert from "node:assert/strict";
import test from "node:test";
import { fineBrake, fineLamps, finePaint, fineSlot } from "./fine-rules.ts";

test("only a visible near mapped car with intact paint goes to the fine layer", () => {
  const near = new Map([[2, "sedan"]]);
  assert.equal(fineSlot(true, 0, 2, near), "sedan");
  assert.equal(fineSlot(false, 0, 2, near), undefined);
  assert.equal(fineSlot(true, 0, 3, near), undefined);
  assert.equal(fineSlot(true, 0, 4, near), undefined);
  assert.equal(fineSlot(true, -1, 2, near), undefined);
});

test("fine paint matches the squared channels of the batched paint code", () => {
  for (const paint of [0xff8001, -0xff8002]) {
    assert.equal(finePaint(paint, 16), 1);
    assert.equal(finePaint(paint, 8), (128 / 255) ** 2);
    assert.equal(finePaint(paint, 0), (1 / 255) ** 2);
  }
});

test("braking and lamp faults use independent parts of the batched lamp state", () => {
  assert.equal(fineBrake(-1), 0);
  assert.equal(fineBrake(Math.fround(0.6)), 0);
  assert.equal(fineBrake(Math.fround(1.2)), 1);
  assert.equal(fineLamps(-1), 0);
  assert.equal(fineLamps(0), 0b1111);
  assert.deepEqual(
    [0.1, 1.2, 0.3, 1.4, 0.5, 1.6].map((mark) => fineLamps(Math.fround(mark))),
    [0b1110, 0b1101, 0b1011, 0b0111, 0b1100, 0b0011],
  );
});
