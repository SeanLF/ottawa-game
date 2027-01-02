import assert from "node:assert/strict";
import { test } from "node:test";
import { getMoonIllumination } from "suncalc";
import { light, litOf, skyAt } from "./sun-light.ts";

test("the moon lit from where the sun is has the shape it has in the real sky, all month", () => {
  for (let day = 1; day < 31; day += 1) {
    const when = new Date(Date.UTC(2026, 9, day, 4));
    assert.ok(Math.abs(litOf(skyAt(when)) - getMoonIllumination(when).fraction) < 0.03, `day ${day}`);
  }
});
test("at night the light comes from the moon when it is up, and always from above", () => {
  const { way, moon } = light(10, 0, 0, new Date("2026-10-26T04:00:00Z"));
  way.forEach((v, k) => {
    assert.ok(Math.abs(v - moon[k]) < 1e-6);
  });
  for (let month = 1; month < 13; month += 1)
    for (let hour = 0; hour < 24; hour += 1) assert.ok(light(month, hour, 0).way[1] > 0.05, `${month} ${hour}`);
});
test("whichever month is chosen has a moon to see in the evening", () => {
  for (let month = 1; month < 13; month += 1) {
    const sky = light(month, 22, 0);
    assert.ok(litOf(sky) > 0.5 && sky.moon[1] > 0.1, `${month} ${litOf(sky)} ${sky.moon[1]}`);
  }
});
