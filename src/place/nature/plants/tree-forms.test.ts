import assert from "node:assert/strict";
import { test } from "node:test";
import { forms, slotOf, table } from "./tree-forms.ts";
import { KINDS } from "./tree-kinds.ts";

test("every kind of tree is drawn by one of the few forms", () => {
  assert.deepEqual(Object.keys(table.kinds).sort(), [...KINDS].sort());
  for (const form of Object.values(table.kinds)) assert.ok((forms as string[]).includes(form));
});
test("a place always gets the same tree, and all trees of a form get used", () => {
  const slots = Array.from({ length: 60 }, (_, k) => slotOf("maple", k * 7 - 90, k * -3));
  assert.equal(slotOf("maple", 12, 5), slotOf("maple", 12, 5));
  assert.equal(new Set(slots).size, table.variants.length);
  assert.ok(slots.every((s) => s < forms.length * table.variants.length));
});
