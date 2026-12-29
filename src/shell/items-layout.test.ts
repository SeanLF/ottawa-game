import assert from "node:assert/strict";
import { test } from "node:test";
import { type Exhibit, layout, nearestView, type Place } from "./items-layout.ts";
import data from "./items.json" with { type: "json" };

const GROUP: Record<string, string> = {
  art: "Museum and memorial",
  planter: "Plants and pots",
  bench: "Seating",
  "future-kind": "Seating",
};
const item = (kind: string, radius: number, source: Exhibit["source"] = "furniture", id = kind): Exhibit => ({
  id,
  name: kind,
  kind,
  group: GROUP[kind],
  source,
  radius,
  height: radius * 2,
});

test("each catalog entry gets one place, including duplicate kind names and new kinds", () => {
  const items = [
    { ...item("art", 10), height: 40 },
    item("art", 2, "furniture", "art-2"),
    item("planter", 1, "shrub", "shrub-planter"),
    item("planter", 4),
    item("bench", 1.5),
    item("future-kind", 5),
  ];
  const origin = { x: 100, y: 200 },
    rows = layout(items, origin),
    places = rows.flatMap((row) => row.places);
  assert.deepEqual(
    rows.map((row) => row.name),
    ["Seating", "Plants and pots", "Museum and memorial"],
  );
  assert.deepEqual(places.map(({ id }) => id).sort(), items.map(({ id }) => id).sort());
  assert.deepEqual(layout(items, origin), rows);
  for (const { places: row } of rows) {
    assert.equal(new Set(row.map(({ x }) => x)).size, row.length);
    for (const a of row)
      for (const b of row) if (a !== b) assert.ok(Math.hypot(a.x - b.x, a.y - b.y) > a.radius + b.radius);
  }
  for (const [k, a] of places.entries()) {
    assert.ok(a.viewY < a.labelY && a.labelY < a.y);
    for (const b of places.slice(k + 1)) assert.ok(Math.hypot(a.x - b.x, a.y - b.y) > a.radius + b.radius);
    for (const b of places) assert.ok(Math.hypot(a.x - b.x, a.viewY - b.y) > b.radius);
  }
});
test("every group is a compact block with a sign and short rows", () => {
  const items = Array.from({ length: 14 }, (_, k) => item("bench", 1, "furniture", `bench-${k}`));
  const rows = layout(items, { x: 0, y: 0 });
  assert.equal(rows.length, 1);
  const group = rows[0];
  assert.equal(group.places.length, items.length);
  assert.equal(new Set(group.places.map(({ y }) => y)).size, 2);
  assert.ok(group.sign.name.length > 0);
  assert.ok(group.sign.x > 0 && group.sign.x <= data.spacing.shelf);
  assert.ok(group.sign.y < Math.min(...group.places.map(({ labelY }) => labelY)));
});

test("the exhibit nearest to its own viewing place wins between two rows", () => {
  const at = (id: string, y: number, viewY: number): Place => ({
    id,
    name: id,
    kind: id,
    source: "surface",
    radius: 1,
    height: 2,
    x: 0,
    y,
    labelY: y - 1,
    viewY,
    viewTilt: 0,
  });
  const front = at("front", 10, 6),
    back = at("back", 8, 4);
  assert.equal(nearestView([front, back], 0, 6)?.id, "front");
  assert.equal(nearestView([back, front], 0, 4)?.id, "back");
});

test("a row fills up by the room its things need, so small things do not stand lost beside large ones", () => {
  const small = Array.from({ length: 20 }, (_, k) => item("bench", 0.4, "furniture", `small-${k}`)),
    cars = Array.from({ length: 12 }, (_, k) => ({ ...item("bench", 2, "furniture", `car-${k}`), wide: 2, deep: 5 })),
    [{ places }] = layout([...cars, ...small], { x: 0, y: 0 }),
    rows = Map.groupBy(places, ({ y }) => y);
  assert.ok([...rows.values()][0].length > 10);
  for (const row of rows.values()) {
    const line = row.sort((a, b) => a.x - b.x);
    line.slice(1).forEach((next, k) => {
      const free = next.x - line[k].x - ((next.wide ?? next.radius * 2) + (line[k].wide ?? line[k].radius * 2)) / 2;
      assert.ok(Math.abs(free - data.spacing.gap) < 1e-9);
    });
  }
});
