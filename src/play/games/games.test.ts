import assert from "node:assert/strict";
import { existsSync } from "node:fs";
import { test } from "node:test";
import { rowOf } from "../../life/people/clothes.ts";
import { register } from "./game-table.ts";

test("every game in the table has its folder", () => {
  for (const id of Object.keys(register)) assert.ok(existsSync(new URL(`${id}/index.ts`, import.meta.url)), id);
});
test("the table says for every kind of being whether it can be bitten and what a hit does", () => {
  assert.deepEqual(Object.keys(register.zombies.kinds ?? {}), ["adults", "children", "dogs"]);
  for (const kind of ["children", "dogs"]) assert.equal(register.zombies.kinds?.[kind].hit, "cured", kind);
});
test("nobody in religious dress can be bitten or shot", () => {
  for (const id of ["Female_Adult_06", "Male_Adult_15"]) assert.equal(rowOf(id).spared, true, id);
});
