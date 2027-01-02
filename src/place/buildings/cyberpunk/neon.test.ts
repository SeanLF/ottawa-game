import assert from "node:assert/strict";
import { test } from "node:test";
import type { Large } from "./large-signs.ts";
import look from "./look.json" with { type: "json" };
import { frontsOf, HUES, lampsOf, tubesOf } from "./neon-tubes.ts";
import { spansOf } from "./overhead-cables.ts";
import { dressed, facing, hush, mayGlow, next, zonesOf } from "./rules.ts";
import symbols from "./symbols.json" with { type: "json" };

const all = () => true,
  much = { panel: 1, blade: 0, crown: 1, corner: 1 };
const night = {
  way: [0, 1, 0],
  disc: [0, 1, 0],
  moon: [0, -1, 0],
  stars: [1, 0, 0],
  sun: [1, 1, 1],
  power: 1,
  top: [0, 0, 0],
  haze: [0, 0, 0],
  sky: [0, 0, 0],
  ground: [0, 0, 0],
  fill: 1,
  mirror: 0,
  night: 1,
  exposure: 1,
} as unknown as Parameters<typeof dressed>[0];
test("a sign can have every colour of the list and no other", () => {
  assert.equal(HUES, look.colours.length);
});
test("the button goes round all versions and comes back", () => {
  const styles = ["today", "solarpunk", "cyberpunk"];
  assert.deepEqual(
    [next(styles, "today"), next(styles, "solarpunk"), next(styles, "cyberpunk")],
    ["solarpunk", "cyberpunk", "today"],
  );
});
test("a version changes the light wholly at night and only a little by day, and never the hour of the sun", () => {
  assert.equal(dressed(night, { fill: 3 }, 0.25).fill, 3);
  assert.equal(dressed({ ...night, night: 0 }, { fill: 3, night: 1 }, 0.25).fill, 1.5);
  assert.equal(dressed({ ...night, night: 0 }, { night: 1 }, 0.25).night, 0);
});
test("no neon near memorials, places of worship and Indigenous works", () => {
  const names = [
    "National War Memorial",
    "Notre-Dame Cathedral Basilica",
    "St Patrick’s Basilica",
    "Knox Church",
    "First Baptist Church",
    "Dominion-Chalmers",
    "Saint Brigid’s",
    "All Saints",
    "Blessed Sacrament Church",
    "The Three Watchmen",
    "Thunderhead",
    "Reconciliation, the Peacekeeping Monument",
    "National Holocaust Monument",
    "Ādisōke",
  ];
  for (const name of names) {
    const zones = zonesOf([{ name, mx: 100, my: 0, r: 8 }], look.quiet.names);
    assert.equal(zones.length, 1, name);
    assert.equal(mayGlow(zones, look.quiet.metres, 167, 0), false);
    assert.equal(mayGlow(zones, look.quiet.metres, 169, 0), true);
  }
  assert.equal(zonesOf([{ name: "ByWard Market Building", mx: 0, my: 0, r: 5 }], look.quiet.names).length, 0);
});
test("the ground of a quiet place is wiped out of the picture of the lights, and nothing beyond it", () => {
  const picture = new Uint8Array(64 * 64 * 4).fill(200),
    zone = { x: 100, y: 90, r: 8 };
  hush(picture, 64, 3, 0, 0, [zone], 60);
  for (let j = 0; j < 64; j += 1)
    for (let i = 0; i < 64; i += 1) {
      const far = Math.hypot((i + 0.5) * 3 - zone.x, (j + 0.5) * 3 - zone.y),
        byte = picture[(j * 64 + i) * 4 + 3];
      if (far <= 68) assert.equal(byte, 0);
      if (far > 74) assert.equal(byte, 200);
    }
});
test("Parliament carries no advert", () => {
  for (const name of ["Centre Block", "East Block", "West Block", "Peace Tower", "Library of Parliament"])
    assert.equal(zonesOf([{ name, mx: 0, my: 0, r: 5 }], look.plain).length, 1, name);
});
const wall = (to: number, house = 0) => [0, 0, 30, 0, 0, to, 70, house];
test("a panel hangs outside its wall, above the shops and below the roof", () => {
  const panels = tubesOf(wall(40), all, much, 5).filter((t) => t.kind === "panel");
  assert.equal(panels.length, 1);
  const [{ at, wide, tall }] = panels;
  assert.ok(at[1] < 0 && at[0] >= 0 && at[0] + wide[0] <= 30);
  assert.ok(at[2] >= 77 && at[2] + tall[2] <= 110);
});
test("only a tower has a lit crown, and a house that must stay dark has nothing", () => {
  assert.equal(tubesOf(wall(12), all, much, 5).filter((t) => t.kind === "line").length, 0);
  assert.ok(tubesOf(wall(40), all, much, 5).some((t) => t.kind === "line"));
  assert.equal(tubesOf(wall(40), () => false, much, 5).length, 0);
  assert.equal(tubesOf(wall(40, 3), all, much, 5, (house) => house !== 3).length, 0);
});
test("the light of a name and of a shop front falls on the street, not in the house", () => {
  const [lamp] = lampsOf(
    [],
    [[0, 0, 10, 0, 70, 4, "Café", "cafe"]] as unknown as Parameters<typeof lampsOf>[1],
    all,
    () => 2,
  );
  assert.ok(lamp.y < 0);
  assert.ok(frontsOf([0, 0, 240, 0, 0, 10, 70, 0], all).every(({ y }) => y < 0));
  assert.equal(frontsOf([0, 0, 240, 0, 0, 10, 70, 0], () => false).length, 0);
});
const large: Large = { shops: [{ says: 0, ratio: 4, mark: 0 }], busy: () => true, dense: 1, thin: 0 },
  big = (walls: number[], may = all) =>
    tubesOf(walls, may, much, 5, all, large).filter((t) => t.kind === "tall" || t.kind === "screen");
test("a large sign hangs over the street, above the heads of people and at most a little higher than its roof", () => {
  const signs = big(wall(40));
  assert.equal(signs.length, 3);
  for (const { at, wide, tall, kind } of signs) {
    assert.ok(at[1] < 0 && (kind === "tall" ? wide[1] : tall[1]) < 0);
    assert.ok(at[2] >= 75 && at[2] + tall[2] <= 70 + 40 + 6);
  }
});
test("no large sign ends in the house opposite, and none hangs in a quiet place", () => {
  assert.equal(big([...wall(40), 30, -5, 0, -5, 0, 40, 70, 1]).length, 0);
  assert.equal(big(wall(40), () => false).length, 0);
});
test("only the walls that look at a busy street are crowded", () => {
  const busy = facing([[0, -12, 30, -12]], 15, 0, 64, 16);
  assert.ok(busy(15, 0, 0, -1));
  assert.ok(!busy(15, 10, 0, 1) && !busy(30, 5, 1, 0));
});
test("every shop has a symbol that is drawn, and an upright name fits its place in the picture", () => {
  for (const [name, how, mark] of look.says) {
    assert.ok(!mark || mark in symbols, name);
    if (how === "stack") assert.ok([...name].length <= 9, name);
  }
});
test("a cable hangs once between two fronts, clear of buses, and none hangs from a front with nothing opposite", () => {
  const near = [0, 0, 120, 0, 0, 12, 70, 0],
    opposite = [120, -18, 0, -18, 0, 9, 70, 1],
    spans = spansOf([...near, ...opposite], all, () => true);
  assert.ok(spans.length > 0 && spans.length <= 12);
  for (const { from, to, sag, lanterns } of spans) {
    assert.ok(Math.abs(from[1] + 17.7) < 0.01 && Math.abs(to[1]) < 0.01 && Math.abs(from[0] - to[0]) < 0.01);
    assert.ok(from[2] - sag - (lanterns ? 0.85 : 0) >= 74.6 && from[2] <= 79);
  }
  assert.equal(spansOf(opposite, all, () => true).length, 0);
  assert.equal(
    spansOf(
      [...near, ...opposite],
      () => false,
      () => true,
    ).length,
    0,
  );
});
test("every projection has a word that is written level", () => {
  for (const { word } of look.projections)
    assert.ok(
      look.says.some(([w, how]) => w === word && how !== "stack"),
      word,
    );
});
