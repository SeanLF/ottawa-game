import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { join } from "node:path";
import { test } from "node:test";
import { real } from "../place/colour-vision/colour-repair.ts";
import config from "./colours.json" with { type: "json" };

const root = join(import.meta.dirname, "..", ".."),
  colourText = /#[0-9a-fA-F]{6}\b/g,
  coloursOf = (path: string): string[] => [
    ...new Set((readFileSync(join(root, path), "utf8").match(colourText) ?? []).map((c) => c.toLowerCase())),
  ];
const keyOf = (table: string, colour: string): string => `${table}#${colour.slice(1)}`;
const tables = new Set(config.tables.map((row) => row.path));
test("every design system table is JSON and has a category", () => {
  for (const { category, path } of config.tables) {
    assert.ok(category.length > 0, path);
    assert.equal(typeof JSON.parse(readFileSync(join(root, path), "utf8")), "object", path);
  }
  assert.equal(tables.size, config.tables.length);
});
test("every allowed exception names a real broken colour and gives its reason", () => {
  const seen = new Set<string>();
  for (const row of config.exceptions) {
    const key = keyOf(row.table, row.colour);
    assert.ok(tables.has(row.table), row.table);
    assert.ok(row.reason.trim().length > 0, key);
    assert.ok(coloursOf(row.table).includes(row.colour.toLowerCase()), key);
    assert.equal(real(row.colour), false, key);
    assert.equal(seen.has(key), false, key);
    seen.add(key);
  }
});
test("the colours that break the rule are only the known ones, which may only shrink", () => {
  const allowed = new Set(config.exceptions.map((row) => keyOf(row.table, row.colour.toLowerCase()))),
    found = config.tables
      .flatMap(({ path }) =>
        coloursOf(path)
          .filter((colour) => !real(colour) && !allowed.has(keyOf(path, colour)))
          .map((colour) => keyOf(path, colour)),
      )
      .sort(),
    known = [...config.known].sort(),
    extra = found.filter((key) => !known.includes(key)),
    stale = known.filter((key) => !found.includes(key));
  assert.deepEqual(found, known, `unlisted: ${extra.join(", ")}; fixed, remove from known: ${stale.join(", ")}`);
});
