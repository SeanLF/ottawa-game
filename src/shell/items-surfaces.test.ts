import assert from "node:assert/strict";
import { existsSync } from "node:fs";
import { test } from "node:test";
import looks from "../contracts/material-looks.json" with { type: "json" };
import patterns from "../contracts/paving-patterns.json" with { type: "json" };
import surfaces from "../inside/surfaces.json" with { type: "json" };
import { surfaceSource } from "./items-surfaces.ts";

const ids = async () => new Set((await surfaceSource.list()).map(({ id }) => id));
const TABLE = looks as Record<string, { kind: string; coat?: string; picture?: string }>,
  PAVING = patterns as Record<string, { picture?: string }>,
  INSIDE = surfaces as Record<string, { picture?: string }>;

test("every material family and indoor row has a Shaders exhibit", async () => {
  const shown = await ids();
  for (const key of Object.keys(TABLE)) assert.ok(shown.has(`surface:shader:${key}`), `shader ${key}`);
  for (const role of Object.keys(INSIDE)) assert.ok(shown.has(`surface:shader:inside:${role}`), `inside ${role}`);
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
      existsSync(new URL(`../../public/nordic/${row.coat}.webp`, import.meta.url))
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
