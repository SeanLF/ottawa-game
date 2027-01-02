import assert from "node:assert/strict";
import { test } from "node:test";
import { given, outfitOf, ready } from "./appearance-recipe.ts";
import { ones } from "./people.ts";

const me = ready(ones[0].id);
for (const [feat, costume] of [
  ["canada-day", "shirt"],
  ["captain-canada", "captain"],
  ["winterlude", "parka"],
])
  test(`earning ${feat} puts the ${costume} on`, () => {
    assert.equal(given(me, {}, { [feat]: 1 })?.costume, costume);
  });
test("earning the winter lights puts the cabin sweats on", () => {
  const r = given(me, {}, { "hill-lights": 1 });
  assert.ok(r);
  assert.equal(outfitOf(r), "cabin");
});
test("what he earned before stays in the drawer", () => {
  assert.equal(given(me, { "canada-day": 1 }, { "canada-day": 1, "home-run": 2 }), null);
});
test("a child gets the costumes, not the clothes made for grown people", () => {
  const kid = { ...me, age: "child" as const };
  assert.equal(given(kid, {}, { "hill-lights": 1 }), null);
  assert.equal(given(kid, {}, { "canada-day": 1 })?.costume, "shirt");
});
