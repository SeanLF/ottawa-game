import assert from "node:assert/strict";
import { test } from "node:test";
import { Scene } from "three";
import { lampFault, headlights, lampOf, type Lamped, nearest, shineOf } from "./headlights.ts";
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
    crowd = Array.from({ length: 40 }, (_, k) => car(k + 1));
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
