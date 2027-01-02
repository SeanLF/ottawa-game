import assert from "node:assert/strict";
import { existsSync } from "node:fs";
import { test } from "node:test";
import { restored } from "../../base/core/world-state-schema.ts";
import { rowOf } from "../../life/people/clothes.ts";
import { isHers } from "../../life/people/frame.ts";
import { pure } from "./appearance-recipe.ts";
import { FIRST, ids, ones } from "./people.ts";

test("half of them are women, nobody is there twice, and nobody is in religious dress", () => {
  assert.equal(ids.filter(isHers).length * 2, ids.length);
  assert.equal(new Set(ids).size, ids.length);
  assert.equal(new Set(ones.map((o) => o.looks)).size, ids.length);
  for (const id of ids) assert.ok(!rowOf(id).spared, id);
});
test("each has a picture", () => {
  for (const id of ids) assert.ok(existsSync(new URL(`./pictures/${id}.webp`, import.meta.url)), id);
});
test("whoever played before there was a choice stays who he was, and a name that is gone does no harm", () => {
  for (const was of [{ ride: "bike" }, { who: "nobody" }, { who: { body: "woman" } }])
    assert.equal(pure(restored(was, {}).who), FIRST);
  for (const id of ids) assert.equal(pure(restored({ who: id }, {}).who), id);
});
