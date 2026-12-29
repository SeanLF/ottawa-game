import assert from "node:assert/strict";
import { test } from "node:test";
import { countryCell, flagRows, rowOf, setFlagRow, flagField } from "./flag.ts";

test("a country code selects its atlas cell and an unknown one fails", () => {
  assert.equal(countryCell("ca"), 33);
  assert.throws(() => countryCell("zz"), /no flag cell/);
});

test("a row writes its country or colour, width, pole and blow amount", () => {
  const g = flagField(2, true, rowOf("festival"), true),
    flag = g.getAttribute("flag"),
    dye = g.getAttribute("dye");
  setFlagRow(g, 1, { ...flagRows.marker, colour: "#c8202c" });
  assert.equal(flag.getX(0), 33);
  assert.equal(flag.getX(1), -1);
  assert.equal(flag.getZ(1), Math.fround(0.95 / 2.4));
  assert.ok(dye.getX(1) > 0);
});
