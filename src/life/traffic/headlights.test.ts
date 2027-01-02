import assert from "node:assert/strict";
import { test } from "node:test";
import * as THREE from "three";
import { Color, Scene } from "three";
import { setKelvin } from "three/addons/utils/ColorUtils.js";
import vehicles from "../../base/contracts/vehicles.json" with { type: "json" };
import clustered from "../../place/rendering/lights.json" with { type: "json" };
import lamps from "../../place/street/furniture/lamps.json" with { type: "json" };
import rules from "./headlights.json" with { type: "json" };
import {
  endsOf,
  headlights,
  type Lamped,
  lampColour,
  lampDown,
  lampFault,
  lampKelvin,
  lampOf,
  lampOfModel,
  lampPower,
  lampTaken,
  nearest,
  shineOf,
} from "./headlights.ts";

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
  lamps.step(1, { x: 0, y: 0 }, car(90), () => crowd);
  assert.equal(lamps.spots[0].position.x, 92.1);
  assert.equal(lamps.spots.filter((s) => s.visible).length, rules.most * 2);
  assert.equal(lamps.tails.filter((s) => s.visible).length, rules.most * 2);
  lamps.step(0, { x: 0, y: 0 }, car(90), () => crowd);
  assert.ok(lamps.spots.every((s) => !s.visible));
});
test("the list of vehicles is asked for at night only", () => {
  const lamps = headlights(new Scene());
  let asked = 0;
  const others = (): Lamped[] => {
    asked += 1;
    return [car(5)];
  };
  lamps.step(0, { x: 0, y: 0 }, car(90), others);
  lamps.step(0.05, { x: 0, y: 0 }, car(90), others);
  assert.equal(asked, 0);
  lamps.step(0.06, { x: 0, y: 0 }, car(90), others);
  assert.equal(asked, 1);
  assert.equal(lamps.spots.filter((s) => s.visible).length, 4);
});
test("every ride with a lamp has a row, engines without one shine like a car, and skis stay dark", () => {
  assert.equal(lampOf("bike", false), "bike");
  assert.equal(lampOfModel("pickup"), "cars");
  assert.equal(lampOf("dump-truck", true), "cars");
  assert.equal(lampOf("skis", false), null);
  const lamps = headlights(new Scene());
  lamps.step(1, { x: 0, y: 0 }, { ...car(0), lamp: "bike" }, () => [car(5)]);
  assert.ok(lamps.spots[0].intensity > 0 && lamps.spots[0].intensity < lamps.spots[2].intensity);
});
test("about a quarter of cyclists ride dark, few cars have a dead lamp, and buses have none", () => {
  const share = (fleet: string): number =>
    Array.from({ length: 4096 }, (_, own) => lampFault(fleet, own)).filter((f) => f > 0).length / 4096;
  assert.ok(Math.abs(share("bikes") - 0.25) < 0.02);
  assert.ok(Math.abs(share("cars") - 0.14) < 0.02);
  assert.equal(share("buses"), 0);
  assert.equal(shineOf(lampFault("bikes", 0)), 0);
  const lamps = headlights(new Scene());
  lamps.step(1, { x: 0, y: 0 }, null, () => [{ ...car(5), shine: 0 }]);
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
  lamps.step(1, { x: 0, y: 0 }, null, () => [{ ...balloon, shine: 0.2 }]);
  const spot = lamps.spots[0],
    dim = spot.intensity;
  assert.ok(spot.visible);
  assert.equal(spot.angle, rules.lamps.balloon.angle);
  assert.equal(spot.target.position.x, spot.position.x);
  assert.equal(spot.target.position.z, spot.position.z);
  assert.ok(spot.target.position.y < spot.position.y);
  lamps.step(1, { x: 0, y: 0 }, null, () => [{ ...balloon, shine: 1 }]);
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
  lamps.step(1, { x: 0, y: 0 }, { ...balloon, shine: 1 }, () => [car(10)]);
  const lit = count();
  lamps.step(1, { x: 0, y: 0 }, { ...balloon, shine: 0 }, () => [car(10)]);
  assert.equal(count(), lit);
  assert.equal(lamps.spots[0].intensity, 0);
});
test("head lamps take a seeded kelvin colour, mostly halogen for working vehicles", () => {
  const share = (model: string, name: string): number => {
    const kelvin = rules.kelvins[name as keyof typeof rules.kelvins];
    return (
      Array.from({ length: 4096 }, (_, own) => lampKelvin({ model, lamp: "cars", own })).filter((k) => k === kelvin)
        .length / 4096
    );
  };
  assert.ok(Math.abs(share("sedan", "halogen") - 0.6) < 0.02);
  assert.ok(Math.abs(share("sedan", "xenon") - 0.1) < 0.02);
  assert.ok(Math.abs(share("sedan", "led") - 0.3) < 0.02);
  assert.ok(share("truck", "halogen") > 0.8);
  assert.ok(share("bus", "halogen") > 0.8);
  assert.ok(share("apron-tug", "halogen") > 0.8);
  const expected = (kelvin: number): string => `#${setKelvin(new Color(), kelvin).getHexString()}`,
    own = Array.from({ length: 4096 }, (_, k) => k);
  for (const name of Object.keys(rules.kelvins) as (keyof typeof rules.kelvins)[]) {
    const found = own.find((o) => lampKelvin({ model: "sedan", lamp: "cars", own: o }) === rules.kelvins[name]);
    assert.ok(found !== undefined, name);
    assert.equal(lampColour({ model: "sedan", lamp: "cars", own: found }), expected(rules.kelvins[name]));
  }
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

test("each head beam starts at its own pane, a half power each, and dies on its own fault", () => {
  const head = vehicles.lenses.models.sedan.head!,
    lamps = headlights(new Scene()),
    half = lampPower({ ...car(0), model: "sedan" }, 1) / 2;
  lamps.step(1, { x: 0, y: 0 }, { ...car(0), model: "sedan" }, () => []);
  const [left, right] = lamps.spots;
  assert.equal(left.position.x, head[2]);
  assert.equal(right.position.x, head[2]);
  assert.equal(left.position.y, 1 + head[1]);
  assert.equal(right.position.y, 1 + head[1]);
  assert.equal(Math.abs(left.position.z), head[0]);
  assert.equal(Math.abs(right.position.z), head[0]);
  assert.notEqual(Math.sign(left.position.z), Math.sign(right.position.z));
  assert.equal(left.intensity, half);
  assert.equal(right.intensity, half);
  lamps.step(1, { x: 0, y: 0 }, { ...car(0), model: "sedan", fault: 1 }, () => []);
  assert.equal(left.intensity, 0);
  assert.equal(left.visible, false);
  assert.equal(right.intensity, half);
  assert.equal(right.visible, true);
  lamps.step(1, { x: 0, y: 0 }, { ...car(0), model: "sedan", fault: 5 }, () => []);
  assert.ok(lamps.spots.every((s) => !s.visible));
});
test("every vehicle gets two short red tail lamps, brighter while braking and dead on a tail fault", () => {
  const tail = vehicles.lenses.models.sedan.tail!,
    lamps = headlights(new Scene()),
    car0 = { ...car(0), model: "sedan" };
  lamps.step(1, { x: 0, y: 0 }, car0, () => []);
  const [left, right] = lamps.tails;
  assert.equal(left.distance, rules.tail.reach);
  assert.equal(left.color.getHexString(), rules.tail.colour.slice(1));
  assert.ok(left.visible && right.visible);
  assert.equal(left.position.x, tail[2]);
  assert.equal(left.position.y, 1 + tail[1]);
  assert.equal(Math.abs(left.position.z), tail[0]);
  const dim = left.intensity;
  lamps.step(1, { x: 0, y: 0 }, { ...car0, brake: true }, () => []);
  assert.ok(Math.abs(left.intensity / dim - rules.tail.brake) < 1e-9);
  lamps.step(1, { x: 0, y: 0 }, { ...car0, fault: 3 }, () => []);
  assert.equal(left.visible, false);
  assert.ok(right.visible);
});
test("tail lamps stay a short red pool behind the car, and planes and boats leave the road dark", () => {
  assert.ok(rules.tail.reach >= 1 && rules.tail.reach <= 3);
  const lamps = headlights(new Scene()),
    plane = { ...car(0), lamp: "planes" };
  lamps.step(1, { x: 0, y: 0 }, plane, () => []);
  assert.ok(lamps.tails.every((t) => !t.visible));
  lamps.step(1, { x: 0, y: 0 }, { ...car(0), model: "sedan", fault: 6 }, () => []);
  assert.ok(lamps.tails.every((t) => !t.visible));
});
test("every vehicle up to the vehicle cap gets its four lights, and the light budget is never exceeded", () => {
  const lamps = headlights(new Scene()),
    crowd = Array.from({ length: rules.most + 40 }, (_, k) => ({ ...car(k + 1), model: "sedan" }));
  lamps.step(1, { x: 0, y: 0 }, null, () => crowd);
  assert.equal(lamps.spots.filter((s) => s.visible).length, rules.most * 2);
  assert.equal(lamps.tails.filter((s) => s.visible).length, rules.most * 2);
  assert.ok(lamps.spots.length + lamps.tails.length <= rules.lights * 2);
});

test("white lamps burn on the first car of a bus or train and red ones on its last", () => {
  const head = ["citybus", "bendy-front", "rail-front", "tram-front", undefined],
    tail = ["citybus", "bendy-rear", "rail-rear", "tram-rear", undefined];
  for (const id of ["citybus", "bendy-front", "bendy-rear", "rail-front", "rail-mid", "rail-rear", undefined])
    assert.deepEqual(endsOf(id), { head: head.includes(id), tail: tail.includes(id) }, id);
});
test("a section without a model has its lamps at its own two ends", () => {
  const rig = headlights(new THREE.Scene()),
    at = { x: 0, y: 0, z: 0, dx: 1, dy: 0, wide: 2.5, lamp: "cars", fault: 0 };
  rig.step(1, { x: 0, y: 0 }, null, () => [
    { ...at, front: 2.6, rear: -7.05, section: "bendy-front" },
    { ...at, x: -8, front: 0, rear: -8.5, section: "bendy-rear" },
  ]);
  const lit = (all: readonly THREE.Light[]) => all.filter((l) => l.visible).map((l) => l.position.x.toFixed(1));
  assert.deepEqual(lit(rig.spots), ["2.7", "2.7"]);
  assert.deepEqual(lit(rig.tails), ["-16.6", "-16.6"]);
});

test("a vehicle taken off the street keeps its ride's lamp unless its model names another", () => {
  assert.equal(lampTaken("horse", null), null);
  assert.equal(lampTaken("canoe", null), null);
  assert.equal(lampTaken("cart-snow", "carriage"), "carriage");
  assert.equal(lampTaken("plough", "cars"), "ploughs");
  assert.equal(lampTaken(undefined, "scooter"), "scooter");
});
test("vehicles and street lamps together stay within the lights the renderer clusters", () => {
  assert.ok(rules.lights + lamps.most <= clustered.most);
});

test("low beams leave the car in front dark above its bumper and light the road", () => {
  const seen = (ahead: number, high: number): number => {
    const down = Math.atan2(rules.lamps.cars.high - high, ahead),
      off = Math.abs(down - Math.atan(rules.falls)),
      full = rules.angle * (1 - rules.soft),
      t = Math.min(1, Math.max(0, (rules.angle - off) / (rules.angle - full)));
    return (t * t * (3 - 2 * t) * rules.power) / Math.hypot(ahead, rules.lamps.cars.high - high);
  };
  for (const ahead of [5, 8, 12]) assert.ok(seen(ahead, 1.1) < 0.6, `${ahead} m: ${seen(ahead, 1.1)}`);
  for (const ahead of [4, 8]) assert.ok(seen(ahead, 0) > 1, `road at ${ahead} m: ${seen(ahead, 0)}`);
});

test("two low beams together light the whole lane and the kerb beside it", () => {
  const half = 6 * Math.tan(rules.angle * 0.6 + Math.atan(rules.splay));
  assert.ok(half > 3, `${half.toFixed(1)} m to each side at 6 m`);
});
