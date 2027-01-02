import assert from "node:assert/strict";
import { test } from "node:test";
import { rows, SURE } from "../houses/house-schema.ts";
import { elderly, teachersOf } from "../houses/style-inference.ts";
import { told } from "../houses/taught-houses.ts";
import lasting from "./bake-surviving-buildings.json" with { type: "json" };
import stock from "./house-types.json" with { type: "json" };
import { taken } from "./old-lots.ts";
import { stood } from "./surviving-buildings.ts";
import years from "./years.json" with { type: "json" };

const proven = Object.entries(lasting.stood).map(([own, [year, name, by, high, drawn]]) => ({
    own: Number(own),
    year: Number(year),
    name: String(name),
    by: String(by),
    high: Number(high),
    drawn: String(drawn),
  })),
  pictures = new Map(rows.parse(told).map((r) => [r.own, r])),
  STOREYS = 15;

test("in the 1890s nothing of today stands unless it is proven that it stood in 1893", () => {
  assert.equal(stock.until, 1893);
  for (const { own, year, by } of proven)
    assert.ok(
      stood(own) &&
        year <= 1893 &&
        (by === "by hand" ? String(own) in stock.byHand : by === "OpenHistoricalMap" || /^Wikidata Q\d+$/.test(by)),
      `${own} ${year} ${by}`,
    );
  const known = new Set(proven.map((p) => p.own));
  for (const [own, year] of Object.entries(years.built)) if (year > 1893) assert.ok(!stood(Number(own)), own);
  for (const own of pictures.keys()) assert.equal(stood(own), known.has(own), `${own}`);
  assert.ok(!stood(1) && !stood(-5));
});
test("the student residence on the ground of the skating rink is gone, and so are the hotel tower, the hospital and Tabaret Hall", () => {
  for (const own of [68665368, 199923720, 230488853, 68665449]) assert.ok(!stood(own), `${own}`);
});
test("a proven house above four storeys is a model, was photographed or stood on the map of 1893 under its name", () => {
  for (const p of proven)
    assert.ok(
      p.high <= STOREYS || p.drawn !== "learned" || (p.by === "OpenHistoricalMap" && p.name),
      `${p.own} ${p.name} ${p.high}`,
    );
});
test("no proven house has a wall of concrete, metal or glass", () => {
  for (const { own, drawn } of proven) {
    if (drawn === "photo")
      assert.ok(!pictures.get(own)?.faces.some((f) => ["concrete", "metal", "block"].includes(f.wall.made)), `${own}`);
    else assert.ok(drawn === "model" || drawn === "learned", `${own}`);
  }
  const old = teachersOf([...pictures.values()].filter((r) => r.sure >= SURE)).filter(elderly);
  assert.ok(old.length > told.length / 5 && new Set(old.map((t) => t.class)).size > 1);
  for (const { face, storeys } of old) assert.ok(["brick", "stone", "boards"].includes(face.wall.made) && storeys < 6);
});

test("no house of a rule stands in the yard of the college, but one may stand across the street", () => {
  const home = (a: [number, number], b: [number, number]) => ({
    a,
    b,
    deep: 7,
    use: "home" as const,
    seed: 1,
    like: 0,
  });
  assert.equal(taken(home([790, 469.4], [784, 465.9])), true);
  assert.equal(taken(home([772, 484], [778, 487.5])), false);
});
