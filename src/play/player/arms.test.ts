import assert from "node:assert/strict";
import { test } from "node:test";
import { GUNS } from "../games/zombies/guns.ts";
import { type ArmId, BLADES } from "../melee/blades.ts";
import { barOn, outOfReach, pushes, shaken } from "./arms.ts";
import { type Ride, vehicles } from "./move.ts";

const ALL: ArmId[] = [...GUNS, ...BLADES],
  DEG = Math.PI / 180,
  may = (ride: Ride): string =>
    ALL.filter((a) => barOn(ride, a) === null)
      .sort()
      .join(" ");
const HAND = "bat edge fast fingergun glow lance pistol pulse revolver sawn sword",
  WINDOW = "edge fast fingergun pistol pulse revolver sawn";
test("on his feet he can use everything", () => assert.equal(may("walk"), [...ALL].sort().join(" ")));
test("a bar or reins leave one hand, for a small gun or something to swing", () => {
  for (const ride of [
    "bike",
    "ebike",
    "cargo",
    "scooter",
    "board",
    "monowheel",
    "motorcycle",
    "horse",
    "carriage",
    "dogsled",
    "skis",
    "skates",
    "inline",
    "snowmobile",
  ] as const)
    assert.equal(may(ride), HAND, ride);
});
test("out of a window he shoots and does not swing", () => {
  for (const ride of ["car", "truck", "bus"] as const) {
    assert.equal(may(ride), WINDOW, ride);
    assert.equal(barOn(ride, "sword"), "Room to swing");
  }
});
test("a long gun and a slingshot need both hands on every ride", () => {
  for (const ride of vehicles.filter((r) => r !== "tractor"))
    for (const gun of ["rifle", "lever", "shotgun", "seeder", "sling"] as const)
      assert.equal(barOn(ride, gun), "Both hands", `${ride} ${gun}`);
});
test("in the cab of a snow tractor both hands are busy", () => assert.equal(may("tractor"), ""));
test("the window lets his arm reach 150 degrees on his side, and what is outside turns to the nearer end", () => {
  let inside = 0;
  for (let d = -180; d < 180; d += 1) {
    const off = outOfReach("car", (d + 70) * DEG, 70 * DEG);
    if (off === 0) inside += 1;
    else assert.ok(Math.abs(outOfReach("car", (d + 70) * DEG + off, 70 * DEG)) < 1e-6, `${d}`);
  }
  assert.ok(Math.abs(inside - 150) <= 1, `${inside}`);
  assert.ok(
    outOfReach("car", -60 * DEG, 0) > 0 && outOfReach("car", 170 * DEG, 0) < 0 && outOfReach("car", 90 * DEG, 0) === 0,
  );
  assert.equal(outOfReach("bike", -100 * DEG, 0), 0);
});
test("pace makes a shot stray more and a blow harder, forwards and backwards", () => {
  assert.equal(shaken(0), 0);
  assert.equal(pushes(0), 1);
  assert.ok(shaken(20) > shaken(5) && shaken(-5) === shaken(5));
  assert.ok(pushes(12) > pushes(4) && pushes(12) < 3);
});
