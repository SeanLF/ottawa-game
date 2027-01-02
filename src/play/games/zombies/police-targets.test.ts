import assert from "node:assert/strict";
import { test } from "node:test";
import { isOfficer, ready, targetOf } from "./police-targets.ts";

test("an officer is who walks in the uniform of one", () => {
  assert.ok(isOfficer("officer"));
  for (const habit of ["rider", "undead", "helped away", ""]) assert.ok(!isOfficer(habit), habit);
  assert.ok(!isOfficer(undefined));
});
test("a blow comes at most once a second, never before", () => {
  assert.ok(ready(-9, 0, 1));
  assert.ok(!ready(0, 0.99, 1));
  assert.ok(ready(0, 1, 1));
  assert.ok(!ready(0.2, 1.1, 1));
  assert.ok(ready(0.2, 1.2, 1));
});
test("the nearest grown zombie within reach is struck, and no child ever", () => {
  const officer = { x: 0, y: 0 },
    grown = { x: 5, y: 0, child: false },
    near = { x: 2, y: 0, child: false },
    child = { x: 0.5, y: 0, child: true },
    far = { x: 6.1, y: 0, child: false },
    childOf = (b: { child: boolean }): boolean => b.child;
  assert.equal(targetOf(officer, [far, grown, child, near], childOf, 6), near);
  assert.equal(targetOf(officer, [child, near], childOf, 6), near);
  assert.equal(targetOf(officer, [child], childOf, 6), null);
  assert.equal(targetOf(officer, [far], childOf, 6), null);
  assert.equal(targetOf(officer, [{ x: 6, y: 0, child: false }], childOf, 6)?.x, 6);
});
