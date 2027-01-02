import assert from "node:assert/strict";
import { test } from "node:test";
import { pages, seek } from "../../interface/hud/menu-search.ts";
import { partOf, sections } from "./creator-tabs.ts";

const found = (text: string): (string | undefined)[] => seek([...pages, ...sections], text).map((e) => e.id);
test("the search of the menu finds the parts of his character, an outfit and a skill", () => {
  assert.equal(found("hair")[0], "part:hair");
  assert.equal(found("skin")[0], "part:skin");
  assert.equal(found("ponytail")[0], "part:hair");
  assert.equal(found("glasses")[0], "part:face");
  assert.equal(found("mountie")[0], "part:clothes:mountie");
  assert.equal(found("driving")[0], "skill:driving");
});
test("a row leads to its part, and any other row to none", () => {
  assert.equal(partOf("part:clothes:mountie"), "clothes");
  assert.equal(partOf("part:hair"), "hair");
  assert.equal(partOf("/loud"), null);
});
test("every row has its own id", () => {
  assert.equal(new Set(sections.map((e) => e.id)).size, sections.length);
});
