import assert from "node:assert/strict";
import { test } from "node:test";
import { type Exhibit, layout, nearestView, type Place } from "./items-layout.ts";
import data from "./items.json" with { type: "json" };

const GROUP: Record<string, string> = {
  art: "Lighting",
  planter: "Plants and pots",
  bench: "Seating",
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

const size = (p: Place): [number, number] => {
    const flat: [number, number] = [p.wide ?? p.radius * 2, p.deep ?? p.radius * 2];
    return p.turn % 2 ? [flat[1], flat[0]] : flat;
  },
  origin = { x: 1000, y: 2000 },
  many = Object.values(GROUP).flatMap((_, g) =>
    Array.from({ length: 60 }, (__, k) => ({
      ...item(Object.keys(GROUP)[g], 0.4 + (k % 5) * 0.3, "furniture", `${g}-${k}`),
      height: 0.5 + (k % 11) * 0.6,
    })),
  ),
  houses = Array.from(
    { length: 80 },
    (_, k): Exhibit => ({
      ...item("house", 20, "building", `house-${k}`),
      group: "Buildings",
      wide: 20 + (k % 9) * 14,
      deep: 18 + (k % 7) * 11,
      height: 20 + (k % 4) * 15,
    }),
  ),
  rows = layout([...houses, ...many, item("future-kind", 2)], origin),
  places = rows.flatMap((row) => row.places),
  from = (p: { x: number; y: number }) => Math.max(Math.abs(p.x - origin.x), Math.abs(p.y - origin.y));

test("each exhibit gets one place that no other touches, and unknown kinds are kept", () => {
  assert.deepEqual(
    places.map(({ id }) => id).sort(),
    [...houses, ...many, { id: "future-kind" }].map(({ id }) => id).sort(),
  );
  assert.equal(rows.at(-1)?.name, "Unsorted");
  for (const [k, a] of places.entries())
    for (const b of places.slice(k + 1)) {
      const [aw, ad] = size(a),
        [bw, bd] = size(b);
      assert.ok(Math.abs(a.x - b.x) >= (aw + bw) / 2 || Math.abs(a.y - b.y) >= (ad + bd) / 2, `${a.id} ${b.id}`);
    }
});

test("every exhibit faces the start and is seen from the start's side", () => {
  for (const p of places) {
    const quarter = p.turn * (Math.PI / 2),
      ahead = (q: { x: number; y: number }) =>
        -Math.sin(quarter) * (q.x - origin.x) + Math.cos(quarter) * (q.y - origin.y);
    const view = ahead({ x: p.viewX, y: p.viewY }),
      label = ahead({ x: p.labelX, y: p.labelY });
    assert.ok(view >= data.spacing.start && view < label && label < ahead(p), p.id);
  }
});

test("buildings stand outside everything small and in each group what stands behind is not shorter", () => {
  const small = places.filter(({ source }) => source === "furniture");
  assert.ok(Math.max(...small.map(from)) < Math.min(...places.filter(({ source }) => source === "building").map(from)));
  for (const { name, places: own } of rows.filter((row) => row.name !== "Buildings")) {
    const depth = (p: Place) => (p.turn % 2 ? Math.abs(p.viewX - origin.x) : Math.abs(p.viewY - origin.y));
    for (const a of own)
      for (const b of own)
        if (depth(a) < depth(b) - 1e-6)
          assert.ok(Math.round(a.height) <= Math.round(b.height), `${name} ${a.id} ${b.id}`);
  }
});

test("each group stands together on a floor of its own with its name at the edge of the court", () => {
  for (const { floor, places: own, sign } of rows.filter(({ name }) => name !== "Buildings")) {
    assert.ok(floor);
    for (const p of own)
      assert.ok(Math.abs(p.x - floor.x) <= floor.wide / 2 && Math.abs(p.y - floor.y) <= floor.deep / 2, p.id);
    assert.ok(Math.abs(from(sign) - data.spacing.start) < 1e-6 || from(sign) > data.spacing.start);
  }
});

test("the page wastes little ground", () => {
  const all = (2 * Math.max(...places.map((p) => from(p) + Math.max(...size(p)) / 2))) ** 2,
    used = places.reduce(
      (sum, p) => sum + (size(p)[0] + data.spacing.aisle) * (size(p)[1] + data.spacing.frontMost),
      0,
    );
  assert.ok(used / all > 0.4, `only ${used / all} used`);
});

test("the exhibit nearest to its own viewing place wins between two rows", () => {
  const at = (id: string, y: number, viewY: number): Place => ({
    id,
    name: id,
    kind: id,
    source: "surface",
    radius: 1,
    height: 2,
    turn: 0,
    x: 0,
    y,
    labelX: 0,
    labelY: y - 1,
    viewX: 0,
    viewY,
    viewTilt: 0,
  });
  const front = at("front", 10, 6),
    back = at("back", 8, 4);
  assert.equal(nearestView([front, back], 0, 6)?.id, "front");
  assert.equal(nearestView([back, front], 0, 4)?.id, "back");
});
