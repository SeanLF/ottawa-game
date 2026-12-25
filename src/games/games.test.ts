import assert from "node:assert/strict";
import { existsSync } from "node:fs";
import { test } from "node:test";
import { rowOf } from "../people/clothes.ts";
import { quietAt } from "./quiet.ts";
import { register } from "./register.ts";

test("every game in the table has its folder", () => { for (const id of Object.keys(register)) assert.ok(existsSync(new URL(`${id}/index.ts`, import.meta.url)), id); });
test("no game within 90 m of the National War Memorial, nor in a cemetery", () => {
  for (let a = 0; a < 6.3; a += 0.3) assert.ok(quietAt(93.4 + Math.cos(a) * 89, 380.3 + Math.sin(a) * 89), `${a}`);
  assert.equal(quietAt(93.4, 260), null);
  assert.equal(quietAt(2300, 2800), "Beechwood Cemetery");
  assert.equal(quietAt(10.4, 7.8), null);
});
test("the table says for every kind of being whether it can be bitten and what a hit does", () => {
  assert.deepEqual(Object.keys(register.zombies.kinds ?? {}), ["adults", "children", "dogs"]);
  for (const kind of ["children", "dogs"]) assert.equal(register.zombies.kinds?.[kind].hit, "cured", kind);
});
test("nobody in religious dress can be bitten or shot", () => { for (const id of ["Female_Adult_06", "Male_Adult_15"]) assert.equal(rowOf(id).spared, true, id); });
