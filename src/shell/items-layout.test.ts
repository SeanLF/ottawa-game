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
  assert.ok(group.sign.name.length > 0);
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

test("the page wastes little ground and its small groups stand round the start", () => {
  const small = Array.from({ length: 60 }, (_, k) => item(k % 2 ? "bench" : "planter", 0.6, "furniture", `small-${k}`)),
    houses = Array.from(
      { length: 80 },
      (_, k): Exhibit => ({
        ...item("art", 20, "building", `house-${k}`),
        wide: 20 + (k % 9) * 14,
        deep: 18 + (k % 7) * 11,
        height: 30,
      }),
    ),
    origin = { x: 1000, y: 1000 },
    places = layout([...houses, ...small], origin).flatMap((row) => row.places),
    size = (p: Place): [number, number] => [p.wide ?? p.radius * 2, p.deep ?? p.radius * 2],
    ends = (of: (p: Place) => [number, number]) =>
      Math.max(...places.map((p) => of(p)[0] + of(p)[1])) - Math.min(...places.map((p) => of(p)[0] - of(p)[1])),
    all = ends((p) => [p.x, size(p)[0] / 2]) * ends((p) => [p.y, size(p)[1] / 2]),
    used = places.reduce(
      (sum, p) => sum + (size(p)[0] + data.spacing.aisle) * (size(p)[1] + data.spacing.frontMost),
      0,
    );
  assert.ok(used / all > 0.55, `only ${used / all} used`);
  for (const p of places.filter(({ source }) => source === "furniture"))
    assert.ok(Math.hypot(p.x - origin.x, p.y - origin.y) < 45, p.id);
  for (const [k, a] of places.entries())
    for (const b of places.slice(k + 1)) {
      const [aw, ad] = size(a),
        [bw, bd] = size(b);
      assert.ok(Math.abs(a.x - b.x) >= (aw + bw) / 2 || Math.abs(a.y - b.y) >= (ad + bd) / 2, `${a.id} ${b.id}`);
    }
});
