import assert from "node:assert/strict";
import { test } from "node:test";
import { coatOf, rowOf, SERGE } from "./clothes.ts";
import { MINE } from "./player-model.ts";
import table from "./wardrobe.json" with { type: "json" };

test("no officer has the face of the player, nor of the two people the games leave alone", () => {
  for (const id of table.officers) {
    assert.notEqual(id, MINE.person);
    assert.ok(id in table.people && !rowOf(id).spared, id);
  }
  assert.ok(new Set(table.officers).size >= 3);
});
test("every suit but the Mountie's own has a coat, so nobody falls back to red serge", () => {
  for (const suit of Object.keys(table.suits)) {
    const coat = coatOf(suit);
    if (suit === "serge-3") assert.equal(coat, null);
    else assert.ok(coat && coat.cut !== "serge" && coat.wear[0] !== SERGE[0], suit);
  }
});
