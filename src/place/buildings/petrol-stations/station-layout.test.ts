import assert from "node:assert/strict";
import { test } from "node:test";
import { hullsOf } from "../../../base/core/hull-slicing.ts";
import { looksOf } from "../../../checks/drawn.ts";
import kinds from "./kinds.json" with { type: "json" };
import { clear, placed, taken } from "./rules.ts";
import sample from "./sample.json" with { type: "json" };
import { gasKind, layout, shape } from "./station-layout.ts";
import type { Site } from "./station-sites.ts";

const row = gasKind.parse(kinds.gas),
  sites = sample as unknown as Site[];

test("three real stations each get a canopy, pumps, columns and a priced sign", () => {
  for (const site of sites) {
    const stands = layout(site, row),
      names = stands.flatMap((s) => s.parts.map(([name]) => name.split("@")[0]));
    for (const name of ["gas_deck", "gas_column", "gas_pumps", "gas_sign", "gas_price"])
      assert.ok(names.includes(name), `${name} at ${site.at}`);
    const columns = names.filter((n) => n === "gas_column").length;
    assert.ok(columns >= 2 && columns <= 6 * site.roofs.length + 6, `${columns} columns`);
    for (const s of stands) if (s.words) assert.match(s.words, /^(REG|DSL) 1\d\d\.\d$/);
  }
});

test("where the map has no canopy, the made one keeps off buildings, roads and sidewalks", () => {
  for (const site of sites.filter((s) => !s.roofs.length)) {
    const [main] = layout(site, row),
      [, wide, deep] = /@([\d.]+)x([\d.]+)/.exec(main.parts[0][0]) ?? [];
    assert.ok(clear(site, { at: main.at, face: main.face, wide: Number(wide), deep: Number(deep) }, 0));
  }
});

test("nothing solid stands in a building or a road", () => {
  for (const site of sites.filter((s) => !s.roofs.length))
    for (const s of layout(site, row)) {
      const shapes = new Map(s.parts.map(([name]) => [name, shape(name, true, row)]));
      for (const { ring } of looksOf({ looks: [{ parts: s.parts }] }, shapes).flatMap((look) => hullsOf(look)))
        for (const [out, side] of ring) assert.equal(taken(site, ...placed(s, out, side)), false, `${site.at}`);
    }
});
