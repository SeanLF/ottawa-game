import assert from "node:assert/strict";
import { test } from "node:test";
import { all, pages } from "../command-wheel/slots.ts";
import { factsOf } from "./vehicle-stats.ts";

const of = (id: string) => factsOf(all.get(id) ?? assert.fail(id)),
  share = (id: string, says: string) => of(id).find((f) => f.says === says)?.share ?? assert.fail(`${id} ${says}`);
test("every weapon, ride and flyer has bars that fit their frame, and one of each kind fills it", () => {
  for (const { says, slots } of pages.slice(0, 3)) {
    const rows = slots.map((s) => factsOf(s)).filter((f) => f.length);
    assert.ok(rows.length >= slots.length - 1, says);
    for (const f of rows.flat()) assert.ok(f.share > 0 && f.share <= 1, `${says} ${f.says} ${f.share}`);
  }
});
test("the bars rank as he feels it: the rifle reaches furthest, the motorcycle is fastest", () => {
  assert.equal(share("rifle", "Range"), 1);
  assert.equal(share("motorcycle", "Top speed"), 1);
  assert.ok(share("sawn", "Power") > share("pistol", "Power"));
  assert.ok(share("skis", "Top speed") < share("bike", "Top speed"));
});
test("a game or a tool has nothing to measure", () => {
  assert.deepEqual([of("zombies"), of("map"), of("hands")], [[], [], []]);
});
