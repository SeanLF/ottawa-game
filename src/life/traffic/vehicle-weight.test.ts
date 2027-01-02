import assert from "node:assert/strict";
import { test } from "node:test";
import rides from "../../play/player/rides.json" with { type: "json" };
import { heft, share, weightOf } from "./vehicle-weight.ts";

const cyclist = heft({ fleet: "bikes", model: "bike-city" }),
  car = heft({ fleet: "cars", model: "sedan" });
test("a cyclist does not move a horse, a car or a bus, and a car moves a cyclist", () => {
  for (const ride of ["horse", "car", "truck", "bus", "tractor", "snowmobile"])
    assert.equal(share(weightOf(ride), cyclist), 0, ride);
  assert.equal(share(weightOf("bike"), car), 1);
  assert.equal(share(weightOf(null), car), 1);
});
test("two of about the same weight each give way a little, and together all of it", () => {
  const mine = share(weightOf("bike"), cyclist),
    theirs = share(cyclist, weightOf("bike"));
  assert.ok(mine > 0.3 && mine < 0.7);
  assert.equal(mine + theirs, 1);
});
test("every ride he can have has a weight of its own, so a new one is not as light as a walker", () => {
  for (const ride of Object.keys(rides)) if (ride !== "walk") assert.ok(weightOf(ride) > weightOf("walk"), ride);
});

test("a loaded plough is not pushed by a sidewalk tractor, whatever seat he took it from", () => {
  const plough = weightOf("truck", "plough"),
    small = heft({ fleet: "small", model: "tractor" });
  assert.equal(share(plough, small), 0);
  assert.equal(share(small, plough), 1);
  assert.ok(weightOf("truck", "pickup-red") < plough / 4);
});

test("a known model keeps its mass when it moves between fleets", () => {
  for (const [model, fleet] of [
    ["sedan", "cars"],
    ["bike-city", "bikes"],
    ["cart-snow", "carts"],
  ]) {
    const mass = heft({ fleet, model });
    assert.equal(heft({ fleet: "unassigned", model }), mass, model);
    assert.equal(share(weightOf("car"), mass) + share(mass, weightOf("car")), 1, model);
  }
});
