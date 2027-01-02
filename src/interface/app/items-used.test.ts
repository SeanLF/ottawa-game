import assert from "node:assert/strict";
import { test } from "node:test";
import builderKinds from "../../../builder/kinds.json" with { type: "json" };
import sorts from "../../base/contracts/sorts.json" with { type: "json" };
import departments from "../../place/buildings/interiors/departments.json" with { type: "json" };
import fittings from "../../place/buildings/interiors/fittings.json" with { type: "json" };
import places from "../../place/buildings/interiors/places.json" with { type: "json" };
import stalls from "../../place/buildings/interiors/stalls.json" with { type: "json" };
import { unusedKinds, usedIn } from "./items-used.ts";

const allowed = new Set(sorts),
  used = usedIn(builderKinds, {}),
  at = (kind: string, place: string) => used.get(kind)?.find((one) => one.place === place)?.count ?? 0;

test("every fitting, furniture kind, kit, stall and legend row has a sort in the list", () => {
  for (const [name, row] of Object.entries(fittings)) assert.ok(allowed.has(row.sort), name);
  for (const row of builderKinds) assert.ok(allowed.has(row.sort), row.name);
  for (const row of places.kit) assert.ok(allowed.has(row.sort), row.id);
  for (const [name, row] of Object.entries(stalls.goods)) assert.ok(allowed.has(row.sort), name);
  for (const [name, row] of Object.entries(departments.legend))
    assert.ok(allowed.has((row as { sort: string }).sort), name);
});
test("counts of two known kinds say where they stand", () => {
  assert.equal(at("settle", "Carleton County Court House"), 2);
  assert.equal(at("settle", "Ottawa Court House"), 3);
  assert.equal(at("counter", "Ottawa Airport"), 2);
  assert.equal(at("counter", "Supreme Court of Canada"), 1);
  assert.ok(at("armchair", "Rideau Centre") > 0);
});
test("a kind used nowhere is named", () => {
  assert.deepEqual(unusedKinds(["settle", "not_a_kind"], used), ["not_a_kind"]);
});
