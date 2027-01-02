import assert from "node:assert/strict";
import { test } from "node:test";
import { kindOf } from "../../../place/buildings/interiors/premises.ts";
import models from "../../../place/street/props/prop-schema.json" with { type: "json" };
import { dishOf, menuOf } from "../../../play/shops/menus.ts";
import { doorAt } from "../../../play/shops/shop-doors.ts";
import stalls from "../stalls.json" with { type: "json" };
import table from "./crews.json" with { type: "json" };
import { counterOf, crewOf } from "./stall-counters.ts";

test("whoever stands at the counter of a rib stand gets its menu, and nobody behind it does", () => {
  for (const [k, { id, name }] of table.crews.entries()) {
    assert.equal(crewOf(`ribs_${id}`), k);
    const turn = k * 1.1,
      front = counterOf(`ribs_${id}`, 40, -20, turn),
      at = (ahead: number, along: number): [number, number] => [
        40 + Math.cos(turn) * ahead - Math.sin(turn) * along,
        -20 + Math.sin(turn) * ahead + Math.cos(turn) * along,
      ];
    assert.ok(front);
    assert.equal(doorAt([front], ...at(3, 4))?.[6], name);
    assert.equal(doorAt([front], ...at(6, 0)), null);
    assert.ok(kindOf(name, front[7]), "a kitchen has hours");
    assert.equal(menuOf(name)?.id, "ribs");
  }
  assert.equal(crewOf("stage_red"), -1);
});
test("every stall that sells food has a menu at its counter, and a stage has none", () => {
  for (const [model, { name }] of Object.entries(stalls)) {
    const front = counterOf(model, 10, 5, 0);
    assert.ok(front && model in models, model);
    assert.equal(doorAt([front], 12.6, 5)?.[6], name);
    assert.ok(kindOf(name, front[7]) && menuOf(name), `${name} sells nothing`);
  }
  assert.equal(counterOf("stage_red", 0, 0, 0), null);
});
test("the prices over the counter are those of the menu", () => {
  assert.deepEqual(
    table.prices.map((p) => p.price),
    ["half-rack", "full-rack", "family-feast"].map((d) => dishOf(d).price),
  );
});
