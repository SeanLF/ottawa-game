import assert from "node:assert/strict";
import { test } from "node:test";
import { flightLamp } from "./flight-lamp.ts";

const pose = (fly: string | null) => ({
  x: 10,
  y: 20,
  z: 30,
  face: 0,
  fly,
  under: () => 5,
});
test("the balloon shines down with the burner heat and its own height", () => {
  const lamp = flightLamp(pose("balloon"), null, 0.7);
  assert.deepEqual(lamp, {
    x: 10,
    y: 20,
    z: 30,
    dx: 1,
    dy: 0,
    front: 0,
    lamp: "balloon",
    shine: 0.7,
    above: 25,
  });
});
test("planes take the jet's own length and helicopters their rotor light", () => {
  const jet = flightLamp(pose(null), 0, 0),
    plane = flightLamp(pose("plane"), null, 0),
    heli = flightLamp(pose(null), 4, 0);
  assert.equal(jet?.front, 18);
  assert.equal(jet?.lamp, "planes");
  assert.equal(plane?.front, 4.4);
  assert.equal(plane?.lamp, "planes");
  assert.equal(heli?.lamp, "helicopters");
  assert.equal(heli?.above, 25);
  assert.equal(flightLamp(pose(null), null, 0), null);
});
