import assert from "node:assert/strict";
import { test } from "node:test";
import traffic from "../../life/traffic/traffic.json" with { type: "json" };
import { rows } from "../player/move.ts";
import { dear, hundred, lineOf, made, makeOf, table } from "./car-makes.ts";

const car = rows.car,
  time = (model: string, paint: string): number => hundred(made(car, model, paint));
test("every car in the street has a make in every paint it comes in", () => {
  for (const model of ["sedan", "suv", "hatch", "van"])
    for (const paint of Object.keys(traffic.cars.paints)) assert.ok(table[model][paint], `${model} ${paint}`);
  assert.equal(makeOf("taxi", "#123456")?.name, "City Cab");
  assert.equal(makeOf("firetruck", "#a8140f"), undefined);
});
test("the orange ones are wild, grandpa's is not, and what it says is how it drives", () => {
  assert.ok(
    time("sedan", "#c8742c") < 2.6 && time("sedan", "#6a5a45") > 9,
    `${time("sedan", "#c8742c")} ${time("sedan", "#6a5a45")}`,
  );
  for (const [model, all] of Object.entries(table))
    for (const paint of Object.keys(all)) {
      const t = time(model, paint);
      assert.ok(t > 1.5 && t < 16, `${model} ${paint} ${t}`);
    }
  assert.match(lineOf(makeOf("sedan", "#c8742c")!, 2.1), /^Electric · 0–100 in 2\.1 s · \$214,000$/);
});
test("the same car is the same row each time, so nothing is made anew in every picture", () => {
  assert.equal(made(car, "suv", "#8e1f22"), made(car, "suv", "#8e1f22"));
  assert.equal(made(rows.truck, "truck", "#ffffff"), rows.truck);
});
test("a dent in a dear car costs more", () => {
  assert.ok(dear("suv", "#303133") > 1.5 && dear("hatch", "#6a5a45") < 0.5 && dear("truck", "") === 1);
});
