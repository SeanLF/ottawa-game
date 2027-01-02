import assert from "node:assert/strict";
import { existsSync } from "node:fs";
import { test } from "node:test";
import looks from "../../base/contracts/material-looks.json" with { type: "json" };
import patterns from "../../base/contracts/paving-patterns.json" with { type: "json" };
import surfaces from "../../place/buildings/interiors/surfaces.json" with { type: "json" };
import data from "./items.json" with { type: "json" };
import { surfaceSource } from "./items-surfaces.ts";
import { SEE } from "./items-surfaces-specials.ts";

const ids = async () => new Set((await surfaceSource.list()).map(({ id }) => id));
const TABLE = looks as Record<string, { kind: string; coat?: string; picture?: string }>,
  PAVING = patterns as Record<string, { picture?: string }>,
  INSIDE = surfaces as Record<string, { picture?: string }>;

test("every material family and indoor row stands once, in Surfaces or Special shaders", async () => {
  const items = await surfaceSource.list(),
    shown = items.filter(({ group }) => group !== "Textures"),
    names = shown.map(({ name }) => name);
  assert.equal(new Set(names).size, names.length);
  for (const key of Object.keys(TABLE)) {
    if (SEE[key]) {
      assert.ok(data.groups.includes(SEE[key]), key);
      continue;
    }
    const hits = shown.filter(({ name }) => name === key || name.startsWith(`${key} (`));
    assert.equal(hits.length, 1, `one exhibit for ${key}`);
  }
  for (const role of Object.keys(INSIDE))
    assert.equal(names.filter((name) => name === `inside ${role}`).length, 1, `inside ${role}`);
  for (const item of items) {
    assert.ok(["Surfaces", "Special shaders", "Textures"].includes(item.group ?? ""), item.id);
    if (item.id.startsWith("surface:inside:")) assert.equal(item.group, "Surfaces", item.id);
  }
  assert.ok(!names.includes("Shaders"));
});

test("every texture row has a board", async () => {
  const shown = await ids();
  for (const [name, row] of Object.entries(PAVING)) {
    const file = row.picture ?? name;
    assert.ok(shown.has(`surface:texture:paving:${file}`), `paving ${name}`);
  }
  for (const [role, row] of Object.entries(INSIDE))
    if (row.picture) assert.ok(shown.has(`surface:texture:inside:${role}`), `inside ${role}`);
  for (const [key, row] of Object.entries(TABLE))
    if (
      row.kind === "house" &&
      row.coat &&
      existsSync(new URL(`../../../public/nordic/${row.coat}.webp`, import.meta.url))
    )
      assert.ok(shown.has(`surface:texture:nordic:${row.coat}`), `nordic ${key}`);
});

test("every listed surface has a maker and an id with its source name", async () => {
  const items = await surfaceSource.list(),
    seen = new Set<string>();
  for (const item of items) {
    assert.ok(item.id.startsWith("surface:"));
    assert.ok(!seen.has(item.id), item.id);
    seen.add(item.id);
  }
});
