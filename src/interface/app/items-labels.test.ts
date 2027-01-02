import assert from "node:assert/strict";
import { test } from "node:test";
import data from "./items.json" with { type: "json" };
import { labelsOf } from "./items-labels.ts";
import { layout } from "./items-layout.ts";

const EYE = 1.7;

test("seen from its own viewing place a label never hides what it names nor turns into it", () => {
  const rows = layout(
      [0.1, 0.8, 2, 6, 12, 40, 90].map((height, k) => ({
        id: `one-${k}`,
        name: `One ${k}`,
        kind: "one",
        group: "Seating",
        source: "building",
        radius: 0.3 + height / 3,
        height,
      })),
      { x: 0, y: 0 },
    ),
    places = new Map(rows.flatMap((row) => row.places).map((place) => [place.id, place]));
  for (const { id, x, y, lift, tall, widest, skin } of labelsOf(rows)) {
    const place = places.get(id);
    if (!place) continue;
    const high = lift + tall * Math.cos(skin.lean),
      away = Math.hypot(x - place.viewX, y - place.viewY),
      foot = Math.hypot(place.x - place.viewX, place.y - place.viewY) - place.radius;
    assert.ok(widest / 2 <= foot - away + 1e-6, `${id} turns into its item`);
    assert.ok((away * EYE) / (EYE - high) <= foot, id);
  }
  assert.ok(data.label.lean > 0);
});
