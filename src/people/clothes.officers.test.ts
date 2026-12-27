import assert from "node:assert/strict";
import { test } from "node:test";
import { rowOf } from "./clothes.ts";
import { MINE } from "./mine.ts";
import table from "./wardrobe.json" with { type: "json" };

test("no officer has the face of the player, nor of the two people the games leave alone", () => {
  for (const id of table.officers) {
    assert.notEqual(id, MINE.person);
    assert.ok(id in table.people && !rowOf(id).spared, id);
  }
  assert.ok(new Set(table.officers).size >= 3);
});
