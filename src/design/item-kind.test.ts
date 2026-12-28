import assert from "node:assert/strict";
import { test } from "node:test";
import present from "../../builder/kinds.json" with { type: "json" };
import table from "../../builder/kinds-table.json" with { type: "json" };
import { expandKinds, kindsTable } from "./item-kind.ts";

test("the short kind table expands to the builder rows in the same order", () => {
  assert.deepEqual(expandKinds(table), present);
  assert.equal(kindsTable.parse(table).order.length, present.length);
});
