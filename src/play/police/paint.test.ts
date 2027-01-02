import assert from "node:assert/strict";
import { test } from "node:test";
import traffic from "../../life/traffic/traffic.json" with { type: "json" };
import makes from "./car-makes.json" with { type: "json" };
import { makeOf } from "./car-makes.ts";
import { gained, opened, slotOf } from "./garage.ts";
import guards from "./guards.json" with { type: "json" };
import repaints from "./repaints.json" with { type: "json" };
import { read } from "./saved-ride.ts";

const shelf = (model: string, paint: string) => opened(JSON.stringify({ [slotOf(model) ?? ""]: [{ model, paint }] }));

test("a black car that was saved before the paints changed stays the same make and is not kept twice", () => {
  for (const [model, name] of [
    ["sedan", "Sussex Nine"],
    ["suv", "Motorcade"],
    ["hatch", "Bank Street"],
    ["van", "Band Van"],
  ]) {
    const has = shelf(model, "#17181A"),
      [one] = Object.values(has).flat();
    assert.equal(makeOf(one.model, one.paint)?.name, name);
    assert.equal(gained(has, { model, paint: "#303133" }).first, false, model);
  }
});
test("the decorated car that he kept before is the one on the street now", () => {
  const { paint } = traffic.cars.duty.decorated;
  assert.equal(gained(shelf("decorated", "#17191f"), { model: "decorated", paint }).first, false);
});
test("a saved patrol car keeps the paint that its lettering is chosen by", () => {
  assert.equal(Object.values(shelf("guard-suv", "#12172f")).flat()[0].paint, guards.cars.pps.paint);
});
test("the car he sat in when he closed the game keeps its make too", () => {
  const under = read('{"ride":"car","model":"sedan","paint":"#17181a","own":true}', "car", () => "car");
  assert.equal(makeOf("sedan", under?.mount.paint ?? "")?.name, "Sussex Nine");
});
test("no paint in use today is an old one, and every old one leads to a paint in one step", () => {
  const now = JSON.stringify([traffic, guards, makes]).toLowerCase();
  for (const [old, next] of Object.entries(repaints)) {
    assert.equal(now.includes(old), false, old);
    assert.equal(next in repaints, false, next);
  }
});
