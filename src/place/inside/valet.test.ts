import assert from "node:assert/strict";
import { test } from "node:test";
import { asked, type Before, type Car, IDLE, offerOf, onward, type Valet } from "./valet.ts";

const CAR: Car = { model: "sedan", paint: "#8E1F22" },
  at = (more: Partial<Before>): Before => ({ t: 0, stops: null, drives: null, beside: false, sees: false, ...more });
test("the valet takes a car that stands before the door, keeps it, and brings it back when he is asked", () => {
  let v: Valet = IDLE;
  const gives = at({ stops: CAR, drives: CAR });
  assert.equal(offerOf(v, gives), "Give the valet your car");
  v = asked(v, gives);
  assert.equal(onward(v, at({ t: 1 })).puts, null);
  const gone = onward(v, at({ t: 2 }));
  assert.equal(gone.puts, "lot");
  v = gone.now;
  assert.equal(offerOf(v, at({ t: 50 })), null);
  assert.equal(offerOf(v, at({ t: 50, beside: true })), "Ask for your car");
  v = asked(v, at({ t: 50, beside: true }));
  assert.equal(offerOf(v, at({ t: 50.5, beside: true })), null);
  const back = onward(v, at({ t: 52 }));
  assert.equal(back.puts, "back");
  assert.deepEqual(back.now, IDLE);
});
test("while he looks at it the car does not vanish or appear at once", () => {
  const v = asked(IDLE, at({ stops: CAR, drives: CAR }));
  assert.equal(onward(v, at({ t: 5, sees: true })).puts, null);
  assert.equal(onward(v, at({ t: 8, sees: true })).puts, "lot");
});
test("whoever gets into his car again has it back, wherever it stands", () => {
  const paint = "#8e1f22",
    takes = asked(IDLE, at({ stops: CAR, drives: CAR }));
  assert.deepEqual(onward(takes, at({ t: 3, drives: { ...CAR, paint } })), { now: IDLE, puts: null });
  assert.deepEqual(onward({ does: "keeps", car: CAR }, at({ t: 90, drives: CAR })), { now: IDLE, puts: null });
  assert.equal(onward({ does: "keeps", car: CAR }, at({ t: 90, drives: { model: "van", paint } })).now.does, "keeps");
});
test("without a car before the door he offers nothing", () => {
  assert.equal(offerOf(IDLE, at({ beside: true, drives: CAR })), null);
  assert.deepEqual(asked(IDLE, at({ beside: true })), IDLE);
});
