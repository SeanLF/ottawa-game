import assert from "node:assert/strict";
import { test } from "node:test";
import { crossed, fault, follows, hurry, late, manners, speeding } from "./manners.ts";

const drivers = Array.from({ length: 4096 }, (_, k) => k);
test("most drivers keep to the law, and some of each kind do not", () => {
  for (const [name, share] of Object.entries(manners.shares)) {
    const n = drivers.filter((k) => fault(k) === name).length / drivers.length;
    assert.ok(Math.abs(n - share) < 0.02, `${name} ${n}`);
  }
  assert.ok(drivers.filter((k) => fault(k) === null).length > drivers.length * 0.6);
});
test("only those who speed drive much faster than allowed", () => {
  for (const k of drivers) {
    const h = hurry(k);
    if (fault(k) === "speeds") assert.ok(h >= 1.2);
    else assert.ok(h <= 1.07);
  }
  assert.equal(late(drivers.find((k) => fault(k) === null) ?? 0), 0);
});
test("a patrol car takes the same turns as the car it follows, and gives up when it has lost it", () => {
  const legs = [{ key: 4 }, { key: 9 }, { key: 12 }],
    all = () => true;
  assert.equal(follows(4, legs, all)?.key, 9);
  assert.equal(follows(12, legs, all), null);
  assert.equal(follows(7, legs, (k) => k === 4)?.key, 4, "the one ahead has left this street already");
  assert.equal(
    follows(7, legs, () => false),
    null,
  );
});
test("the camera flashes once for a red light, never for a car that stopped first or is already in the junction", () => {
  const red = (k: number) => k === 3;
  assert.equal(crossed([3], [], 12, red), 3);
  assert.equal(crossed([3], [3], 12, red), null);
  assert.equal(crossed([3], [], 1.5, red), null);
  assert.equal(crossed([5], [], 12, red), null);
});
test("a little over the limit is let off", () => {
  assert.equal(speeding(16, 50 / 3.6), false);
  assert.equal(speeding(25, 50 / 3.6), true);
});
