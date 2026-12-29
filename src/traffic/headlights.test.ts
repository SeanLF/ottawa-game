import assert from "node:assert/strict";
import { test } from "node:test";
import { Scene } from "three";
import {
  lampColour,
  lampDown,
  lampFault,
  lampPower,
  headlights,
  lampOf,
  lampOfModel,
  type Lamped,
  nearest,
  shineOf,
} from "./headlights.ts";
import vehicles from "../contracts/vehicles.json" with { type: "json" };
import rules from "./headlights.json" with { type: "json" };

const car = (x: number): Lamped => ({ x, y: 0, z: 1, dx: 1, dy: 0, front: 2 });
test("the nearest cars get the real lights, and far ones none", () => {
  assert.deepEqual(
    nearest([car(50), car(500), car(5), car(20)], 0, 0, 2).map(({ x }) => x),
    [5, 20],
  );
});
test("the car he drives always has light at night, and nobody by day", () => {
  const lamps = headlights(new Scene()),
    crowd = Array.from({ length: rules.most + 10 }, (_, k) => car(k + 1));
  lamps.step(1, { x: 0, y: 0 }, car(90), crowd);
  assert.equal(lamps.spots[0].position.x, 92.1);
  assert.equal(lamps.spots.filter((s) => s.visible).length, rules.most);
  lamps.step(0, { x: 0, y: 0 }, car(90), crowd);
  assert.ok(lamps.spots.every((s) => !s.visible));
});
test("every ride with a lamp has a row, engines without one shine like a car, and skis stay dark", () => {
  assert.equal(lampOf("bike", false), "bike");
  assert.equal(lampOf("dump-truck", true), "cars");
  assert.equal(lampOf("skis", false), null);
  const lamps = headlights(new Scene());
  lamps.step(1, { x: 0, y: 0 }, { ...car(0), lamp: "bike" }, [car(5)]);
  assert.ok(lamps.spots[0].intensity > 0 && lamps.spots[0].intensity < lamps.spots[1].intensity);
});
test("about a quarter of cyclists ride dark, few cars have a dead lamp, and buses have none", () => {
  const share = (fleet: string): number =>
    Array.from({ length: 4096 }, (_, own) => lampFault(fleet, own)).filter((f) => f > 0).length / 4096;
  assert.ok(Math.abs(share("bikes") - 0.25) < 0.02);
  assert.ok(Math.abs(share("cars") - 0.14) < 0.02);
  assert.equal(share("buses"), 0);
  assert.equal(shineOf(lampFault("bikes", 0)), 0);
  const lamps = headlights(new Scene());
  lamps.step(1, { x: 0, y: 0 }, null, [{ ...car(5), shine: 0 }]);
  assert.ok(lamps.spots.every((s) => !s.visible));
});
test("boats are weak white ahead, planes and helicopters land with a bright light ahead", () => {
  for (const alias of ["boat", "plane", "helicopter"]) assert.equal(alias in rules.lamps, false, alias);
  const base = car(0),
    boat = { ...base, lamp: "boats" },
    plane = { ...base, lamp: "planes" },
    heli = { ...base, lamp: "helicopters" };
  assert.ok(lampPower(boat, 1) < lampPower(base, 1));
  assert.equal(lampColour(boat), "#ffffff");
  assert.equal(lampDown(boat), false);
  assert.equal(lampDown(plane), false);
  assert.equal(lampDown(heli), false);
  assert.ok(lampPower(plane, 1) > lampPower(base, 1));
  assert.ok(lampPower(heli, 1) > lampPower(base, 1));
  assert.ok(lampPower(plane, 1) > lampPower(boat, 1));
});
test("the balloon shines straight down as a round patch, stronger while its burner roars", () => {
  const balloon = { ...car(5), lamp: "balloon" };
  assert.equal(lampDown(balloon), true);
  const lamps = headlights(new Scene());
  lamps.step(1, { x: 0, y: 0 }, null, [{ ...balloon, shine: 0.2 }]);
  const spot = lamps.spots[0],
    dim = spot.intensity;
  assert.ok(spot.visible);
  assert.equal(spot.angle, rules.lamps.balloon.angle);
  assert.equal(spot.target.position.x, spot.position.x);
  assert.equal(spot.target.position.z, spot.position.z);
  assert.ok(spot.target.position.y < spot.position.y);
  lamps.step(1, { x: 0, y: 0 }, null, [{ ...balloon, shine: 1 }]);
  assert.ok(spot.intensity > dim);
});
test("flying things high above the ground do not take one of the shared lights", () => {
  const high = rules.height + 1;
  assert.deepEqual(
    nearest([{ ...car(5), above: high }, car(10)], 0, 0, 2).map(({ x }) => x),
    [10],
  );
  assert.deepEqual(
    nearest([{ ...car(5), z: high }, car(10)], 0, 0, 2).map(({ x }) => x),
    [10],
  );
});
test("his burner going out dims his light but keeps its place, because a changed count rebuilds materials", () => {
  const lamps = headlights(new Scene()),
    balloon = { ...car(5), lamp: "balloon" },
    count = (): number => lamps.spots.filter((s) => s.visible).length;
  lamps.step(1, { x: 0, y: 0 }, { ...balloon, shine: 1 }, [car(10)]);
  const lit = count();
  lamps.step(1, { x: 0, y: 0 }, { ...balloon, shine: 0 }, [car(10)]);
  assert.equal(count(), lit);
  assert.equal(lamps.spots[0].intensity, 0);
});
test("every bicycle model has a lamp, at most a sixth of a car's and with a shorter reach", () => {
  const bikes = Object.keys(vehicles.models).filter((model) => model.startsWith("bike"));
  assert.ok(bikes.length > 6);
  for (const model of [...bikes, "bike-new"]) {
    const row = rules.lamps[lampOfModel(model) as keyof typeof rules.lamps] as { share: number; reach?: number };
    assert.ok(row && row.share > 0 && row.share <= 1 / 6, model);
    assert.ok((row.reach ?? rules.reach) < rules.reach / 2, model);
  }
});

test("a road beam starts between the model's panes", () => {
  const lamps = headlights(new Scene());
  lamps.step(1, { x: 0, y: 0 }, { ...car(0), model: "sedan" }, []);
  const [spot] = lamps.spots;
  assert.equal(spot.position.x, vehicles.lenses.models.sedan.head[2]);
  assert.equal(spot.position.y, 1 + vehicles.lenses.models.sedan.head[1]);
  assert.equal(Math.abs(spot.position.z), 0);
});
