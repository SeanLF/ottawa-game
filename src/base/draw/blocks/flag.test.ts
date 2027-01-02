import assert from "node:assert/strict";
import { test } from "node:test";
import atlas from "./flag-atlas.json" with { type: "json" };
import { countryCell, flagCloth, flagRows, rowOf, setFlagRow, flagField, smallFlag } from "./flag.ts";

test("a country code selects its atlas cell and an unknown one fails", () => {
  assert.equal(atlas.countries[countryCell("ca")], "ca");
  assert.throws(() => countryCell("zz"), /no flag cell/);
});

test("a row writes its country or colour, width, pole and blow amount", () => {
  const g = flagField(2, true, rowOf("festival"), true),
    flag = g.getAttribute("flag"),
    dye = g.getAttribute("dye");
  setFlagRow(g, 1, { ...flagRows.marker, colour: "#c8202c" });
  assert.equal(flag.getX(0), countryCell("ca"));
  assert.equal(flag.getX(1), -1);
  assert.equal(flag.getZ(1), Math.fround(0.95 / 2.4));
  assert.ok(dye.getX(1) > 0);
});

test("a flag's bounds hold its cloth where the pole lifts it", () => {
  const { min, max } = flagCloth(true, rowOf("embassy")).boundingBox!;
  assert.ok(min.y > 5 && Math.abs(max.y - 7.608) < 1e-6, `${min.y} ${max.y}`);
});

test("a guide's flag keeps the team colour and a plain one shows Canada", () => {
  const g = flagField(2, true, rowOf("festival"), true),
    flag = g.getAttribute("flag"),
    dye = g.getAttribute("dye");
  setFlagRow(g, 0, smallFlag(0.3, 0.4, 1, 0.05));
  setFlagRow(g, 1, smallFlag(0.75, 1.15, 2, 0.1, "#c8202c"));
  assert.deepEqual([flag.getX(0), flag.getX(1)], [countryCell("ca"), -1]);
  assert.ok(dye.getX(1) > dye.getY(1));
  assert.deepEqual([dye.getW(0), dye.getW(1)], [1, 2]);
  assert.ok(flag.getY(0) < 1);
});

test("every flag has its own proportions and Canada's is twice as long as high", () => {
  assert.equal(atlas.ratios.length, atlas.countries.length);
  assert.equal(atlas.ratios[countryCell("ca")], 0.5);
});
