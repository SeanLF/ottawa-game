import assert from "node:assert/strict";
import { test } from "node:test";
import { STYLES } from "../../../base/contracts/city.ts";
import { countersOf, servedAt } from "./counters.ts";
import { HALLS } from "./halls.ts";
import { pointed, ROOMS, STALLS, together } from "./rooms.ts";

const deck = ROOMS.find((r) => r.name === "Observation Deck");
test("every hall has a room with a name of its own, and no name is there twice in one city", () => {
  for (const h of HALLS)
    assert.ok(
      ROOMS.some((r) => r.hall === h.id),
      h.name,
    );
  for (const style of STYLES) {
    const all = ROOMS.filter((r) => r.cities.includes(style)).map((r) => `${r.name}, ${r.house}`);
    assert.equal(new Set(all).size, all.length, style);
  }
});
test("the deck of the Peace Tower is found under the name of the tower, in both languages, and not in the 1890s", () => {
  assert.deepEqual(deck?.also, ["Peace Tower", "Tour de la Paix"]);
  assert.equal(deck?.cities.includes("old"), false);
});
test("on the plan he goes right to the place he points at, but not from the ground up to the deck", () => {
  const p = { x: -230, y: 480 };
  assert.deepEqual(
    [
      together("Centre Block", 1, 1),
      together("Centre Block", 1, 2),
      together("Senate of Canada Building", 1, 0),
      together("Centre Block", null, 1),
    ],
    [true, false, true, false],
  );
  const near = pointed("Centre Block", "today", p, 1, 1);
  assert.deepEqual([near?.x, near?.y, near?.look], [p.x, p.y, null]);
  assert.equal(pointed("Centre Block", "today", p, 2, 1), deck);
  assert.equal(pointed("Centre Block", "today", p, 2, null), deck);
  assert.equal(pointed("Centre Block", "today", p, 1, 2)?.level, 1);
});
test("the plan of a house that is no hall, or that does not stand in this city, leads nowhere", () => {
  assert.equal(pointed("Rideau Centre", "today", { x: 383, y: 577 }, 1, 1), null);
  assert.equal(pointed("Centre Block", "old", { x: -230, y: 480 }, 1, 1), null);
});
test("whom the search leads to a stall is served there at once", () => {
  assert.ok(STALLS.length > 0);
  for (const s of STALLS) {
    const h = HALLS.find((one) => one.id === s.hall);
    assert.ok(h);
    const counters = countersOf(h),
      keepers = counters.map((c) => ({
        x: c.x - Math.cos(c.turn) * 0.7,
        y: c.y - Math.sin(c.turn) * 0.7,
        z: c.z,
        face: c.turn,
        act: "stand" as const,
        r: 0.27,
      }));
    assert.equal(servedAt(counters, keepers, s)?.name, s.name);
  }
});
