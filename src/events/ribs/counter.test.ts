import assert from "node:assert/strict";
import { test } from "node:test";
import { kindOf } from "../../inside/premises.ts";
import { doorAt } from "../../shops/doors.ts";
import { dishOf, menuOf } from "../../shops/menus.ts";
import { counterOf, crewOf } from "./counter.ts";
import table from "./crews.json" with { type: "json" };

test("whoever stands at the counter of a rib stand gets its menu, and nobody behind it does", () => {
  for (const [k, { id, name }] of table.crews.entries()) {
    assert.equal(crewOf(`ribs_${id}`), k);
    const turn = k * 1.1, front = counterOf(k, 40, -20, turn), at = (ahead: number, along: number): [number, number] => [40 + Math.cos(turn) * ahead - Math.sin(turn) * along, -20 + Math.sin(turn) * ahead + Math.cos(turn) * along];
    assert.equal(doorAt([front], ...at(3, 4))?.[6], name);
    assert.equal(doorAt([front], ...at(6, 0)), null);
    assert.ok(kindOf(name, front[7]), "a kitchen has hours");
    assert.equal(menuOf(name)?.id, "ribs");
  }
  assert.equal(crewOf("stage_red"), -1);
});
test("the prices over the counter are those of the menu", () => {
  assert.deepEqual(table.prices.map((p) => p.price), ["half-rack", "full-rack", "family-feast"].map((d) => dishOf(d).price));
});
