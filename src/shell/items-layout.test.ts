import assert from "node:assert/strict";
import { test } from "node:test";
import { type Exhibit, layout } from "./items-layout.ts";

const item = (kind: string, radius: number, source: Exhibit["source"] = "furniture", id = kind): Exhibit => ({
  id,
  name: kind,
  kind,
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
    ["Street furniture", "Shrubs and planters", "Art", "Sites and other furniture"],
  );
  assert.deepEqual(places.map(({ id }) => id).sort(), items.map(({ id }) => id).sort());
  assert.deepEqual(layout(items, origin), rows);
  for (const { places } of rows) assert.equal(new Set(places.map(({ y }) => y)).size, 1);
  for (const [k, a] of places.entries()) {
    assert.ok(a.viewY < a.labelY && a.labelY < a.y - a.radius);
    for (const b of places.slice(k + 1)) assert.ok(Math.hypot(a.x - b.x, a.y - b.y) > a.radius + b.radius);
    for (const b of places) assert.ok(Math.hypot(a.x - b.x, a.viewY - b.y) > b.radius);
  }
});
