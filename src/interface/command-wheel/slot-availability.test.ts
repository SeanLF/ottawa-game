import assert from "node:assert/strict";
import { test } from "node:test";
import { nearestTo } from "../../play/police/nearest.ts";
import { type Now, roamsNow, versionOf } from "./slot-availability.ts";
import { all } from "./slots.ts";

const july: Now = { snow: 0, school: 0, collecting: false, works: true },
  says = (id: string, now: Partial<Now> = {}) => roamsNow(all.get(id)!, { ...july, ...now });

test("what roams is to be had only when its season, day and city let it out", () => {
  assert.deepEqual([says("sedan"), says("plough"), says("plough", { snow: 1 })], [true, false, true]);
  assert.deepEqual([says("schoolbus"), says("schoolbus", { school: 2 })], [false, true]);
  assert.deepEqual([says("garage-garbage-truck"), says("garage-garbage-truck", { collecting: true })], [false, true]);
  assert.equal(says("garage-dump-truck", { works: false }), false);
  assert.equal(says("ambulance", { snow: 1 }), false);
});
test("the nearest of its kind is the one gone to, and none when none is out", () => {
  const out = [
    { model: "suv", x: 50, y: 0 },
    { model: "sedan", x: 10, y: 0 },
    { model: "taxi", x: 1, y: 0 },
  ];
  assert.deepEqual(nearestTo(["sedan", "suv"], { x: 0, y: 0 }, out), [10, 0]);
  assert.equal(nearestTo(["van"], { x: 0, y: 0 }, out), null);
});
test("a wagon comes on runners when snow lies", () => {
  const { found } = all.get("cart")!;
  assert.deepEqual([versionOf(found!, 0), versionOf(found!, 1)], ["cart", "cart-snow"]);
  assert.equal(versionOf(all.get("sedan")!.found!, 1), "sedan");
});
