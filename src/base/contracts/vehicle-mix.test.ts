import assert from "node:assert/strict";
import { test } from "node:test";
import traffic from "../../life/traffic/traffic.json" with { type: "json" };
import mix from "./vehicle-mix.json" with { type: "json" };
import { mixed } from "./vehicle-mix.ts";
import vehicles from "./vehicles.json" with { type: "json" };

const kinds = { ...traffic.cars.kinds, "dump-truck": 0.12, "timber-truck": 0.6 },
  downtown = [344, 774],
  outside = [3000, -2000],
  part = (all: Record<string, number>, id: string): number => all[id] / Object.values(all).reduce((a, b) => a + b, 0);
test("the European city drives small cars, and no heavy lorry comes downtown", () => {
  const core = mixed(kinds, "nordic", downtown);
  assert.ok(part(core, "hatch") > 0.6 && part(core, "suv") < 0.08);
  assert.deepEqual([core["dump-truck"], core["timber-truck"]], [0, 0]);
  assert.ok(part(core, "truck") < part(mixed(kinds, "nordic", outside), "truck"));
});
test("today's city keeps its own traffic", () => {
  assert.deepEqual(mixed(kinds, "today", downtown), kinds);
});
test("every kind in the table is a vehicle", () => {
  for (const { all, core } of Object.values(mix.cities))
    for (const id of Object.keys({ ...all, ...core })) assert.ok(id in vehicles.models, id);
});
