import assert from "node:assert/strict";
import { test } from "node:test";
import { offPosts } from "../../../base/core/body-collision.ts";
import { resolved } from "../../../base/core/outline-collision.ts";
import { hallPlace, mallPlace, railedPlace } from "../../../checks/places.ts";
import rows from "../../../checks/solids.json" with { type: "json" };
import { against, type Difference, differences, grouped, type Known } from "../../../checks/solids.ts";
import { type Blueprint, monthsOf, staged } from "./blueprint.ts";
import { laidOf } from "./fittings.ts";
import { fittingStands } from "./furniture-collision.ts";
import { HALLS } from "./halls.ts";
import { whole } from "./mall.ts";
import type { Plan } from "./plan.ts";

const HOME = process.env.CITY ?? "http://127.0.0.1:8318",
  known = rows as unknown as Known,
  MALL = "mall, ",
  own = (mall: boolean): Known =>
    Object.fromEntries(Object.entries(known).filter(([name]) => name.startsWith(MALL) === mall)),
  served = await fetch(`${HOME}/indoor`).then(
    (r) => (r.ok ? (r.json() as Promise<Plan>) : null),
    () => null,
  );
const plate = (x0: number, x1: number): Plan["stories"][number]["plates"][number] => ({
  outer: [
    [x0, -10],
    [x1, -10],
    [x1, 10],
    [x0, 10],
  ],
  holes: [],
});
const story = (level: number, floor: number, more: Partial<Plan["stories"][number]>): Plan["stories"][number] => ({
  level,
  floor,
  ceiling: floor + 4,
  plates: [],
  over: [],
  holes: [],
  walls: [],
  rails: [],
  rooms: [],
  ways: [],
  ...more,
});
const small: Plan = {
  name: "Mall",
  half: 1.1,
  outline: [],
  look: { floor: "", floorTile: 1, ceiling: "", bulkhead: "" },
  doors: [{ at: [0, 0], out: [-1, 0], level: 0, street: 12, to: "Main Street", half: 3, run: 6 }],
  ramps: [{ levels: [0, 1], low: [15, 0], high: [23, 0] }],
  stories: [
    story(0, 10, { plates: [plate(0, 40)] }),
    story(1, 14.6, {
      plates: [plate(23, 40)],
      rails: [
        [23, -10, 23, -1.2],
        [23, 1.2, 23, 10],
      ],
    }),
  ],
};
const thing = (kind: string): Blueprint["things"][number] => ({
  kind,
  level: 0,
  at: [0, 0],
  turn: 0,
  step: [0, 0],
  count: 1,
  up: 0,
  size: [],
});
const widest = (all: Known, more: Known): Known => {
  const out = { ...all };
  for (const [name, [off, count]] of Object.entries(more))
    out[name] = [Math.max(off, out[name]?.[0] ?? 0), Math.max(count, out[name]?.[1] ?? 0)];
  return out;
};
const offRails = (all: readonly Difference[]): Difference[] =>
  all.filter((d) => d.what.endsWith("railing") && d.fault !== "solid below what is drawn");
const every = HALLS.map((h) => monthsOf(h).map((month) => differences(hallPlace(staged(h, "today", month))))),
  found = every.flat().map(grouped).reduce(widest, {});

test("every railing of every hall is as high as it is drawn, within 2 cm", () => {
  assert.deepEqual(offRails(every.flat(2)), []);
});
test("glass, escalator sides and door rails of a small mall are as high as they are drawn, within 2 cm", () => {
  assert.deepEqual(offRails(differences(railedPlace(small))), []);
});
test("the same holds for the Rideau Centre, and its walls and glass differ only where the list says", (t) => {
  if (!served) return t.skip("the data server is away");
  const off = differences(mallPlace(whole(served)));
  assert.deepEqual(offRails(off), []);
  assert.deepEqual(against(grouped(off), own(true)), []);
});
test("a railing drawn lower than it is solid is found", () => {
  const place = railedPlace(small),
    taller = { ...place, solids: place.solids.map((s) => ({ ...s, tall: s.tall + 0.5 })) };
  const off = offRails(differences(taller));
  assert.equal(new Set(off.map((d) => d.what)).size, 3);
  for (const d of off)
    assert.ok(d.fault === "solid above what is drawn" && d.off > 0.35 && d.off < 0.52, `${d.what} ${d.fault} ${d.off}`);
});
test("what is drawn and what is solid differ only where the list says, and the list gets shorter", () => {
  console.table(
    Object.entries(found)
      .sort((a, b) => b[1][0] - a[1][0])
      .map(([where, [metres, times]]) => ({ where, metres, times })),
  );
  assert.deepEqual(against(found, own(false)), []);
});
test("a low fitting stops a walk and lets a jump over, as high as it is drawn", () => {
  const posts = fittingStands(laidOf({ things: [thing("shoe")] }), {
      page: (at) => at,
      turn: (degrees) => (degrees * Math.PI) / 180,
      foot: () => 0,
    }),
    moved = (up: number): number =>
      Math.hypot(...offPosts(resolved(posts, 0, 0, 1), 0, 0, 0.25, { floor: 0, up, high: 1.7 }));
  assert.ok(moved(0) > 0.3);
  assert.equal(moved(1.2), 0);
});
