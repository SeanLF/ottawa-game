import assert from "node:assert/strict";
import { test } from "node:test";
import rows from "./copper.json" with { type: "json" };
import { copperOf } from "./copper-rows.ts";
import known from "./material-names.json" with { type: "json" };

const row = (names: string) => (known as { names: string; age?: number }[]).find((one) => one.names === names)!;

test("age moves the copper hue from brown to green through the rows", () => {
  assert.equal(row("copper_brown").age, rows.ages.brown);
  assert.equal(row("copper_green|copper").age, rows.ages.green);
  assert.equal(rows.ages.new, 0);
  const brown = rows.stops.find((stop) => stop.age === rows.ages.brown)!;
  const green = rows.stops.find((stop) => stop.age === rows.ages.green)!;
  assert.ok(brown.green < 0.2 && green.green > 0.8);
  assert.ok(green.colour[1] > green.colour[0] && green.colour[1] > green.colour[2]);
  assert.ok(brown.colour[0] >= brown.colour[1] && brown.colour[1] >= brown.colour[2]);
  assert.ok(copperOf(rows.ages.green).green > copperOf(rows.ages.brown).green);
  assert.ok(copperOf(rows.ages.green).colour[1] / copperOf(rows.ages.green).colour[0] > 1.3);
  assert.ok(copperOf(rows.ages.brown).colour[1] / copperOf(rows.ages.brown).colour[0] < 1);
});

test("the copper seams are real widths and the patina is matte", () => {
  assert.ok(rows.pan >= 0.45 && rows.pan <= 0.6);
  assert.ok(rows.sheet > rows.pan);
  assert.ok(rows.rough >= 0.55 && rows.metal < 0.3);
  assert.ok(rows.washed[1] > rows.shade[1] && rows.shade[1] > rows.shelter[1]);
});
