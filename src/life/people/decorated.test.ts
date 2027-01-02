import assert from "node:assert/strict";
import { test } from "node:test";
import { builder } from "./shapes.ts";
import car from "./decorated-car.json" with { type: "json" };
import { mirrored, type Row } from "./decorated-rows.ts";
import { things } from "./sports.ts";
import sizes from "./sports.json" with { type: "json" };

test("every row of the car names a thing that exists, or a light line", () => {
  for (const row of car.rows) assert.ok(row.kind === "glow" || Object.hasOwn(things, row.kind), row.kind);
});
test("every thing has its size and draws from any row that names it", () => {
  for (const kind of Object.keys(things))
    assert.ok(kind === "tennisBall" || Object.hasOwn(sizes, kind), `${kind} has no row in sports.json`);
  const horse = builder(false);
  things.block(horse, { box: [1, 1, 1] });
  for (const row of mirrored(car.rows as Row[]).filter((r) => r.kind !== "glow" && r.kind !== "horse")) {
    const b = builder(true);
    (things as unknown as Record<string, (b: unknown, row: Row) => void>)[row.kind](b, row);
    assert.ok(b.h.index.length > 0 && b.h.at.every(Number.isFinite), row.kind);
  }
});
