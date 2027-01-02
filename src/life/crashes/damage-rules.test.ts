import assert from "node:assert/strict";
import { test } from "node:test";
import vehicles from "../../base/contracts/vehicles.json" with { type: "json" };
import { riderMass } from "../../base/contracts/vehicles.ts";
import rides from "../../play/player/rides.json" with { type: "json" };
import { again, hard, meets, mended, never, ruleOf, sacred, things } from "./damage-rules.ts";
import { lying, placed, rests } from "./topple-poses.ts";

const drives = (ride: string, kmh: number, thing: string) =>
  meets(riderMass(ride), kmh / 3.6, hard[ride], ruleOf(thing, 900, 900)?.holds ?? null);
test("a lamp post stops a car at 30 km/h and falls to one at 80", () => {
  for (const lamp of ["lamp_cobra", "lamp_town", "lamp_wood", "lamp_five"]) {
    assert.equal(drives("car", 30, lamp).falls, false, lamp);
    assert.equal(drives("car", 80, lamp).falls, true, lamp);
  }
  const { left } = drives("car", 80, "lamp_cobra");
  assert.ok(left * 3.6 > 55 && left * 3.6 < 70, `${left * 3.6} km/h`);
});
test("a bus takes a stop sign, a fence, a bin and a bench and hardly slows", () => {
  let speed = 40;
  for (const thing of ["stop_sign", "fence_board", "bin", "bench"]) {
    const now = drives("bus", speed, thing);
    assert.ok(now.falls, thing);
    speed = now.left * 3.6;
  }
  assert.ok(speed > 38, `${speed} km/h`);
});
test("a car in town takes signs, fences, bins, cafe chairs and the pole of a bus stop", () => {
  for (const thing of ["stop_sign", "yield_sign", "stop", "fence_board", "fence_mesh", "bin", "patio"])
    assert.ok(drives("car", 40, thing).falls, thing);
});
test("a bicycle at full speed and he on foot move a cafe chair and no more", () => {
  for (const [ride, kmh] of [
    ["bike", 57],
    ["walk", 43],
  ] as const) {
    assert.ok(drives(ride, kmh, "patio").falls, ride);
    for (const thing of ["stop_sign", "bench", "lamp_low", "hydrant", "fence_bars"])
      assert.equal(drives(ride, kmh, thing).falls, false, `${ride} ${thing}`);
  }
  assert.equal(drives("walk", 12, "patio").falls, false);
});
test("what never gives stops everything, and so does everything round the War Memorial", () => {
  for (const thing of [...never, "a house"])
    assert.deepEqual(drives("bus", 100, thing), { falls: false, left: 0 }, thing);
  assert.equal(ruleOf("bin", sacred.x + 10, sacred.y), null);
  assert.equal(ruleOf("bench", 95, 374), null);
});
test("it never makes him faster, and more mass always keeps more speed", () => {
  for (const { holds } of Object.values(things))
    for (let v = 1; v < 40; v += 3) {
      const light = meets(1600, v, 1, holds),
        heavy = meets(12000, v, 1, holds);
      assert.ok(light.left <= v && heavy.left <= v && heavy.left >= light.left);
    }
});
test("every ride has a mass and a hardness", () => {
  for (const ride of Object.keys(rides))
    assert.ok(Object.hasOwn(vehicles.riders, ride) && riderMass(ride) > 0 && hard[ride] > 0, ride);
});
test("it stands again when he has been away, never before his eyes", () => {
  assert.equal(mended(again.after + 1, 100, 0, 0), false);
  assert.equal(mended(again.after + 1, -100, 0, 0), true);
  assert.equal(mended(again.after + 1, 250, 0, 0), true);
  assert.equal(mended(5, 250, 0, 0), false);
});
test("it falls away from the blow and lies still in the end", () => {
  const pole = Float32Array.from([1, 0, 0, 0, 0, 1, 0, 0, 0, 0, 1, 0, 10, 73, -20, 1]),
    foot = [10, 20, 70] as const,
    end = lying("falls", 10, rests(10) + 5),
    at = placed(pole, foot, 0, 1, end, 0);
  assert.ok(
    Math.abs(at[12] - 10) < 1e-4 && -at[14] > 22.9 + 1 && at[13] > 70 && at[13] < 70.3,
    [...at.slice(12, 15)].join(),
  );
  assert.deepEqual(lying("falls", 10, 99), lying("falls", 10, 999));
  assert.deepEqual(
    [...placed(pole, foot, 0, 1, lying("falls", 10, 0), 0)].map((v) => Math.round(v * 1e3) / 1e3),
    [...pole],
  );
});
test("a bent post stays where it stood, and the pieces of what breaks go different ways", () => {
  assert.equal(lying("bends", 20, 9).slid, 0);
  assert.notEqual(lying("breaks", 10, 9, 0).turned, lying("breaks", 10, 9, 1).turned);
});
