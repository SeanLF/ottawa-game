import assert from "node:assert/strict";
import { test } from "node:test";
import { inSlot } from "./cut.ts";
import told from "./peace.json" with { type: "json" };
import { placed, type Triple } from "./placed.ts";

const seen = (at: Triple, side: number) => inSlot(placed(placed(at, side), told.turn), told);
test("the slots are cut on all four sides, and the wall and pier beside them stay", () => {
  for (const side of [0, 90, 180, 270]) {
    assert.equal(seen([1.72, 30, 4.7], side), true);
    assert.equal(seen([-1.72, 26, 5.2], side), true);
    assert.equal(seen([0, 30, 5.2], side), false, "the pier with the statue");
    assert.equal(seen([1.72, 24, 5.2], side), false, "the sill");
    assert.equal(seen([1.72, 42, 4.4], side), true, "the jamb and boards of the upper window");
  }
});
