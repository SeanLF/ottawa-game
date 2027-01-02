import assert from "node:assert/strict";
import { test } from "node:test";
import transitKinds from "../public-transport/kinds.json" with { type: "json" };
import { ownLamp, shiftOf } from "./vehicle-lamps.ts";

const engined = (ride: string): boolean => ride !== "walk",
  long = (): number => 10;

test("a long bus carries its lamps as far forward as it is longer than the drawn one", () => {
  assert.equal(shiftOf("bus", 10), 10 - transitKinds.bus.front);
  assert.equal(shiftOf("citybus", 10), 10 - transitKinds.bus.front);
  assert.equal(shiftOf("bendy", 10), 10 - transitKinds.bendy.front);
  assert.equal(shiftOf("sedan", 10), 0);
});

test("what he rides gives its lamp row, its model and its shift", () => {
  assert.equal(ownLamp(null, undefined, engined, long), null);
  assert.equal(ownLamp("walk", undefined, engined, long), null);
  assert.deepEqual(ownLamp("car", undefined, engined, long), {
    lamp: "cars",
    model: "sedan",
    lensShift: 0,
    front: 10,
  });
  assert.equal(ownLamp("bus", undefined, engined, long)?.lensShift, 10 - transitKinds.bus.front);
  assert.equal(ownLamp("articulated", undefined, engined, long)?.lensShift, 10 - transitKinds.bendy.front);
  assert.equal(ownLamp("car", "police-boat", engined, long)?.model, "police-boat");
});
